/**
 * Playwright Agent UI - Frontend Application
 */

class PlaywrightAgentApp {
    constructor() {
        this.currentSessionId = null;
        this.generatedCode = '';
        this.testFileName = '';
        this.testFilePath = '';
        this.lastExecutionResult = null;
        
        this.initializeElements();
        this.attachEventListeners();
        this.loadHistory();
        this.addLog('Application initialized', 'info');
    }

    initializeElements() {
        // Input elements
        this.urlInput = document.getElementById('urlInput');
        this.promptInput = document.getElementById('promptInput');
        
        // Buttons
        this.generateBtn = document.getElementById('generateBtn');
        this.automateBtn = document.getElementById('automateBtn');
        this.executeBtn = document.getElementById('executeBtn');
        this.healBtn = document.getElementById('healBtn');
        this.settingsBtn = document.getElementById('settingsBtn');
        this.historyBtn = document.getElementById('historyBtn');
        this.copyCodeBtn = document.getElementById('copyCodeBtn');
        this.downloadCodeBtn = document.getElementById('downloadCodeBtn');
        
        // Output elements
        this.generatedCodeEl = document.getElementById('generatedCode');
        this.resultStatus = document.getElementById('resultStatus');
        this.resultsPlaceholder = document.getElementById('resultsPlaceholder');
        this.resultsContent = document.getElementById('resultsContent');
        this.resultSummary = document.getElementById('resultSummary');
        this.resultOutput = document.getElementById('resultOutput');
        this.logEntries = document.getElementById('logEntries');
        
        // Test file selector
        this.testFileSelect = document.getElementById('testFileSelect');
        this.refreshTestFilesBtn = document.getElementById('refreshTestFilesBtn');
        
        // Workflow steps
        this.steps = document.querySelectorAll('.step');
        
        // Modals
        this.settingsModal = document.getElementById('settingsModal');
        this.historyModal = document.getElementById('historyModal');
        this.historyList = document.getElementById('historyList');
        
        // Loading overlay
        this.loadingOverlay = document.getElementById('loadingOverlay');
        this.loadingMessage = document.getElementById('loadingMessage');
        
        // Log panel
        this.logPanel = document.getElementById('logPanel');
        this.logPanelHeader = document.getElementById('logPanelHeader');
    }

    attachEventListeners() {
        // Main action buttons
        this.generateBtn.addEventListener('click', () => this.generateTests());
        this.automateBtn.addEventListener('click', () => this.automateScript());
        this.executeBtn.addEventListener('click', () => this.executeTests());
        this.healBtn.addEventListener('click', () => this.healTests());
        
        // Toolbar buttons
        this.settingsBtn.addEventListener('click', () => this.openModal(this.settingsModal));
        this.historyBtn.addEventListener('click', () => {
            this.loadHistory();
            this.openModal(this.historyModal);
        });
        
        // Code actions
        this.copyCodeBtn.addEventListener('click', () => this.copyCode());
        this.downloadCodeBtn.addEventListener('click', () => this.downloadCode());
        
        // Test file selector
        this.testFileSelect.addEventListener('change', () => this.onTestFileSelected());
        this.refreshTestFilesBtn.addEventListener('click', () => this.loadTestFiles());
        
        // Load test files on init
        this.loadTestFiles();
        
        // Modal close buttons
        document.getElementById('closeSettingsBtn').addEventListener('click', () => this.closeModal(this.settingsModal));
        document.getElementById('cancelSettingsBtn').addEventListener('click', () => this.closeModal(this.settingsModal));
        document.getElementById('saveSettingsBtn').addEventListener('click', () => this.saveSettings());
        document.getElementById('closeHistoryBtn').addEventListener('click', () => this.closeModal(this.historyModal));
        
        // Modal overlay clicks
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                this.closeModal(e.target.closest('.modal'));
            });
        });
        
        // Log panel toggle
        this.logPanelHeader.addEventListener('click', () => {
            this.logPanel.classList.toggle('collapsed');
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!this.generateBtn.disabled) this.generateTests();
                }
            }
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });
    }

    // ===================================
    // API Calls
    // ===================================

    async generateTests() {
        const prompt = this.promptInput.value.trim();
        const url = this.urlInput.value.trim();

        if (!prompt) {
            this.showNotification('Please enter test requirements', 'error');
            return;
        }

        if (!url) {
            this.showNotification('Please enter the website URL to test', 'error');
            return;
        }

        this.showLoading('Analyzing page and generating test cases...');
        this.addLog('🚀 Starting test case generation...', 'info');
        this.addLog(`🌐 Target URL: ${url}`, 'info');
        this.addLog('🔍 Capturing page structure...', 'info');
        
        this.updateStep(1);

        try {
            const response = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt, url })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.details || errorData.error || `Server error (${response.status})`);
            }

            const data = await response.json();

            if (data.success) {
                this.currentSessionId = data.sessionId;
                this.generatedCode = data.generatedTest;
                this.displayGeneratedCode(data.generatedTest, 'manual');
                this.automateBtn.disabled = false;
                this.updateStep(1, 'completed');
                this.updateStep(2);
                
                // Log navigation steps from Playwright MCP
                if (data.navigationLog && data.navigationLog.length > 0) {
                    data.navigationLog.forEach(log => {
                        this.addLog(log, log.includes('✅') ? 'success' : 'info');
                    });
                }
                
                // Log MCP context information
                if (data.pageContext) {
                    this.addLog(`📋 MANUAL Test Cases Generated`, 'success');
                    this.addLog(`   📄 Page: ${data.pageContext.title}`, 'info');
                    this.addLog(`   🔘 Discovered ${data.pageContext.elementCounts.buttons} buttons`, 'info');
                    this.addLog(`   🔗 Discovered ${data.pageContext.elementCounts.links} links`, 'info');
                    this.addLog(`   📝 Discovered ${data.pageContext.elementCounts.inputs} input fields`, 'info');
                    this.addLog(`   📋 Discovered ${data.pageContext.elementCounts.forms} forms`, 'info');
                    this.showNotification('Manual test cases generated!', 'success');
                } else {
                    this.addLog('📋 Manual test cases generated (limited page access)', 'success');
                    this.showNotification('Manual test cases generated!', 'success');
                }
                
                this.addLog(`💡 Click "Automate Script" to convert to Playwright code`, 'info');
            } else {
                throw new Error(data.error || 'Generation failed');
            }
        } catch (error) {
            const message = error.message === 'Failed to fetch' 
                ? 'Cannot connect to server. Make sure the server is running (npm start in playwright-agent-ui folder).'
                : error.message;
            this.addLog(`❌ Error: ${message}`, 'error');
            this.showNotification(message, 'error');
        } finally {
            this.hideLoading();
        }
    }

    async automateScript() {
        if (!this.generatedCode) {
            this.showNotification('No manual test cases to automate', 'error');
            return;
        }

        this.showLoading('Converting manual tests to Playwright automation...');
        this.addLog('🔄 Starting conversion to automated Playwright tests...', 'info');
        this.addLog('📝 Analyzing manual test cases...', 'info');

        try {
            const response = await fetch('/api/automate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: this.currentSessionId,
                    testCode: this.generatedCode,
                    url: this.urlInput.value.trim()
                })
            });

            const data = await response.json();

            if (data.success) {
                this.testFileName = data.testFileName;
                this.testFilePath = data.testFilePath;
                this.generatedCode = data.enhancedCode;
                this.displayGeneratedCode(data.enhancedCode, 'automated');
                this.executeBtn.disabled = false;
                this.healBtn.disabled = false;
                this.updateStep(2, 'completed');
                this.updateStep(3);
                
                // Log automation steps
                if (data.log) {
                    data.log.forEach(entry => this.addLog(entry, entry.includes('✅') ? 'success' : 'info'));
                }
                
                this.addLog(`✅ Automated test saved to: ${data.testFileName}`, 'success');
                this.addLog(`💡 Click "Execute Tests" to run the automated tests`, 'info');
                this.showNotification('Manual tests converted to Playwright automation!', 'success');
                
                // Refresh test files dropdown to include the newly created file
                await this.loadTestFiles();
                
                // Select the newly created file in the dropdown
                if (data.testFilePath) {
                    this.testFileSelect.value = data.testFilePath;
                }
            } else {
                throw new Error(data.error || 'Automation failed');
            }
        } catch (error) {
            this.addLog(`❌ Error: ${error.message}`, 'error');
            this.showNotification(error.message, 'error');
        } finally {
            this.hideLoading();
        }
    }

    async executeTests() {
        // Check if a file is selected from dropdown or from current session
        const selectedFile = this.testFileSelect.value;
        const fileToExecute = selectedFile || this.testFilePath || this.testFileName;
        
        if (!fileToExecute) {
            this.showNotification('No test file to execute. Please select a file from the dropdown or generate a new test.', 'error');
            return;
        }

        this.showLoading('Executing tests...');
        this.addLog(`Starting test execution for: ${selectedFile ? selectedFile.split(/[\\/]/).pop() : this.testFileName}`, 'info');
        this.updateResultStatus('running');

        try {
            const response = await fetch('/api/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: this.currentSessionId,
                    testFileName: selectedFile ? null : this.testFileName,
                    testFilePath: selectedFile || this.testFilePath
                })
            });

            const data = await response.json();
            this.lastExecutionResult = data;
            this.displayExecutionResults(data);
            
            if (data.success) {
                this.updateStep(3, 'completed');
                this.addLog('Tests executed successfully', 'success');
                this.showNotification('Tests passed!', 'success');
            } else {
                this.healBtn.disabled = false;
                this.addLog('Tests failed - Click "Heal & Re-run" to auto-fix', 'error');
                this.showNotification('Tests failed. Try Heal & Re-run!', 'error');
            }
        } catch (error) {
            this.addLog(`Error: ${error.message}`, 'error');
            this.showNotification(error.message, 'error');
            this.updateResultStatus('failed');
        } finally {
            this.hideLoading();
        }
    }

    // ===================================
    // Test File Selection
    // ===================================

    async healTests() {
        const selectedFile = this.testFileSelect.value;
        const fileToHeal = selectedFile || this.testFilePath || this.testFileName;
        
        if (!fileToHeal) {
            this.showNotification('No test file to heal. Execute tests first.', 'error');
            return;
        }

        this.showLoading('🩹 Healing tests - analyzing failures & fixing...');
        this.addLog('🩹 Starting self-healing process...', 'info');
        this.updateStep(4);

        // Collect failed test names from last execution
        const failedTests = (this.lastExecutionResult && this.lastExecutionResult.tests)
            ? this.lastExecutionResult.tests.filter(t => t.status === 'failed').map(t => t.name)
            : [];
        const errorOutput = (this.lastExecutionResult && this.lastExecutionResult.output) || '';
        
        if (failedTests.length > 0) {
            this.addLog(`📝 Found ${failedTests.length} failed test(s) to heal: ${failedTests.join(', ')}`, 'info');
        }

        try {
            const response = await fetch('/api/heal', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: this.currentSessionId,
                    testFileName: selectedFile ? null : this.testFileName,
                    testFilePath: selectedFile || this.testFilePath,
                    failedTests: failedTests,
                    errorOutput: errorOutput
                })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.details || errorData.error || `Server error (${response.status})`);
            }

            const data = await response.json();

            if (data.success) {
                if (data.healedCode) {
                    this.generatedCode = data.healedCode;
                    this.displayGeneratedCode(data.healedCode, 'healed');
                }
                this.updateStep(4, 'completed');
                this.addLog('🩹 Tests healed and re-executed successfully!', 'success');
                this.showNotification('Tests healed successfully!', 'success');
                
                if (data.fixes && data.fixes.length > 0) {
                    data.fixes.forEach(fix => {
                        this.addLog(`  🔧 ${fix}`, 'info');
                    });
                }
            } else {
                this.addLog(`🩹 Healing attempted but tests still failing: ${data.error || 'Unknown error'}`, 'error');
                this.showNotification('Healing attempted - check results', 'error');
            }

            if (data.executionResult) {
                this.displayExecutionResults(data.executionResult);
            }
        } catch (error) {
            const message = error.message === 'Failed to fetch' 
                ? 'Cannot connect to server. Make sure the server is running.'
                : error.message;
            this.addLog(`❌ Heal Error: ${message}`, 'error');
            this.showNotification(message, 'error');
        } finally {
            this.hideLoading();
        }
    }

    async loadTestFiles() {
        try {
            const response = await fetch('/api/test-files');
            const data = await response.json();
            
            // Clear existing options (except the first default option)
            while (this.testFileSelect.options.length > 1) {
                this.testFileSelect.remove(1);
            }
            
            if (data.files && data.files.length > 0) {
                data.files.forEach(file => {
                    const option = document.createElement('option');
                    option.value = file.path;
                    const date = new Date(file.modifiedAt).toLocaleString();
                    option.textContent = `${file.name} (${date})`;
                    this.testFileSelect.appendChild(option);
                });
                
                // Enable execute button if files are available
                this.executeBtn.disabled = false;
                this.addLog(`📂 Loaded ${data.files.length} test file(s) from tests directory`, 'info');
            } else {
                this.addLog('📂 No test files found in tests directory', 'info');
            }
        } catch (error) {
            console.error('Failed to load test files:', error);
            this.addLog('⚠️ Failed to load test files', 'error');
        }
    }

    onTestFileSelected() {
        const selectedFile = this.testFileSelect.value;
        if (selectedFile) {
            const fileName = selectedFile.split(/[\\/]/).pop();
            this.addLog(`📄 Selected test file: ${fileName}`, 'info');
            this.executeBtn.disabled = false;
        }
    }

    // ===================================
    // UI Updates
    // ===================================

    displayGeneratedCode(code, type = 'manual') {
        if (!code) {
            this.addLog('⚠️ No code received to display', 'error');
            return;
        }
        // Extract code from markdown code blocks if present
        const codeBlockMatch = code.match(/```(?:typescript|ts|javascript|js)?\n([\s\S]*?)```/);
        const cleanCode = codeBlockMatch ? codeBlockMatch[1] : code;
        
        this.generatedCodeEl.textContent = cleanCode;
        hljs.highlightElement(this.generatedCodeEl);
        
        // Scroll the code container to the top so user sees the new content
        const codeContainer = this.generatedCodeEl.closest('.code-container');
        if (codeContainer) codeContainer.scrollTop = 0;
        
        // Update panel header and badge to reflect content type
        const panelLabel = document.getElementById('codePanelLabel');
        const panelBadge = document.getElementById('codePanelBadge');
        if (panelLabel && panelBadge) {
            if (type === 'automated') {
                panelLabel.textContent = 'Automation Script (Playwright)';
                panelBadge.textContent = 'AUTOMATED';
                panelBadge.style.display = 'inline-block';
                panelBadge.style.background = '#22c55e';
                panelBadge.style.color = '#fff';
                panelBadge.style.padding = '2px 8px';
                panelBadge.style.borderRadius = '4px';
                panelBadge.style.fontSize = '11px';
                panelBadge.style.marginLeft = '8px';
                panelBadge.style.fontWeight = '600';
            } else if (type === 'healed') {
                panelLabel.textContent = 'Healed Automation Script';
                panelBadge.textContent = 'HEALED';
                panelBadge.style.display = 'inline-block';
                panelBadge.style.background = '#f59e0b';
                panelBadge.style.color = '#fff';
                panelBadge.style.padding = '2px 8px';
                panelBadge.style.borderRadius = '4px';
                panelBadge.style.fontSize = '11px';
                panelBadge.style.marginLeft = '8px';
                panelBadge.style.fontWeight = '600';
            } else {
                panelLabel.textContent = 'Manual Test Cases (BDD)';
                panelBadge.textContent = 'MANUAL';
                panelBadge.style.display = 'inline-block';
                panelBadge.style.background = '#3b82f6';
                panelBadge.style.color = '#fff';
                panelBadge.style.padding = '2px 8px';
                panelBadge.style.borderRadius = '4px';
                panelBadge.style.fontSize = '11px';
                panelBadge.style.marginLeft = '8px';
                panelBadge.style.fontWeight = '600';
            }
        }
    }

    displayExecutionResults(data) {
        this.resultsPlaceholder.style.display = 'none';
        this.resultsContent.style.display = 'block';
        
        const status = data.success ? 'passed' : 'failed';
        this.updateResultStatus(status);
        
        this.resultSummary.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <span><strong>Status:</strong> ${status.toUpperCase()}</span>
                <span><strong>Duration:</strong> ${data.duration || 0}ms</span>
            </div>
        `;
        
        this.resultOutput.textContent = data.output || data.error || 'No output';
    }

    updateResultStatus(status) {
        const badge = this.resultStatus.querySelector('.status-badge');
        badge.className = `status-badge ${status}`;
        badge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    }

    updateStep(stepNumber, state = 'active') {
        this.steps.forEach((step, index) => {
            const num = index + 1;
            step.classList.remove('active', 'completed');
            
            if (num < stepNumber) {
                step.classList.add('completed');
            } else if (num === stepNumber) {
                step.classList.add(state);
            }
        });
    }

    addLog(message, type = 'info') {
        const time = new Date().toLocaleTimeString();
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.innerHTML = `
            <span class="log-time">[${time}]</span>
            <span class="log-message">${message}</span>
        `;
        this.logEntries.appendChild(entry);
        this.logEntries.scrollTop = this.logEntries.scrollHeight;
    }

    // ===================================
    // Code Actions
    // ===================================

    copyCode() {
        const code = this.generatedCodeEl.textContent;
        navigator.clipboard.writeText(code).then(() => {
            this.showNotification('Code copied to clipboard!', 'success');
        }).catch(() => {
            this.showNotification('Failed to copy code', 'error');
        });
    }

    downloadCode() {
        const code = this.generatedCodeEl.textContent;
        const filename = this.testFileName || 'test.spec.ts';
        const blob = new Blob([code], { type: 'text/typescript' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showNotification(`Downloaded ${filename}`, 'success');
    }

    // ===================================
    // History
    // ===================================

    async loadHistory() {
        try {
            const response = await fetch('/api/tests');
            const data = await response.json();
            
            if (data.tests && data.tests.length > 0) {
                this.historyList.innerHTML = data.tests.map(test => `
                    <div class="history-item" data-id="${test.id}">
                        <div class="history-item-header">
                            <span class="history-item-title">${test.testFileName || 'Untitled Test'}</span>
                            <span class="history-item-date">${new Date(test.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p class="history-item-prompt">${this.truncate(test.prompt || '', 100)}</p>
                        <div class="history-item-actions">
                            <button class="btn btn-small btn-secondary" onclick="app.loadTest('${test.id}')">Load</button>
                            <button class="btn btn-small btn-secondary" onclick="app.deleteTest('${test.id}')">Delete</button>
                        </div>
                    </div>
                `).join('');
            } else {
                this.historyList.innerHTML = '<p class="empty-state">No test history yet</p>';
            }
        } catch (error) {
            console.error('Failed to load history:', error);
        }
    }

    async loadTest(sessionId) {
        try {
            const response = await fetch(`/api/tests/${sessionId}`);
            const data = await response.json();
            
            if (data) {
                this.currentSessionId = data.id;
                this.promptInput.value = data.prompt || '';
                this.urlInput.value = data.url || '';
                this.testFileName = data.testFileName || '';
                this.testFilePath = data.testFilePath || '';
                this.generatedCode = data.automatedCode || data.generatedCode || '';
                
                if (this.generatedCode) {
                    this.displayGeneratedCode(this.generatedCode, 'automated');
                    this.automateBtn.disabled = false;
                }
                
                if (data.testFilePath) {
                    this.executeBtn.disabled = false;
                }
                
                this.closeModal(this.historyModal);
                this.showNotification('Test loaded', 'success');
            }
        } catch (error) {
            this.showNotification('Failed to load test', 'error');
        }
    }

    async deleteTest(sessionId) {
        if (!confirm('Are you sure you want to delete this test?')) return;
        
        try {
            const response = await fetch(`/api/tests/${sessionId}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                this.loadHistory();
                this.showNotification('Test deleted', 'success');
            }
        } catch (error) {
            this.showNotification('Failed to delete test', 'error');
        }
    }

    // ===================================
    // Settings
    // ===================================

    saveSettings() {
        const provider = document.getElementById('llmProvider').value;
        const apiKey = document.getElementById('apiKey').value;
        const model = document.getElementById('modelName').value;
        
        // Save to localStorage (in production, you'd want to send to server)
        localStorage.setItem('playwrightAgent_settings', JSON.stringify({
            provider,
            apiKey,
            model
        }));
        
        this.closeModal(this.settingsModal);
        this.showNotification('Settings saved', 'success');
    }

    loadSettings() {
        const saved = localStorage.getItem('playwrightAgent_settings');
        if (saved) {
            const settings = JSON.parse(saved);
            document.getElementById('llmProvider').value = settings.provider || 'openai';
            document.getElementById('modelName').value = settings.model || '';
        }
    }

    // ===================================
    // Modal Management
    // ===================================

    openModal(modal) {
        modal.classList.add('active');
    }

    closeModal(modal) {
        modal.classList.remove('active');
    }

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('active');
        });
    }

    // ===================================
    // Loading & Notifications
    // ===================================

    showLoading(message = 'Processing...') {
        this.loadingMessage.textContent = message;
        this.loadingOverlay.classList.add('active');
    }

    hideLoading() {
        this.loadingOverlay.classList.remove('active');
    }

    showNotification(message, type = 'info') {
        // Create toast notification
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            padding: 12px 24px;
            background: ${type === 'success' ? '#22c55e' : type === 'error' ? '#ef4444' : '#6366f1'};
            color: white;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 500;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            z-index: 3000;
            animation: slideIn 0.3s ease;
        `;
        toast.textContent = message;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // ===================================
    // Utilities
    // ===================================

    truncate(str, length) {
        return str.length > length ? str.substring(0, length) + '...' : str;
    }
}

// Add animation keyframes
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// Initialize the application
const app = new PlaywrightAgentApp();
