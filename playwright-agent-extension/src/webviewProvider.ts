import * as vscode from 'vscode';
import { CopilotLLMService } from './copilotService';
import { PlaywrightService } from './playwrightService';

export class PlaywrightAgentViewProvider implements vscode.WebviewViewProvider {
    public static readonly viewType = 'playwright-agent.mainView';
    private _view?: vscode.WebviewView;
    private generatedCode: string = '';
    private testFilePath: string = '';
    private lastFailedTests: string[] = [];

    constructor(
        private readonly _extensionUri: vscode.Uri,
        private readonly llmService: CopilotLLMService,
        private readonly playwrightService: PlaywrightService
    ) {}

    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken
    ) {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri]
        };

        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

        // Handle messages from the webview
        webviewView.webview.onDidReceiveMessage(async (data) => {
            switch (data.type) {
                case 'generate':
                    await this.handleGenerate(data.prompt, data.url);
                    break;
                case 'automate':
                    await this.handleAutomateWithPOM(data.url);
                    break;
                case 'execute':
                    await this.handleExecute();
                    break;
                case 'heal':
                    await this.handleHeal();
                    break;
                case 'generatePOM':
                    await this.handleGeneratePOM(data.url);
                    break;
            }
        });
    }

    public async generateTestsFromSelection(selection: string) {
        if (this._view) {
            await this.handleGenerate(selection, '');
        }
    }

    private async handleGenerate(prompt: string, url: string) {
        this._view?.webview.postMessage({ type: 'loading', message: 'Generating tests with Copilot...' });
        
        try {
            this.generatedCode = await this.llmService.generateTests(prompt, url);
            this._view?.webview.postMessage({ 
                type: 'generated', 
                code: this.generatedCode 
            });
        } catch (error: any) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: error.message 
            });
        }
    }

    private async handleAutomate() {
        if (!this.generatedCode) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: 'No code to automate. Generate tests first.' 
            });
            return;
        }

        this._view?.webview.postMessage({ type: 'loading', message: 'Saving and enhancing test...' });

        try {
            const enhancedCode = this.playwrightService.enhanceTestCode(this.generatedCode);
            this.generatedCode = enhancedCode;
            this.testFilePath = await this.playwrightService.saveTest(enhancedCode);
            
            this._view?.webview.postMessage({ 
                type: 'automated', 
                code: enhancedCode,
                filePath: this.testFilePath
            });
            
            vscode.window.showInformationMessage(`Test saved to: ${this.testFilePath}`);
        } catch (error: any) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: error.message 
            });
        }
    }

    private async handleAutomateWithPOM(url: string) {
        if (!this.generatedCode) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: 'No code to automate. Generate tests first.' 
            });
            return;
        }

        this._view?.webview.postMessage({ type: 'loading', message: '🥒 Generating BDD features + POM + automation...' });

        try {
            const { pomResult, testCode } = await this.llmService.convertToAutomationWithPOM(this.generatedCode, url);

            const enhancedCode = this.playwrightService.enhanceTestCode(testCode);
            this.generatedCode = enhancedCode;
            this.testFilePath = await this.playwrightService.saveTest(enhancedCode, url);

            // Also generate BDD feature + step definitions
            let bddInfo: { featureFilePath?: string; stepFilePath?: string; scenarioCount?: number } = {};
            try {
                const bddResult = await this.llmService.generateBDDWithPOM(this.generatedCode, url);
                bddInfo = {
                    featureFilePath: bddResult.featureFilePath,
                    stepFilePath: bddResult.stepFilePath,
                    scenarioCount: bddResult.scenarioCount
                };
            } catch (bddErr: any) {
                console.error('BDD generation failed (non-blocking):', bddErr.message);
            }

            this._view?.webview.postMessage({ 
                type: 'automated', 
                code: enhancedCode,
                filePath: this.testFilePath,
                pomGenerated: true,
                pomClass: pomResult.className,
                pomFile: pomResult.filePath,
                bddGenerated: !!bddInfo.featureFilePath,
                bddScenarioCount: bddInfo.scenarioCount || 0
            });

            let msg = `Test saved: ${this.testFilePath} | POM: ${pomResult.filePath}`;
            if (bddInfo.featureFilePath) msg += ` | BDD: ${bddInfo.scenarioCount} scenarios`;
            vscode.window.showInformationMessage(msg);
        } catch (error: any) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: error.message 
            });
        }
    }

    private async handleGeneratePOM(url: string) {
        if (!url) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: 'Please enter a URL to generate POM from.' 
            });
            return;
        }

        this._view?.webview.postMessage({ type: 'loading', message: '🏗️ Generating Page Object Model...' });

        try {
            const pomResult = await this.llmService.generatePOM(url);

            this._view?.webview.postMessage({ 
                type: 'pomGenerated', 
                code: pomResult.code,
                className: pomResult.className,
                filePath: pomResult.filePath
            });

            vscode.window.showInformationMessage(`POM generated: ${pomResult.className} → ${pomResult.filePath}`);
        } catch (error: any) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: error.message 
            });
        }
    }

    private async handleExecute() {
        if (!this.testFilePath) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: 'No test file to execute. Automate the script first.' 
            });
            return;
        }

        this._view?.webview.postMessage({ type: 'loading', message: 'Executing tests...' });

        try {
            const result = await this.playwrightService.executeTestWithTask(this.testFilePath);
            // Store failed test names for healer
            this.lastFailedTests = result.tests
                .filter(t => t.status === 'failed')
                .map(t => t.name);
            this._view?.webview.postMessage({ 
                type: 'executed', 
                message: result.success ? 'All tests passed!' : `${this.lastFailedTests.length} test(s) failed. Try Heal & Re-run.`
            });
        } catch (error: any) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: error.message 
            });
        }
    }

    private async handleHeal() {
        if (!this.testFilePath) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: 'No test file to heal. Generate and automate tests first.' 
            });
            return;
        }

        const scopeMsg = this.lastFailedTests.length > 0
            ? `🩹 Healing ${this.lastFailedTests.length} failed test(s)...`
            : '🩹 Healing tests (full suite)...';
        this._view?.webview.postMessage({ type: 'loading', message: scopeMsg });

        try {
            // Read current test file
            const fs = require('fs');
            let testCode = fs.readFileSync(this.testFilePath, 'utf-8');
            
            // Apply automatic fixes
            testCode = this.applyAutomaticFixes(testCode);
            
            // Save fixed code
            fs.writeFileSync(this.testFilePath, testCode, 'utf-8');
            
            // Re-execute only previously failed tests
            const grepFilter = this.lastFailedTests.length > 0 ? this.lastFailedTests : undefined;
            if (grepFilter) {
                console.log(`Healer: Re-running only ${grepFilter.length} failed test(s)`);
            }
            const result = await this.playwrightService.executeTestWithTask(this.testFilePath, grepFilter);
            
            // Update tracked failures
            const stillFailing = result.tests
                .filter(t => t.status === 'failed')
                .map(t => t.name);
            this.lastFailedTests = stillFailing;
            
            const healMsg = stillFailing.length === 0
                ? '✅ All healed tests passed!'
                : `🩹 Healed & re-ran — ${stillFailing.length} test(s) still failing.`;
            this._view?.webview.postMessage({ 
                type: 'healed', 
                message: healMsg,
                code: testCode
            });
        } catch (error: any) {
            this._view?.webview.postMessage({ 
                type: 'error', 
                message: error.message 
            });
        }
    }

    private applyAutomaticFixes(code: string): string {
        let fixed = code;
        
        // Remove markdown code fences
        fixed = fixed.replace(/^```typescript\s*\n?/gm, '');
        fixed = fixed.replace(/^```\s*$/gm, '');
        
        // Fix getByLabel to getByPlaceholder for common fields
        fixed = fixed.replace(/getByLabel\(['"]Username['"]\)/g, "getByPlaceholder('Username')");
        fixed = fixed.replace(/getByLabel\(['"]Password['"]\)/g, "getByPlaceholder('Password')");
        
        // Fix cart link locator
        fixed = fixed.replace(/getByRole\(['"]link['"],\s*\{\s*name:\s*['"]cart['"]\s*\}\)/gi, "locator('.shopping_cart_link')");
        
        // Fix invalid URLs
        fixed = fixed.replace(/https:saucedemo/g, 'https://www.saucedemo');
        fixed = fixed.replace(/https:\/\/saucedemo\.com/g, 'https://www.saucedemo.com');
        
        return fixed;
    }

    private _getHtmlForWebview(webview: vscode.Webview): string {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Playwright Agent</title>
    <style>
        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background: var(--vscode-editor-background);
            padding: 12px;
        }
        .section {
            margin-bottom: 16px;
        }
        label {
            display: block;
            margin-bottom: 6px;
            font-weight: 600;
            color: var(--vscode-foreground);
        }
        input, textarea {
            width: 100%;
            padding: 8px;
            border: 1px solid var(--vscode-input-border);
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border-radius: 4px;
            font-family: inherit;
            font-size: inherit;
        }
        input:focus, textarea:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        textarea {
            min-height: 100px;
            resize: vertical;
        }
        .button-group {
            display: flex;
            flex-direction: column;
            gap: 8px;
            margin-bottom: 16px;
        }
        button {
            width: 100%;
            padding: 10px 16px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-weight: 600;
            font-size: 13px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            transition: opacity 0.2s;
        }
        button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        button:hover:not(:disabled) {
            opacity: 0.9;
        }
        .btn-primary {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        .btn-secondary {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .btn-success {
            background: #22c55e;
            color: white;
        }
        .btn-heal {
            background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
            color: white;
        }
        .btn-heal:disabled {
            background: #666;
            opacity: 0.6;
        }
        .code-panel {
            background: var(--vscode-editor-background);
            border: 1px solid var(--vscode-panel-border);
            border-radius: 4px;
            padding: 12px;
            margin-top: 16px;
        }
        .code-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
        }
        .code-header h3 {
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: var(--vscode-descriptionForeground);
        }
        pre {
            background: var(--vscode-textBlockQuote-background);
            padding: 12px;
            border-radius: 4px;
            overflow-x: auto;
            font-family: var(--vscode-editor-font-family);
            font-size: 12px;
            line-height: 1.5;
            max-height: 300px;
            overflow-y: auto;
        }
        .status {
            padding: 8px 12px;
            border-radius: 4px;
            margin-bottom: 12px;
            font-size: 12px;
        }
        .status.loading {
            background: var(--vscode-inputValidation-infoBackground);
            border: 1px solid var(--vscode-inputValidation-infoBorder);
        }
        .status.error {
            background: var(--vscode-inputValidation-errorBackground);
            border: 1px solid var(--vscode-inputValidation-errorBorder);
        }
        .status.success {
            background: var(--vscode-inputValidation-infoBackground);
            border: 1px solid #22c55e;
        }
        .hidden {
            display: none;
        }
        .workflow-steps {
            display: flex;
            justify-content: space-between;
            margin-bottom: 16px;
            padding: 8px;
            background: var(--vscode-textBlockQuote-background);
            border-radius: 4px;
        }
        .step {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 4px;
        }
        .step-number {
            width: 24px;
            height: 24px;
            border-radius: 50%;
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 12px;
            font-weight: 600;
        }
        .step.active .step-number {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        .step.completed .step-number {
            background: #22c55e;
            color: white;
        }
        .step-label {
            font-size: 10px;
            text-transform: uppercase;
            color: var(--vscode-descriptionForeground);
        }
        .info-box {
            background: var(--vscode-textBlockQuote-background);
            border-left: 3px solid var(--vscode-button-background);
            padding: 10px;
            margin-bottom: 16px;
            font-size: 12px;
        }
    </style>
</head>
<body>
    <div class="info-box">
        🤖 Uses <strong>GitHub Copilot</strong> for AI-powered test generation. No API keys needed!
    </div>

    <div class="workflow-steps">
        <div class="step active" id="step1">
            <div class="step-number">1</div>
            <div class="step-label">Generate</div>
        </div>
        <div class="step" id="step2">
            <div class="step-number">2</div>
            <div class="step-label">Automate</div>
        </div>
        <div class="step" id="step3">
            <div class="step-number">3</div>
            <div class="step-label">Execute</div>
        </div>
    </div>

    <div id="statusBar" class="status hidden"></div>

    <div class="section">
        <label for="urlInput">Target URL (optional)</label>
        <input type="url" id="urlInput" placeholder="https://example.com">
    </div>

    <div class="section">
        <label for="promptInput">Test Requirements</label>
        <textarea id="promptInput" placeholder="Describe what you want to test...&#10;&#10;Example: Test the login functionality with valid and invalid credentials. Verify error messages are shown correctly."></textarea>
    </div>

    <div class="button-group">
        <button class="btn-primary" id="generateBtn">
            ⚡ Generate Tests
        </button>
        <button class="btn-secondary" id="automateBtn" disabled>
            🔧 Automate Script
        </button>
        <button class="btn-success" id="executeBtn" disabled>
            ▶️ Execute Tests
        </button>
        <button class="btn-heal" id="healBtn" disabled>
            🩹 Heal & Re-run
        </button>
    </div>

    <div class="code-panel" id="codePanel">
        <div class="code-header">
            <h3 id="codePanelTitle">Generated Code</h3>
            <button class="btn-secondary" id="copyBtn" style="width: auto; padding: 4px 8px; font-size: 11px;">
                📋 Copy
            </button>
        </div>
        <pre id="codeOutput">// Generated test code will appear here...</pre>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        
        const urlInput = document.getElementById('urlInput');
        const promptInput = document.getElementById('promptInput');
        const generateBtn = document.getElementById('generateBtn');
        const automateBtn = document.getElementById('automateBtn');
        const executeBtn = document.getElementById('executeBtn');
        const healBtn = document.getElementById('healBtn');
        const copyBtn = document.getElementById('copyBtn');
        const codeOutput = document.getElementById('codeOutput');
        const codePanelTitle = document.getElementById('codePanelTitle');
        const statusBar = document.getElementById('statusBar');
        
        const step1 = document.getElementById('step1');
        const step2 = document.getElementById('step2');
        const step3 = document.getElementById('step3');

        generateBtn.addEventListener('click', () => {
            const prompt = promptInput.value.trim();
            if (!prompt) {
                showStatus('Please enter test requirements', 'error');
                return;
            }
            vscode.postMessage({
                type: 'generate',
                prompt: prompt,
                url: urlInput.value.trim()
            });
        });

        automateBtn.addEventListener('click', () => {
            vscode.postMessage({ type: 'automate', usePOM: true, url: urlInput.value.trim() });
        });

        executeBtn.addEventListener('click', () => {
            vscode.postMessage({ type: 'execute' });
        });

        healBtn.addEventListener('click', () => {
            vscode.postMessage({ type: 'heal' });
        });

        copyBtn.addEventListener('click', () => {
            navigator.clipboard.writeText(codeOutput.textContent);
            showStatus('Code copied to clipboard!', 'success');
        });

        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.type) {
                case 'loading':
                    showStatus(message.message, 'loading');
                    break;
                case 'generated':
                    hideStatus();
                    codeOutput.textContent = message.code;
                    codeOutput.scrollTop = 0;
                    codePanelTitle.textContent = '📋 Manual Test Cases (BDD)';
                    automateBtn.disabled = false;
                    updateSteps(1);
                    break;
                case 'automated':
                    hideStatus();
                    codeOutput.textContent = message.code;
                    codeOutput.scrollTop = 0;
                    codePanelTitle.textContent = '✅ Automation Script (Playwright)';
                    executeBtn.disabled = false;
                    healBtn.disabled = false;
                    updateSteps(2);
                    if (message.pomGenerated) {
                        showStatus('Test saved: ' + message.filePath + ' | POM: ' + message.pomClass, 'success');
                    } else {
                        showStatus('Test saved: ' + message.filePath, 'success');
                    }
                    break;
                case 'executed':
                    hideStatus();
                    updateSteps(3);
                    showStatus(message.message, 'success');
                    break;
                case 'healed':
                    hideStatus();
                    codeOutput.textContent = message.code;
                    codeOutput.scrollTop = 0;
                    codePanelTitle.textContent = '🩹 Healed Automation Script';
                    showStatus(message.message, 'success');
                    break;
                case 'pomGenerated':
                    hideStatus();
                    codeOutput.textContent = message.code;
                    showStatus('POM generated: ' + message.className + ' → ' + message.filePath, 'success');
                    break;
                case 'error':
                    showStatus(message.message, 'error');
                    break;
            }
        });

        function showStatus(message, type) {
            statusBar.textContent = message;
            statusBar.className = 'status ' + type;
        }

        function hideStatus() {
            statusBar.className = 'status hidden';
        }

        function updateSteps(completedStep) {
            step1.className = completedStep >= 1 ? 'step completed' : 'step active';
            step2.className = completedStep >= 2 ? 'step completed' : (completedStep >= 1 ? 'step active' : 'step');
            step3.className = completedStep >= 3 ? 'step completed' : (completedStep >= 2 ? 'step active' : 'step');
        }
    </script>
</body>
</html>`;
    }
}
