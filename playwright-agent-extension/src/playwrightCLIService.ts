import * as vscode from 'vscode';
import { spawn } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

/**
 * Interface for page element information
 */
export interface CLIPageElement {
    role: string;
    name: string;
    tag?: string;
    text?: string;
    placeholder?: string;
    type?: string;
    href?: string;
    locator?: string;
}

/**
 * Interface for page snapshot from CLI
 */
export interface CLIPageSnapshot {
    url: string;
    title: string;
    elements: CLIPageElement[];
    forms: CLIFormInfo[];
    links: CLILinkInfo[];
    buttons: CLIButtonInfo[];
    inputs: CLIInputInfo[];
    headings: CLIHeadingInfo[];
    ariaTree?: string;
    error?: string;
}

export interface CLIFormInfo {
    action?: string;
    method?: string;
    inputs: CLIInputInfo[];
    submitButton?: string;
}

export interface CLILinkInfo {
    text: string;
    href: string;
    locator?: string;
}

export interface CLIButtonInfo {
    text: string;
    type?: string;
    locator?: string;
}

export interface CLIInputInfo {
    name?: string;
    type: string;
    label?: string;
    placeholder?: string;
    locator?: string;
    required?: boolean;
}

export interface CLIHeadingInfo {
    text: string;
    level: number;
}

/**
 * PlaywrightCLIService - Uses Playwright CLI commands for browser automation
 * 
 * Replaces the MCP server approach with direct CLI commands.
 * Benefits:
 * - No persistent server process needed
 * - Simpler architecture
 * - Uses official Playwright CLI (launched Jan 2026)
 * - Better integration with Playwright's built-in features
 */
export class PlaywrightCLIService {
    private workspaceFolder: string;
    private outputChannel: vscode.OutputChannel;
    private tempDir: string;

    constructor() {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            this.workspaceFolder = workspaceFolders[0].uri.fsPath;
        } else {
            this.workspaceFolder = process.cwd();
        }
        
        this.outputChannel = vscode.window.createOutputChannel('Playwright CLI');
        this.tempDir = path.join(this.workspaceFolder, '.playwright-cli-temp');
        
        // Ensure temp directory exists
        if (!fs.existsSync(this.tempDir)) {
            fs.mkdirSync(this.tempDir, { recursive: true });
        }
    }

    private log(message: string): void {
        console.log(`[PlaywrightCLI] ${message}`);
        this.outputChannel.appendLine(`[${new Date().toLocaleTimeString()}] ${message}`);
    }

    /**
     * Execute a Playwright CLI command
     */
    private async execPlaywrightCommand(args: string[], timeout: number = 30000): Promise<string> {
        return new Promise((resolve, reject) => {
            const npxPath = process.platform === 'win32' ? 'npx.cmd' : 'npx';
            const fullArgs = ['playwright', ...args];
            
            this.log(`Executing: npx ${fullArgs.join(' ')}`);
            
            const proc = spawn(npxPath, fullArgs, {
                cwd: this.workspaceFolder,
                shell: true,
                env: { ...process.env }
            });

            let stdout = '';
            let stderr = '';

            proc.stdout?.on('data', (data) => {
                stdout += data.toString();
            });

            proc.stderr?.on('data', (data) => {
                stderr += data.toString();
            });

            const timer = setTimeout(() => {
                proc.kill();
                reject(new Error(`Command timed out after ${timeout}ms`));
            }, timeout);

            proc.on('close', (code) => {
                clearTimeout(timer);
                if (code === 0) {
                    resolve(stdout);
                } else {
                    reject(new Error(`Command failed with code ${code}: ${stderr}`));
                }
            });

            proc.on('error', (error) => {
                clearTimeout(timer);
                reject(error);
            });
        });
    }

    /**
     * Run a Node.js script directly
     */
    private async runNodeScript(scriptPath: string, timeout: number = 60000): Promise<string> {
        return new Promise((resolve, reject) => {
            this.log(`Running Node script: ${scriptPath}`);
            this.log(`Working directory: ${this.workspaceFolder}`);
            
            const proc = spawn('node', [scriptPath], {
                cwd: this.workspaceFolder,
                shell: false,
                windowsHide: false,
                env: { ...process.env }
            });

            let stdout = '';
            let stderr = '';

            proc.stdout?.on('data', (data) => {
                const output = data.toString();
                stdout += output;
                this.log(`[Node stdout] ${output.trim()}`);
            });

            proc.stderr?.on('data', (data) => {
                const output = data.toString();
                stderr += output;
                this.log(`[Node stderr] ${output.trim()}`);
            });

            const timer = setTimeout(() => {
                proc.kill();
                reject(new Error(`Script timed out after ${timeout}ms`));
            }, timeout);

            proc.on('close', (code) => {
                clearTimeout(timer);
                if (code === 0) {
                    this.log(`Script completed successfully`);
                    resolve(stdout);
                } else {
                    reject(new Error(`Script failed with code ${code}: ${stderr}`));
                }
            });

            proc.on('error', (error) => {
                clearTimeout(timer);
                this.log(`Script error: ${error.message}`);
                reject(error);
            });
        });
    }

    /**
     * Capture page snapshot using Playwright CLI
     * Uses the `playwright snapshot` command (available since Jan 2026)
     */
    async capturePageSnapshot(url: string): Promise<CLIPageSnapshot> {
        this.log(`Capturing snapshot for: ${url}`);
        
        try {
            // Method 1: Try using playwright snapshot command (new in 2026)
            const snapshotResult = await this.captureWithSnapshotCommand(url);
            if (snapshotResult && !snapshotResult.error) {
                return snapshotResult;
            }
        } catch (e) {
            this.log(`Snapshot command failed, falling back to script method: ${e}`);
        }

        // Method 2: Fallback to running a capture script
        this.log(`Using script-based capture for: ${url}`);
        return await this.captureWithScript(url);
    }

    /**
     * Try to use the new `playwright snapshot` CLI command
     */
    private async captureWithSnapshotCommand(url: string): Promise<CLIPageSnapshot> {
        const outputFile = path.join(this.tempDir, `snapshot-${Date.now()}.json`);
        
        try {
            // New Playwright CLI command for capturing accessibility snapshot
            await this.execPlaywrightCommand([
                'snapshot',
                url,
                '--output', outputFile,
                '--format', 'json',
                '--browser', 'chromium'
            ], 60000);

            if (fs.existsSync(outputFile)) {
                const data = JSON.parse(fs.readFileSync(outputFile, 'utf-8'));
                fs.unlinkSync(outputFile); // Clean up
                return this.parseSnapshotData(url, data);
            }
        } catch (error) {
            this.log(`Snapshot command not available or failed: ${error}`);
        }

        throw new Error('Snapshot command not available');
    }

    /**
     * Capture page using a Playwright script (fallback method)
     */
    private async captureWithScript(url: string): Promise<CLIPageSnapshot> {
        const scriptPath = path.join(this.tempDir, 'capture-script.js');
        const outputPath = path.join(this.tempDir, `capture-${Date.now()}.json`);
        
        this.log(`captureWithScript - scriptPath: ${scriptPath}`);
        this.log(`captureWithScript - outputPath: ${outputPath}`);
        this.log(`captureWithScript - workspaceFolder: ${this.workspaceFolder}`);
        
        // Escape paths for JavaScript string
        const escapedOutputPath = outputPath.replace(/\\/g, '\\\\');
        const playwrightPath = path.join(this.workspaceFolder, 'node_modules', 'playwright').replace(/\\/g, '\\\\');

        // Create capture script - use explicit path to playwright
        const captureScript = `
const { chromium } = require('${playwrightPath}');
const fs = require('fs');

(async () => {
    console.log('Starting browser...');
    const browser = await chromium.launch({ headless: false });
    const page = await browser.newPage();
    
    try {
        console.log('Navigating to: ${url}');
        await page.goto('${url}', { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForTimeout(1000);
        
        const title = await page.title();
        const currentUrl = page.url();
        console.log('Page loaded:', title);
        
        // Get accessibility tree (handle both old and new API)
        let snapshot = null;
        try {
            if (page.accessibility) {
                snapshot = await page.accessibility.snapshot({ interestingOnly: true });
            }
        } catch(e) {}
        if (!snapshot) {
            try {
                snapshot = await page.locator('body').ariaSnapshot();
            } catch(e) {}
        }
        
        // Get all interactive elements
        const elements = await page.evaluate(() => {
            const result = {
                inputs: [],
                buttons: [],
                links: [],
                forms: [],
                headings: []
            };
            
            // Inputs
            document.querySelectorAll('input, textarea, select').forEach(el => {
                result.inputs.push({
                    tag: el.tagName.toLowerCase(),
                    type: el.getAttribute('type') || 'text',
                    name: el.getAttribute('name'),
                    id: el.getAttribute('id'),
                    placeholder: el.getAttribute('placeholder'),
                    'aria-label': el.getAttribute('aria-label'),
                    'data-testid': el.getAttribute('data-testid'),
                    required: el.hasAttribute('required')
                });
            });
            
            // Buttons
            document.querySelectorAll('button, [role="button"], input[type="submit"], input[type="button"]').forEach(el => {
                result.buttons.push({
                    text: el.textContent?.trim() || el.getAttribute('value') || '',
                    type: el.getAttribute('type'),
                    name: el.getAttribute('name'),
                    'aria-label': el.getAttribute('aria-label'),
                    'data-testid': el.getAttribute('data-testid')
                });
            });
            
            // Links
            document.querySelectorAll('a[href]').forEach(el => {
                result.links.push({
                    text: el.textContent?.trim() || '',
                    href: el.getAttribute('href'),
                    'aria-label': el.getAttribute('aria-label')
                });
            });
            
            // Forms
            document.querySelectorAll('form').forEach(form => {
                result.forms.push({
                    action: form.getAttribute('action'),
                    method: form.getAttribute('method'),
                    id: form.getAttribute('id'),
                    name: form.getAttribute('name')
                });
            });
            
            // Headings
            document.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(el => {
                result.headings.push({
                    level: parseInt(el.tagName[1]),
                    text: el.textContent?.trim() || ''
                });
            });
            
            return result;
        });
        
        const output = {
            url: currentUrl,
            title: title,
            accessibilityTree: snapshot,
            elements: elements
        };
        
        fs.writeFileSync('${escapedOutputPath}', JSON.stringify(output, null, 2));
        console.log('✅ Page analysis complete! Found:',
            (elements.inputs?.length || 0), 'inputs,',
            (elements.buttons?.length || 0), 'buttons,',
            (elements.links?.length || 0), 'links,',
            (elements.forms?.length || 0), 'forms,',
            (elements.headings?.length || 0), 'headings');
        console.log('Browser will close in 8 seconds...');
        await page.waitForTimeout(8000);
    } finally {
        await browser.close();
        console.log('Browser closed');
    }
})().catch(err => {
    console.error('Capture script error:', err.message);
    process.exit(1);
});
`;

        fs.writeFileSync(scriptPath, captureScript);
        this.log(`Created capture script at: ${scriptPath}`);

        try {
            // Run the capture script directly with Node.js
            await this.runNodeScript(scriptPath);
            this.log(`Script executed successfully`);

            if (fs.existsSync(outputPath)) {
                const data = JSON.parse(fs.readFileSync(outputPath, 'utf-8'));
                this.log(`Captured page: ${data.title} (${data.elements?.inputs?.length || 0} inputs, ${data.elements?.buttons?.length || 0} buttons)`);
                
                // Clean up temp files
                try {
                    fs.unlinkSync(scriptPath);
                    fs.unlinkSync(outputPath);
                } catch (e) {
                    // Ignore cleanup errors
                }
                
                return this.convertToSnapshot(data);
            } else {
                this.log(`Output file not found: ${outputPath}`);
            }
        } catch (error: any) {
            this.log(`Script execution failed: ${error.message}`);
            
            // Clean up
            try {
                if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath);
                if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
            } catch (e) {
                // Ignore cleanup errors
            }
            
            return {
                url: url,
                title: '',
                elements: [],
                forms: [],
                links: [],
                buttons: [],
                inputs: [],
                headings: [],
                error: error.message
            };
        }

        return {
            url: url,
            title: '',
            elements: [],
            forms: [],
            links: [],
            buttons: [],
            inputs: [],
            headings: [],
            error: 'Failed to capture page'
        };
    }

    /**
     * Parse snapshot data from CLI output
     */
    private parseSnapshotData(url: string, data: any): CLIPageSnapshot {
        return {
            url: data.url || url,
            title: data.title || '',
            elements: data.elements || [],
            forms: data.forms || [],
            links: data.links || [],
            buttons: data.buttons || [],
            inputs: data.inputs || [],
            headings: data.headings || [],
            ariaTree: data.ariaTree || data.snapshot
        };
    }

    /**
     * Convert captured data to snapshot format
     */
    private convertToSnapshot(data: any): CLIPageSnapshot {
        const elements: CLIPageElement[] = [];
        
        // Convert inputs
        const inputs: CLIInputInfo[] = (data.elements?.inputs || []).map((el: any) => ({
            name: el.name,
            type: el.type,
            label: el['aria-label'],
            placeholder: el.placeholder,
            locator: this.generateLocator(el, 'input'),
            required: el.required
        }));

        // Convert buttons
        const buttons: CLIButtonInfo[] = (data.elements?.buttons || []).map((el: any) => ({
            text: el.text,
            type: el.type,
            locator: this.generateLocator(el, 'button')
        }));

        // Convert links
        const links: CLILinkInfo[] = (data.elements?.links || []).map((el: any) => ({
            text: el.text,
            href: el.href,
            locator: this.generateLocator(el, 'link')
        }));

        // Convert forms
        const forms: CLIFormInfo[] = (data.elements?.forms || []).map((form: any) => ({
            action: form.action,
            method: form.method,
            inputs: [],
            submitButton: undefined
        }));

        // Convert headings
        const headings: CLIHeadingInfo[] = (data.elements?.headings || []).map((h: any) => ({
            text: h.text,
            level: h.level
        }));

        // Build elements from accessibility tree
        if (data.accessibilityTree) {
            this.extractElementsFromTree(data.accessibilityTree, elements);
        }

        return {
            url: data.url,
            title: data.title,
            elements,
            forms,
            links,
            buttons,
            inputs,
            headings,
            ariaTree: JSON.stringify(data.accessibilityTree, null, 2)
        };
    }

    /**
     * Extract elements from accessibility tree
     */
    private extractElementsFromTree(node: any, elements: CLIPageElement[], depth: number = 0): void {
        if (!node) return;

        if (node.role && node.role !== 'none' && node.role !== 'generic') {
            elements.push({
                role: node.role,
                name: node.name || '',
                text: node.value || node.name || ''
            });
        }

        if (node.children) {
            for (const child of node.children) {
                this.extractElementsFromTree(child, elements, depth + 1);
            }
        }
    }

    /**
     * Generate Playwright locator for an element
     */
    private generateLocator(el: any, type: string): string {
        // Prefer data-testid
        if (el['data-testid']) {
            return `page.getByTestId('${el['data-testid']}')`;
        }
        
        // For inputs, prefer placeholder
        if (type === 'input' && el.placeholder) {
            return `page.getByPlaceholder('${el.placeholder}')`;
        }
        
        // For buttons/links, use role with name
        if (type === 'button' && el.text) {
            return `page.getByRole('button', { name: '${el.text}' })`;
        }
        
        if (type === 'link' && el.text) {
            return `page.getByRole('link', { name: '${el.text}' })`;
        }
        
        // Fallback to aria-label
        if (el['aria-label']) {
            return `page.getByLabel('${el['aria-label']}')`;
        }
        
        // Fallback to name/id
        if (el.name) {
            return `page.locator('[name="${el.name}"]')`;
        }
        
        if (el.id) {
            return `page.locator('#${el.id}')`;
        }
        
        return '';
    }

    /**
     * Format page snapshot for LLM consumption
     */
    formatPageStructure(snapshot: CLIPageSnapshot): string {
        if (!snapshot || snapshot.error) {
            return `Error capturing page: ${snapshot?.error || 'Unknown error'}`;
        }

        let output = `## Page Analysis (via Playwright CLI)\n`;
        output += `URL: ${snapshot.url}\n`;
        output += `Title: ${snapshot.title}\n\n`;

        // Inputs section
        if (snapshot.inputs.length > 0) {
            output += `### Input Fields (${snapshot.inputs.length})\n`;
            for (const input of snapshot.inputs) {
                output += `- **${input.type}** input`;
                if (input.placeholder) output += ` [placeholder: "${input.placeholder}"]`;
                if (input.label) output += ` [label: "${input.label}"]`;
                if (input.name) output += ` [name: "${input.name}"]`;
                if (input.locator) output += `\n  Locator: \`${input.locator}\``;
                output += '\n';
            }
            output += '\n';
        }

        // Buttons section
        if (snapshot.buttons.length > 0) {
            output += `### Buttons (${snapshot.buttons.length})\n`;
            for (const btn of snapshot.buttons) {
                output += `- "${btn.text}"`;
                if (btn.type) output += ` [type: ${btn.type}]`;
                if (btn.locator) output += `\n  Locator: \`${btn.locator}\``;
                output += '\n';
            }
            output += '\n';
        }

        // Links section
        if (snapshot.links.length > 0) {
            output += `### Links (${snapshot.links.length})\n`;
            for (const link of snapshot.links.slice(0, 10)) { // Limit to first 10
                output += `- "${link.text}" → ${link.href}`;
                if (link.locator) output += `\n  Locator: \`${link.locator}\``;
                output += '\n';
            }
            if (snapshot.links.length > 10) {
                output += `... and ${snapshot.links.length - 10} more links\n`;
            }
            output += '\n';
        }

        // Headings section
        if (snapshot.headings.length > 0) {
            output += `### Headings\n`;
            for (const h of snapshot.headings) {
                output += `- H${h.level}: "${h.text}"\n`;
            }
            output += '\n';
        }

        // Forms section
        if (snapshot.forms.length > 0) {
            output += `### Forms (${snapshot.forms.length})\n`;
            for (const form of snapshot.forms) {
                output += `- Form`;
                if (form.action) output += ` [action: ${form.action}]`;
                if (form.method) output += ` [method: ${form.method}]`;
                output += '\n';
            }
            output += '\n';
        }

        return output;
    }

    /**
     * Take a screenshot using Playwright CLI
     */
    async takeScreenshot(url: string, outputPath?: string): Promise<string> {
        const screenshotPath = outputPath || path.join(this.tempDir, `screenshot-${Date.now()}.png`);
        
        try {
            await this.execPlaywrightCommand([
                'screenshot',
                url,
                screenshotPath,
                '--browser', 'chromium'
            ], 30000);
            
            this.log(`Screenshot saved to: ${screenshotPath}`);
            return screenshotPath;
        } catch (error: any) {
            this.log(`Screenshot failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Open Playwright codegen for the URL
     */
    async openCodegen(url: string): Promise<void> {
        this.log(`Opening codegen for: ${url}`);
        
        // Run codegen in a new terminal
        const terminal = vscode.window.createTerminal('Playwright Codegen');
        terminal.show();
        terminal.sendText(`npx playwright codegen ${url}`);
    }

    /**
     * Generate PDF from URL
     */
    async generatePDF(url: string, outputPath?: string): Promise<string> {
        const pdfPath = outputPath || path.join(this.tempDir, `page-${Date.now()}.pdf`);
        
        try {
            await this.execPlaywrightCommand([
                'pdf',
                url,
                pdfPath
            ], 30000);
            
            this.log(`PDF saved to: ${pdfPath}`);
            return pdfPath;
        } catch (error: any) {
            this.log(`PDF generation failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Clean up temp files
     */
    cleanup(): void {
        try {
            if (fs.existsSync(this.tempDir)) {
                const files = fs.readdirSync(this.tempDir);
                for (const file of files) {
                    fs.unlinkSync(path.join(this.tempDir, file));
                }
                fs.rmdirSync(this.tempDir);
            }
        } catch (e) {
            this.log(`Cleanup error: ${e}`);
        }
    }

    /**
     * Dispose the service
     */
    dispose(): void {
        this.cleanup();
    }
}
