import * as vscode from 'vscode';
import { spawn, ChildProcess } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

/**
 * Sub-agent task types that Claude Code can handle
 */
export type SubAgentTask =
    | 'analyze-page'
    | 'generate-tests'
    | 'heal-tests'
    | 'generate-pom'
    | 'generate-bdd'
    | 'review-tests'
    | 'custom';

/**
 * Result from a Claude Code sub-agent execution
 */
export interface SubAgentResult {
    success: boolean;
    task: SubAgentTask;
    output: string;
    error?: string;
    durationMs: number;
    model?: string;
}

/**
 * Configuration for a sub-agent invocation
 */
export interface SubAgentConfig {
    task: SubAgentTask;
    prompt: string;
    /** Files the sub-agent is allowed to read/edit */
    allowedFiles?: string[];
    /** Additional context to inject (page snapshots, error logs, etc.) */
    context?: string;
    /** Max output tokens */
    maxTokens?: number;
    /** Timeout in milliseconds (default: 120000) */
    timeout?: number;
    /** Whether the sub-agent can write files */
    allowWrite?: boolean;
}

/**
 * ClaudeCodeSubAgentService — Spawns Claude Code CLI (`claude`) as specialized
 * sub-agents for Playwright test generation, healing, and analysis tasks.
 *
 * Architecture:
 *   Extension ──► ClaudeCodeSubAgentService ──► claude CLI (sub-process)
 *                                                  │
 *                      ┌───────────────────────────┘
 *                      ▼
 *           Playwright CLI  (page capture, test exec)
 *
 * Each sub-agent call is stateless — a single prompt in, structured output out.
 * The service manages:
 *   - CLI availability detection
 *   - System prompt injection per task type
 *   - Timeout / cancellation
 *   - Output parsing and cleanup
 */
export class ClaudeCodeSubAgentService {
    private workspaceFolder: string;
    private outputChannel: vscode.OutputChannel;
    private claudePath: string | null = null;

    constructor() {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        this.workspaceFolder = workspaceFolders?.[0]?.uri.fsPath ?? process.cwd();
        this.outputChannel = vscode.window.createOutputChannel('Claude Code Sub-Agents');
    }

    private log(message: string): void {
        const ts = new Date().toLocaleTimeString();
        console.log(`[ClaudeSubAgent] ${message}`);
        this.outputChannel.appendLine(`[${ts}] ${message}`);
    }

    // ── CLI Detection ───────────────────────────────────────────────────

    /**
     * Check whether the `claude` CLI is installed and reachable.
     * Caches the resolved path for subsequent calls.
     */
    async isAvailable(): Promise<boolean> {
        if (this.claudePath) {
            return true;
        }

        try {
            const resolvedPath = await this.resolveClaudePath();
            if (resolvedPath) {
                this.claudePath = resolvedPath;
                this.log(`Claude CLI found at: ${resolvedPath}`);
                return true;
            }
        } catch {
            // fall through
        }

        this.log('Claude CLI not found. Install with: npm install -g @anthropic-ai/claude-code');
        return false;
    }

    /**
     * Resolve the full path to the `claude` executable.
     */
    private resolveClaudePath(): Promise<string | null> {
        return new Promise((resolve) => {
            const cmd = process.platform === 'win32' ? 'where' : 'which';
            const proc = spawn(cmd, ['claude'], { shell: true });
            let stdout = '';
            proc.stdout?.on('data', (d) => (stdout += d.toString()));
            proc.on('close', (code) => {
                if (code === 0 && stdout.trim()) {
                    resolve(stdout.trim().split(/\r?\n/)[0]);
                } else {
                    resolve(null);
                }
            });
            proc.on('error', () => resolve(null));
        });
    }

    // ── Public API ──────────────────────────────────────────────────────

    /**
     * Run a sub-agent task using Claude Code CLI.
     */
    async runSubAgent(config: SubAgentConfig): Promise<SubAgentResult> {
        const start = Date.now();

        if (!(await this.isAvailable())) {
            return {
                success: false,
                task: config.task,
                output: '',
                error: 'Claude CLI is not installed. Run: npm install -g @anthropic-ai/claude-code',
                durationMs: Date.now() - start,
            };
        }

        const systemPrompt = this.buildSystemPrompt(config.task, config.context);
        const fullPrompt = `${systemPrompt}\n\n---\n\n${config.prompt}`;

        this.log(`Running sub-agent [${config.task}] (timeout: ${config.timeout ?? 120000}ms)`);

        try {
            const output = await this.execClaude(fullPrompt, {
                timeout: config.timeout ?? 120000,
                maxTokens: config.maxTokens,
                allowedFiles: config.allowedFiles,
                allowWrite: config.allowWrite ?? false,
            });

            this.log(`Sub-agent [${config.task}] completed in ${Date.now() - start}ms`);

            return {
                success: true,
                task: config.task,
                output: this.cleanOutput(output),
                durationMs: Date.now() - start,
            };
        } catch (err: any) {
            this.log(`Sub-agent [${config.task}] failed: ${err.message}`);
            return {
                success: false,
                task: config.task,
                output: '',
                error: err.message,
                durationMs: Date.now() - start,
            };
        }
    }

    /**
     * Convenience: analyse a page and return structured element data.
     */
    async analyzePageForTests(url: string, pageSnapshot: string): Promise<SubAgentResult> {
        return this.runSubAgent({
            task: 'analyze-page',
            prompt: `Analyze the following page at ${url} and identify all testable user flows, interactive elements, and edge cases.\n\nPage Snapshot:\n${pageSnapshot}`,
            context: pageSnapshot,
            timeout: 60000,
        });
    }

    /**
     * Convenience: generate Playwright tests from requirements + page context.
     */
    async generatePlaywrightTests(
        requirements: string,
        url: string,
        pageSnapshot: string,
        siteRules?: string
    ): Promise<SubAgentResult> {
        const context = [
            pageSnapshot ? `## Page Snapshot\n${pageSnapshot}` : '',
            siteRules ? `## Site-Specific Rules\n${siteRules}` : '',
        ]
            .filter(Boolean)
            .join('\n\n');

        return this.runSubAgent({
            task: 'generate-tests',
            prompt: `Generate Playwright test code for ${url}.\n\nRequirements:\n${requirements}`,
            context,
            allowWrite: true,
            timeout: 120000,
        });
    }

    /**
     * Convenience: heal failing Playwright tests.
     */
    async healFailingTests(
        testCode: string,
        errorOutput: string,
        pageSnapshot: string,
        siteRules?: string
    ): Promise<SubAgentResult> {
        const context = [
            pageSnapshot ? `## Current Page Structure\n${pageSnapshot}` : '',
            siteRules ? `## Site-Specific Rules\n${siteRules}` : '',
        ]
            .filter(Boolean)
            .join('\n\n');

        return this.runSubAgent({
            task: 'heal-tests',
            prompt: `Fix the following failing Playwright test.\n\n## Test Code\n${testCode}\n\n## Error Output\n${errorOutput}`,
            context,
            allowWrite: true,
            timeout: 120000,
        });
    }

    /**
     * Convenience: generate a Page Object Model from a page snapshot.
     */
    async generatePOM(url: string, pageName: string, pageSnapshot: string): Promise<SubAgentResult> {
        return this.runSubAgent({
            task: 'generate-pom',
            prompt: `Generate a Playwright Page Object Model class named "${pageName}" for ${url}.`,
            context: `## Page Snapshot\n${pageSnapshot}`,
            allowWrite: true,
            timeout: 90000,
        });
    }

    /**
     * Convenience: generate BDD feature + step definitions.
     */
    async generateBDD(
        url: string,
        manualTests: string,
        pageSnapshot: string
    ): Promise<SubAgentResult> {
        return this.runSubAgent({
            task: 'generate-bdd',
            prompt: `Generate Gherkin feature file and playwright-bdd step definitions for ${url}.\n\n## Manual Test Cases\n${manualTests}`,
            context: `## Page Snapshot\n${pageSnapshot}`,
            allowWrite: true,
            timeout: 120000,
        });
    }

    /**
     * Convenience: review existing tests for quality and coverage.
     */
    async reviewTests(testCode: string, pageSnapshot?: string): Promise<SubAgentResult> {
        return this.runSubAgent({
            task: 'review-tests',
            prompt: `Review the following Playwright test code for quality, coverage, and best practices.\n\n## Test Code\n${testCode}`,
            context: pageSnapshot ? `## Page Snapshot\n${pageSnapshot}` : undefined,
            timeout: 60000,
        });
    }

    // ── CLI Execution ───────────────────────────────────────────────────

    /**
     * Execute the Claude CLI with the given prompt.
     * Uses `claude -p` (print mode) for non-interactive single-shot execution.
     */
    private execClaude(
        prompt: string,
        opts: {
            timeout: number;
            maxTokens?: number;
            allowedFiles?: string[];
            allowWrite: boolean;
        }
    ): Promise<string> {
        return new Promise((resolve, reject) => {
            const args: string[] = [
                '--print',                    // non-interactive, stdout only
                '--output-format', 'text',    // plain text output
            ];

            if (opts.maxTokens) {
                args.push('--max-tokens', String(opts.maxTokens));
            }

            // File access permissions
            if (opts.allowedFiles && opts.allowedFiles.length > 0) {
                for (const f of opts.allowedFiles) {
                    args.push('--allowedTools', `Read(${f})`);
                    if (opts.allowWrite) {
                        args.push('--allowedTools', `Write(${f})`);
                    }
                }
            }

            // Pass the prompt via stdin to avoid shell escaping issues
            const claudeExe = this.claudePath ?? 'claude';
            this.log(`Spawning: ${claudeExe} ${args.join(' ')}`);

            const proc: ChildProcess = spawn(claudeExe, args, {
                cwd: this.workspaceFolder,
                shell: true,
                env: { ...process.env },
            });

            let stdout = '';
            let stderr = '';

            proc.stdout?.on('data', (d) => (stdout += d.toString()));
            proc.stderr?.on('data', (d) => (stderr += d.toString()));

            // Write prompt to stdin
            if (proc.stdin) {
                proc.stdin.write(prompt);
                proc.stdin.end();
            }

            const timer = setTimeout(() => {
                proc.kill('SIGTERM');
                reject(new Error(`Claude sub-agent timed out after ${opts.timeout}ms`));
            }, opts.timeout);

            proc.on('close', (code) => {
                clearTimeout(timer);
                if (code === 0) {
                    resolve(stdout);
                } else {
                    reject(new Error(`Claude CLI exited with code ${code}: ${stderr || stdout}`));
                }
            });

            proc.on('error', (error) => {
                clearTimeout(timer);
                reject(new Error(`Failed to spawn Claude CLI: ${error.message}`));
            });
        });
    }

    // ── System Prompts ──────────────────────────────────────────────────

    /**
     * Build task-specific system prompts for each sub-agent type.
     */
    private buildSystemPrompt(task: SubAgentTask, context?: string): string {
        const contextBlock = context ? `\n\n## Context\n${context}` : '';

        switch (task) {
            case 'analyze-page':
                return `You are a Playwright test analysis sub-agent. Your job is to analyze web page structure and identify:
1. All testable user flows (login, form submission, navigation, etc.)
2. Interactive elements and their best Playwright locators
3. Edge cases (empty states, error states, boundary conditions)
4. Accessibility considerations

Output a structured analysis with sections for each flow.${contextBlock}`;

            case 'generate-tests':
                return `You are a Playwright test generation sub-agent. Generate production-quality Playwright tests following these rules:

## Code Standards
- Import: \`import { test, expect } from '@playwright/test';\`
- Locators: Prefer getByRole, getByPlaceholder, getByText (user-facing)
- Assertions: Use web-first assertions with await (e.g., \`await expect(locator).toHaveText()\`)
- No hard-coded waits — rely on Playwright's auto-waiting
- Group with test.describe(), use test.step() for logical steps
- Use beforeEach for common setup (page.goto)

## Output
Return ONLY valid TypeScript code. No markdown fences. No explanations.${contextBlock}`;

            case 'heal-tests':
                return `You are a Playwright test healing sub-agent. Fix broken tests using the actual page structure provided.

## Common Fixes
- getByLabel() → getByPlaceholder() when no <label> exists
- Cart links: use locator('.shopping_cart_link') not getByRole
- Multiple matches: add .first() for strict mode
- Invalid URLs: ensure proper protocol (https://)
- Text not found: check actual page structure for correct text
- Button state changes after click: use while/for loops with .first()

## Output
Return ONLY the fixed TypeScript code. No markdown fences. No explanations.${contextBlock}`;

            case 'generate-pom':
                return `You are a Page Object Model generation sub-agent. Generate a TypeScript POM class:

## Structure
- Constructor takes \`page: Page\`
- Private locator properties using best Playwright locators
- Public async action methods (login, addToCart, etc.)
- Public assertion methods (expectLoggedIn, etc.)
- Export the class

## Output
Return ONLY valid TypeScript code. No markdown fences.${contextBlock}`;

            case 'generate-bdd':
                return `You are a BDD test generation sub-agent using playwright-bdd. Generate:

1. A Gherkin .feature file with scenarios
2. TypeScript step definitions using \`createBdd\` from 'playwright-bdd'

## Rules
- Step definitions should use POM classes when available
- Use Scenario Outline for data-driven tests
- Steps should be reusable across scenarios

## Output
Return the feature file content first, then step definitions, clearly separated.${contextBlock}`;

            case 'review-tests':
                return `You are a Playwright test review sub-agent. Analyze test code for:

1. **Locator quality** — Are locators resilient? Role-based preferred.
2. **Assertion coverage** — Are important states verified?
3. **Flakiness risk** — Hard waits, race conditions, timing issues?
4. **Best practices** — test.step(), proper hooks, test isolation?
5. **Missing scenarios** — Edge cases, error paths, accessibility?

Provide a concise review with specific improvement suggestions.${contextBlock}`;

            case 'custom':
            default:
                return `You are a Playwright testing assistant sub-agent. Help with the requested task following Playwright best practices.${contextBlock}`;
        }
    }

    // ── Output Cleanup ──────────────────────────────────────────────────

    /**
     * Strip markdown fences and trailing whitespace from Claude output.
     */
    private cleanOutput(raw: string): string {
        let cleaned = raw.trim();
        cleaned = cleaned.replace(/^```(?:typescript|ts|javascript|js|gherkin)?\s*\n?/gm, '');
        cleaned = cleaned.replace(/^```\s*$/gm, '');
        return cleaned.trim();
    }

    // ── Lifecycle ───────────────────────────────────────────────────────

    dispose(): void {
        this.outputChannel.dispose();
    }
}
