import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { JiraService, JiraIssue } from './jiraService';
import { CopilotLLMService } from './copilotService';
import { PlaywrightService, TestExecutionResult } from './playwrightService';
import { MCPBrowserService } from './mcpBrowserService';

/**
 * Result of a JIRA-driven test workflow
 */
export interface JiraTestWorkflowResult {
    issueKey: string;
    summary: string;
    manualTestsGenerated: boolean;
    automationGenerated: boolean;
    executionResult?: TestExecutionResult;
    testFilePath?: string;
    specFilePath?: string;
    jiraUpdated: boolean;
    commentAdded: boolean;
    error?: string;
}

/**
 * JiraTestOrchestrator - End-to-end workflow:
 *   1. Fetch JIRA ticket details
 *   2. Generate manual test cases from ticket requirements
 *   3. Convert to Playwright automation (with POM + BDD)
 *   4. Execute the tests
 *   5. Update JIRA with test results + add detailed comment
 */
export class JiraTestOrchestrator {
    private jiraService: JiraService;
    private llmService: CopilotLLMService;
    private playwrightService: PlaywrightService;
    private mcpBrowserService: MCPBrowserService;
    private outputChannel: vscode.OutputChannel;

    constructor(
        jiraService: JiraService,
        llmService: CopilotLLMService,
        playwrightService: PlaywrightService,
        mcpBrowserService: MCPBrowserService
    ) {
        this.jiraService = jiraService;
        this.llmService = llmService;
        this.playwrightService = playwrightService;
        this.mcpBrowserService = mcpBrowserService;
        this.outputChannel = vscode.window.createOutputChannel('Playwright Agent - JIRA Workflow');
    }

    /**
     * Execute the full JIRA-driven test workflow
     */
    async runFullWorkflow(
        issueKey: string,
        options: {
            targetUrl?: string;
            autoExecute?: boolean;
            updateJira?: boolean;
        } = {}
    ): Promise<JiraTestWorkflowResult> {
        const { targetUrl, autoExecute = true, updateJira = true } = options;

        const result: JiraTestWorkflowResult = {
            issueKey,
            summary: '',
            manualTestsGenerated: false,
            automationGenerated: false,
            jiraUpdated: false,
            commentAdded: false
        };

        try {
            // ── Step 1: Fetch JIRA Ticket ──────────────────────────────
            this.log(`Step 1: Fetching JIRA ticket ${issueKey}...`);
            const issue = await this.jiraService.getIssue(issueKey);
            result.summary = issue.summary;
            this.log(`  Ticket: ${issue.summary} [${issue.issueType}] - ${issue.status}`);

            // ── Step 2: Build test generation prompt from ticket ────────
            this.log('Step 2: Building test prompt from ticket details...');
            const testPrompt = this.buildTestPrompt(issue);

            // ── Step 3: Capture page structure if URL provided ──────────
            let pageContext = '';
            const url = targetUrl || this.extractUrlFromTicket(issue);
            if (url) {
                this.log(`Step 3: Capturing page structure for ${url}...`);
                try {
                    const snapshot = await this.mcpBrowserService.capturePageStructure(url);
                    if (snapshot && !snapshot.error) {
                        pageContext = this.mcpBrowserService.formatPageStructure(snapshot);
                        this.log('  Page structure captured successfully');
                    }
                } catch (err: any) {
                    this.log(`  Page capture failed (non-blocking): ${err.message}`);
                }
            } else {
                this.log('Step 3: No URL found - generating from requirements only');
            }

            // ── Step 4: Generate manual test cases ──────────────────────
            this.log('Step 4: Generating manual test cases...');
            const manualTests = await this.llmService.generateManualTests(testPrompt, url || '', pageContext);
            result.manualTestsGenerated = true;

            // Save manual tests
            const savedSpecs = await this.playwrightService.saveManualTests(manualTests, url || undefined);
            result.specFilePath = savedSpecs.mdPath;
            this.log(`  Manual tests saved: ${path.basename(savedSpecs.mdPath)}`);

            // ── Step 5: Convert to Playwright automation ────────────────
            this.log('Step 5: Generating Playwright automation...');
            let automatedCode: string;

            if (url) {
                try {
                    const { testCode } = await this.llmService.convertToAutomationWithPOM(manualTests, url);
                    automatedCode = testCode;
                } catch {
                    automatedCode = await this.llmService.convertToAutomation(manualTests, url);
                }

                // Generate BDD (non-blocking)
                try {
                    await this.llmService.generateBDDWithPOM(manualTests, url);
                } catch (bddErr: any) {
                    this.log(`  BDD generation failed (non-blocking): ${bddErr.message}`);
                }
            } else {
                automatedCode = await this.llmService.convertToAutomation(manualTests, '');
            }

            const testFilePath = await this.playwrightService.saveTest(automatedCode, url || '');
            result.testFilePath = testFilePath;
            result.automationGenerated = true;
            this.log(`  Automation saved: ${path.basename(testFilePath)}`);

            // ── Step 6: Execute tests ───────────────────────────────────
            if (autoExecute) {
                this.log('Step 6: Executing tests...');
                const execResult = await this.playwrightService.executeTestWithTask(testFilePath);
                result.executionResult = execResult;
                this.log(`  Results: ${execResult.summary.passed}/${execResult.summary.total} passed (${execResult.summary.duration})`);
            }

            // ── Step 7: Update JIRA ─────────────────────────────────────
            if (updateJira) {
                this.log('Step 7: Updating JIRA ticket...');
                await this.updateJiraWithResults(issue, result);
                result.jiraUpdated = true;
                result.commentAdded = true;
                this.log('  JIRA ticket updated with test results');
            }

        } catch (error: any) {
            result.error = error.message;
            this.log(`Workflow error: ${error.message}`);

            // Still try to update JIRA with the error
            if (options.updateJira) {
                try {
                    await this.jiraService.addComment(issueKey, this.formatErrorComment(issueKey, error.message));
                    result.commentAdded = true;
                } catch { /* ignore comment failure */ }
            }
        }

        return result;
    }

    /**
     * Generate tests from JIRA ticket (without executing)
     */
    async generateFromTicket(issueKey: string, targetUrl?: string): Promise<{
        issue: JiraIssue;
        manualTests: string;
        specFilePath: string;
    }> {
        const issue = await this.jiraService.getIssue(issueKey);
        const testPrompt = this.buildTestPrompt(issue);
        const url = targetUrl || this.extractUrlFromTicket(issue);

        let pageContext = '';
        if (url) {
            try {
                const snapshot = await this.mcpBrowserService.capturePageStructure(url);
                if (snapshot && !snapshot.error) {
                    pageContext = this.mcpBrowserService.formatPageStructure(snapshot);
                }
            } catch { /* non-blocking */ }
        }

        const manualTests = await this.llmService.generateManualTests(testPrompt, url || '', pageContext);
        const savedSpecs = await this.playwrightService.saveManualTests(manualTests, url || undefined);

        return { issue, manualTests, specFilePath: savedSpecs.mdPath };
    }

    /**
     * Build a comprehensive test generation prompt from a JIRA ticket
     */
    private buildTestPrompt(issue: JiraIssue): string {
        const parts: string[] = [];

        parts.push(`Generate comprehensive test cases for the following requirement:`);
        parts.push('');
        parts.push(`## JIRA Ticket: ${issue.key}`);
        parts.push(`**Summary:** ${issue.summary}`);
        parts.push(`**Type:** ${issue.issueType} | **Priority:** ${issue.priority}`);

        if (issue.description) {
            parts.push('');
            parts.push(`### Description`);
            parts.push(issue.description);
        }

        if (issue.acceptanceCriteria) {
            parts.push('');
            parts.push(`### Acceptance Criteria`);
            parts.push(issue.acceptanceCriteria);
        }

        if (issue.labels.length > 0) {
            parts.push('');
            parts.push(`**Labels:** ${issue.labels.join(', ')}`);
        }

        if (issue.components.length > 0) {
            parts.push('');
            parts.push(`**Components:** ${issue.components.join(', ')}`);
        }

        parts.push('');
        parts.push('Cover all positive, negative, boundary, and edge case scenarios based on the ticket requirements.');

        return parts.join('\n');
    }

    /**
     * Extract a URL from the ticket description or acceptance criteria
     */
    private extractUrlFromTicket(issue: JiraIssue): string | undefined {
        const combined = `${issue.description} ${issue.acceptanceCriteria || ''}`;
        const urlMatch = combined.match(/https?:\/\/[^\s<>"')\]]+/i);
        return urlMatch ? urlMatch[0] : undefined;
    }

    /**
     * Update JIRA ticket with test execution results
     */
    private async updateJiraWithResults(issue: JiraIssue, result: JiraTestWorkflowResult): Promise<void> {
        // Build a detailed comment
        const comment = this.formatResultComment(issue, result);
        await this.jiraService.addComment(issue.key, comment);

        // Add labels based on test status
        if (result.executionResult) {
            const status = result.executionResult.success ? 'automation-passed' : 'automation-failed';
            try {
                await this.jiraService.addLabel(issue.key, status);
                await this.jiraService.addLabel(issue.key, 'automated-test');
            } catch {
                // Labels may already exist or not be allowed, non-blocking
            }
        }

        // Try to transition the ticket based on test results
        if (result.executionResult) {
            if (result.executionResult.success) {
                // Try common "Done" / "Closed" / "Resolved" transitions
                const doneTransitions = ['Done', 'Closed', 'Resolved', 'QA Passed'];
                for (const t of doneTransitions) {
                    const transitioned = await this.jiraService.transitionIssue(issue.key, t);
                    if (transitioned) { break; }
                }
            }
            // Don't auto-transition on failure - leave for manual review
        }
    }

    /**
     * Format a detailed JIRA comment with test results
     */
    private formatResultComment(issue: JiraIssue, result: JiraTestWorkflowResult): string {
        const lines: string[] = [];
        const timestamp = new Date().toISOString().replace('T', ' ').split('.')[0];

        lines.push(`h3. 🎭 Playwright Agent - Automated Test Results`);
        lines.push(`*Execution Time:* ${timestamp}`);
        lines.push('');

        if (result.executionResult) {
            const exec = result.executionResult;
            const statusIcon = exec.success ? '(/)' : '(x)';
            const statusText = exec.success ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED';

            lines.push(`h4. ${statusIcon} ${statusText}`);
            lines.push('');
            lines.push(`|| Metric || Value ||`);
            lines.push(`| Total Tests | ${exec.summary.total} |`);
            lines.push(`| Passed | ${exec.summary.passed} |`);
            lines.push(`| Failed | ${exec.summary.failed} |`);
            lines.push(`| Skipped | ${exec.summary.skipped} |`);
            lines.push(`| Duration | ${exec.summary.duration} |`);
            lines.push('');

            // Individual test results
            if (exec.tests.length > 0) {
                lines.push(`h4. Test Details`);
                lines.push(`|| Test Name || Status || Error ||`);
                for (const test of exec.tests) {
                    const icon = test.status === 'passed' ? '(/)' : test.status === 'failed' ? '(x)' : '(-)';
                    const error = test.error ? test.error.substring(0, 200).replace(/\|/g, '\\|') : '-';
                    const testName = test.name.replace(/\|/g, '\\|');
                    lines.push(`| ${icon} ${testName} | ${test.status.toUpperCase()} | ${error} |`);
                }
                lines.push('');
            }
        } else {
            lines.push(`{info}Tests were generated but not yet executed.{info}`);
            lines.push('');
        }

        // File references
        lines.push(`h4. Generated Artifacts`);
        if (result.specFilePath) {
            lines.push(`* *Manual Test Specs:* ${path.basename(result.specFilePath)}`);
        }
        if (result.testFilePath) {
            lines.push(`* *Playwright Test File:* ${path.basename(result.testFilePath)}`);
        }
        lines.push('');

        lines.push(`{panel:title=Automation Details|borderColor=#ccc|bgColor=#f5f5f5}`);
        lines.push(`Generated by Playwright Agent (VS Code Extension)`);
        lines.push(`Model: ${this.llmService.getLastUsedModelName()}`);
        lines.push(`{panel}`);

        return lines.join('\n');
    }

    /**
     * Format an error comment for JIRA
     */
    private formatErrorComment(issueKey: string, errorMessage: string): string {
        const timestamp = new Date().toISOString().replace('T', ' ').split('.')[0];
        return [
            `h3. 🎭 Playwright Agent - Workflow Error`,
            `*Time:* ${timestamp}`,
            '',
            `{color:red}The automated test workflow encountered an error:{color}`,
            `{code}${errorMessage}{code}`,
            '',
            `Please review and retry. The agent may need additional context or the page structure may have changed.`
        ].join('\n');
    }

    /**
     * Update JIRA ticket after test healing — called when healed tests pass.
     * Posts a comment with the updated results, updates labels, and attempts
     * to transition the issue if all tests now pass.
     */
    async updateJiraAfterHealing(
        issueKey: string,
        executionResult: TestExecutionResult,
        testFilePath: string
    ): Promise<void> {
        this.log(`Updating JIRA ${issueKey} after test healing...`);

        // Build a healing-specific comment
        const timestamp = new Date().toISOString().replace('T', ' ').split('.')[0];
        const lines: string[] = [];
        const statusIcon = executionResult.success ? '(/)' : '(x)';
        const statusText = executionResult.success ? 'ALL TESTS PASSED (After Healing)' : 'SOME TESTS STILL FAILING (After Healing)';

        lines.push(`h3. 🔧 Playwright Agent - Test Healing Results`);
        lines.push(`*Execution Time:* ${timestamp}`);
        lines.push('');
        lines.push(`h4. ${statusIcon} ${statusText}`);
        lines.push('');
        lines.push(`{info}Tests were automatically healed and re-executed by the Playwright Agent.{info}`);
        lines.push('');
        lines.push(`|| Metric || Value ||`);
        lines.push(`| Total Tests | ${executionResult.summary.total} |`);
        lines.push(`| Passed | ${executionResult.summary.passed} |`);
        lines.push(`| Failed | ${executionResult.summary.failed} |`);
        lines.push(`| Skipped | ${executionResult.summary.skipped} |`);
        lines.push(`| Duration | ${executionResult.summary.duration} |`);
        lines.push('');

        if (executionResult.tests.length > 0) {
            lines.push(`h4. Test Details`);
            lines.push(`|| Test Name || Status || Error ||`);
            for (const test of executionResult.tests) {
                const icon = test.status === 'passed' ? '(/)' : test.status === 'failed' ? '(x)' : '(-)';
                const error = test.error ? test.error.substring(0, 200).replace(/\|/g, '\\|') : '-';
                const testName = test.name.replace(/\|/g, '\\|');
                lines.push(`| ${icon} ${testName} | ${test.status.toUpperCase()} | ${error} |`);
            }
            lines.push('');
        }

        lines.push(`h4. Generated Artifacts`);
        lines.push(`* *Healed Test File:* ${path.basename(testFilePath)}`);
        lines.push('');
        lines.push(`{panel:title=Healing Details|borderColor=#ccc|bgColor=#f5f5f5}`);
        lines.push(`Healed by Playwright Agent (VS Code Extension)`);
        lines.push(`Model: ${this.llmService.getLastUsedModelName()}`);
        lines.push(`{panel}`);

        const comment = lines.join('\n');
        await this.jiraService.addComment(issueKey, comment);
        this.log(`  Comment added to ${issueKey}`);

        // Update labels
        try {
            const newStatus = executionResult.success ? 'automation-passed' : 'automation-failed';
            const oldStatus = executionResult.success ? 'automation-failed' : 'automation-passed';

            // Remove old status label, add new one
            try {
                await this.jiraService.removeLabel(issueKey, oldStatus);
            } catch { /* label may not exist */ }
            await this.jiraService.addLabel(issueKey, newStatus);
            await this.jiraService.addLabel(issueKey, 'automation-healed');
            this.log(`  Labels updated on ${issueKey}`);
        } catch {
            this.log(`  Label update failed (non-blocking)`);
        }

        // Transition issue if all tests now pass
        if (executionResult.success) {
            const doneTransitions = ['Done', 'Closed', 'Resolved', 'QA Passed'];
            for (const t of doneTransitions) {
                const transitioned = await this.jiraService.transitionIssue(issueKey, t);
                if (transitioned) {
                    this.log(`  Transitioned ${issueKey} to "${t}"`);
                    break;
                }
            }
        }

        this.log(`  JIRA ${issueKey} update complete`);
    }

    private log(message: string) {
        const timestamp = new Date().toLocaleTimeString();
        this.outputChannel.appendLine(`[${timestamp}] ${message}`);
        console.log(`[JIRA Orchestrator] ${message}`);
    }

    dispose() {
        this.outputChannel.dispose();
    }
}
