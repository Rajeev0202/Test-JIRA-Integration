/**
 * MCP Client - Handles communication with Playwright MCP Server
 * Uses JSON-RPC over stdio to communicate with the MCP server
 */

const { spawn } = require('child_process');
const path = require('path');
const readline = require('readline');

class MCPClient {
    constructor() {
        this.mcpProcess = null;
        this.requestId = 0;
        this.pendingRequests = new Map();
        this.isInitialized = false;
        this.workspaceRoot = path.join(__dirname, '..', '..');
    }

    /**
     * Initialize and start the MCP server
     */
    async initialize() {
        if (this.isInitialized) {
            return true;
        }

        return new Promise((resolve, reject) => {
            console.log('🔄 Starting Playwright MCP Server...');

            this.mcpProcess = spawn('npx', ['playwright', 'run-test-mcp-server'], {
                cwd: this.workspaceRoot,
                shell: true,
                stdio: ['pipe', 'pipe', 'pipe']
            });

            // Handle stdout for JSON-RPC responses
            const rl = readline.createInterface({
                input: this.mcpProcess.stdout,
                terminal: false
            });

            rl.on('line', (line) => {
                try {
                    const response = JSON.parse(line);
                    if (response.id && this.pendingRequests.has(response.id)) {
                        const { resolve, reject } = this.pendingRequests.get(response.id);
                        this.pendingRequests.delete(response.id);
                        
                        if (response.error) {
                            reject(new Error(response.error.message));
                        } else {
                            resolve(response.result);
                        }
                    }
                } catch (e) {
                    // Not JSON, might be log output
                    console.log('[MCP]', line);
                }
            });

            // Handle stderr
            this.mcpProcess.stderr.on('data', (data) => {
                console.error('[MCP Error]', data.toString());
            });

            this.mcpProcess.on('error', (err) => {
                console.error('MCP Server error:', err);
                reject(err);
            });

            this.mcpProcess.on('close', (code) => {
                console.log(`MCP Server closed with code: ${code}`);
                this.isInitialized = false;
            });

            // Wait for server to be ready
            setTimeout(() => {
                this.isInitialized = true;
                console.log('✅ Playwright MCP Server started');
                resolve(true);
            }, 3000);
        });
    }

    /**
     * Send a JSON-RPC request to the MCP server
     */
    async sendRequest(method, params = {}) {
        if (!this.isInitialized) {
            await this.initialize();
        }

        return new Promise((resolve, reject) => {
            const id = ++this.requestId;
            const request = {
                jsonrpc: '2.0',
                id,
                method,
                params
            };

            this.pendingRequests.set(id, { resolve, reject });

            // Send request to MCP server
            this.mcpProcess.stdin.write(JSON.stringify(request) + '\n');

            // Timeout after 30 seconds
            setTimeout(() => {
                if (this.pendingRequests.has(id)) {
                    this.pendingRequests.delete(id);
                    reject(new Error('MCP request timeout'));
                }
            }, 30000);
        });
    }

    /**
     * Setup page for testing (navigates browser to URL)
     */
    async setupPage(url, plan) {
        try {
            const result = await this.sendRequest('generator_setup_page', {
                seedFile: path.join(this.workspaceRoot, 'seed.spec.ts'),
                plan: plan
            });
            return result;
        } catch (error) {
            console.error('Setup page error:', error);
            throw error;
        }
    }

    /**
     * Take a browser snapshot (accessibility tree)
     */
    async browserSnapshot() {
        try {
            const result = await this.sendRequest('browser_snapshot', {});
            return result;
        } catch (error) {
            console.error('Browser snapshot error:', error);
            throw error;
        }
    }

    /**
     * Navigate browser to URL
     */
    async navigate(url) {
        try {
            const result = await this.sendRequest('browser_navigate', { url });
            return result;
        } catch (error) {
            console.error('Navigate error:', error);
            throw error;
        }
    }

    /**
     * Click an element on the page
     */
    async click(element, ref) {
        try {
            const result = await this.sendRequest('browser_click', {
                element,
                ref
            });
            return result;
        } catch (error) {
            console.error('Click error:', error);
            throw error;
        }
    }

    /**
     * Type text into an element
     */
    async type(element, ref, text) {
        try {
            const result = await this.sendRequest('browser_type', {
                element,
                ref,
                text,
                submit: false
            });
            return result;
        } catch (error) {
            console.error('Type error:', error);
            throw error;
        }
    }

    /**
     * Generate locator for an element
     */
    async generateLocator(element, ref) {
        try {
            const result = await this.sendRequest('browser_generate_locator', {
                element,
                ref
            });
            return result;
        } catch (error) {
            console.error('Generate locator error:', error);
            throw error;
        }
    }

    /**
     * Write test to file
     */
    async writeTest(fileName, code) {
        try {
            const result = await this.sendRequest('generator_write_test', {
                fileName,
                code
            });
            return result;
        } catch (error) {
            console.error('Write test error:', error);
            throw error;
        }
    }

    /**
     * Run tests
     */
    async runTests(locations = [], projects = ['chromium']) {
        try {
            const result = await this.sendRequest('test_run', {
                locations,
                projects
            });
            return result;
        } catch (error) {
            console.error('Run tests error:', error);
            throw error;
        }
    }

    /**
     * List existing tests
     */
    async listTests() {
        try {
            const result = await this.sendRequest('test_list', {});
            return result;
        } catch (error) {
            console.error('List tests error:', error);
            throw error;
        }
    }

    /**
     * Run custom Playwright code
     */
    async runCode(code, intent) {
        try {
            const result = await this.sendRequest('browser_run_code', {
                code,
                intent
            });
            return result;
        } catch (error) {
            console.error('Run code error:', error);
            throw error;
        }
    }

    /**
     * Close the MCP server
     */
    close() {
        if (this.mcpProcess) {
            this.mcpProcess.kill();
            this.mcpProcess = null;
            this.isInitialized = false;
            console.log('MCP Server closed');
        }
    }
}

// Singleton instance
let mcpClient = null;

function getMCPClient() {
    if (!mcpClient) {
        mcpClient = new MCPClient();
    }
    return mcpClient;
}

module.exports = { MCPClient, getMCPClient };
