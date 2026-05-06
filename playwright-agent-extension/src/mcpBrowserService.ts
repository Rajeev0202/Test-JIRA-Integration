import * as vscode from 'vscode';
import { exec, spawn } from 'child_process';
import * as path from 'path';

/**
 * Interface for page element information
 */
export interface PageElement {
    role: string;
    name: string;
    tag?: string;
    text?: string;
    placeholder?: string;
    type?: string;
    href?: string;
    children?: PageElement[];
}

/**
 * Interface for page snapshot
 */
export interface PageSnapshot {
    url: string;
    title: string;
    elements: PageElement[];
    forms: FormInfo[];
    links: LinkInfo[];
    buttons: ButtonInfo[];
    inputs: InputInfo[];
    headings: HeadingInfo[];
    rawSnapshot?: string;
    error?: string;
}

export interface FormInfo {
    action?: string;
    method?: string;
    inputs: InputInfo[];
    submitButton?: string;
}

export interface LinkInfo {
    text: string;
    href: string;
    role?: string;
}

export interface ButtonInfo {
    text: string;
    type?: string;
    role: string;
}

export interface InputInfo {
    name?: string;
    type: string;
    label?: string;
    ariaLabel?: string;
    placeholder?: string;
    accessibleName?: string;
    required?: boolean;
    role?: string;
    id?: string;
    dataTestId?: string;
}

export interface HeadingInfo {
    text: string;
    level: number;
}

// Import the CLI service (Jan 2026)
import { PlaywrightCLIService, CLIPageSnapshot } from './playwrightCLIService';

/**
 * Capture mode for browser interaction
 */
export type CaptureMode = 'cli' | 'legacy';

/**
 * MCPBrowserService - Uses Playwright to navigate and analyze pages
 * Provides real page structure for accurate test generation
 * 
 * Supports TWO modes:
 * 1. CLI mode: Uses Playwright CLI commands (recommended)
 * 2. Legacy mode: Uses capturePageScript.js (child process)
 */
export class MCPBrowserService {
    private workspaceFolder: string;
    private cliService: PlaywrightCLIService | null = null;
    private captureMode: CaptureMode = 'cli';

    constructor(mode?: CaptureMode) {
        // Get workspace folder - try multiple methods
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            this.workspaceFolder = workspaceFolders[0].uri.fsPath;
        } else {
            // Fallback: try to find a folder with playwright in node_modules
            const cwd = process.cwd();
            // Go up from extension folder if needed
            if (cwd.includes('playwright-agent-extension')) {
                this.workspaceFolder = path.dirname(cwd);
            } else {
                this.workspaceFolder = cwd;
            }
        }
        console.log('MCPBrowserService: Workspace folder set to:', this.workspaceFolder);
        
        // Set capture mode from constructor or VS Code settings
        if (mode) {
            this.captureMode = mode;
        } else {
            this.loadCaptureModeSetting();
        }
        
        console.log(`MCPBrowserService: Using ${this.captureMode.toUpperCase()} mode`);
    }

    /**
     * Load capture mode from VS Code settings
     */
    private loadCaptureModeSetting(): void {
        const config = vscode.workspace.getConfiguration('playwright-agent');
        const rawMode = config.get<string>('captureMode');
        console.log(`MCPBrowserService: Raw setting value: '${rawMode}'`);
        
        // Default to 'cli' if not set or invalid
        if (rawMode === 'cli' || rawMode === 'legacy') {
            this.captureMode = rawMode;
        } else {
            this.captureMode = 'cli';
            console.log(`MCPBrowserService: Invalid or missing setting, defaulting to 'cli'`);
        }
        
        console.log(`MCPBrowserService: Active capture mode: '${this.captureMode}'`);
    }

    /**
     * Set the capture mode
     */
    setCaptureMode(mode: CaptureMode): void {
        this.captureMode = mode;
        console.log(`MCPBrowserService: Switched to ${mode.toUpperCase()} mode`);
    }

    /**
     * Get current capture mode
     */
    getCaptureMode(): CaptureMode {
        // Always reload from settings before returning
        this.loadCaptureModeSetting();
        return this.captureMode;
    }

    /**
     * Get or create the CLI service
     */
    private getCLIService(): PlaywrightCLIService {
        if (!this.cliService) {
            this.cliService = new PlaywrightCLIService();
        }
        return this.cliService;
    }

    /**
     * Get the workspace folder path
     */
    getWorkspaceFolder(): string {
        return this.workspaceFolder;
    }

    /**
     * Navigate to URL and capture page structure
     * Uses the configured capture mode
     */
    async capturePageStructure(url: string): Promise<PageSnapshot> {
        // ALWAYS reload setting from VS Code config to pick up changes
        this.loadCaptureModeSetting();
        
        console.log(`MCPBrowserService: Capturing page structure for ${url} using ${this.captureMode} mode`);
        vscode.window.showInformationMessage(`🔍 Analyzing page: ${url} — browser will stay open while capturing page elements...`);
        
        // Use the configured mode with automatic fallback
        switch (this.captureMode) {
            case 'cli':
                try {
                    const cliResult = await this.captureWithCLI(url);
                    if (cliResult && !cliResult.error) {
                        return cliResult;
                    }
                    console.log('CLI capture returned error, falling back to legacy:', cliResult.error);
                } catch (cliError: any) {
                    console.error('CLI capture failed, falling back to legacy:', cliError.message);
                }
                // Fall back to legacy capture
                console.log('MCPBrowserService: Falling back to legacy capture mode');
                vscode.window.showInformationMessage('🔄 Using legacy browser capture...');
                try {
                    return await this.captureWithLegacyScript(url);
                } catch (legacyError: any) {
                    console.error('Legacy capture also failed:', legacyError.message);
                    vscode.window.showErrorMessage(`❌ Page capture failed: ${legacyError.message}`);
                    return {
                        url,
                        title: '',
                        elements: [],
                        forms: [],
                        links: [],
                        buttons: [],
                        inputs: [],
                        headings: [],
                        error: `All capture methods failed. CLI: ${legacyError.message}`
                    };
                }
            
            case 'legacy':
            default:
                return this.captureWithLegacyScript(url);
        }
    }

    /**
     * Capture page structure using Playwright CLI (NEW - Jan 2026)
     */
    private async captureWithCLI(url: string): Promise<PageSnapshot> {
        console.log(`Capturing with Playwright CLI: ${url}`);
        
        const cliService = this.getCLIService();
        const snapshot = await cliService.capturePageSnapshot(url);
        
        console.log(`Page captured via CLI`);
        const result = this.convertCLISnapshot(snapshot, url);
        
        if (!result.error) {
            vscode.window.showInformationMessage(
                `✅ Page analyzed: "${result.title}" — Found ${result.inputs.length} inputs, ${result.buttons.length} buttons, ${result.links.length} links, ${result.forms.length} forms`);
        }
        
        return result;
    }

    /**
     * Convert CLI snapshot to PageSnapshot format
     */
    private convertCLISnapshot(cliSnapshot: CLIPageSnapshot, url: string): PageSnapshot {
        return {
            url: cliSnapshot.url || url,
            title: cliSnapshot.title || '',
            elements: cliSnapshot.elements.map(el => ({
                role: el.role,
                name: el.name,
                tag: el.tag,
                text: el.text,
                placeholder: el.placeholder,
                type: el.type,
                href: el.href
            })),
            forms: cliSnapshot.forms.map(f => ({
                action: f.action,
                method: f.method,
                inputs: f.inputs.map(i => ({
                    name: i.name,
                    type: i.type,
                    label: i.label,
                    placeholder: i.placeholder,
                    required: i.required
                })),
                submitButton: f.submitButton
            })),
            links: cliSnapshot.links.map(l => ({
                text: l.text,
                href: l.href
            })),
            buttons: cliSnapshot.buttons.map(b => ({
                text: b.text,
                type: b.type,
                role: 'button'
            })),
            inputs: cliSnapshot.inputs.map(i => ({
                name: i.name,
                type: i.type,
                label: i.label,
                placeholder: i.placeholder,
                required: i.required
            })),
            headings: cliSnapshot.headings,
            rawSnapshot: cliSnapshot.ariaTree,
            error: cliSnapshot.error
        };
    }



    /**
     * Legacy capture using capturePageScript.js (fallback)
     */
    private async captureWithLegacyScript(url: string): Promise<PageSnapshot> {
        console.log(`Navigating to ${url}...`);
        
        return new Promise((resolve, reject) => {
            // Use the standalone capture script
            const scriptPath = path.join(__dirname, 'capturePageScript.js');
            
            // Ensure we run from workspace folder where playwright is installed
            const workingDir = this.workspaceFolder;
            
            // Verify script exists
            const fs = require('fs');
            if (!fs.existsSync(scriptPath)) {
                console.error('Capture script not found at:', scriptPath);
                vscode.window.showErrorMessage(`❌ Capture script not found: ${scriptPath}`);
                resolve(this.createEmptySnapshot(url, 'Capture script not found'));
                return;
            }
            
            // Check if playwright exists in workspace
            const playwrightPath = path.join(workingDir, 'node_modules', 'playwright');
            const hasPlaywright = fs.existsSync(playwrightPath);
            console.log('Playwright installed:', hasPlaywright, 'at', playwrightPath);
            
            if (!hasPlaywright) {
                // Try @playwright/test
                const altPath = path.join(workingDir, 'node_modules', '@playwright', 'test');
                const hasAltPlaywright = fs.existsSync(altPath);
                console.log('@playwright/test installed:', hasAltPlaywright);
                
                if (!hasAltPlaywright) {
                    vscode.window.showErrorMessage(`❌ Playwright not found in ${workingDir}. Run: npm install playwright`);
                    resolve(this.createEmptySnapshot(url, 'Playwright not installed'));
                    return;
                }
            }
            
            console.log('Running capture script:', scriptPath);
            console.log('URL:', url);
            console.log('Working directory:', workingDir);
            
            // Use spawn with windowsHide: false to show the browser window
            const child = spawn('node', [scriptPath, url], {
                cwd: workingDir,
                env: { ...process.env },
                windowsHide: false,  // IMPORTANT: Show the browser window
                detached: false,
                shell: false
            });
            
            let stdout = '';
            let stderr = '';
            
            child.stdout?.on('data', (data) => {
                stdout += data.toString();
            });
            
            child.stderr?.on('data', (data) => {
                stderr += data.toString();
                console.log('Capture stderr:', data.toString());
            });
            
            child.on('error', (error) => {
                console.error('Spawn error:', error.message);
                vscode.window.showWarningMessage(`⚠️ Page capture failed: ${error.message}`);
                resolve(this.createEmptySnapshot(url, error.message));
            });
            
            child.on('close', (code) => {
                console.log('Capture process exited with code:', code);
                console.log('Capture stdout length:', stdout?.length || 0);
                
                if (code !== 0 && !stdout.includes('__PAGE_STRUCTURE_START__')) {
                    const errorDetail = stderr || `Process exited with code ${code}`;
                    vscode.window.showWarningMessage(`⚠️ Page capture failed: ${errorDetail.substring(0, 100)}`);
                    resolve(this.createEmptySnapshot(url, errorDetail));
                    return;
                }
                
                try {
                    // Extract JSON between markers
                    const startMarker = '__PAGE_STRUCTURE_START__';
                    const endMarker = '__PAGE_STRUCTURE_END__';
                    const startIdx = stdout.indexOf(startMarker);
                    const endIdx = stdout.indexOf(endMarker);
                    
                    if (startIdx !== -1 && endIdx !== -1) {
                        const jsonStr = stdout.substring(startIdx + startMarker.length, endIdx).trim();
                        const result = JSON.parse(jsonStr);
                        
                        if (result.error) {
                            console.error('Page capture script error:', result.error);
                            vscode.window.showWarningMessage(`⚠️ Page error: ${result.error}`);
                            resolve(this.createEmptySnapshot(url, result.error));
                        } else {
                            console.log('Page captured successfully:', result.title);
                            const elemSummary = {
                                headings: result.headings?.length || 0,
                                buttons: result.buttons?.length || 0,
                                inputs: result.inputs?.length || 0,
                                links: result.links?.length || 0,
                                forms: result.forms?.length || 0
                            };
                            console.log('Found elements:', elemSummary);
                            console.log(`Page analyzed: ${result.title}`);
                            vscode.window.showInformationMessage(
                                `✅ Page analyzed: "${result.title}" — Found ${elemSummary.inputs} inputs, ${elemSummary.buttons} buttons, ${elemSummary.links} links, ${elemSummary.forms} forms`);
                            resolve(result);
                        }
                    } else {
                        // Try to find any JSON in output
                        const jsonMatch = stdout.match(/\{[\s\S]*\}/);
                        if (jsonMatch) {
                            const result = JSON.parse(jsonMatch[0]);
                            if (result.error) {
                                resolve(this.createEmptySnapshot(url, result.error));
                            } else {
                                console.log(`Page analyzed: ${result.title || 'Unknown'}`);
                                resolve(result);
                            }
                        } else {
                            throw new Error('No JSON output found in stdout');
                        }
                    }
                } catch (parseError: any) {
                    console.error('Parse error:', parseError.message);
                    console.error('Raw stdout:', stdout?.substring(0, 500));
                    vscode.window.showWarningMessage(`⚠️ Failed to parse page data`);
                    resolve(this.createEmptySnapshot(url, `Parse error: ${parseError.message}`));
                }
            });
            
            // Timeout after 60 seconds
            setTimeout(() => {
                if (!child.killed) {
                    child.kill();
                    resolve(this.createEmptySnapshot(url, 'Capture timeout'));
                }
            }, 60000);
        });
    }

    /**
     * Create an empty snapshot with error info
     */
    private createEmptySnapshot(url: string, errorMessage: string): PageSnapshot {
        return {
            url: url,
            title: 'Unknown',
            elements: [],
            forms: [],
            links: [],
            buttons: [],
            inputs: [],
            headings: [],
            rawSnapshot: '',
            error: errorMessage
        };
    }

    /**
     * Format page structure into a readable description for the LLM
     * This helps generate accurate locators based on REAL page elements
     */
    formatPageStructure(snapshot: PageSnapshot): string {
        if (snapshot.error || (!snapshot.headings?.length && !snapshot.buttons?.length && !snapshot.inputs?.length)) {
            return '';
        }
        
        let description = `
=== ACTUAL PAGE STRUCTURE (captured via Playwright CLI) ===
URL: ${snapshot.url}
Title: ${snapshot.title}
Site Type: ${(snapshot as any).siteType || 'generic'}

CRITICAL: Use the EXACT locators shown below. These work on this specific site!

`;

        // Site-specific hints (if available)
        const hints = (snapshot as any).locatorHints;
        if (hints && Object.keys(hints).length > 0) {
            description += `## 🎯 SITE-SPECIFIC LOCATORS (USE THESE EXACTLY!):\n`;
            for (const [category, locators] of Object.entries(hints)) {
                description += `\n### ${category.toUpperCase()}:\n`;
                for (const [name, locator] of Object.entries(locators as Record<string, string>)) {
                    description += `  - ${name}: ${locator}\n`;
                }
            }
            description += '\n';
        }

        // Menu button
        if ((snapshot as any).menuButton) {
            description += `## MENU BUTTON (REQUIRED BEFORE LOGOUT):\n`;
            description += `  - ${(snapshot as any).menuButton.text}: ${(snapshot as any).menuButton.locator}\n`;
            description += `  ⚠️ IMPORTANT: Click Open Menu BEFORE clicking Logout!\n\n`;
        }

        // Cart Badge
        if ((snapshot as any).cartBadge) {
            description += `## CART BADGE:\n`;
            description += `  - Locator: ${(snapshot as any).cartBadge.locator}\n`;
            description += `  ⚠️ Use this to verify cart item count, NOT the cart link!\n\n`;
        }
        
        // Headings
        if (snapshot.headings && snapshot.headings.length > 0) {
            description += `## HEADINGS:\n`;
            snapshot.headings.forEach(h => {
                description += `- H${h.level}: "${h.text}"\n`;
                description += `  Locator: page.getByRole('heading', { name: '${h.text}', level: ${h.level} })\n`;
            });
            description += '\n';
        }
        
        // Inputs with DETAILED locator info
        if (snapshot.inputs && snapshot.inputs.length > 0) {
            description += `## INPUT FIELDS (USE THESE EXACT LOCATORS):\n`;
            snapshot.inputs.forEach(input => {
                description += `- Type: ${input.type}\n`;
                
                // Determine the best locator strategy
                if (input.placeholder) {
                    description += `  Placeholder: "${input.placeholder}"\n`;
                    description += `  ✅ USE THIS: page.getByPlaceholder('${input.placeholder}')\n`;
                } else if (input.accessibleName) {
                    description += `  Accessible Name: "${input.accessibleName}"\n`;
                    description += `  ✅ USE THIS: page.getByRole('textbox', { name: '${input.accessibleName}' })\n`;
                }
                if (input.dataTestId) {
                    description += `  data-test: "${input.dataTestId}"\n`;
                    description += `  Alt Locator: page.locator('[data-test="${input.dataTestId}"]')\n`;
                }
                if (input.label) {
                    description += `  Label: "${input.label}"\n`;
                    description += `  Alt Locator: page.getByLabel('${input.label}')\n`;
                }
                description += '\n';
            });
        }
        
        // Buttons with count warning
        if (snapshot.buttons && snapshot.buttons.length > 0) {
            const buttonCount = snapshot.buttons.filter(b => b.text).length;
            description += `## BUTTONS (${buttonCount} found - USE .first() IF MULTIPLE SIMILAR):\n`;
            snapshot.buttons.forEach(btn => {
                if (btn.text) {
                    description += `- Button: "${btn.text}"\n`;
                    description += `  ✅ USE THIS: page.getByRole('button', { name: '${btn.text}' })`;
                    // Check for duplicates
                    const dupes = snapshot.buttons.filter(b => b.text === btn.text).length;
                    if (dupes > 1) {
                        description += `.first()  ⚠️ Multiple found!`;
                    }
                    description += '\n';
                }
            });
            description += '\n';
        }
        
        // Links with special handling for cart
        if (snapshot.links && snapshot.links.length > 0) {
            description += `## LINKS:\n`;
            const uniqueLinks = snapshot.links.filter((link, index, self) => 
                link.text && self.findIndex(l => l.text === link.text) === index
            ).slice(0, 15);
            
            uniqueLinks.forEach((link: any) => {
                if (link.isCartLink && !link.hasAccessibleName) {
                    description += `- Cart Link (NO TEXT - use CSS):\n`;
                    description += `  ✅ USE THIS: ${link.suggestedLocator || "page.locator('.shopping_cart_link')"}\n`;
                    description += `  ⚠️ DO NOT use getByRole('link', { name: 'Cart' }) - it won't work!\n`;
                } else if (link.text) {
                    description += `- Link: "${link.text}" -> ${link.href}\n`;
                    description += `  Locator: page.getByRole('link', { name: '${link.text}' })\n`;
                }
            });
            description += '\n';
        }
        
        // Forms
        if (snapshot.forms && snapshot.forms.length > 0) {
            description += `## FORMS:\n`;
            snapshot.forms.forEach((form, idx) => {
                description += `- Form ${idx + 1}:\n`;
                description += `  Action: ${form.action}\n`;
                description += `  Method: ${form.method}\n`;
                description += `  Submit Button: "${form.submitButton}"\n`;
                description += `  Fields:\n`;
                form.inputs?.forEach(input => {
                    const name = input.accessibleName || input.placeholder || input.label || input.name;
                    description += `    - ${input.type}: "${name}"\n`;
                });
                description += '\n';
            });
        }

        // Include raw ARIA snapshot if available
        if (snapshot.rawSnapshot) {
            description += `\n## ARIA ACCESSIBILITY TREE:\n`;
            description += `\`\`\`\n${snapshot.rawSnapshot.substring(0, 3000)}\n\`\`\`\n`;
            description += `\nThe ARIA tree above shows the accessibility structure of the page.\n`;
            description += `Use role-based locators that match this structure for best results.\n`;
        }
        
        description += `
=== CRITICAL RULES FOR THIS SITE ===
1. Use SITE-SPECIFIC LOCATORS shown at the top - they are verified!
2. For inputs: Use getByPlaceholder() FIRST, not getByLabel()
3. For cart: Use locator('.shopping_cart_link') NOT getByRole('link', { name: 'Cart' })
4. For cart badge count: Use locator('.shopping_cart_badge')
5. For logout: MUST click "Open Menu" button FIRST, then click Logout
6. For Add to cart: Use .first() - multiple buttons exist!
7. For text assertions: Use { exact: false } for case-insensitive matching
`;
        
        return description;
    }

    /**
     * Clean up CLI service when done
     */
    async dispose(): Promise<void> {
        if (this.cliService) {
            this.cliService.dispose();
            this.cliService = null;
        }
    }
}