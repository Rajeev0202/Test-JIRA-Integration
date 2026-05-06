import * as vscode from 'vscode';
import * as https from 'https';
import * as http from 'http';
import * as path from 'path';
import * as fs from 'fs';

/**
 * JIRA Issue structure
 */
export interface JiraIssue {
    key: string;
    id: string;
    summary: string;
    description: string;
    status: string;
    issueType: string;
    priority: string;
    labels: string[];
    components: string[];
    assignee?: string;
    reporter?: string;
    acceptanceCriteria?: string;
    url: string;
}

/**
 * JIRA configuration
 */
export interface JiraConfig {
    baseUrl: string;
    email: string;
    apiToken: string;
    projectKey?: string;
}

/**
 * JIRA test execution status
 */
export type JiraTestStatus = 'PASS' | 'FAIL' | 'BLOCKED' | 'IN_PROGRESS';

/**
 * JiraService - Handles all communication with JIRA REST API
 * Uses Basic Auth with email + API token (Atlassian Cloud)
 * or Personal Access Token (JIRA Server/Data Center)
 */
export class JiraService {
    private config: JiraConfig | null = null;
    private outputChannel: vscode.OutputChannel;

    constructor() {
        this.outputChannel = vscode.window.createOutputChannel('Playwright Agent - JIRA');
    }

    /**
     * Initialize JIRA configuration from VS Code settings or environment
     */
    async initialize(): Promise<boolean> {
        // Load .env file from workspace root if it exists
        const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (workspaceRoot) {
            const envPath = path.join(workspaceRoot, '.env');
            if (fs.existsSync(envPath)) {
                try {
                    const envContent = fs.readFileSync(envPath, 'utf-8');
                    for (const line of envContent.split('\n')) {
                        const trimmed = line.trim();
                        if (!trimmed || trimmed.startsWith('#')) { continue; }
                        const eqIndex = trimmed.indexOf('=');
                        if (eqIndex > 0) {
                            const key = trimmed.substring(0, eqIndex).trim();
                            const value = trimmed.substring(eqIndex + 1).trim();
                            if (!process.env[key]) {
                                process.env[key] = value;
                            }
                        }
                    }
                    this.log('Loaded .env file from workspace root');
                } catch (e: any) {
                    this.log(`Failed to load .env file: ${e.message}`);
                }
            }
        }

        const vsConfig = vscode.workspace.getConfiguration('playwright-agent.jira');
        const baseUrl = vsConfig.get<string>('baseUrl') || process.env.JIRA_BASE_URL;
        const email = vsConfig.get<string>('email') || process.env.JIRA_EMAIL;
        const apiToken = vsConfig.get<string>('apiToken') || process.env.JIRA_API_TOKEN;
        const projectKey = vsConfig.get<string>('projectKey') || process.env.JIRA_PROJECT_KEY;

        if (!baseUrl || !email || !apiToken) {
            this.log('JIRA configuration incomplete. Set via Settings or environment variables.');
            return false;
        }

        this.config = {
            baseUrl: baseUrl.replace(/\/+$/, ''),
            email,
            apiToken,
            projectKey
        };

        // Validate connection
        try {
            await this.testConnection();
            this.log(`Connected to JIRA: ${this.config.baseUrl}`);
            return true;
        } catch (error: any) {
            this.log(`JIRA connection failed: ${error.message}`);
            this.config = null;
            return false;
        }
    }

    /**
     * Configure JIRA interactively via VS Code input boxes
     */
    async configureInteractively(): Promise<boolean> {
        const baseUrl = await vscode.window.showInputBox({
            prompt: 'Enter JIRA Base URL',
            placeHolder: 'https://your-domain.atlassian.net',
            validateInput: (v) => (!v || !v.startsWith('http')) ? 'Enter a valid URL' : null
        });
        if (!baseUrl) { return false; }

        const email = await vscode.window.showInputBox({
            prompt: 'Enter JIRA Email / Username',
            placeHolder: 'your-email@company.com'
        });
        if (!email) { return false; }

        const apiToken = await vscode.window.showInputBox({
            prompt: 'Enter JIRA API Token (generated from Atlassian account settings)',
            placeHolder: 'Your API token',
            password: true
        });
        if (!apiToken) { return false; }

        const projectKey = await vscode.window.showInputBox({
            prompt: 'Default JIRA Project Key (optional)',
            placeHolder: 'e.g., PROJ, QA, TEST'
        });

        // Save to VS Code settings
        const config = vscode.workspace.getConfiguration('playwright-agent.jira');
        await config.update('baseUrl', baseUrl.replace(/\/+$/, ''), vscode.ConfigurationTarget.Global);
        await config.update('email', email, vscode.ConfigurationTarget.Global);
        await config.update('apiToken', apiToken, vscode.ConfigurationTarget.Global);
        if (projectKey) {
            await config.update('projectKey', projectKey, vscode.ConfigurationTarget.Global);
        }

        return this.initialize();
    }

    /**
     * Test JIRA connection
     */
    async testConnection(): Promise<void> {
        await this.makeRequest('GET', '/rest/api/2/myself');
    }

    /**
     * Fetch a JIRA issue by key (e.g., PROJ-123)
     */
    async getIssue(issueKey: string): Promise<JiraIssue> {
        const data = await this.makeRequest('GET', `/rest/api/2/issue/${encodeURIComponent(issueKey)}?fields=summary,description,status,issuetype,priority,labels,components,assignee,reporter,customfield_10016`);

        const fields = data.fields;
        return {
            key: data.key,
            id: data.id,
            summary: fields.summary || '',
            description: this.extractText(fields.description),
            status: fields.status?.name || 'Unknown',
            issueType: fields.issuetype?.name || 'Unknown',
            priority: fields.priority?.name || 'Medium',
            labels: fields.labels || [],
            components: (fields.components || []).map((c: any) => c.name),
            assignee: fields.assignee?.displayName,
            reporter: fields.reporter?.displayName,
            acceptanceCriteria: this.extractText(fields.customfield_10016),
            url: `${this.config!.baseUrl}/browse/${data.key}`
        };
    }

    /**
     * Search JIRA issues using JQL
     */
    async searchIssues(jql: string, maxResults: number = 20): Promise<JiraIssue[]> {
        const data = await this.makeRequest('POST', '/rest/api/2/search', {
            jql,
            maxResults,
            fields: ['summary', 'description', 'status', 'issuetype', 'priority', 'labels', 'components', 'assignee', 'reporter']
        });

        return (data.issues || []).map((issue: any) => {
            const fields = issue.fields;
            return {
                key: issue.key,
                id: issue.id,
                summary: fields.summary || '',
                description: this.extractText(fields.description),
                status: fields.status?.name || 'Unknown',
                issueType: fields.issuetype?.name || 'Unknown',
                priority: fields.priority?.name || 'Medium',
                labels: fields.labels || [],
                components: (fields.components || []).map((c: any) => c.name),
                assignee: fields.assignee?.displayName,
                reporter: fields.reporter?.displayName,
                url: `${this.config!.baseUrl}/browse/${issue.key}`
            };
        });
    }

    /**
     * Add a comment to a JIRA issue
     */
    async addComment(issueKey: string, commentBody: string): Promise<void> {
        await this.makeRequest('POST', `/rest/api/2/issue/${encodeURIComponent(issueKey)}/comment`, {
            body: commentBody
        });
        this.log(`Comment added to ${issueKey}`);
    }

    /**
     * Transition a JIRA issue to a new status
     */
    async transitionIssue(issueKey: string, targetStatusName: string): Promise<boolean> {
        try {
            // Get available transitions
            const transData = await this.makeRequest('GET', `/rest/api/2/issue/${encodeURIComponent(issueKey)}/transitions`);
            const transitions = transData.transitions || [];

            const match = transitions.find((t: any) =>
                t.name.toLowerCase() === targetStatusName.toLowerCase() ||
                t.to?.name?.toLowerCase() === targetStatusName.toLowerCase()
            );

            if (!match) {
                const available = transitions.map((t: any) => `${t.name} → ${t.to?.name}`).join(', ');
                this.log(`No transition to "${targetStatusName}" found for ${issueKey}. Available: ${available}`);
                return false;
            }

            await this.makeRequest('POST', `/rest/api/2/issue/${encodeURIComponent(issueKey)}/transitions`, {
                transition: { id: match.id }
            });

            this.log(`${issueKey} transitioned to "${match.to?.name || targetStatusName}"`);
            return true;
        } catch (error: any) {
            this.log(`Failed to transition ${issueKey}: ${error.message}`);
            return false;
        }
    }

    /**
     * Update custom fields on an issue (e.g., test execution status)
     */
    async updateIssueFields(issueKey: string, fields: Record<string, any>): Promise<void> {
        await this.makeRequest('PUT', `/rest/api/2/issue/${encodeURIComponent(issueKey)}`, {
            fields
        });
        this.log(`Fields updated on ${issueKey}`);
    }

    /**
     * Add a label to an issue
     */
    async addLabel(issueKey: string, label: string): Promise<void> {
        await this.makeRequest('PUT', `/rest/api/2/issue/${encodeURIComponent(issueKey)}`, {
            update: {
                labels: [{ add: label }]
            }
        });
        this.log(`Label "${label}" added to ${issueKey}`);
    }

    /**
     * Remove a label from an issue
     */
    async removeLabel(issueKey: string, label: string): Promise<void> {
        await this.makeRequest('PUT', `/rest/api/2/issue/${encodeURIComponent(issueKey)}`, {
            update: {
                labels: [{ remove: label }]
            }
        });
        this.log(`Label "${label}" removed from ${issueKey}`);
    }

    /**
     * Check if JIRA is configured and connected
     */
    isConfigured(): boolean {
        return this.config !== null;
    }

    /**
     * Get base URL
     */
    getBaseUrl(): string {
        return this.config?.baseUrl || '';
    }

    /**
     * Extract plain text from JIRA's Atlassian Document Format (ADF) or plain text
     */
    private extractText(field: any): string {
        if (!field) { return ''; }
        if (typeof field === 'string') {
            // Strip JIRA smart-link format: [text|url|smart-link] → url
            return field.replace(/\[([^\]|]+)\|([^\]|]+)\|smart-link\]/g, '$2');
        }

        // Handle Atlassian Document Format (ADF)
        if (field.type === 'doc' && Array.isArray(field.content)) {
            return this.extractADFText(field);
        }

        return JSON.stringify(field);
    }

    /**
     * Recursively extract text from ADF nodes
     */
    private extractADFText(node: any): string {
        if (!node) { return ''; }
        if (node.type === 'text') { return node.text || ''; }

        if (Array.isArray(node.content)) {
            const parts = node.content.map((child: any) => this.extractADFText(child));
            // Add newlines for block-level elements
            if (['paragraph', 'heading', 'listItem', 'bulletList', 'orderedList', 'blockquote'].includes(node.type)) {
                return parts.join('') + '\n';
            }
            return parts.join('');
        }

        return '';
    }

    /**
     * Make an authenticated request to JIRA REST API
     */
    private makeRequest(method: string, endpoint: string, body?: any): Promise<any> {
        if (!this.config) {
            throw new Error('JIRA is not configured. Run "Playwright: Configure JIRA" first.');
        }

        return new Promise((resolve, reject) => {
            const urlObj = new URL(endpoint, this.config!.baseUrl);
            const isHttps = urlObj.protocol === 'https:';
            const auth = Buffer.from(`${this.config!.email}:${this.config!.apiToken}`).toString('base64');

            const options: http.RequestOptions = {
                hostname: urlObj.hostname,
                port: urlObj.port || (isHttps ? 443 : 80),
                path: urlObj.pathname + urlObj.search,
                method,
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            };

            const transport = isHttps ? https : http;
            const req = transport.request(options, (res) => {
                let responseData = '';
                res.on('data', (chunk) => { responseData += chunk; });
                res.on('end', () => {
                    if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                        try {
                            resolve(responseData ? JSON.parse(responseData) : {});
                        } catch {
                            resolve(responseData);
                        }
                    } else if (res.statusCode === 204) {
                        resolve({});
                    } else {
                        let errMsg = `JIRA API error ${res.statusCode}: ${res.statusMessage}`;
                        try {
                            const errBody = JSON.parse(responseData);
                            if (errBody.errorMessages?.length) {
                                errMsg += ` - ${errBody.errorMessages.join(', ')}`;
                            }
                            if (errBody.errors) {
                                errMsg += ` - ${JSON.stringify(errBody.errors)}`;
                            }
                        } catch { /* ignore parse error */ }
                        reject(new Error(errMsg));
                    }
                });
            });

            req.on('error', (err) => {
                reject(new Error(`JIRA request failed: ${err.message}`));
            });

            // Set a reasonable timeout
            req.setTimeout(30000, () => {
                req.destroy();
                reject(new Error('JIRA request timed out after 30 seconds'));
            });

            if (body) {
                req.write(JSON.stringify(body));
            }
            req.end();
        });
    }

    private log(message: string) {
        const timestamp = new Date().toISOString();
        this.outputChannel.appendLine(`[${timestamp}] ${message}`);
        console.log(`[JIRA] ${message}`);
    }

    dispose() {
        this.outputChannel.dispose();
    }
}
