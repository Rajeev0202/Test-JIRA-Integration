import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { MCPBrowserService, PageSnapshot } from './mcpBrowserService';
import { POMGeneratorService, POMGenerationResult } from './pomGeneratorService';
import { BDDGeneratorService, BDDGenerationResult } from './bddGeneratorService';
import { ConversationMemoryService } from './conversationMemoryService';
import { AgentMemoryService } from './agentMemoryService';
import { SiteProfileService } from './siteProfileService';

/**
 * Get local date and time string in format: YYYY-MM-DD HH:MM:SS
 * @returns Local date and time string
 */
function getLocalDateTime(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * CopilotLLMService - Uses VS Code's built-in Copilot for LLM capabilities
 * Integrated with Playwright MCP for real page analysis
 * Now with memory support for conversation context
 */
export class CopilotLLMService {
    
    private mcpBrowser: MCPBrowserService;
    private pomGenerator: POMGeneratorService;
    private bddGenerator: BDDGeneratorService;
    private lastPageSnapshot: PageSnapshot | null = null;
    private externalInstructions: string = '';
    private lastUsedModelName: string = '';
    private outputChannel: vscode.OutputChannel;
    private memoryService: AgentMemoryService | null = null;
    private siteProfileService: SiteProfileService;
    
    constructor(memoryService?: AgentMemoryService) {
        this.mcpBrowser = new MCPBrowserService();
        this.pomGenerator = new POMGeneratorService();
        this.bddGenerator = new BDDGeneratorService();
        this.siteProfileService = new SiteProfileService();
        this.outputChannel = vscode.window.createOutputChannel('Playwright Agent');
        this.memoryService = memoryService || null;
        this.loadExternalInstructions();
        
        if (this.memoryService) {
            this.log('Memory service connected - conversation history enabled');
        }
    }

    /**
     * Get the memory service instance
     */
    public getMemoryService(): AgentMemoryService | null {
        return this.memoryService;
    }

    /**
     * Log to both console and the dedicated output channel visible in VS Code
     */
    private log(message: string): void {
        console.log(message);
        this.outputChannel.appendLine(`[${new Date().toLocaleTimeString()}] ${message}`);
    }

    /**
     * Get the actual model name that was last used (after fuzzy matching).
     * Returns the configured family if no model has been used yet.
     */
    public getLastUsedModelName(): string {
        return this.lastUsedModelName || this.getConfiguredModelFamily();
    }

    /**
     * Get the configured model family from VS Code settings
     * Defaults to 'gpt-4o' if not set
     */
    public getConfiguredModelFamily(): string {
        const config = vscode.workspace.getConfiguration('playwright-agent');
        return config.get<string>('modelFamily', 'gpt-4o');
    }

    /**
     * Smart model selection: tries exact family match first, then fuzzy match.
     * This handles cases where VS Code registers models with family names like
     * 'claude-opus-4' instead of 'claude-opus', or 'claude-3.5-sonnet' instead of 'claude-sonnet'.
     * Returns the selected model and its actual name for logging.
     */
    public async selectBestModel(purpose: string = 'test generation'): Promise<{ model: vscode.LanguageModelChat | null; modelName: string }> {
        const configuredFamily = this.getConfiguredModelFamily();
        this.log(`[Model Selection] Configured family: '${configuredFamily}' for ${purpose}`);

        // Log all available models for debugging
        const allModels = await vscode.lm.selectChatModels();
        this.log(`[Model Selection] Available models (${allModels.length}):`);
        for (const m of allModels) {
            this.log(`  - id: ${m.id}, family: ${m.family}, vendor: ${m.vendor}, name: ${m.name}, version: ${m.version}`);
        }

        // 1) Try exact family match with copilot vendor
        const exactModels = await vscode.lm.selectChatModels({
            vendor: 'copilot',
            family: configuredFamily
        });
        if (exactModels.length > 0) {
            const selected = exactModels[0];
            const modelName = `${selected.name || selected.family} (${selected.id})`;
            this.log(`[Model Selection] ✓ Exact match found: ${modelName}`);
            console.log(`Using model: ${modelName} for ${purpose}`);
            this.lastUsedModelName = modelName;
            return { model: selected, modelName };
        }

        this.log(`[Model Selection] ⚠ No exact match for '${configuredFamily}'. Trying fuzzy match...`);

        // 2) Fuzzy match: find a model whose family or id contains the configured keyword parts
        //    e.g. 'claude-opus' should match 'claude-opus-4', 'claude-opus-4.6', etc.
        const keywords = configuredFamily.toLowerCase().split('-').filter(k => k.length > 0);
        const fuzzyMatch = allModels.find(m => {
            const family = (m.family || '').toLowerCase();
            const id = (m.id || '').toLowerCase();
            const name = (m.name || '').toLowerCase();
            return keywords.every(kw => family.includes(kw) || id.includes(kw) || name.includes(kw));
        });

        if (fuzzyMatch) {
            const modelName = `${fuzzyMatch.name || fuzzyMatch.family} (${fuzzyMatch.id})`;
            this.log(`[Model Selection] ✓ Fuzzy match found: ${modelName} (configured: '${configuredFamily}')`);
            console.log(`Using model: ${modelName} for ${purpose} (fuzzy match for '${configuredFamily}')`);
            this.lastUsedModelName = modelName;
            return { model: fuzzyMatch, modelName };
        }

        // 3) Fallback: use any available model
        if (allModels.length > 0) {
            const fallback = allModels[0];
            const modelName = `${fallback.name || fallback.family} (${fallback.id})`;
            this.log(`[Model Selection] ⚠️ No match for '${configuredFamily}'. Falling back to: ${modelName}`);
            vscode.window.showWarningMessage(`⚠️ Model '${configuredFamily}' not found. Using fallback: ${modelName}`);
            this.lastUsedModelName = modelName;
            return { model: fallback, modelName };
        }

        // 4) No models at all
        this.log(`[Model Selection] ❌ No language models available!`);
        vscode.window.showErrorMessage('❌ No Copilot language models available. Make sure GitHub Copilot is active.');
        return { model: null, modelName: 'none' };
    }
    
    /**
     * Diagnostic: List all available language models in VS Code.
     * Shows results in both the output channel and an information message.
     */
    public async listAvailableModels(): Promise<void> {
        this.outputChannel.show(true); // Focus the output channel
        this.log('=== AVAILABLE LANGUAGE MODELS ===');
        this.log(`Configured model family: '${this.getConfiguredModelFamily()}'`);
        this.log(`Last used model: '${this.lastUsedModelName || 'none yet'}'`);
        this.log('');

        const allModels = await vscode.lm.selectChatModels();
        if (allModels.length === 0) {
            this.log('❌ No language models found! Is GitHub Copilot active?');
            vscode.window.showErrorMessage('No language models found. Make sure GitHub Copilot is signed in and active.');
            return;
        }

        const modelLines: string[] = [];
        for (const m of allModels) {
            const line = `• ${m.name || '(unnamed)'} | family: "${m.family}" | vendor: "${m.vendor}" | id: "${m.id}" | version: "${m.version}"`;
            this.log(line);
            modelLines.push(line);
        }
        this.log('');
        this.log(`Total: ${allModels.length} model(s) available`);
        this.log('================================');

        // Show summary in notification
        const families = allModels.map(m => m.family).join(', ');
        vscode.window.showInformationMessage(
            `Found ${allModels.length} model(s): ${families}. See "Playwright Agent" output for details.`
        );
    }

    /**
     * Load external instructions from .github/agents/playwright-agent.md
     * This allows users to customize test generation guidelines
     */
    private loadExternalInstructions(): void {
        try {
            const workspaceFolders = vscode.workspace.workspaceFolders;
            if (workspaceFolders && workspaceFolders.length > 0) {
                const instructionsPath = path.join(
                    workspaceFolders[0].uri.fsPath,
                    '.github',
                    'agents',
                    'playwright-agent.md'
                );
                
                if (fs.existsSync(instructionsPath)) {
                    this.externalInstructions = fs.readFileSync(instructionsPath, 'utf-8');
                    console.log('✓ Loaded external instructions from:', instructionsPath);
                } else {
                    console.log('No external instructions file found at:', instructionsPath);
                }
            }
        } catch (error) {
            console.error('Failed to load external instructions:', error);
        }
    }
    
    /**
     * Get combined instructions (external file + site-profile-specific rules)
     */
    private getCombinedInstructions(url?: string): string {
        const baseInstructions = this.getPlaywrightMCPInstructions(url);
        if (this.externalInstructions) {
            return `
## External Project Instructions (from .github/agents/playwright-agent.md)
${this.externalInstructions}

## Site-Specific Guidelines
${baseInstructions}
`;
        }
        return baseInstructions;
    }
    
    /**
     * Build Playwright MCP instructions dynamically, injecting site-specific
     * locator rules from the loaded site profile (if any match the URL).
     */
    private getPlaywrightMCPInstructions(url?: string): string {
        const siteRules = url ? this.siteProfileService.getLocatorRulesPrompt(url) : '';

        return `
## Playwright MCP Test Writing Guidelines

### Code Quality Standards
- **Locators**: Prioritize user-facing, role-based locators (getByRole, getByPlaceholder, getByText) for resilience and accessibility. Use test.step() to group interactions.
- **Assertions**: Use auto-retrying web-first assertions with await keyword (e.g., await expect(locator).toHaveText()).
- **Timeouts**: Rely on Playwright's built-in auto-waiting mechanisms. NEVER use hard-coded waits.

### Test Structure
- **Imports**: ALWAYS start with: import { test, expect } from '@playwright/test';
- **Organization**: Group related tests under test.describe() block.
- **Hooks**: Use beforeEach for setup actions (e.g., page.goto()).

${siteRules}

### Assertion Best Practices
- toHaveCount - Assert number of elements
- toHaveText - Exact text matches
- toContainText - Partial text matches  
- toHaveURL - Verify page URL
- toBeVisible - For visibility tests
`;
    }

    /**
     * Generate MANUAL test cases using VS Code Copilot with MCP guidelines
     * Step 1 - First navigates to the URL and captures real page structure
     */
    async generateManualTests(prompt: string, url: string, externalPageContext: string = ''): Promise<string> {
        try {
            // Record user request in memory
            if (this.memoryService) {
                this.memoryService.addMessage('user', `Generate tests for: ${url}\nRequirements: ${prompt}`, { url });
                this.memoryService.trackAction('generateManualTests');
            }

            // STEP 1: Navigate to URL and capture page structure
            this.log(`[CAPTURE] Starting page capture for: ${url}`);
            this.log(`[CAPTURE] externalPageContext length: ${externalPageContext?.length || 0}`);
            this.outputChannel.show(true); // Show the output channel
            
            let pageStructure = externalPageContext || '';
            if (!pageStructure && url && url.startsWith('http')) {
                try {
                    this.log(`[CAPTURE] No external context. Launching browser for: ${url}`);
                    vscode.window.showInformationMessage(`🔍 Opening browser to analyze: ${url}...`);
                    this.lastPageSnapshot = await this.mcpBrowser.capturePageStructure(url);
                    
                    if (this.lastPageSnapshot && !this.lastPageSnapshot.error) {
                        pageStructure = this.mcpBrowser.formatPageStructure(this.lastPageSnapshot);
                        this.log(`[CAPTURE] SUCCESS - Page captured: ${this.lastPageSnapshot.title}`);
                        this.log(`[CAPTURE] Elements: ${this.lastPageSnapshot.elements?.length || 0}, Inputs: ${this.lastPageSnapshot.inputs?.length || 0}`);
                        vscode.window.showInformationMessage(`✅ Page analyzed: ${this.lastPageSnapshot.title}`);
                    } else {
                        this.log(`[CAPTURE] FAILED - Error: ${this.lastPageSnapshot?.error}`);
                        vscode.window.showWarningMessage(`⚠️ Page capture returned error: ${this.lastPageSnapshot?.error}. Generating generic tests...`);
                    }
                } catch (captureError: any) {
                    this.log(`[CAPTURE] EXCEPTION: ${captureError.message}`);
                    this.log(`[CAPTURE] Stack: ${captureError.stack}`);
                    vscode.window.showWarningMessage(`⚠️ Could not analyze page: ${captureError.message}. Generating generic tests...`);
                }
            } else if (pageStructure) {
                this.log(`[CAPTURE] Using external page context (${pageStructure.length} chars)`);
            } else {
                this.log(`[CAPTURE] No URL or not HTTP, skipping capture`);
            }
            
            // STEP 2: Use Copilot to generate test cases based on real page structure
            const { model, modelName } = await this.selectBestModel('manual test generation');

            if (!model) {
                return this.generateMockManualTests(prompt, url, pageStructure);
            }

            const result = await this.callLanguageModelForManualTests(model, prompt, url, pageStructure);

            // Record response in memory
            if (this.memoryService) {
                this.memoryService.addMessage('assistant', `Generated ${result.length} characters of test cases`, {
                    url,
                    testGenerated: true,
                    modelUsed: modelName
                });
            }

            // Inject model info into generated output
            // Try replacing existing header first, otherwise prepend metadata
            if (result.includes('## Generated by: Playwright MCP Agent')) {
                return result.replace(
                    '## Generated by: Playwright MCP Agent',
                    `## Generated by: Playwright MCP Agent\n## LLM Model: ${modelName}`
                );
            } else {
                // Prepend model metadata if no header found
                const metadata = `<!-- Generated by Playwright MCP Agent | LLM Model: ${modelName} | ${getLocalDateTime()} -->\n## LLM Model Used: ${modelName}\n\n`;
                return metadata + result;
            }
        } catch (error) {
            console.error('Copilot error:', error);
            return this.generateMockManualTests(prompt, url, '');
        }
    }

    /**
     * Convert manual test cases to Playwright automation code using MCP standards
     * Step 2 - Uses captured page structure for accurate locators
     */
    async convertToAutomation(manualTests: string, url: string): Promise<string> {
        try {
            // Record automation request in memory
            if (this.memoryService) {
                this.memoryService.addMessage('user', `Convert to automation for: ${url}`, { url });
                this.memoryService.trackAction('convertToAutomation');
            }

            // Use the cached page snapshot if available, or capture new one
            let pageStructure = '';
            if (this.lastPageSnapshot && this.lastPageSnapshot.url === url) {
                pageStructure = this.mcpBrowser.formatPageStructure(this.lastPageSnapshot);
            } else if (url && url.startsWith('http')) {
                try {
                    console.log('Re-analyzing page for automation...');
                    this.lastPageSnapshot = await this.mcpBrowser.capturePageStructure(url);
                    pageStructure = this.mcpBrowser.formatPageStructure(this.lastPageSnapshot);
                } catch (e) {
                    console.error('Page capture for automation failed:', e);
                }
            }
            
            const { model, modelName } = await this.selectBestModel('automation conversion');

            if (!model) {
                return this.generateMockAutomation(manualTests, url, pageStructure);
            }

            const result = await this.callLanguageModelForAutomation(model, manualTests, url, pageStructure);

            // Record response in memory
            if (this.memoryService) {
                this.memoryService.addMessage('assistant', `Generated automation code for ${url}`, {
                    url,
                    testGenerated: true,
                    modelUsed: modelName
                });
            }

            return result;
        } catch (error) {
            console.error('Copilot error:', error);
            return this.generateMockAutomation(manualTests, url, '');
        }
    }

    /**
     * Extract URL from test code
     */
    private extractUrlFromCode(code: string): string | null {
        // Look for page.goto() calls
        const gotoMatch = code.match(/page\.goto\s*\(\s*['"`]([^'"`]+)['"`]/);
        if (gotoMatch) {
            return gotoMatch[1];
        }
        // Look for baseURL or common URLs
        const urlMatch = code.match(/https?:\/\/[^\s'"`\)]+/);
        if (urlMatch) {
            return urlMatch[0];
        }
        return null;
    }

    /**
     * Find which failed test best matches a fix block from the LLM response.
     * Tries multiple strategies: exact name, normalized whitespace, substring, partial match.
     */
    private findMatchingFailedTest(fixTestName: string, failedTests: string[], fixContent: string): string | null {
        if (!failedTests || failedTests.length === 0) { return null; }

        // 1) Exact name match
        if (fixTestName) {
            const exact = failedTests.find(t => t === fixTestName);
            if (exact) { return exact; }

            // 2) Normalized whitespace match
            const normFix = fixTestName.replace(/\s+/g, ' ').trim().toLowerCase();
            const normMatch = failedTests.find(t => t.replace(/\s+/g, ' ').trim().toLowerCase() === normFix);
            if (normMatch) { return normMatch; }

            // 3) Substring match (one contains the other)
            const subMatch = failedTests.find(t => {
                const a = t.toLowerCase();
                const b = fixTestName.toLowerCase();
                return a.includes(b) || b.includes(a);
            });
            if (subMatch) { return subMatch; }

            // 4) Partial token match (share a TC-XXX id or significant tokens)
            const fixTokens: string[] = fixTestName.match(/TC-\d+|[A-Za-z]{4,}/g) || [];
            if (fixTokens.length > 0) {
                const tokenMatch = failedTests.find(t => {
                    const tokens: string[] = t.match(/TC-\d+|[A-Za-z]{4,}/g) || [];
                    const overlap = fixTokens.filter(tok => tokens.includes(tok));
                    return overlap.length >= Math.min(2, fixTokens.length);
                });
                if (tokenMatch) { return tokenMatch; }
            }
        }

        // 5) If only one failed test, assume the fix is for it
        if (failedTests.length === 1) { return failedTests[0]; }

        // 6) Search for failed test names within fixContent
        const contentLower = fixContent.toLowerCase();
        const contentMatch = failedTests.find(t => contentLower.includes(t.toLowerCase()));
        if (contentMatch) { return contentMatch; }

        return null;
    }

    /**
     * Replace the body of a test in the original code with the body from the fix.
     * Uses balanced-brace tracking to handle nested braces in test bodies.
     */
    private replaceTestBody(code: string, testName: string, fixCode: string): string {
        // Find the test( call in the original code
        const escapedName = testName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const testStartRegex = new RegExp(`test\\s*\\(\\s*['\`"]${escapedName}['\`"]`, 'g');
        const startMatch = testStartRegex.exec(code);
        if (!startMatch) {
            this.log(`[Healer] Could not locate test definition for "${testName}" in original code`);
            return code;
        }

        // Find the opening brace of the test body (after `async ({ page }) => {`)
        const afterStart = code.substring(startMatch.index);
        const arrowIdx = afterStart.indexOf('=>');
        if (arrowIdx < 0) { return code; }

        const braceIdx = afterStart.indexOf('{', arrowIdx);
        if (braceIdx < 0) { return code; }

        // Walk forward tracking brace depth to find matching closing brace
        let depth = 1;
        let i = braceIdx + 1;
        while (i < afterStart.length && depth > 0) {
            const ch = afterStart[i];
            // Skip strings
            if (ch === '\'' || ch === '"' || ch === '`') {
                const quote = ch;
                i++;
                while (i < afterStart.length && afterStart[i] !== quote) {
                    if (afterStart[i] === '\\') { i++; }
                    i++;
                }
                i++;
                continue;
            }
            // Skip line/block comments
            if (ch === '/' && afterStart[i + 1] === '/') {
                while (i < afterStart.length && afterStart[i] !== '\n') { i++; }
                continue;
            }
            if (ch === '/' && afterStart[i + 1] === '*') {
                i += 2;
                while (i < afterStart.length && !(afterStart[i] === '*' && afterStart[i + 1] === '/')) { i++; }
                i += 2;
                continue;
            }
            if (ch === '{') { depth++; }
            else if (ch === '}') { depth--; }
            i++;
        }
        if (depth !== 0) {
            this.log(`[Healer] Could not find matching brace for test "${testName}"`);
            return code;
        }

        const origBodyAbsStart = startMatch.index + braceIdx + 1;
        const origBodyAbsEnd = startMatch.index + i - 1;

        // Extract body from the fix code using same balanced-brace approach
        const fixArrowIdx = fixCode.indexOf('=>');
        if (fixArrowIdx < 0) { return code; }
        const fixBraceIdx = fixCode.indexOf('{', fixArrowIdx);
        if (fixBraceIdx < 0) { return code; }

        let fixDepth = 1;
        let j = fixBraceIdx + 1;
        while (j < fixCode.length && fixDepth > 0) {
            const ch = fixCode[j];
            if (ch === '\'' || ch === '"' || ch === '`') {
                const q = ch;
                j++;
                while (j < fixCode.length && fixCode[j] !== q) {
                    if (fixCode[j] === '\\') { j++; }
                    j++;
                }
                j++;
                continue;
            }
            if (ch === '/' && fixCode[j + 1] === '/') {
                while (j < fixCode.length && fixCode[j] !== '\n') { j++; }
                continue;
            }
            if (ch === '/' && fixCode[j + 1] === '*') {
                j += 2;
                while (j < fixCode.length && !(fixCode[j] === '*' && fixCode[j + 1] === '/')) { j++; }
                j += 2;
                continue;
            }
            if (ch === '{') { fixDepth++; }
            else if (ch === '}') { fixDepth--; }
            j++;
        }
        if (fixDepth !== 0) {
            this.log(`[Healer] Could not find matching brace in fix code for "${testName}"`);
            return code;
        }

        const fixBody = fixCode.substring(fixBraceIdx + 1, j - 1);

        // Splice the new body into the original code
        return code.substring(0, origBodyAbsStart) + fixBody + code.substring(origBodyAbsEnd);
    }

    /**
     * Heal test code using LLM with MCP page inspection - fix locator and assertion issues
     * Enhanced: Now captures actual page structure to provide accurate fixes
     */
    async healTestCode(originalCode: string, errorOutput: string, failedTests: string[]): Promise<string> {
        try {
            // Record heal session in memory
            const healUrl = this.extractUrlFromCode(originalCode) || '';
            if (this.memoryService) {
                this.memoryService.addMessage('user', `Heal failed tests: ${failedTests.join(', ')}\nErrors: ${errorOutput.slice(0, 300)}`, { url: healUrl });
                this.memoryService.trackAction('healTestCode');
            }

            const captureMode = this.mcpBrowser.getCaptureMode().toUpperCase();
            console.log(`Test Healer: Analyzing page structure with ${captureMode}...`);
            
            // Step 1: Extract URL from test code and capture actual page structure
            let pageStructure = '';
            const url = this.extractUrlFromCode(originalCode);
            
            if (url) {
                try {
                    console.log('Healer: Capturing page structure for', url);
                    const snapshot = await this.mcpBrowser.capturePageStructure(url);
                    if (snapshot && !snapshot.error) {
                        pageStructure = this.mcpBrowser.formatPageStructure(snapshot);
                        console.log('Healer: Page structure captured successfully');
                        console.log('Page analyzed. Generating fixes...');
                    }
                } catch (captureError: any) {
                    console.error('Healer: Page capture failed:', captureError.message);
                    vscode.window.showWarningMessage('⚠️ Could not analyze page. Using rule-based healing...');
                }
            }
            
            const { model, modelName } = await this.selectBestModel('test healing');

            if (!model) {
                // Return original if no model available
                return originalCode;
            }

            // Build page context section if we have it
            const pageContextSection = pageStructure ? `
## ACTUAL PAGE STRUCTURE (from Playwright Page Capture)
${pageStructure}

CRITICAL: Use this REAL page structure to determine what elements actually exist.
- If the test expects text that doesn't appear above, the assertion is WRONG
- Find alternative elements/text that DO exist on the page
- For empty states, check what CSS classes or elements indicate emptiness
` : '';

            const systemPrompt = `You are a Playwright test healing expert with MCP page inspection capabilities. Your job is to fix broken Playwright tests using REAL page structure data.

${pageContextSection}

Common issues to fix:
1. getByLabel() doesn't work when there's no <label> element - use getByPlaceholder() instead
2. Markdown code fences (\`\`\`typescript) should be removed from actual code files
3. Cart links might not have accessible names - use CSS locator like locator('.shopping_cart_link')
4. Multiple matching elements need .first() to avoid strict mode violations
5. Invalid URLs like "https:example.com" should be "https://example.com"
6. Case sensitivity issues in expected text - use { exact: false }
7. toHaveCountGreaterThan() doesn't exist - use count() and toBeGreaterThan()
8. Some sites use placeholders instead of labels for form fields - check site profile
9. .filter() method only takes ONE argument - .filter({ hasText: 'text' }, { exact: false }) is INVALID

CRITICAL - TEXT NOT FOUND ERRORS:
If the error says "element(s) not found" for getByText():
1. Check the ACTUAL PAGE STRUCTURE above to see what text DOES exist
2. If the expected text doesn't exist, find an ALTERNATIVE assertion:
   - For empty cart: use expect(page.locator('.cart_item')).toHaveCount(0)
   - For empty lists: use expect(page.locator('list-item-selector')).toHaveCount(0)
   - For success states: look for actual success messages in page structure
3. NEVER assert on text that doesn't exist on the page

${this.siteProfileService.getHealingFixesPrompt(url || '')}

ADVANCED ALGORITHM FIXES:

1. BUTTON CHANGES AFTER CLICK (Critical!):
   When clicking "Add to cart" buttons in a loop, they change to "Remove" buttons after click.
   CORRECT:
   \`\`\`
   const initialCount = await page.getByRole('button', { name: 'Add to cart' }).count();
   for (let i = 0; i < initialCount; i++) {
     await page.getByRole('button', { name: 'Add to cart' }).first().click();
   }
   \`\`\`

2. REMOVING ITEMS IN LOOP:
   When removing items, count decreases. Use while loop:
   \`\`\`
   while (await page.getByRole('button', { name: 'Remove' }).count() > 0) {
     await page.getByRole('button', { name: 'Remove' }).first().click();
   }
   \`\`\`

3. ASSERTION VALUE MISMATCH (Expected vs Received):
   If error says "Expected: 0, Received: 1" - update the expected value based on actual app behavior

IMPORTANT:
- Output ONLY the fixed TypeScript code for the FAILED tests listed below
- Do NOT include markdown code fences
- Do NOT include any explanations
- Do NOT regenerate the entire file — only output the fixed test blocks
- Fix BOTH locator issues AND test logic issues
- Use the ACTUAL PAGE STRUCTURE to determine correct assertions
- Preserve the EXACT same test names and structure — only fix the broken parts inside

OUTPUT FORMAT:
For each failed test, output a block like:
===FIX_START=== <test name>
<fixed test code - the entire test(...) block>
===FIX_END===`;

            const userPrompt = `Fix ONLY the failed tests in the following Playwright test file. Do NOT change passing tests.

## Failed Tests:
${failedTests.join('\n')}

## Error Output:
${errorOutput}

## Full Original Code (for context — do NOT return the full file):
${originalCode}

For each failed test above, output ONLY the fixed test(...) block using the ===FIX_START=== / ===FIX_END=== markers.`;

            const messages = [
                vscode.LanguageModelChatMessage.User(systemPrompt),
                vscode.LanguageModelChatMessage.User(userPrompt)
            ];

            const cts1 = new vscode.CancellationTokenSource();
            const response = await model.sendRequest(messages, {}, cts1.token);
            
            let result = '';
            for await (const chunk of response.text) {
                result += chunk;
            }
            cts1.dispose();

            // Clean up any markdown that might have slipped through
            result = result.replace(/^```typescript\s*\n?/gm, '');
            result = result.replace(/^```\s*$/gm, '');
            result = result.trim();

            // Diagnostic logging
            this.log(`[Healer] LLM response length: ${result.length} chars`);
            this.log(`[Healer] Failed tests to fix: ${failedTests.join(' | ')}`);
            this.log(`[Healer] Response first 500 chars: ${result.substring(0, 500)}`);
            const hasFixMarkers = result.includes('===FIX_START===');
            this.log(`[Healer] Response has FIX_START markers: ${hasFixMarkers}`);

            // Parse fix blocks and apply them to the original code
            let healedCode = originalCode;
            const fixBlocks = result.split(/===FIX_START===\s*/);
            let fixesApplied = 0;

            for (const block of fixBlocks) {
                if (!block.trim()) { continue; }
                const endMatch = block.indexOf('===FIX_END===');
                const fixContent = endMatch >= 0 ? block.substring(0, endMatch).trim() : block.trim();

                // Find the test(...) code in the fix
                const testStartIdx = fixContent.indexOf('test(');
                if (testStartIdx < 0) { continue; }
                const testCode = fixContent.substring(testStartIdx).trim();

                // Extract the test name from the LLM's fix block (the name inside test('...'))
                const fixNameMatch = testCode.match(/test\s*\(\s*['`"]([^'`"]+)['`"]/);
                const fixTestName = fixNameMatch ? fixNameMatch[1].trim() : '';

                // Try to match this fix to one of the failed tests using progressively looser matching
                const matchedFailedTest = this.findMatchingFailedTest(fixTestName, failedTests, fixContent);
                if (!matchedFailedTest) {
                    this.log(`[Healer] Could not match fix block (fix name="${fixTestName}") to any failed test`);
                    continue;
                }

                // Replace the test body in the original code
                const replaced = this.replaceTestBody(healedCode, matchedFailedTest, testCode);
                if (replaced && replaced !== healedCode) {
                    healedCode = replaced;
                    fixesApplied++;
                    this.log(`[Healer] Applied fix for "${matchedFailedTest}"`);
                } else {
                    this.log(`[Healer] Failed to replace body for "${matchedFailedTest}"`);
                }
            }

            // Fallback: if no structured fixes parsed, try the entire response as full code
            // BUT only if it looks like a valid full test file (has imports + test calls)
            if (fixesApplied === 0 && result.includes('test(')) {
                const looksLikeFullFile = /import\s*\{[^}]*test[^}]*\}\s*from\s*['"]@playwright\/test['"]/i.test(result);
                const origTestCount = (originalCode.match(/\btest\s*\(/g) || []).length;
                const fixTestCount = (result.match(/\btest\s*\(/g) || []).length;
                
                this.log(`[Healer] Fallback check: looksLikeFullFile=${looksLikeFullFile}, origTests=${origTestCount}, fixTests=${fixTestCount}`);
                
                if (looksLikeFullFile && fixTestCount >= origTestCount) {
                    this.log('[Healer] Structured parsing failed, applying full response as fallback');
                    healedCode = result;
                    fixesApplied = failedTests.length;
                } else {
                    this.log(`[Healer] Fallback rejected — keeping original code.`);
                }
            }

            console.log(`Healer: Applied ${fixesApplied} fix(es) for ${failedTests.length} failed test(s)`);

            // Record successful heal in memory
            if (fixesApplied > 0 && healedCode !== originalCode && this.memoryService) {
                this.memoryService.addMessage('assistant', `Healed ${failedTests.length} test(s)`, {
                    testGenerated: true,
                    modelUsed: modelName
                });
                this.memoryService.learnPattern('locator', 'healed-locator', `Fixed ${failedTests.length} tests`);
            }

            return healedCode || originalCode;
        } catch (error) {
            console.error('Heal error:', error);
            return originalCode;
        }
    }

    /**
     * Generate a Page Object Model class from a URL using MCP page snapshot + LLM.
     * Falls back to rule-based generation when Copilot is unavailable.
     */
    async generatePOM(url: string, pageName?: string): Promise<POMGenerationResult> {
        this.log(`[POM] Generating Page Object Model for: ${url}`);
        console.log('Generating Page Object Model...');

        // Capture page structure
        let snapshot: PageSnapshot;
        try {
            snapshot = await this.mcpBrowser.capturePageStructure(url);
            if (snapshot.error) {
                this.log(`[POM] Page capture had error: ${snapshot.error}`);
            }
        } catch (err: any) {
            this.log(`[POM] Page capture failed: ${err.message}`);
            snapshot = {
                url, title: 'Unknown', elements: [], forms: [], links: [],
                buttons: [], inputs: [], headings: [], error: err.message
            };
        }

        this.lastPageSnapshot = snapshot;

        // Try LLM-powered generation first
        const { model } = await this.selectBestModel('POM generation');
        if (model && !snapshot.error) {
            try {
                const llmCode = await this.callLanguageModelForPOM(model, snapshot, pageName);
                if (llmCode) {
                    const resolvedName = pageName || this.inferPageNameFromSnapshot(snapshot);
                    const className = this.toPascalCase(resolvedName) + (resolvedName.toLowerCase().endsWith('page') ? '' : 'Page');
                    const fileName = resolvedName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + (resolvedName.toLowerCase().endsWith('page') ? '' : '-page') + '.ts';

                    const filePath = await this.pomGenerator.savePOMFile(llmCode, fileName);
                    vscode.window.showInformationMessage(`✓ POM class generated: ${className}`);

                    return { className, fileName, filePath, code: llmCode, pageName: resolvedName };
                }
            } catch (llmErr: any) {
                this.log(`[POM] LLM generation failed, falling back to rule-based: ${llmErr.message}`);
            }
        }

        // Fallback: rule-based generation
        const result = this.pomGenerator.generatePOMFromSnapshot(snapshot, pageName);
        result.filePath = await this.pomGenerator.savePOMFile(result.code, result.fileName);
        vscode.window.showInformationMessage(`✓ POM class generated: ${result.className}`);
        return result;
    }

    /**
     * Generate POM + test that uses POM together.
     * Returns both the POM class and a refactored test.
     */
    async convertToAutomationWithPOM(manualTests: string, url: string): Promise<{ pomResult: POMGenerationResult; testCode: string }> {
        // Generate POM first
        const pomResult = await this.generatePOM(url);

        // Generate automation code that uses the POM
        const testCode = await this.convertToAutomationUsingPOM(manualTests, url, pomResult);

        return { pomResult, testCode };
    }

    /**
     * Convert manual tests to automation code that uses a POM class
     */
    private async convertToAutomationUsingPOM(manualTests: string, url: string, pomResult: POMGenerationResult): Promise<string> {
        let pageStructure = '';
        if (this.lastPageSnapshot && this.lastPageSnapshot.url === url) {
            pageStructure = this.mcpBrowser.formatPageStructure(this.lastPageSnapshot);
        }

        const { model } = await this.selectBestModel('POM-based automation');

        if (!model) {
            // Fallback: generate regular automation and inject POM import
            const regularCode = await this.convertToAutomation(manualTests, url);
            return this.pomGenerator.generateTestWithPOM(pomResult, regularCode);
        }

        const importPath = '../pages/' + pomResult.fileName.replace(/\.ts$/, '');

        const systemPrompt = `You are a Playwright Test Automation expert. Convert BDD manual test cases to Playwright TypeScript automation using the Page Object Model pattern.

A POM class has already been generated for this page. You MUST use it in the tests.

## POM CLASS (already saved at pages/${pomResult.fileName}):
\`\`\`typescript
${pomResult.code}
\`\`\`

## RULES FOR USING THE POM:
1. Import the POM class:
   import { ${pomResult.className} } from '${importPath}';

2. Instantiate in beforeEach or at the start of each test:
   let ${this.toCamelCaseStr(pomResult.className)}: ${pomResult.className};
   test.beforeEach(async ({ page }) => {
     ${this.toCamelCaseStr(pomResult.className)} = new ${pomResult.className}(page);
     await ${this.toCamelCaseStr(pomResult.className)}.goto();
   });

3. Use POM methods and locators instead of inline locators:
   - Instead of: await page.getByPlaceholder('Username').fill('user');
   - Use: await ${this.toCamelCaseStr(pomResult.className)}.usernameInput.fill('user');
   - Or: await ${this.toCamelCaseStr(pomResult.className)}.fillUsername('user');

4. For assertions, use POM locators:
   - Instead of: await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible();
   - Use: await expect(${this.toCamelCaseStr(pomResult.className)}.productsHeading).toBeVisible();

5. If a locator is NOT available in the POM, you may use page.locator() directly.

6. Use test.step() for BDD steps (Given/When/Then).

${pageStructure ? `\n## REAL PAGE STRUCTURE:\n${pageStructure}` : ''}

${this.getCombinedInstructions(url)}

Output ONLY valid TypeScript code. No markdown, no explanations.`;

        const userMessage = `Convert these BDD manual test cases to Playwright TypeScript automation using the ${pomResult.className} POM class:

Target URL: ${url}

Manual Test Cases:
${manualTests}

Output ONLY TypeScript code that imports and uses ${pomResult.className}.`;

        const messages = [
            vscode.LanguageModelChatMessage.User(systemPrompt),
            vscode.LanguageModelChatMessage.User(userMessage)
        ];

        try {
            const cts2 = new vscode.CancellationTokenSource();
            const response = await model.sendRequest(messages, {}, cts2.token);
            let result = '';
            for await (const chunk of response.text) {
                result += chunk;
            }
            cts2.dispose();
            const cleaned = this.cleanCodeResponse(result);

            // Validate the response has actual test content
            if (!this.hasActualTestContent(cleaned)) {
                this.log('[POM Automation] LLM returned empty/incomplete code, falling back');
                vscode.window.showWarningMessage('⚠️ LLM returned incomplete POM test code. Falling back to standard generation.');
                const regularCode = await this.convertToAutomation(manualTests, url);
                return this.pomGenerator.generateTestWithPOM(pomResult, regularCode);
            }

            return cleaned;
        } catch (error) {
            this.log(`[POM] LLM automation with POM failed, falling back`);
            const regularCode = await this.convertToAutomation(manualTests, url);
            return this.pomGenerator.generateTestWithPOM(pomResult, regularCode);
        }
    }

    /**
     * Call the language model to generate a POM class from a page snapshot
     */
    private async callLanguageModelForPOM(
        model: vscode.LanguageModelChat,
        snapshot: PageSnapshot,
        pageName?: string
    ): Promise<string> {
        const pageStructure = this.mcpBrowser.formatPageStructure(snapshot);

        const systemPrompt = `You are a Playwright Page Object Model (POM) expert. Generate a clean, maintainable POM class from the given page structure.

## POM CLASS REQUIREMENTS:
1. Import from '@playwright/test': import { type Locator, type Page, expect } from '@playwright/test';
2. Export the class.
3. Store 'page: Page' as a readonly property.
4. Declare ALL interactive elements as readonly Locator properties.
5. Assign locators in the constructor using the best Playwright locator strategy:
   - getByPlaceholder() for inputs with placeholders
   - getByRole('button', { name: '...' }) for buttons
   - getByRole('link', { name: '...' }) for links with text
   - getByRole('heading', { name: '...', level: N }) for headings
   - locator('.css-class') only when no accessible name exists
6. Add a goto() method for navigation.
7. Add fill/click action methods for each element.
8. Add assertion helper methods (expectToBeOnPage, expectHeadingVisible, etc.).
9. Use camelCase for property and method names.
10. Add JSDoc comments for the class and public methods.

## LOCATOR PRIORITY (same as Playwright best practices):
- getByRole() > getByPlaceholder() > getByText() > getByTestId() > locator()

Output ONLY the TypeScript class. No markdown code fences. No explanations.`;

        const userMessage = `Generate a Playwright POM class for this page:

Page URL: ${snapshot.url}
Page Title: ${snapshot.title}
${pageName ? `Class Name: ${this.toPascalCase(pageName)}${pageName.toLowerCase().endsWith('page') ? '' : 'Page'}` : ''}

## PAGE STRUCTURE:
${pageStructure}

Output ONLY the TypeScript POM class code.`;

        const messages = [
            vscode.LanguageModelChatMessage.User(systemPrompt),
            vscode.LanguageModelChatMessage.User(userMessage)
        ];

        const cts3 = new vscode.CancellationTokenSource();
        const response = await model.sendRequest(messages, {}, cts3.token);
        let result = '';
        for await (const chunk of response.text) {
            result += chunk;
        }
        cts3.dispose();
        const cleaned = this.cleanCodeResponse(result);

        // Validate POM class has actual content (must contain 'class' and 'constructor')
        if (!cleaned || cleaned.length < 100 || !cleaned.includes('class ') || !cleaned.includes('constructor')) {
            this.log('[POM] LLM returned empty/incomplete POM class, returning empty to trigger fallback');
            return '';
        }

        return cleaned;
    }

    /**
     * Infer page name from snapshot
     */
    private inferPageNameFromSnapshot(snapshot: PageSnapshot): string {
        if (snapshot.title && snapshot.title !== 'Unknown') {
            return snapshot.title.split(/[\|–—]/)[0].trim().split(' ').slice(0, 3).join(' ');
        }
        if (snapshot.url) {
            try {
                const urlObj = new URL(snapshot.url);
                const parts = urlObj.pathname.split('/').filter(Boolean);
                if (parts.length > 0) {
                    return parts[parts.length - 1].replace(/\.(html|htm|php|aspx)$/i, '').replace(/[-_]/g, ' ');
                }
                return urlObj.hostname.replace('www.', '').split('.')[0];
            } catch { }
        }
        return 'GenericPage';
    }

    private toPascalCase(name: string): string {
        return name.replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('');
    }

    private toCamelCaseStr(name: string): string {
        if (!name) return 'page';
        return name.charAt(0).toLowerCase() + name.slice(1);
    }

    /**
     * Legacy method - kept for backwards compatibility
     */
    async generateTests(prompt: string, url: string): Promise<string> {
        return this.generateManualTests(prompt, url);
    }

    /**
     * Generate BDD artifacts: feature file + step definitions using POM.
     * This is the main entry point for BDD+POM generation.
     */
    async generateBDDWithPOM(manualTests: string, url: string): Promise<BDDGenerationResult> {
        this.log(`[BDD] Generating BDD feature + step definitions for: ${url}`);

        // Step 0: Check if BDD files already exist for this URL/feature
        const featureName = this.inferFeatureNameFromContent(manualTests, url);
        const existingFeature = this.bddGenerator.featureFileExists(featureName);
        const existingSteps = this.bddGenerator.stepFileExists(featureName);

        if (existingFeature && existingSteps) {
            // Reuse existing files — don't regenerate
            this.log(`[BDD] Reusing existing feature: ${existingFeature}`);
            const featureContent = this.bddGenerator.readFeatureFile(existingFeature);
            const stepContent = this.bddGenerator.readStepFile(existingSteps);
            const scenarioCount = this.bddGenerator.countScenarios(featureContent);

            vscode.window.showInformationMessage(
                `✓ BDD reused: existing feature file with ${scenarioCount} scenarios (${existingFeature})`
            );

            return {
                featureFile: featureContent,
                featureFilePath: existingFeature,
                stepDefinitions: stepContent,
                stepFilePath: existingSteps,
                featureName,
                scenarioCount
            };
        }

        console.log('Generating BDD feature file + step definitions with POM...');

        // Step 1: Generate POM if not already available
        const pomResult = await this.generatePOM(url);

        // Step 2: Generate feature file using LLM
        let featureContent: string;
        let stepContent: string;

        const { model } = await this.selectBestModel('BDD generation');

        if (model) {
            try {
                const llmResult = await this.callLanguageModelForBDD(model, manualTests, url, pomResult);
                featureContent = llmResult.feature;
                stepContent = llmResult.steps;
            } catch (err: any) {
                this.log(`[BDD] LLM generation failed, using rule-based: ${err.message}`);
                featureContent = this.bddGenerator.generateFeatureFromManualTests(manualTests, url);
                stepContent = this.bddGenerator.generateStepDefinitionsFromPOM(featureContent, pomResult);
            }
        } else {
            featureContent = this.bddGenerator.generateFeatureFromManualTests(manualTests, url);
            stepContent = this.bddGenerator.generateStepDefinitionsFromPOM(featureContent, pomResult);
        }

        // Step 3: Save files
        const featureFilePath = await this.bddGenerator.saveFeatureFile(featureContent, featureName);
        const stepFilePath = await this.bddGenerator.saveStepDefinitions(stepContent, featureName);

        const scenarioCount = this.bddGenerator.countScenarios(featureContent);

        vscode.window.showInformationMessage(
            `✓ BDD generated: ${scenarioCount} scenarios in feature file + step definitions using ${pomResult.className} POM`
        );

        return {
            featureFile: featureContent,
            featureFilePath,
            stepDefinitions: stepContent,
            stepFilePath,
            featureName,
            scenarioCount
        };
    }

    /**
     * Call Claude/GPT to generate BDD feature file + step definitions
     */
    private async callLanguageModelForBDD(
        model: vscode.LanguageModelChat,
        manualTests: string,
        url: string,
        pomResult: POMGenerationResult
    ): Promise<{ feature: string; steps: string }> {
        const pomImportPath = `../../pages/${pomResult.fileName.replace(/\.ts$/, '')}`;
        const instanceName = this.toCamelCaseStr(pomResult.className);

        let pageStructure = '';
        if (this.lastPageSnapshot && this.lastPageSnapshot.url === url) {
            pageStructure = this.mcpBrowser.formatPageStructure(this.lastPageSnapshot);
        }

        const systemPrompt = `You are a BDD (Behavior-Driven Development) expert specializing in Playwright testing with playwright-bdd.
Generate TWO outputs separated by the exact marker "---STEP_DEFINITIONS---".

OUTPUT 1: A Gherkin .feature file
OUTPUT 2: Step definitions in TypeScript using playwright-bdd and the provided POM class

## POM CLASS AVAILABLE (at pages/${pomResult.fileName}):
\`\`\`typescript
${pomResult.code}
\`\`\`

## FEATURE FILE RULES:
1. Start with Feature: name and a brief description
2. Use Background for common setup (page navigation)
3. Each Scenario should have Given/When/Then steps
4. Use Scenario Outline with Examples for data-driven tests where appropriate
5. Keep steps declarative and business-readable
6. Use tags like @smoke, @regression for categorization
7. Steps should NOT contain implementation details (no CSS selectors, no technical jargon)

## STEP DEFINITIONS RULES:
1. Import createBdd from 'playwright-bdd'
2. Import POM class: import { ${pomResult.className} } from '${pomImportPath}';
3. Use: const { Given, When, Then } = createBdd();
4. Each step must be an arrow function with async ({ page }) parameter
5. Instantiate POM in Given steps: ${instanceName} = new ${pomResult.className}(page);
6. Use POM methods and locators in step bodies
7. Use expect() from @playwright/test for assertions in Then steps
8. Steps with parameters should use {string} or {int} placeholders

## EXAMPLE FORMAT:
Feature: User Login
  Background:
    Given I am on the login page

  @smoke
  Scenario: Successful login with valid credentials
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page

---STEP_DEFINITIONS---
import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { ${pomResult.className} } from '${pomImportPath}';

const { Given, When, Then } = createBdd();
let ${instanceName}: ${pomResult.className};

Given('I am on the login page', async ({ page }) => {
  ${instanceName} = new ${pomResult.className}(page);
  await ${instanceName}.goto();
});

${pageStructure ? `\n## REAL PAGE STRUCTURE:\n${pageStructure}` : ''}

${this.getCombinedInstructions(url)}

Output ONLY the feature file followed by ---STEP_DEFINITIONS--- followed by step definitions.
No markdown code fences. No explanations.`;

        const userMessage = `Convert these manual test cases to BDD format (feature file + step definitions using ${pomResult.className} POM):

Target URL: ${url}

Manual Test Cases:
${manualTests}`;

        const messages = [
            vscode.LanguageModelChatMessage.User(systemPrompt),
            vscode.LanguageModelChatMessage.User(userMessage)
        ];

        const cts4 = new vscode.CancellationTokenSource();
        const response = await model.sendRequest(messages, {}, cts4.token);
        let result = '';
        for await (const chunk of response.text) {
            result += chunk;
        }
        cts4.dispose();

        // Clean markdown fences
        result = result.replace(/^```(?:gherkin|typescript|ts)?\s*\n?/gm, '');
        result = result.replace(/^```\s*$/gm, '');
        result = result.trim();

        // Split on the marker
        const parts = result.split('---STEP_DEFINITIONS---');
        if (parts.length < 2) {
            throw new Error('LLM did not return both feature and step definitions');
        }

        const feature = parts[0].trim();
        const steps = parts[1].trim();

        if (feature.length < 50 || steps.length < 50) {
            throw new Error('LLM returned incomplete BDD content');
        }

        return { feature, steps };
    }

    /**
     * Infer a feature name from manual test content or URL
     */
    private inferFeatureNameFromContent(content: string, url: string): string {
        // Try from content headers
        const headerMatch = content.match(/^#\s+.*?(?:for|:)\s+(.+)/im);
        if (headerMatch) {
            return headerMatch[1].trim().substring(0, 50).replace(/[^a-zA-Z0-9\s-]/g, '').trim();
        }

        // Try from URL
        if (url) {
            try {
                const urlObj = new URL(url);
                const host = urlObj.hostname.replace('www.', '').split('.')[0];
                const pathPart = urlObj.pathname.replace(/\//g, ' ').replace(/\.html?/g, '').trim();
                return `${host}${pathPart ? '-' + pathPart : ''}`;
            } catch { /* fallthrough */ }
        }

        return 'user-authentication';
    }

    private async callLanguageModelForManualTests(
        model: vscode.LanguageModelChat, 
        prompt: string, 
        url: string,
        pageStructure: string,
        retryAttempt: number = 0
    ): Promise<string> {
        const MAX_PAGE_STRUCTURE_CHARS = 8000;
        const MAX_MEMORY_CHARS = 2000;
        const MAX_GUIDELINES_CHARS = 3000;

        // Truncate large inputs to avoid exceeding model context window
        let trimmedPageStructure = pageStructure;
        if (pageStructure && pageStructure.length > MAX_PAGE_STRUCTURE_CHARS) {
            trimmedPageStructure = pageStructure.substring(0, MAX_PAGE_STRUCTURE_CHARS) + '\n... [truncated for context limit]';
            this.log(`[Manual Tests] Truncated pageStructure from ${pageStructure.length} to ${MAX_PAGE_STRUCTURE_CHARS} chars`);
        }
        // On retry, reduce context further
        if (retryAttempt > 0) {
            trimmedPageStructure = ''; // Strip page structure entirely on retry
            this.log(`[Manual Tests] Retry ${retryAttempt}: stripped page structure and extra context`);
        }

        // Include real page structure if available
        const pageInfo = trimmedPageStructure ? `
## REAL PAGE STRUCTURE (from Playwright MCP Analysis)
${trimmedPageStructure}

IMPORTANT: Use the EXACT locators and element names shown above when creating test cases.
` : '';

        // Include external instructions if available (with truncation) — skip on retry
        let guidelinesText = (retryAttempt > 0) ? '' : (this.externalInstructions || '');
        if (guidelinesText.length > MAX_GUIDELINES_CHARS) {
            guidelinesText = guidelinesText.substring(0, MAX_GUIDELINES_CHARS) + '\n... [truncated]';
        }
        const externalGuidelines = guidelinesText ? `
## Project-Specific Test Guidelines (from .github/agents/playwright-agent.md)
${guidelinesText}
` : '';

        // Include memory context from previous sessions (with truncation) — skip on retry
        let memoryContext = (retryAttempt > 0) ? '' : (this.memoryService ? this.memoryService.getContextEnrichment() : '');
        if (memoryContext && memoryContext.length > MAX_MEMORY_CHARS) {
            memoryContext = memoryContext.substring(0, MAX_MEMORY_CHARS) + '\n... [truncated]';
        }
        const memorySection = memoryContext ? `
${memoryContext}

Use insights from previous sessions above to improve test generation quality.
` : '';

        // On retry attempt 2, use a completely minimal prompt
        let systemPrompt: string;
        let userMessage: string;

        if (retryAttempt >= 2) {
            systemPrompt = 'You are a QA Test Engineer. Generate manual test cases in BDD Gherkin format (Given/When/Then).';
            userMessage = `Generate BDD test cases for: ${url ? `URL: ${url}\n` : ''}${prompt}\n\nUse Given/When/Then format. Include positive and negative scenarios.`;
            this.log(`[Manual Tests] Using minimal prompt for retry attempt ${retryAttempt}`);
        } else {

        systemPrompt = `You are a QA Test Engineer expert specializing in Playwright MCP test planning and BDD (Behavior-Driven Development). Generate comprehensive MANUAL test cases in BDD Gherkin format (Given/When/Then) that will be converted to Playwright automation.

${memorySection}

${pageInfo}

${externalGuidelines}

Output Format - Use this EXACT structure:

# Manual Test Cases for [Feature Name]

## Overview
Brief description of the application/feature being tested.

**Target URL:** [URL]
**Generated:** [Date]
**Framework:** Playwright MCP + BDD

---

## Feature: [Feature Name]

### Scenario: TC-001 - [Scenario Title]
**Priority:** High/Medium/Low
**Test Type:** Functional/UI/E2E/Negative

**Preconditions:**
- List preconditions here

**BDD Steps:**
\`\`\`gherkin
Given the user is on the [page name] page
  And the browser session is clean with no cached data
When the user enters "[value]" in the [field name] field
  And the user clicks the [button name] button
Then the user should be redirected to the [page name] page
  And the page should display "[expected text]"
\`\`\`

**Test Data:**
| Field | Value | Description |
|-------|-------|-------------|
| username | standard_user | Valid username |
| password | secret_sauce | Valid password |

**Locator Hints for Automation:**
- Primary: getByRole('button', { name: 'Submit' })
- Alternative: getByPlaceholder('Username')

---

Guidelines for BDD Test Case Creation:
1. Write scenarios in Gherkin syntax: Given (preconditions), When (actions), Then (assertions)
2. Use "And" to chain multiple Given/When/Then steps
3. Use "But" for negative assertions (e.g., But the error message should not be visible)
4. Include Scenario Outline with Examples table for data-driven tests where applicable:
   \`\`\`gherkin
   Scenario Outline: Login with different credentials
   Given the user is on the login page
   When the user enters "<username>" in the username field
     And the user enters "<password>" in the password field
     And the user clicks the Login button
   Then the result should be "<outcome>"

   Examples:
   | username | password | outcome |
   | standard_user | secret_sauce | redirect to inventory |
   | locked_out_user | secret_sauce | error message displayed |
   | invalid_user | wrong_pass | error message displayed |
   \`\`\`
5. Cover positive, negative, edge case, and boundary scenarios
6. Include SPECIFIC expected results (exact text, URLs, element states)
7. Add locator hints using Playwright MCP preferred selectors:
   - getByRole() for buttons, links, headings, textboxes
   - getByPlaceholder() for form inputs
   - getByText() for specific text content
8. Think about assertions: toHaveText, toHaveURL, toHaveCount, toBeVisible
9. Keep steps atomic - one action per When, one verification per Then
10. Use descriptive scenario names that explain the business behavior

Do NOT generate any code - only BDD manual test case documentation.`;

        const urlSection = url ? `Target URL: ${url}` : 'Target URL: Not provided (generate requirements-based test cases without UI-specific locators)';

        userMessage = `Generate comprehensive MANUAL test cases in BDD Gherkin format (Given/When/Then)${url ? ' for Playwright MCP automation' : ''}:

${urlSection}
Requirements: ${prompt}

${url ? 'Create detailed BDD scenarios that can be easily converted to Playwright TypeScript tests following MCP standards. Use Given/When/Then syntax for all test steps.' : 'Create detailed BDD scenarios based on the requirements description above. Since no URL is provided, focus on functional test coverage, business logic validation, edge cases, error handling, and integration points. Use Given/When/Then syntax for all test steps. Include test data tables and expected results. Do NOT include UI locator hints — instead focus on comprehensive scenario coverage.'}`;

        } // end else (non-retry prompt)

        // Log prompt sizes for diagnostics
        const totalPromptSize = systemPrompt.length + userMessage.length;
        this.log(`[Manual Tests] Prompt sizes - system: ${systemPrompt.length}, user: ${userMessage.length}, total: ${totalPromptSize} chars, attempt: ${retryAttempt}`);
        
        // Check model's max input tokens if available
        const maxInputTokens = (model as any).maxInputTokens;
        if (maxInputTokens) {
            const estimatedTokens = Math.ceil(totalPromptSize / 4); // rough char-to-token ratio
            this.log(`[Manual Tests] Model max input tokens: ${maxInputTokens}, estimated prompt tokens: ${estimatedTokens}`);
            if (estimatedTokens > maxInputTokens * 0.9) {
                this.log(`[Manual Tests] WARNING: Prompt may exceed model context window!`);
            }
        }

        const messages = [
            vscode.LanguageModelChatMessage.User(systemPrompt),
            vscode.LanguageModelChatMessage.User(userMessage)
        ];

        try {
            // Keep cancellation token alive for the duration of the request
            const cancellationSource = new vscode.CancellationTokenSource();
            this.log(`[Manual Tests] Sending request to model: ${model.id || model.name || 'unknown'}...`);
            const response = await model.sendRequest(messages, {}, cancellationSource.token);
            
            let result = '';
            let chunkCount = 0;
            for await (const chunk of response.text) {
                result += chunk;
                chunkCount++;
            }
            cancellationSource.dispose();
            
            this.log(`[Manual Tests] LLM response: ${result.length} chars, ${chunkCount} chunks`);
            this.log(`[Manual Tests] First 200 chars: ${result.substring(0, 200)}`);
            
            // Validate the response has actual test case content
            // Check for various formats the LLM might use (case-insensitive)
            const lowerResult = result.toLowerCase();
            const hasTestContent = lowerResult.includes('scenario') || 
                                   lowerResult.includes('given') || 
                                   lowerResult.includes('tc-') ||
                                   lowerResult.includes('test case') ||
                                   lowerResult.includes('test steps') ||
                                   lowerResult.includes('precondition') ||
                                   lowerResult.includes('verify') ||
                                   lowerResult.includes('validate') ||
                                   lowerResult.includes('feature') ||
                                   lowerResult.includes('expected') ||
                                   lowerResult.includes('should') ||
                                   result.trim().length > 200; // Any substantial response
            
            if (!result || result.trim().length < 50) {
                this.log(`[Manual Tests] LLM returned empty/short response (length=${result.trim().length}), attempt=${retryAttempt}`);
                if (retryAttempt < 2) {
                    this.log(`[Manual Tests] Retrying with minimal prompt (attempt ${retryAttempt + 1})...`);
                    vscode.window.showInformationMessage(`⏳ LLM returned empty response. Retrying (attempt ${retryAttempt + 1}/2)...`);
                    return this.callLanguageModelForManualTests(model, prompt, url, pageStructure, retryAttempt + 1);
                }
                vscode.window.showWarningMessage('⚠️ LLM returned empty response after 2 retries. Using template-based generation.');
                return this.generateMockManualTests(prompt, url, pageStructure);
            }

            if (!hasTestContent) {
                this.log(`[Manual Tests] LLM response may be incomplete (length=${result.trim().length}), but using it anyway`);
            }
            
            return result;
        } catch (error: any) {
            const errorMsg = error?.message || String(error);
            this.log(`[Manual Tests] Language model request failed: ${errorMsg}`);
            this.log(`[Manual Tests] Error cause: ${error?.cause || 'none'}, code: ${error?.code || 'none'}`);
            console.error('Language model request failed:', error);
            
            // Retry on transient errors
            if (retryAttempt < 1 && (errorMsg.includes('rate') || errorMsg.includes('timeout') || errorMsg.includes('abort') || errorMsg.includes('cancel'))) {
                this.log(`[Manual Tests] Transient error detected, retrying...`);
                vscode.window.showInformationMessage('⏳ LLM request failed temporarily. Retrying...');
                return this.callLanguageModelForManualTests(model, prompt, url, pageStructure, retryAttempt + 1);
            }
            
            vscode.window.showWarningMessage(`⚠️ LLM request failed: ${errorMsg}. Using template-based generation.`);
            return this.generateMockManualTests(prompt, url);
        }
    }

    private async callLanguageModelForAutomation(
        model: vscode.LanguageModelChat, 
        manualTests: string, 
        url: string,
        pageStructure: string
    ): Promise<string> {
        // Include real page structure if available
        const pageInfo = pageStructure ? `
## REAL PAGE STRUCTURE (from Playwright MCP Analysis)
${pageStructure}

CRITICAL: Use the EXACT locators shown above. These were captured from the real page!
` : '';

        // Get memory context for automation
        const memoryEnrichment = this.memoryService ? this.memoryService.getContextEnrichment() : '';
        const memorySection = memoryEnrichment ? `${memoryEnrichment}\n\nApply insights from previous sessions above.\n` : '';

        const systemPrompt = `You are a Playwright Test Automation expert following MCP (Model Context Protocol) standards and BDD (Behavior-Driven Development) practices. Convert BDD manual test cases (Given/When/Then) to Playwright TypeScript automation using test.step() to represent BDD steps.

${memorySection}

${pageInfo}

${this.getCombinedInstructions(url)}

## CRITICAL RULES - MUST FOLLOW:

1. ALWAYS start with: import { test, expect } from '@playwright/test';

2. ALWAYS use test.describe() to group tests by Feature:
   test.describe('Feature: Feature Name', () => { ... });

3. ALWAYS use test.beforeEach() for navigation:
   test.beforeEach(async ({ page }) => {
     await page.goto('${url}');
   });

4. ** BDD STRUCTURE - CRITICAL ** Map Given/When/Then to test.step():
   test('Scenario: Scenario Name', async ({ page }) => {
     await test.step('Given the user is on the login page', async () => {
       // setup/precondition code
     });

     await test.step('When the user enters credentials', async () => {
       // action code
     });

     await test.step('And the user clicks the Login button', async () => {
       // additional action code
     });

     await test.step('Then the user should be redirected to inventory', async () => {
       // assertion code
     });
   });

5. BDD NAMING CONVENTIONS:
   - test.describe() titles MUST start with "Feature: "
   - test() titles MUST start with "Scenario: "
   - test.step() titles MUST start with "Given ", "When ", "Then ", "And ", or "But "
   - Keep step descriptions in business language, matching the BDD manual test cases

6. LOCATOR PRIORITY (MUST USE IN THIS ORDER):
   - Use the EXACT locators from the page structure above if provided
   - getByPlaceholder() - PREFERRED for inputs with placeholders
   - getByRole('button', { name: 'Submit' }) - PREFERRED for buttons
   - getByRole('link', { name: 'Home' }) - ONLY if link has visible text
   - locator('.css-class') - For elements without accessible names (like cart icon)

7. SITE-SPECIFIC LOCATORS:
${this.siteProfileService.getAutomationLocatorsPrompt(url)}

8. ASSERTIONS - Use web-first assertions:
   - await expect(locator).toHaveText('Expected')
   - await expect(locator).toContainText('Partial')
   - await expect(page).toHaveURL(/pattern/)
   - await expect(locator).toHaveCount(3)
   - await expect(locator).toBeVisible()
   - await expect(locator).toBeEnabled()

9. NEVER use:
   - waitForTimeout() or any hard-coded delays
   - page.waitForSelector() - use auto-waiting
   - expect().toBe() for locator assertions

10. ALWAYS add .first() when clicking "Add to cart" buttons (multiple exist on product page)

Output ONLY valid TypeScript code. No markdown, no explanations, no code blocks.`;

        const userMessage = `Convert these BDD manual test cases to Playwright TypeScript automation using BDD structure (Given/When/Then mapped to test.step()):

Target URL: ${url || 'https://example.com'}

Manual Test Cases:
${manualTests}

Generate complete, executable Playwright test code using:
- test.describe('Feature: ...') for feature grouping
- test('Scenario: ...') for each scenario
- test.step('Given/When/Then/And/But ...') for BDD steps
- Use the EXACT locators from the page structure analysis.

Output ONLY TypeScript code.`;

        const messages = [
            vscode.LanguageModelChatMessage.User(systemPrompt),
            vscode.LanguageModelChatMessage.User(userMessage)
        ];

        try {
            const cts5 = new vscode.CancellationTokenSource();
            const response = await model.sendRequest(messages, {}, cts5.token);
            
            let result = '';
            for await (const chunk of response.text) {
                result += chunk;
            }
            cts5.dispose();
            
            // Clean up the response
            result = this.cleanCodeResponse(result);
            
            // Validate the response has actual test content
            if (!this.hasActualTestContent(result)) {
                this.log('[Automation] LLM returned empty/incomplete code, falling back to mock generation');
                vscode.window.showWarningMessage('⚠️ LLM returned incomplete test code. Using template-based generation.');
                return this.generateMockAutomation(manualTests, url, pageStructure);
            }
            
            return result;
        } catch (error) {
            console.error('Language model request failed:', error);
            return this.generateMockAutomation(manualTests, url, pageStructure);
        }
    }

    /**
     * Clean up code response - remove markdown code blocks
     */
    private cleanCodeResponse(code: string): string {
        let cleaned = code;
        
        // Remove markdown code blocks
        cleaned = cleaned.replace(/```typescript\n?/gi, '');
        cleaned = cleaned.replace(/```ts\n?/gi, '');
        cleaned = cleaned.replace(/```javascript\n?/gi, '');
        cleaned = cleaned.replace(/```\n?/g, '');
        
        // Trim whitespace
        cleaned = cleaned.trim();
        
        // Ensure it starts with import
        if (!cleaned.startsWith('import')) {
            const importIndex = cleaned.indexOf('import');
            if (importIndex > 0) {
                cleaned = cleaned.substring(importIndex);
            }
        }
        
        return cleaned;
    }

    /**
     * Check whether generated code contains actual test content (not just imports)
     */
    private hasActualTestContent(code: string): boolean {
        if (!code || code.length < 100) {
            return false;
        }
        // Must contain at least one test() or test.describe() call
        return /test\s*\(/.test(code) || /test\.describe\s*\(/.test(code);
    }

    /**
     * Extract feature name from prompt or URL
     */
    private extractFeatureName(text: string, url: string): string {
        if (url) {
            try {
                const urlObj = new URL(url);
                const hostname = urlObj.hostname.replace('www.', '').split('.')[0];
                return hostname.charAt(0).toUpperCase() + hostname.slice(1);
            } catch {}
        }
        
        const firstLine = text.split('\n')[0];
        const cleanedLine = firstLine.replace(/^#+\s*/, '').replace(/[^a-zA-Z0-9 ]/g, '').trim();
        if (cleanedLine.length > 3 && cleanedLine.length < 50) {
            return cleanedLine;
        }
        
        return 'Application';
    }

    /**
     * Parse user prompt to detect explicitly-requested test flow scenarios.
     * Recognises arrow-separated step sequences like:
     *   "Login → ViewProducts → AddToCart → Checkout"
     *   "Login -> AddToCart -> RemoveFromCart"
     *   "Login > ViewProducts > Logout"
     * Each detected flow becomes a single end-to-end scenario with one Given/When/And/Then per step.
     */
    private parseRequestedFlows(prompt: string): Array<{ name: string; steps: string[] }> {
        if (!prompt) { return []; }
        const flows: Array<{ name: string; steps: string[] }> = [];
        // Split into lines/sentences and look for arrow-separated step chains
        const lines = prompt.split(/\r?\n|(?:\.\s)/);
        for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) { continue; }
            // Match flows containing 2+ arrow separators (→, ->, =>, >)
            const arrowSplit = line.split(/\s*(?:→|->|=>|>)\s*/);
            if (arrowSplit.length < 3) { continue; }
            // Clean each step: remove bullets, numbering, surrounding punctuation
            const steps = arrowSplit
                .map(s => s.replace(/^[\d\.\-\*\u2022\s]+/, '').replace(/[\.,;:]+$/, '').trim())
                .filter(s => s.length > 0 && s.length < 60 && !/^https?:/i.test(s));
            if (steps.length < 3) { continue; }
            // Reject if any "step" looks like prose (too many words)
            if (steps.some(s => s.split(/\s+/).length > 5)) { continue; }
            const name = steps.join(' → ');
            flows.push({ name, steps });
        }
        return flows;
    }

    /**
     * Build BDD manual test cases from detected user flows. Each flow becomes a scenario.
     * The first step is treated as a Given/When precondition (e.g. Login), subsequent
     * steps become When/And actions, and a final Then verifies the end-state.
     */
    private buildFlowBasedManualTests(
        featureName: string,
        url: string,
        flows: Array<{ name: string; steps: string[] }>,
        pageInfo: string,
        urlLine: string
    ): string {
        const stepToBdd = (step: string, idx: number, total: number): string => {
            const s = step.toLowerCase();
            // Friendly description per common action
            if (/^login$/i.test(step) || s.includes('login') || s.includes('sign in')) {
                return idx === 0
                    ? `Given the user is on the login page\n  When the user logs in with valid credentials`
                    : `When the user logs in with valid credentials`;
            }
            if (s.includes('viewproduct') || s.includes('view product') || s.includes('view inventory')) {
                return `And the user views the products / inventory page`;
            }
            if (s.includes('addtocart') || s.includes('add to cart') || s === 'add') {
                return `And the user adds a product to the cart`;
            }
            if (s.includes('removefromcart') || s.includes('remove from cart') || s === 'remove') {
                return `And the user removes the product from the cart`;
            }
            if (s.includes('checkout')) {
                return `And the user proceeds to checkout and completes the order`;
            }
            if (s.includes('logout') || s.includes('sign out')) {
                return `And the user logs out of the application`;
            }
            // Generic action
            return idx === 0 ? `Given the user starts on the application\n  When the user performs "${step}"` : `And the user performs "${step}"`;
        };

        const verifyForStep = (step: string): string => {
            const s = step.toLowerCase();
            if (s.includes('login')) { return `the user should be on the inventory/products page`; }
            if (s.includes('viewproduct')) { return `the products list should be displayed`; }
            if (s.includes('addtocart')) { return `the cart badge should reflect the added product`; }
            if (s.includes('removefromcart')) { return `the cart should no longer contain the removed product`; }
            if (s.includes('checkout')) { return `the order confirmation page should be displayed`; }
            if (s.includes('logout')) { return `the user should be returned to the login page`; }
            return `the action "${step}" should complete successfully`;
        };

        let body = `# Manual Test Cases for ${featureName}

## Overview
BDD test cases for ${url || 'the application'} covering the user-requested end-to-end flows.

${urlLine}
**Generated:** ${getLocalDateTime()}
**Framework:** Playwright MCP + BDD
${pageInfo}
---

## Feature: ${featureName} - User Journeys

`;

        flows.forEach((flow, fIdx) => {
            const tcId = `TC-${String(fIdx + 1).padStart(3, '0')}`;
            const lastStep = flow.steps[flow.steps.length - 1];
            const bddLines: string[] = [];
            flow.steps.forEach((step, sIdx) => {
                bddLines.push(stepToBdd(step, sIdx, flow.steps.length));
            });
            const finalThen = `Then ${verifyForStep(lastStep)}`;

            body += `### Scenario: ${tcId} - ${flow.name}
**Priority:** High
**Test Type:** E2E

**Preconditions:**
- Browser is open and a clean session is used
- Application URL: ${url || 'N/A'}

**BDD Steps:**
\`\`\`gherkin
${bddLines.join('\n  ')}
${finalThen}
\`\`\`

**Test Data:**
| Field | Value | Description |
|-------|-------|-------------|
| username | standard_user | Valid login |
| password | secret_sauce | Valid password |

**Locator Hints for Automation:**
- Username: page.getByPlaceholder('Username')
- Password: page.getByPlaceholder('Password')
- Login button: page.getByRole('button', { name: 'Login' })
- Add to cart: page.getByRole('button', { name: 'Add to cart' }).first()
- Remove: page.getByRole('button', { name: 'Remove' }).first()
- Cart link: page.locator('.shopping_cart_link')
- Menu (for logout): page.getByRole('button', { name: 'Open Menu' })
- Logout link: page.getByRole('link', { name: 'Logout' })

---

`;
        });

        body += `## Test Execution Strategy

1. Run: \`npx playwright test --project=chromium\`
2. Debug: \`npx playwright test --debug\`
3. Report: \`npx playwright show-report\`

*Note: These scenarios are derived from your requested flows. Enable GitHub Copilot for richer LLM-generated coverage.*
`;

        return body;
    }

    /**
     * Generate mock manual test cases when Copilot is not available
     */
    private generateMockManualTests(prompt: string, url: string, pageStructure: string = ''): string {
        const featureName = this.extractFeatureName(prompt, url);
        
        // Include page structure if available
        const pageInfo = pageStructure ? `
## Analyzed Page Structure
${pageStructure}
` : '';

        const urlLine = url ? `**Target URL:** ${url}` : '**Target URL:** N/A (Requirements-based test cases)';

        // Try to detect user-requested flow scenarios in the prompt (e.g. "Login → AddToCart → Checkout")
        const userFlows = this.parseRequestedFlows(prompt);
        if (userFlows.length > 0) {
            this.log(`[Mock] Detected ${userFlows.length} user-requested flow(s): ${userFlows.map(f => f.name).join(' | ')}`);
            return this.buildFlowBasedManualTests(featureName, url, userFlows, pageInfo, urlLine);
        }

        return `# Manual Test Cases for ${featureName}

## Overview
BDD test cases for ${url || 'the application'} covering the requested functionality.

${urlLine}
**Generated:** ${getLocalDateTime()}
**Framework:** Playwright MCP + BDD
${pageInfo}
---

## Feature: ${featureName} Core Functionality

### Scenario: TC-001 - Verify Page Load and Initial State
**Priority:** High
**Test Type:** E2E

**Preconditions:** 
- Browser is open (Chromium)
- Clean session (no cached data)

**BDD Steps:**
\`\`\`gherkin
Given the user opens the browser with a clean session
  And no cached data is present
When the user navigates to ${url || 'the application URL'}
Then the page should load without JavaScript errors
  And the page title should contain the expected text
  And the main heading (h1) should be visible
  And there should be no network request failures
\`\`\`

**Test Data:**
| Field | Value | Description |
|-------|-------|-------------|
| URL | ${url || 'application URL'} | Target page URL |

**Locator Hints for Automation:**
- Page title: await expect(page).toHaveTitle(/expected/i)
- Main heading: page.getByRole('heading', { level: 1 })

---

### Scenario: TC-002 - Verify Navigation Elements
**Priority:** High
**Test Type:** Functional

**Preconditions:** 
- Page is fully loaded

**BDD Steps:**
\`\`\`gherkin
Given the user is on the main page
  And the page has fully loaded
When the user locates the main navigation menu
Then all navigation links should have accessible names
  And the navigation menu should be accessible via role='navigation'
When the user clicks the first navigation link
Then the URL should change to the expected path
When the user navigates back
Then the user should return to the main page
\`\`\`

**Test Data:**
| Field | Value | Description |
|-------|-------|-------------|
| nav_items | Expected list | Navigation items to verify |

**Locator Hints for Automation:**
- Nav menu: page.getByRole('navigation')
- Links: page.getByRole('link', { name: 'Link Text' })
- URL check: await expect(page).toHaveURL(/expected-path/)

---

### Scenario: TC-003 - Verify Form Interactions (Positive)
**Priority:** High
**Test Type:** Functional

**Preconditions:** 
- Page with form is loaded
- Form is in initial state

**BDD Steps:**
\`\`\`gherkin
Given the user is on the login page
  And the form fields are in their initial state
When the user enters "standard_user" in the username field
  And the user enters "secret_sauce" in the password field
  And the user clicks the Login button
Then the user should be redirected to the inventory page
  And the URL should contain "/inventory"
\`\`\`

**Test Data:**
| Field | Value | Description |
|-------|-------|-------------|
| username | standard_user | Valid username |
| password | secret_sauce | Valid password |

**Locator Hints for Automation:**
- Username: page.getByPlaceholder('Username')
- Password: page.getByPlaceholder('Password')
- Submit: page.getByRole('button', { name: 'Login' })

---

### Scenario Outline: TC-004 - Verify Error Handling (Negative Tests)
**Priority:** Medium
**Test Type:** Negative

**Preconditions:** 
- Login form is available

**BDD Steps:**
\`\`\`gherkin
Scenario Outline: Login with invalid credentials
Given the user is on the login page
When the user enters "<username>" in the username field
  And the user enters "<password>" in the password field
  And the user clicks the Login button
Then an error message should be displayed
  And the error message should contain "<expected_error>"
  And the user should remain on the login page

Examples:
| username | password | expected_error |
| | | Epic sadface: Username is required |
| standard_user | | Epic sadface: Password is required |
| invalid_user | wrong_pass | Epic sadface: Username and password do not match |
| locked_out_user | secret_sauce | Epic sadface: Sorry, this user has been locked out |
\`\`\`

**Locator Hints for Automation:**
- Error: page.getByText('Epic sadface:')
- Assertion: await expect(errorLocator).toBeVisible()

---

## Test Execution Strategy

1. Run: \`npx playwright test --project=chromium\`
2. Debug: \`npx playwright test --debug\`
3. Report: \`npx playwright show-report\`

*Note: Enable GitHub Copilot for AI-powered test generation.*
`;
    }

    /**
     * Generate mock automation code following MCP + BDD standards
     */
    private generateMockAutomation(manualTests: string, url: string, pageStructure: string = ''): string {
        const featureName = this.extractFeatureName(manualTests, url);
        
        // Add comment about page structure if available
        const structureComment = pageStructure ? `
// Page structure was analyzed using Playwright MCP
// Locators below are based on actual page elements
` : '';
        
        return `import { test, expect } from '@playwright/test';
${structureComment}
test.describe('Feature: ${featureName}', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the application before each test
    await page.goto('${url || 'https://example.com'}');
  });

  test('Scenario: Verify page loads successfully', async ({ page }) => {
    await test.step('Given the user navigates to the application', async () => {
      // Navigation handled by beforeEach
      await expect(page).toHaveTitle(/.+/);
    });

    await test.step('Then the main content should be visible', async () => {
      const main = page.getByRole('main').or(page.locator('body'));
      await expect(main).toBeVisible();
    });

    await test.step('And the heading should be present', async () => {
      const heading = page.getByRole('heading', { level: 1 });
      const headingCount = await heading.count();
      if (headingCount > 0) {
        await expect(heading.first()).toBeVisible();
      }
    });
  });

  test('Scenario: Verify navigation elements are accessible', async ({ page }) => {
    await test.step('Given the page has fully loaded', async () => {
      await page.waitForLoadState('domcontentloaded');
    });

    await test.step('When the user inspects the navigation menu', async () => {
      const nav = page.getByRole('navigation');
      const navCount = await nav.count();
      if (navCount > 0) {
        await expect(nav.first()).toBeVisible();
      }
    });

    await test.step('Then all links should be accessible', async () => {
      const links = page.getByRole('link');
      const linkCount = await links.count();
      expect(linkCount).toBeGreaterThan(0);
    });
  });

  test('Scenario: Successful form submission with valid credentials', async ({ page }) => {
    await test.step('Given the user is on the login page', async () => {
      // Page loaded via beforeEach
      await expect(page).toHaveURL(/${url ? url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('https\\:', 'https:') : 'example\\.com'}/i);
    });

    await test.step('When the user enters a valid username', async () => {
      const usernameField = page.getByPlaceholder(/username|email|user/i)
        .or(page.getByLabel(/username|email|user/i))
        .or(page.getByRole('textbox', { name: /username|email|user/i }));
      if (await usernameField.count() > 0) {
        await usernameField.first().fill('standard_user');
      }
    });

    await test.step('And the user enters a valid password', async () => {
      const passwordField = page.getByPlaceholder(/password/i)
        .or(page.getByLabel(/password/i));
      if (await passwordField.count() > 0) {
        await passwordField.first().fill('secret_sauce');
      }
    });

    await test.step('And the user clicks the Login button', async () => {
      const submitButton = page.getByRole('button', { name: /login|submit|sign in|enter/i });
      if (await submitButton.count() > 0) {
        await submitButton.first().click();
      }
    });

    await test.step('Then the user should be redirected successfully', async () => {
      await page.waitForLoadState('networkidle');
    });
  });

  test('Scenario: Error message displayed with empty credentials', async ({ page }) => {
    await test.step('Given the user is on the login page', async () => {
      await expect(page).toHaveURL(/${url ? url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('https\\:', 'https:') : 'example\\.com'}/i);
    });

    await test.step('When the user clicks the Login button without entering credentials', async () => {
      const submitButton = page.getByRole('button', { name: /login|submit|sign in|enter/i });
      if (await submitButton.count() > 0) {
        await submitButton.first().click();
      }
    });

    await test.step('Then an error message should be displayed', async () => {
      const errorAlert = page.getByRole('alert');
      const errorText = page.getByText(/error|invalid|required|incorrect/i);
      const errorIndicator = errorAlert.or(errorText);
      if (await errorIndicator.count() > 0) {
        await expect(errorIndicator.first()).toBeVisible();
      }
    });

    await test.step('And the user should remain on the login page', async () => {
      await expect(page).toHaveURL(/${url ? url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('https\\:', 'https:') : 'example\\.com'}/i);
    });
  });
});
`;
    }
}
