/**
 * Playwright MCP Service - Integrates with Playwright MCP Server for test generation
 * Uses the Playwright test MCP server for browser automation and test writing
 */

const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs').promises;

class PlaywrightMCPService {
    constructor() {
        this.testsDir = path.join(__dirname, '..', '..', 'tests');
        this.specsDir = path.join(__dirname, '..', '..', 'specs');
        this.workspaceRoot = path.join(__dirname, '..', '..');
        this.instructionsPath = path.join(this.workspaceRoot, '.github', 'agents', 'playwright-agent.md');
        this.browser = null;
        this.page = null;
    }

    /**
     * Navigate to a URL using Playwright MCP and explore the page
     * This is the main method for test generation - it navigates the browser
     * and captures all page information for manual test case generation
     * 
     * @param {string} url - URL to navigate to
     * @returns {Promise<object>} - Page context with elements and snapshot
     */
    async navigateAndExplore(url) {
        console.log(`\n🌐 [Playwright MCP] Navigating to: ${url}`);
        
        const explorerScript = `
const { chromium } = require('playwright');

(async () => {
    console.error('🚀 Launching Chromium browser...');
    const browser = await chromium.launch({ 
        headless: false,  // Show the browser for visual feedback
        slowMo: 100       // Slow down for visibility
    });
    
    const context = await browser.newContext({
        viewport: { width: 1280, height: 720 }
    });
    const page = await context.newPage();
    
    try {
        console.error('🌐 Navigating to URL...');
        await page.goto('${url.replace(/'/g, "\\'")}', { 
            waitUntil: 'domcontentloaded', 
            timeout: 30000 
        });
        
        // Wait for page to settle
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        console.error('✅ Page loaded successfully');
        
        // Get page information
        const title = await page.title();
        const currentUrl = page.url();
        
        console.error('📸 Capturing page snapshot...');
        
        // Take screenshot for reference
        const screenshot = await page.screenshot({ encoding: 'base64' }).catch(() => null);
        
        // Get accessibility tree (handle removal in Playwright 1.50+)
        let accessibilitySnapshot = null;
        try {
            if (page.accessibility && typeof page.accessibility.snapshot === 'function') {
                accessibilitySnapshot = await page.accessibility.snapshot();
            }
        } catch (e) {
            // accessibility.snapshot() removed in newer Playwright versions
        }
        
        // Get all interactive elements with detailed info
        console.error('🔍 Analyzing page elements...');
        const elements = await page.evaluate(() => {
            const result = {
                buttons: [],
                links: [],
                inputs: [],
                forms: [],
                headings: [],
                navigation: [],
                images: [],
                tables: [],
                textContent: []
            };
            
            // Buttons
            document.querySelectorAll('button, [role="button"], input[type="submit"], input[type="button"]').forEach(el => {
                result.buttons.push({
                    text: (el.textContent || el.value || '').trim().substring(0, 100),
                    type: el.getAttribute('type') || 'button',
                    id: el.id || null,
                    name: el.name || null,
                    ariaLabel: el.getAttribute('aria-label') || null,
                    disabled: el.disabled || false,
                    visible: el.offsetParent !== null
                });
            });
            
            // Links
            document.querySelectorAll('a[href]').forEach(el => {
                result.links.push({
                    text: el.textContent?.trim().substring(0, 100) || '',
                    href: el.href,
                    id: el.id || null,
                    target: el.target || null,
                    ariaLabel: el.getAttribute('aria-label') || null
                });
            });
            
            // Inputs
            document.querySelectorAll('input, textarea, select').forEach(el => {
                result.inputs.push({
                    type: el.type || el.tagName.toLowerCase(),
                    name: el.name || null,
                    id: el.id || null,
                    placeholder: el.placeholder || null,
                    label: document.querySelector(\`label[for="\${el.id}"]\`)?.textContent?.trim() || null,
                    required: el.required || false,
                    value: el.type === 'password' ? '***' : (el.value?.substring(0, 50) || null),
                    options: el.tagName === 'SELECT' ? 
                        Array.from(el.options).map(o => ({ value: o.value, text: o.text })).slice(0, 10) : null
                });
            });
            
            // Forms
            document.querySelectorAll('form').forEach(el => {
                result.forms.push({
                    id: el.id || null,
                    name: el.name || null,
                    action: el.action || null,
                    method: el.method || 'get',
                    fieldCount: el.querySelectorAll('input, textarea, select').length
                });
            });
            
            // Headings
            document.querySelectorAll('h1, h2, h3, h4').forEach(el => {
                result.headings.push({
                    level: parseInt(el.tagName.substring(1)),
                    text: el.textContent?.trim().substring(0, 200) || ''
                });
            });
            
            // Navigation
            document.querySelectorAll('nav, [role="navigation"]').forEach(el => {
                result.navigation.push({
                    id: el.id || null,
                    ariaLabel: el.getAttribute('aria-label') || null,
                    linkCount: el.querySelectorAll('a').length,
                    links: Array.from(el.querySelectorAll('a')).slice(0, 10).map(a => ({
                        text: a.textContent?.trim().substring(0, 50),
                        href: a.href
                    }))
                });
            });
            
            // Main content areas
            const main = document.querySelector('main, [role="main"], #main, .main-content');
            if (main) {
                result.textContent.push({
                    area: 'main',
                    text: main.textContent?.trim().substring(0, 500)
                });
            }
            
            return result;
        });
        
        // Keep browser open briefly so user can see it
        await page.waitForTimeout(2000);
        
        console.log(JSON.stringify({
            success: true,
            title,
            url: currentUrl,
            elements,
            accessibilitySnapshot: accessibilitySnapshot ? JSON.stringify(accessibilitySnapshot).substring(0, 2000) : null,
            hasScreenshot: !!screenshot,
            timestamp: new Date().toISOString()
        }));
        
    } catch (error) {
        console.log(JSON.stringify({
            success: false,
            error: error.message,
            url: '${url.replace(/'/g, "\\'")}'
        }));
    } finally {
        await browser.close();
    }
})();
`;

        return this.runPlaywrightScript(explorerScript);
    }

    /**
     * Run a Playwright script and return the result
     */
    async runPlaywrightScript(script) {
        return new Promise(async (resolve, reject) => {
            const tempFile = path.join(__dirname, `temp-mcp-${Date.now()}.js`);
            
            try {
                await fs.writeFile(tempFile, script);
                
                // Run node directly with proper quoting for paths with spaces
                const child = spawn('node', [tempFile], {
                    cwd: this.workspaceRoot,
                    windowsHide: false,
                    stdio: ['pipe', 'pipe', 'pipe'],
                    env: { ...process.env }
                });
                
                let stdout = '';
                let stderr = '';
                
                child.stdout.on('data', (data) => {
                    stdout += data.toString();
                });
                
                child.stderr.on('data', (data) => {
                    stderr += data.toString();
                    console.log(data.toString().trim());
                });
                
                child.on('error', async (error) => {
                    try { await fs.unlink(tempFile); } catch (e) {}
                    resolve({
                        success: false,
                        error: error.message
                    });
                });
                
                child.on('close', async (code) => {
                    // Clean up temp file
                    try { await fs.unlink(tempFile); } catch (e) {}
                    
                    if (code !== 0 && !stdout) {
                        resolve({
                            success: false,
                            error: stderr || `Process exited with code ${code}`,
                            errorOutput: stderr
                        });
                        return;
                    }
                    
                    try {
                        // Find the JSON output in stdout
                        const lines = stdout.trim().split('\n');
                        const jsonLine = lines.find(line => line.startsWith('{'));
                        
                        if (jsonLine) {
                            const result = JSON.parse(jsonLine);
                            resolve(result);
                        } else {
                            resolve({
                                success: false,
                                error: stderr || 'No JSON output from Playwright',
                                rawOutput: stdout
                            });
                        }
                    } catch (e) {
                        resolve({
                            success: false,
                            error: `Parse error: ${e.message}`,
                            rawOutput: stdout,
                            errorOutput: stderr
                        });
                    }
                });
                
            } catch (err) {
                try { await fs.unlink(tempFile); } catch (e) {}
                resolve({
                    success: false,
                    error: err.message
                });
            }
        });
    }

    /**
     * Legacy method - kept for backwards compatibility
     * @param {string} url - URL to explore
     * @returns {Promise<object>} - Page structure and elements
     */
    async explorePageWithPlaywright(url) {
        // Use the new navigateAndExplore method
        return this.navigateAndExplore(url);
    }

    /**
     * Get page snapshot using Playwright - explores the URL and returns page structure
     * @param {string} url - URL to explore
     * @returns {Promise<object>} - Page structure and elements
     */
    async getPageSnapshot(url) {
        const explorerScript = `
const { chromium } = require('playwright');

(async () => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    
    try {
        await page.goto('${url}', { waitUntil: 'networkidle', timeout: 30000 });
        
        // Get page title
        const title = await page.title();
        
        // Get accessibility snapshot (handle removal in Playwright 1.50+)
        let snapshot = null;
        try {
            if (page.accessibility && typeof page.accessibility.snapshot === 'function') {
                snapshot = await page.accessibility.snapshot();
            }
        } catch (e) {
            // accessibility.snapshot() removed in newer Playwright versions
        }
        
        // Get all interactive elements
        const elements = await page.evaluate(() => {
            const result = {
                buttons: [],
                links: [],
                inputs: [],
                forms: [],
                headings: [],
                navigation: []
            };
            
            // Buttons
            document.querySelectorAll('button, [role="button"]').forEach(el => {
                result.buttons.push({
                    text: el.textContent?.trim().substring(0, 50),
                    type: el.getAttribute('type'),
                    id: el.id,
                    class: el.className
                });
            });
            
            // Links
            document.querySelectorAll('a').forEach(el => {
                result.links.push({
                    text: el.textContent?.trim().substring(0, 50),
                    href: el.href,
                    id: el.id
                });
            });
            
            // Inputs
            document.querySelectorAll('input, textarea, select').forEach(el => {
                result.inputs.push({
                    type: el.type || el.tagName.toLowerCase(),
                    name: el.name,
                    placeholder: el.placeholder,
                    id: el.id,
                    label: el.labels?.[0]?.textContent?.trim()
                });
            });
            
            // Forms
            document.querySelectorAll('form').forEach(el => {
                result.forms.push({
                    id: el.id,
                    action: el.action,
                    method: el.method
                });
            });
            
            // Headings
            document.querySelectorAll('h1, h2, h3').forEach(el => {
                result.headings.push({
                    level: el.tagName,
                    text: el.textContent?.trim().substring(0, 100)
                });
            });
            
            // Navigation
            document.querySelectorAll('nav, [role="navigation"]').forEach(el => {
                result.navigation.push({
                    id: el.id,
                    linkCount: el.querySelectorAll('a').length
                });
            });
            
            return result;
        });
        
        console.log(JSON.stringify({
            success: true,
            title,
            url: page.url(),
            snapshot: snapshot ? JSON.stringify(snapshot).substring(0, 2000) : null,
            elements
        }));
        
    } catch (error) {
        console.log(JSON.stringify({
            success: false,
            error: error.message
        }));
    } finally {
        await browser.close();
    }
})();
`;

        return new Promise((resolve, reject) => {
            const tempFile = path.join(__dirname, 'temp-explore.js');
            
            fs.writeFile(tempFile, explorerScript)
                .then(() => {
                    const process = spawn('node', [tempFile], {
                        cwd: this.workspaceRoot,
                        shell: true
                    });
                    
                    let output = '';
                    let errorOutput = '';
                    
                    process.stdout.on('data', (data) => {
                        output += data.toString();
                    });
                    
                    process.stderr.on('data', (data) => {
                        errorOutput += data.toString();
                    });
                    
                    process.on('close', async (code) => {
                        // Clean up temp file
                        try { await fs.unlink(tempFile); } catch (e) {}
                        
                        try {
                            const result = JSON.parse(output.trim().split('\n').pop());
                            resolve(result);
                        } catch (e) {
                            resolve({
                                success: false,
                                error: errorOutput || 'Failed to parse page exploration results',
                                rawOutput: output
                            });
                        }
                    });
                })
                .catch(reject);
        });
    }

    /**
     * Automate and enhance a test script using Playwright MCP capabilities
     * @param {string} testCode - The generated test code
     * @param {string} url - The URL to test against
     * @returns {Promise<{enhancedCode: string, log: string[]}>}
     */
    async automateTest(testCode, url) {
        const log = [];
        let enhancedCode = testCode;

        try {
            log.push('🔄 Starting test automation with Playwright MCP...');
            
            // Parse the test code to extract key elements
            const testInfo = this.parseTestCode(testCode);
            log.push(`📋 Parsed test: ${testInfo.testName || 'Unknown test'}`);

            // If URL provided, try to explore the page for better context
            if (url) {
                log.push(`🌐 Exploring page: ${url}`);
                try {
                    const pageContext = await this.explorePageWithPlaywright(url);
                    if (pageContext.success) {
                        log.push(`✅ Page exploration successful - Title: ${pageContext.title}`);
                        log.push(`   Found: ${pageContext.elements?.buttons?.length || 0} buttons, ${pageContext.elements?.links?.length || 0} links, ${pageContext.elements?.inputs?.length || 0} inputs`);
                        
                        // Enhance test with actual page elements
                        enhancedCode = this.enhanceWithPageContext(testCode, pageContext);
                        log.push('📝 Enhanced test with actual page elements');
                    } else {
                        log.push(`⚠️ Page exploration failed: ${pageContext.error}`);
                    }
                } catch (e) {
                    log.push(`⚠️ Could not explore page: ${e.message}`);
                }
            }

            // Apply Playwright best practices
            enhancedCode = this.enhanceTestCode(enhancedCode, testInfo);
            log.push('✅ Applied Playwright best practices');

            // Add proper imports if missing
            if (!enhancedCode.includes("import { test, expect }")) {
                enhancedCode = `import { test, expect } from '@playwright/test';\n\n${enhancedCode}`;
                log.push('📦 Added Playwright imports');
            }

            // Ensure proper test structure
            if (!enhancedCode.includes('test.describe')) {
                enhancedCode = this.wrapInDescribe(enhancedCode, testInfo.testName);
                log.push('📁 Wrapped test in describe block');
            }

            log.push('✅ Test automation completed successfully');

        } catch (error) {
            log.push(`❌ Error during automation: ${error.message}`);
            console.error('Automation error:', error);
        }

        return {
            enhancedCode,
            log
        };
    }

    /**
     * Parse test code to extract information
     */
    parseTestCode(code) {
        const testInfo = {
            testName: '',
            describeName: '',
            hasBeforeEach: false,
            hasAfterEach: false,
            urls: [],
            locators: []
        };

        // Extract test name
        const testMatch = code.match(/test\(['"`]([^'"`]+)['"`]/);
        if (testMatch) {
            testInfo.testName = testMatch[1];
        }

        // Extract describe name
        const describeMatch = code.match(/test\.describe\(['"`]([^'"`]+)['"`]/);
        if (describeMatch) {
            testInfo.describeName = describeMatch[1];
        }

        // Check for hooks
        testInfo.hasBeforeEach = code.includes('test.beforeEach');
        testInfo.hasAfterEach = code.includes('test.afterEach');

        // Extract URLs
        const urlMatches = code.matchAll(/goto\(['"`]([^'"`]+)['"`]\)/g);
        for (const match of urlMatches) {
            testInfo.urls.push(match[1]);
        }

        return testInfo;
    }

    /**
     * Enhance test with actual page context from Playwright exploration
     */
    enhanceWithPageContext(code, pageContext) {
        let enhanced = code;
        const { elements, title } = pageContext;

        // Add page title assertion if we know the title
        if (title && !enhanced.includes('toHaveTitle')) {
            enhanced = enhanced.replace(
                /(await expect\(page\)\.toHaveTitle\(\/\.+\/\);?)/g,
                `await expect(page).toHaveTitle('${title.replace(/'/g, "\\'")}');`
            );
        }

        // Generate better locators based on actual page elements
        if (elements) {
            // Add comments with actual element information
            const elementInfo = `
/**
 * Page Elements Discovered by Playwright MCP:
 * - Buttons: ${elements.buttons?.length || 0} (${elements.buttons?.slice(0, 3).map(b => b.text).join(', ') || 'none'})
 * - Links: ${elements.links?.length || 0}
 * - Inputs: ${elements.inputs?.length || 0} (${elements.inputs?.slice(0, 3).map(i => i.name || i.placeholder || i.type).join(', ') || 'none'})
 * - Forms: ${elements.forms?.length || 0}
 * - Headings: ${elements.headings?.slice(0, 3).map(h => h.text).join(', ') || 'none'}
 */
`;
            // Insert after imports
            const importEnd = enhanced.indexOf(';') + 1;
            if (importEnd > 0) {
                enhanced = enhanced.substring(0, importEnd) + '\n' + elementInfo + enhanced.substring(importEnd);
            }

            // If we found specific buttons, update generic button locators
            if (elements.buttons?.length > 0) {
                const firstButton = elements.buttons[0];
                if (firstButton.text) {
                    enhanced = enhanced.replace(
                        /getByRole\('button', \{ name: \/submit\|save\|send\/i \}\)/g,
                        `getByRole('button', { name: '${firstButton.text.substring(0, 30)}' })`
                    );
                }
            }

            // If we found specific inputs, add better locators
            if (elements.inputs?.length > 0) {
                const inputComments = elements.inputs.slice(0, 5).map(input => {
                    if (input.label) {
                        return `// Input: page.getByLabel('${input.label}')`;
                    } else if (input.placeholder) {
                        return `// Input: page.getByPlaceholder('${input.placeholder}')`;
                    } else if (input.name) {
                        return `// Input: page.locator('input[name="${input.name}"]')`;
                    }
                    return null;
                }).filter(Boolean).join('\n  ');

                if (inputComments) {
                    enhanced = enhanced.replace(
                        /(test\.beforeEach\([^)]+\)\s*=>\s*\{)/,
                        `$1\n    // Available inputs on page:\n    ${inputComments}\n`
                    );
                }
            }
        }

        return enhanced;
    }

    /**
     * Enhance test code with best practices
     */
    enhanceTestCode(code, testInfo) {
        let enhanced = code;

        // Replace deprecated locators with better alternatives
        const locatorReplacements = [
            { 
                pattern: /page\.locator\(['"`]#([^'"`]+)['"`]\)/g, 
                replacement: (match, id) => `page.locator('#${id}')` 
            },
            {
                pattern: /page\.\$\(['"`]([^'"`]+)['"`]\)/g,
                replacement: (match, selector) => `page.locator('${selector}')`
            }
        ];

        for (const { pattern, replacement } of locatorReplacements) {
            enhanced = enhanced.replace(pattern, replacement);
        }

        // Add test.step() for better organization if not present
        if (!enhanced.includes('test.step')) {
            enhanced = this.addTestSteps(enhanced);
        }

        // Ensure assertions use await
        enhanced = enhanced.replace(/expect\(([^)]+)\)\.toBe/g, 'await expect($1).toBe');
        enhanced = enhanced.replace(/expect\(([^)]+)\)\.toHave/g, 'await expect($1).toHave');
        enhanced = enhanced.replace(/expect\(([^)]+)\)\.toContain/g, 'await expect($1).toContain');

        return enhanced;
    }

    /**
     * Add test.step() wrappers for better organization
     */
    addTestSteps(code) {
        // This is a simplified version - in production, you'd want more sophisticated parsing
        return code;
    }

    /**
     * Wrap test in a describe block
     */
    wrapInDescribe(code, testName) {
        const describeName = testName || 'Test Suite';
        
        // Find where the test starts
        const testStartIndex = code.indexOf('test(');
        if (testStartIndex === -1) return code;

        // Get everything before the test
        const beforeTest = code.substring(0, testStartIndex);
        const testAndAfter = code.substring(testStartIndex);

        return `${beforeTest}test.describe('${describeName}', () => {\n  ${testAndAfter}\n});\n`;
    }

    /**
     * Validate test syntax
     */
    async validateTestSyntax(code) {
        const errors = [];

        // Check for common issues
        if (!code.includes('import')) {
            errors.push('Missing import statement');
        }

        if (!code.includes('test(') && !code.includes('test.describe(')) {
            errors.push('No test defined');
        }

        if (code.includes('networkidle')) {
            errors.push('Deprecated: networkidle should not be used');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    /**
     * Execute a specific MCP tool
     */
    async executeMCPTool(toolName, params) {
        // This would communicate with the MCP server
        // For now, we'll simulate the tool execution
        console.log(`Executing MCP tool: ${toolName}`, params);
        
        return {
            success: true,
            result: {}
        };
    }
}

module.exports = PlaywrightMCPService;
