import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { PageSnapshot, InputInfo, ButtonInfo, LinkInfo, HeadingInfo } from './mcpBrowserService';

/**
 * Result of POM generation
 */
export interface POMGenerationResult {
    className: string;
    fileName: string;
    filePath: string;
    code: string;
    pageName: string;
}

/**
 * POMGeneratorService - Generates Page Object Model classes from MCP page snapshots.
 * 
 * Produces maintainable POM classes that:
 * - Expose locators as readonly properties
 * - Provide action methods for user interactions (fill, click, navigate)
 * - Provide assertion helper methods
 * - Follow Playwright best practices (getByRole, getByPlaceholder, etc.)
 */
export class POMGeneratorService {

    /**
     * Get the pages directory path
     */
    getPagesDirectory(): string {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            return path.join(workspaceFolders[0].uri.fsPath, 'pages');
        }
        return path.join(__dirname, '..', '..', 'pages');
    }

    /**
     * Save a POM class to the pages/ directory
     */
    async savePOMFile(code: string, fileName: string): Promise<string> {
        const pagesDir = this.getPagesDirectory();
        if (!fs.existsSync(pagesDir)) {
            fs.mkdirSync(pagesDir, { recursive: true });
        }

        const filePath = path.join(pagesDir, fileName);
        fs.writeFileSync(filePath, code, 'utf-8');

        // Open in editor
        try {
            const doc = await vscode.workspace.openTextDocument(filePath);
            await vscode.window.showTextDocument(doc, { preview: false });
        } catch (e) {
            console.log('Could not open POM file in editor:', e);
        }

        return filePath;
    }

    /**
     * Generate a POM class from a page snapshot (rule-based fallback).
     * Used when Copilot is unavailable.
     */
    generatePOMFromSnapshot(snapshot: PageSnapshot, pageName?: string): POMGenerationResult {
        const resolvedName = pageName || this.inferPageName(snapshot);
        const className = this.toClassName(resolvedName);
        const fileName = this.toFileName(resolvedName);

        const code = this.buildPOMClass(className, snapshot);

        return {
            className,
            fileName,
            filePath: '',
            code,
            pageName: resolvedName
        };
    }

    /**
     * Infer a page name from a snapshot URL/title
     */
    private inferPageName(snapshot: PageSnapshot): string {
        // Try title first
        if (snapshot.title && snapshot.title !== 'Unknown') {
            const cleaned = snapshot.title
                .replace(/[\|–—]/g, ' ')
                .split(' ')
                .slice(0, 3)
                .join(' ')
                .trim();
            if (cleaned.length >= 3) {
                return cleaned;
            }
        }

        // Try URL path
        if (snapshot.url) {
            try {
                const urlObj = new URL(snapshot.url);
                const pathParts = urlObj.pathname.split('/').filter(Boolean);
                if (pathParts.length > 0) {
                    return pathParts[pathParts.length - 1]
                        .replace(/\.(html|htm|php|aspx)$/i, '')
                        .replace(/[-_]/g, ' ');
                }
                // Use hostname
                return urlObj.hostname.replace('www.', '').split('.')[0];
            } catch { }
        }

        return 'GenericPage';
    }

    /**
     * Convert a name to a PascalCase class name ending in "Page"
     */
    private toClassName(name: string): string {
        const pascal = name
            .replace(/[^a-zA-Z0-9\s]/g, '')
            .split(/\s+/)
            .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join('');
        return pascal.endsWith('Page') ? pascal : pascal + 'Page';
    }

    /**
     * Convert a name to a kebab-case filename
     */
    private toFileName(name: string): string {
        const kebab = name
            .replace(/[^a-zA-Z0-9\s]/g, '')
            .trim()
            .toLowerCase()
            .replace(/\s+/g, '-');
        const base = kebab.endsWith('-page') ? kebab : kebab + '-page';
        return base + '.ts';
    }

    /**
     * Build a full POM class from snapshot data
     */
    private buildPOMClass(className: string, snapshot: PageSnapshot): string {
        const url = snapshot.url || 'https://example.com';
        const lines: string[] = [];

        lines.push(`import { type Locator, type Page, expect } from '@playwright/test';`);
        lines.push('');
        lines.push(`/**`);
        lines.push(` * Page Object Model for: ${snapshot.title || 'Unknown'}`);
        lines.push(` * URL: ${url}`);
        lines.push(` * Auto-generated from MCP page snapshot`);
        lines.push(` */`);
        lines.push(`export class ${className} {`);
        lines.push(`    readonly page: Page;`);
        lines.push('');

        // --- Locator properties ---
        const locatorDeclarations: string[] = [];
        const locatorAssignments: string[] = [];

        // Inputs
        if (snapshot.inputs && snapshot.inputs.length > 0) {
            for (const input of snapshot.inputs) {
                const { propName, locatorExpr } = this.inputLocator(input);
                if (propName && locatorExpr) {
                    locatorDeclarations.push(`    readonly ${propName}: Locator;`);
                    locatorAssignments.push(`        this.${propName} = ${locatorExpr};`);
                }
            }
        }

        // Buttons
        if (snapshot.buttons && snapshot.buttons.length > 0) {
            const seen = new Set<string>();
            for (const btn of snapshot.buttons) {
                const { propName, locatorExpr } = this.buttonLocator(btn);
                if (propName && locatorExpr && !seen.has(propName)) {
                    seen.add(propName);
                    locatorDeclarations.push(`    readonly ${propName}: Locator;`);
                    locatorAssignments.push(`        this.${propName} = ${locatorExpr};`);
                }
            }
        }

        // Links
        if (snapshot.links && snapshot.links.length > 0) {
            const seen = new Set<string>();
            for (const link of snapshot.links) {
                const { propName, locatorExpr } = this.linkLocator(link);
                if (propName && locatorExpr && !seen.has(propName)) {
                    seen.add(propName);
                    locatorDeclarations.push(`    readonly ${propName}: Locator;`);
                    locatorAssignments.push(`        this.${propName} = ${locatorExpr};`);
                }
            }
        }

        // Headings
        if (snapshot.headings && snapshot.headings.length > 0) {
            for (const heading of snapshot.headings) {
                const { propName, locatorExpr } = this.headingLocator(heading);
                if (propName && locatorExpr) {
                    locatorDeclarations.push(`    readonly ${propName}: Locator;`);
                    locatorAssignments.push(`        this.${propName} = ${locatorExpr};`);
                }
            }
        }

        // Write locator declarations
        for (const decl of locatorDeclarations) {
            lines.push(decl);
        }
        lines.push('');

        // Constructor
        lines.push(`    constructor(page: Page) {`);
        lines.push(`        this.page = page;`);
        for (const assign of locatorAssignments) {
            lines.push(assign);
        }
        lines.push(`    }`);
        lines.push('');

        // --- Navigation method ---
        lines.push(`    /**`);
        lines.push(`     * Navigate to this page`);
        lines.push(`     */`);
        lines.push(`    async goto() {`);
        lines.push(`        await this.page.goto('${url}');`);
        lines.push(`    }`);
        lines.push('');

        // --- Action methods for inputs (fill) ---
        if (snapshot.inputs && snapshot.inputs.length > 0) {
            for (const input of snapshot.inputs) {
                const { propName } = this.inputLocator(input);
                if (propName) {
                    const methodName = 'fill' + propName.charAt(0).toUpperCase() + propName.slice(1).replace(/Input$/, '');
                    lines.push(`    async ${methodName}(value: string) {`);
                    lines.push(`        await this.${propName}.fill(value);`);
                    lines.push(`    }`);
                    lines.push('');
                }
            }
        }

        // --- Action methods for buttons (click) ---
        if (snapshot.buttons && snapshot.buttons.length > 0) {
            const seen = new Set<string>();
            for (const btn of snapshot.buttons) {
                const { propName } = this.buttonLocator(btn);
                if (propName && !seen.has(propName)) {
                    seen.add(propName);
                    const methodName = 'click' + propName.charAt(0).toUpperCase() + propName.slice(1).replace(/Button$/, '');
                    lines.push(`    async ${methodName}() {`);
                    lines.push(`        await this.${propName}.click();`);
                    lines.push(`    }`);
                    lines.push('');
                }
            }
        }

        // --- Action methods for links (click) ---
        if (snapshot.links && snapshot.links.length > 0) {
            const seen = new Set<string>();
            for (const link of snapshot.links) {
                const { propName } = this.linkLocator(link);
                if (propName && !seen.has(propName)) {
                    seen.add(propName);
                    const methodName = 'clickOn' + propName.charAt(0).toUpperCase() + propName.slice(1).replace(/Link$/, '');
                    lines.push(`    async ${methodName}() {`);
                    lines.push(`        await this.${propName}.click();`);
                    lines.push(`    }`);
                    lines.push('');
                }
            }
        }

        // --- Assertion helpers ---
        lines.push(`    /**`);
        lines.push(`     * Verify the page is loaded by checking the URL`);
        lines.push(`     */`);
        lines.push(`    async expectToBeOnPage() {`);
        const urlPath = this.extractUrlPattern(url);
        lines.push(`        await expect(this.page).toHaveURL(${urlPath});`);
        lines.push(`    }`);
        lines.push('');

        if (snapshot.headings && snapshot.headings.length > 0) {
            const mainHeading = snapshot.headings.find(h => h.level === 1) || snapshot.headings[0];
            const { propName } = this.headingLocator(mainHeading);
            if (propName) {
                lines.push(`    /**`);
                lines.push(`     * Verify the main heading is visible`);
                lines.push(`     */`);
                lines.push(`    async expectHeadingVisible() {`);
                lines.push(`        await expect(this.${propName}).toBeVisible();`);
                lines.push(`    }`);
                lines.push('');
            }
        }

        lines.push('}');
        lines.push('');

        return lines.join('\n');
    }

    /**
     * Build locator info for an input
     */
    private inputLocator(input: InputInfo): { propName: string; locatorExpr: string } {
        const name = input.placeholder || input.accessibleName || input.label || input.name || input.id || '';
        if (!name) {
            return { propName: '', locatorExpr: '' };
        }

        const propName = this.toCamelCase(name) + 'Input';

        let locatorExpr: string;
        if (input.placeholder) {
            locatorExpr = `page.getByPlaceholder('${this.escapeQuotes(input.placeholder)}')`;
        } else if (input.accessibleName) {
            locatorExpr = `page.getByRole('textbox', { name: '${this.escapeQuotes(input.accessibleName)}' })`;
        } else if (input.label) {
            locatorExpr = `page.getByLabel('${this.escapeQuotes(input.label)}')`;
        } else if (input.dataTestId) {
            locatorExpr = `page.locator('[data-test="${this.escapeQuotes(input.dataTestId)}"]')`;
        } else {
            locatorExpr = `page.locator('[name="${this.escapeQuotes(name)}"]')`;
        }

        return { propName, locatorExpr };
    }

    /**
     * Build locator info for a button
     */
    private buttonLocator(btn: ButtonInfo): { propName: string; locatorExpr: string } {
        const name = btn.text || '';
        if (!name) {
            return { propName: '', locatorExpr: '' };
        }

        const propName = this.toCamelCase(name) + 'Button';
        const locatorExpr = `page.getByRole('button', { name: '${this.escapeQuotes(name)}' })`;

        return { propName, locatorExpr };
    }

    /**
     * Build locator info for a link
     */
    private linkLocator(link: LinkInfo): { propName: string; locatorExpr: string } {
        const name = link.text || '';
        if (!name || name.length > 60) {
            return { propName: '', locatorExpr: '' };
        }

        const propName = this.toCamelCase(name) + 'Link';
        const locatorExpr = `page.getByRole('link', { name: '${this.escapeQuotes(name)}' })`;

        return { propName, locatorExpr };
    }

    /**
     * Build locator info for a heading
     */
    private headingLocator(heading: HeadingInfo): { propName: string; locatorExpr: string } {
        const name = heading.text || '';
        if (!name) {
            return { propName: '', locatorExpr: '' };
        }

        const propName = this.toCamelCase(name) + 'Heading';
        const locatorExpr = `page.getByRole('heading', { name: '${this.escapeQuotes(name)}', level: ${heading.level} })`;

        return { propName, locatorExpr };
    }

    /**
     * Convert a display name to camelCase property name
     */
    private toCamelCase(name: string): string {
        const words = name.replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/);
        if (words.length === 0) return 'unknown';
        return words
            .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
            .join('');
    }

    /**
     * Escape single quotes in locator strings
     */
    private escapeQuotes(s: string): string {
        return s.replace(/'/g, "\\'");
    }

    /**
     * Extract a URL pattern for assertions
     */
    private extractUrlPattern(url: string): string {
        try {
            const urlObj = new URL(url);
            const pathname = urlObj.pathname;
            if (pathname && pathname !== '/') {
                return `/${pathname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`;
            }
            return `'${url}'`;
        } catch {
            return `'${url}'`;
        }
    }

    /**
     * Generate a test file that uses a POM class
     */
    generateTestWithPOM(pomResult: POMGenerationResult, testCode: string): string {
        // Calculate relative import path from tests/ to pages/
        const importPath = '../pages/' + pomResult.fileName.replace(/\.ts$/, '');
        const importStatement = `import { ${pomResult.className} } from '${importPath}';`;

        // If the test code already has an import for this POM, return as-is
        if (testCode.includes(pomResult.className)) {
            return testCode;
        }

        // Add the POM import after the playwright import
        if (testCode.includes("import { test, expect } from '@playwright/test';")) {
            return testCode.replace(
                "import { test, expect } from '@playwright/test';",
                `import { test, expect } from '@playwright/test';\n${importStatement}`
            );
        }

        // Prepend both imports
        return `import { test, expect } from '@playwright/test';\n${importStatement}\n\n${testCode}`;
    }
}
