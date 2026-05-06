import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { PlaywrightAgentViewProvider } from './webviewProvider';
import { CopilotLLMService } from './copilotService';
import { PlaywrightService } from './playwrightService';
import { LocalServer } from './localServer';
import { MCPBrowserService } from './mcpBrowserService';
import { initializeMemoryService, disposeMemoryService, AgentMemoryService } from './agentMemoryService';
import { ClaudeCodeSubAgentService } from './claudeCodeSubAgentService';
import { JiraService } from './jiraService';
import { JiraTestOrchestrator } from './jiraTestOrchestrator';

let localServer: LocalServer | null = null;
let memoryService: AgentMemoryService | null = null;
let mcpBrowserService: MCPBrowserService | null = null;
let claudeSubAgentService: ClaudeCodeSubAgentService | null = null;
let jiraService: JiraService | null = null;
let jiraOrchestrator: JiraTestOrchestrator | null = null;

// State to track last generated tests for workflow continuity
let lastGeneratedManualTests: string = '';
let lastTargetUrl: string = '';
let lastTestFilePath: string = '';
let lastJiraIssueKey: string = '';

export function activate(context: vscode.ExtensionContext) {
    console.log('Playwright Agent extension is now active!');

    // Show capture mode on activation for debugging
    const config = vscode.workspace.getConfiguration('playwright-agent');
    const captureMode = config.get<string>('captureMode', 'cli');
    console.log(`[Playwright Agent] Capture mode from settings: "${captureMode}"`);
    vscode.window.showInformationMessage(`🎭 Playwright Agent activated! Capture mode: ${captureMode.toUpperCase()}`);

    // Initialize memory service first (for conversation history)
    memoryService = initializeMemoryService(context);
    console.log('Agent Memory Service initialized');

    // Initialize services
    const llmService = new CopilotLLMService(memoryService);
    const playwrightService = new PlaywrightService(context);
    mcpBrowserService = new MCPBrowserService();

    // Initialize Claude Code sub-agent service
    claudeSubAgentService = new ClaudeCodeSubAgentService();
    claudeSubAgentService.isAvailable().then(available => {
        if (available) {
            console.log('[Playwright Agent] Claude Code CLI detected — sub-agents enabled');
        } else {
            console.log('[Playwright Agent] Claude Code CLI not found — sub-agents disabled (install: npm i -g @anthropic-ai/claude-code)');
        }
    });

    // Initialize JIRA service (async, non-blocking)
    jiraService = new JiraService();
    jiraService.initialize().then(connected => {
        if (connected) {
            jiraOrchestrator = new JiraTestOrchestrator(
                jiraService!, llmService, playwrightService, mcpBrowserService!
            );
            console.log('[Playwright Agent] JIRA integration connected');
        } else {
            console.log('[Playwright Agent] JIRA not configured — use "Playwright: Configure JIRA" command');
        }
    }).catch(() => {
        console.log('[Playwright Agent] JIRA initialization skipped');
    });

    // Start local server for external UI
    localServer = new LocalServer(llmService, playwrightService);
    localServer.start(3001);

    // Register the webview provider (optional sidebar)
    const provider = new PlaywrightAgentViewProvider(
        context.extensionUri,
        llmService,
        playwrightService
    );

    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(
            'playwright-agent.mainView',
            provider
        )
    );

    // Register commands
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.openUI', () => {
            // Open external browser UI
            vscode.env.openExternal(vscode.Uri.parse('http://localhost:3001'));
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.openSidebar', () => {
            vscode.commands.executeCommand('playwright-agent.mainView.focus');
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.generateTests', async () => {
            const editor = vscode.window.activeTextEditor;
            if (editor) {
                const selection = editor.document.getText(editor.selection);
                if (selection) {
                    await provider.generateTestsFromSelection(selection);
                } else {
                    vscode.window.showInformationMessage('Please select text to generate tests from');
                }
            }
        })
    );

    // Diagnostic command to list all available language models
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.listModels', async () => {
            await llmService.listAvailableModels();
        })
    );

    // POM Generation command
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.generatePOM', async () => {
            const url = await vscode.window.showInputBox({
                prompt: 'Enter the page URL to generate a Page Object Model from',
                placeHolder: 'https://www.saucedemo.com/',
                validateInput: (value) => {
                    if (!value || !value.startsWith('http')) {
                        return 'Please enter a valid URL starting with http:// or https://';
                    }
                    return null;
                }
            });
            if (url) {
                const pageName = await vscode.window.showInputBox({
                    prompt: 'Page name (optional, will be inferred from URL/title if empty)',
                    placeHolder: 'LoginPage'
                });
                try {
                    const result = await llmService.generatePOM(url, pageName || undefined);
                    vscode.window.showInformationMessage(`✓ POM generated: ${result.className} → ${result.filePath}`);
                } catch (error: any) {
                    vscode.window.showErrorMessage(`POM generation failed: ${error.message}`);
                }
            }
        })
    );

    // Memory Status command - shows what the agent remembers
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.memoryStatus', async () => {
            if (memoryService) {
                const summary = memoryService.getMemorySummary();
                const panel = vscode.window.createWebviewPanel(
                    'agentMemory',
                    'Agent Memory Status',
                    vscode.ViewColumn.One,
                    {}
                );
                panel.webview.html = `
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <style>
                            body { font-family: var(--vscode-font-family); padding: 20px; background: var(--vscode-editor-background); color: var(--vscode-editor-foreground); }
                            pre { white-space: pre-wrap; font-size: 14px; line-height: 1.6; }
                        </style>
                    </head>
                    <body>
                        <h1>🧠 Agent Memory</h1>
                        <pre>${summary}</pre>
                    </body>
                    </html>
                `;
            }
        })
    );

    // Clear Memory command
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.clearMemory', async () => {
            const confirm = await vscode.window.showWarningMessage(
                'Are you sure you want to clear agent memory? This will delete conversation history and learned patterns.',
                'Yes, Clear Memory',
                'Cancel'
            );
            if (confirm === 'Yes, Clear Memory' && memoryService) {
                memoryService.clearMemory();
                vscode.window.showInformationMessage('Agent memory cleared (preferences retained)');
            }
        })
    );

    // Get Recent URLs command
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.recentUrls', async () => {
            if (memoryService) {
                const urls = memoryService.getRecentUrls(10);
                if (urls.length === 0) {
                    vscode.window.showInformationMessage('No recent URLs in memory');
                    return;
                }
                const selected = await vscode.window.showQuickPick(urls, {
                    placeHolder: 'Select a recent URL to use'
                });
                if (selected) {
                    // Copy to clipboard
                    await vscode.env.clipboard.writeText(selected);
                    vscode.window.showInformationMessage(`URL copied to clipboard: ${selected}`);
                }
            }
        })
    );

    // Switch Capture Mode command
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.switchCaptureMode', async () => {
            const modes = [
                { label: '🚀 CLI Mode (Recommended)', description: 'Uses Playwright CLI commands', value: 'cli' },
                { label: '📜 Legacy Mode', description: 'Uses capturePageScript.js (Chromium only)', value: 'legacy' }
            ];
            
            const selected = await vscode.window.showQuickPick(modes, {
                placeHolder: 'Select page capture mode'
            });
            
            if (selected) {
                const config = vscode.workspace.getConfiguration('playwright-agent');
                await config.update('captureMode', selected.value, vscode.ConfigurationTarget.Workspace);
                vscode.window.showInformationMessage(`✓ Capture mode set to: ${selected.label}`);
            }
        })
    );

    // Show Current Capture Mode command - Enhanced diagnostics
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.showCaptureMode', () => {
            const config = vscode.workspace.getConfiguration('playwright-agent');
            const rawMode = config.get<string>('captureMode');
            const inspectResult = config.inspect<string>('captureMode');
            
            const modeNames: Record<string, string> = {
                'cli': '🚀 CLI Mode (Recommended)',
                'legacy': '📜 Legacy Mode'
            };
            
            // Show detailed diagnostic
            const diagnosticMsg = [
                `📊 Capture Mode Diagnostics:`,
                `   Raw value: "${rawMode}"`,
                `   Active mode: ${modeNames[rawMode || 'cli'] || rawMode}`,
                `   Default: ${inspectResult?.defaultValue}`,
                `   Workspace: ${inspectResult?.workspaceValue || 'not set'}`,
                `   Global: ${inspectResult?.globalValue || 'not set'}`,
            ].join('\n');
            
            console.log(diagnosticMsg);
            vscode.window.showInformationMessage(`Current capture mode: ${modeNames[rawMode || 'cli']} (raw: "${rawMode}")`);
            
            // Also show in output channel
            const outputChannel = vscode.window.createOutputChannel('Playwright Agent Diagnostics');
            outputChannel.appendLine('=== Capture Mode Diagnostics ===');
            outputChannel.appendLine(`Raw value from config: "${rawMode}"`);
            outputChannel.appendLine(`Default value: ${inspectResult?.defaultValue}`);
            outputChannel.appendLine(`Workspace setting: ${inspectResult?.workspaceValue || 'not set'}`);
            outputChannel.appendLine(`Global setting: ${inspectResult?.globalValue || 'not set'}`);
            outputChannel.appendLine(`Folder setting: ${inspectResult?.workspaceFolderValue || 'not set'}`);
            outputChannel.show();
        })
    );

    // ===================================================================
    // CLI WORKFLOW COMMANDS - Full agent workflow from Command Palette
    // ===================================================================

    // CLI: Generate Manual Tests from URL + Prompt
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.generateFromUrl', async () => {
            const url = await vscode.window.showInputBox({
                prompt: 'Enter the URL to test (leave empty to generate from requirements only)',
                placeHolder: 'https://www.saucedemo.com/ (or leave blank for requirements-based generation)',
                validateInput: (value) => {
                    if (value && value.trim() && !value.trim().startsWith('http')) {
                        return 'Please enter a valid URL starting with http:// or https://, or leave empty';
                    }
                    return null;
                }
            });
            if (url === undefined) { return; } // User pressed Escape

            const prompt = await vscode.window.showInputBox({
                prompt: 'Describe the test scenarios to generate',
                placeHolder: url
                    ? 'e.g., Test login with valid/invalid credentials, add items to cart, checkout flow'
                    : 'e.g., Fraud Investigation Copilot — alert retrieval, customer data, transaction analysis, AI summary generation'
            });
            if (!prompt) { return; }

            const trimmedUrl = url?.trim() || '';

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'Playwright Agent',
                cancellable: false
            }, async (progress) => {
                try {
                    // Step 1: Capture page structure (only if URL provided)
                    let pageContext = '';
                    if (trimmedUrl && mcpBrowserService) {
                        progress.report({ message: 'Capturing page structure...' });
                        try {
                            const snapshot = await mcpBrowserService.capturePageStructure(trimmedUrl);
                            if (snapshot && !snapshot.error) {
                                pageContext = mcpBrowserService.formatPageStructure(snapshot);
                            }
                        } catch (err: any) {
                            console.error('Page capture failed:', err.message);
                        }
                    }

                    // Step 2: Generate manual tests
                    progress.report({ message: trimmedUrl ? 'Generating manual test cases...' : 'Generating requirements-based test cases...' });
                    const manualTests = await llmService.generateManualTests(prompt, trimmedUrl, pageContext);
                    lastGeneratedManualTests = manualTests;
                    lastTargetUrl = trimmedUrl;

                    // Step 3: Save to specs folder
                    progress.report({ message: 'Saving test cases...' });
                    const savedFiles = await playwrightService.saveManualTests(manualTests, trimmedUrl || undefined);

                    const modelUsed = llmService.getLastUsedModelName();
                    const modeLabel = trimmedUrl ? '' : ' (requirements-only)';
                    vscode.window.showInformationMessage(
                        `✅ Manual tests generated${modeLabel} using ${modelUsed} → ${path.basename(savedFiles.mdPath)}`,
                        trimmedUrl ? 'Automate Now' : 'Open File', 'Open File'
                    ).then(selection => {
                        if (selection === 'Automate Now') {
                            vscode.commands.executeCommand('playwright-agent.automateTests');
                        } else if (selection === 'Open File') {
                            vscode.workspace.openTextDocument(savedFiles.mdPath).then(doc => {
                                vscode.window.showTextDocument(doc);
                            });
                        }
                    });
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Test generation failed: ${error.message}`);
                }
            });
        })
    );

    // CLI: Generate Manual Tests from Requirements Only (No URL)
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.generateFromRequirements', async () => {
            const prompt = await vscode.window.showInputBox({
                prompt: 'Describe what you want to test (no URL needed)',
                placeHolder: 'e.g., Fraud Investigation Copilot Agent — alert retrieval, customer data, AI-generated investigation summary'
            });
            if (!prompt) { return; }

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'Playwright Agent — Requirements-Based Generation',
                cancellable: false
            }, async (progress) => {
                try {
                    progress.report({ message: 'Generating test cases from requirements...' });
                    const manualTests = await llmService.generateManualTests(prompt, '', '');
                    lastGeneratedManualTests = manualTests;
                    lastTargetUrl = '';

                    progress.report({ message: 'Saving test cases...' });
                    const savedFiles = await playwrightService.saveManualTests(manualTests);

                    const modelUsed = llmService.getLastUsedModelName();
                    vscode.window.showInformationMessage(
                        `✅ Requirements-based test cases generated using ${modelUsed} → ${path.basename(savedFiles.mdPath)}`,
                        'Open File'
                    ).then(selection => {
                        if (selection === 'Open File') {
                            vscode.workspace.openTextDocument(savedFiles.mdPath).then(doc => {
                                vscode.window.showTextDocument(doc);
                            });
                        }
                    });
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Test generation failed: ${error.message}`);
                }
            });
        })
    );

    // CLI: Convert Manual Tests to Playwright Automation + POM + BDD
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.automateTests', async () => {
            let manualTests = lastGeneratedManualTests;
            let targetUrl = lastTargetUrl;

            // If no manual tests in memory, ask user to select a specs file
            if (!manualTests) {
                const specsDir = path.join(
                    vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '',
                    'Manual_Test_Cases'
                );
                if (fs.existsSync(specsDir)) {
                    const mdFiles = fs.readdirSync(specsDir)
                        .filter(f => f.endsWith('.md') && f !== 'README.md')
                        .sort((a, b) => {
                            const statA = fs.statSync(path.join(specsDir, a));
                            const statB = fs.statSync(path.join(specsDir, b));
                            return statB.mtime.getTime() - statA.mtime.getTime();
                        });

                    if (mdFiles.length > 0) {
                        const selected = await vscode.window.showQuickPick(mdFiles, {
                            placeHolder: 'Select a manual test specs file to automate'
                        });
                        if (!selected) { return; }
                        manualTests = fs.readFileSync(path.join(specsDir, selected), 'utf-8');
                    } else {
                        vscode.window.showWarningMessage('No manual test specs found. Run "Playwright: Generate Tests from URL" first.');
                        return;
                    }
                } else {
                    vscode.window.showWarningMessage('No specs directory found. Run "Playwright: Generate Tests from URL" first.');
                    return;
                }
            }

            if (!targetUrl) {
                targetUrl = await vscode.window.showInputBox({
                    prompt: 'Enter the target URL for automation',
                    placeHolder: 'https://www.saucedemo.com/'
                }) || '';
            }

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'Playwright Agent',
                cancellable: false
            }, async (progress) => {
                try {
                    let automatedCode: string;
                    let pomInfo: { className?: string; filePath?: string } = {};
                    let bddInfo: { featureFilePath?: string; stepFilePath?: string; scenarioCount?: number } = {};

                    if (targetUrl) {
                        // Generate automation with POM
                        progress.report({ message: 'Generating Page Object Model...' });
                        try {
                            const { pomResult, testCode } = await llmService.convertToAutomationWithPOM(manualTests, targetUrl);
                            automatedCode = testCode;
                            pomInfo = { className: pomResult.className, filePath: pomResult.filePath };

                            // Generate BDD
                            progress.report({ message: 'Generating BDD feature files...' });
                            try {
                                const bddResult = await llmService.generateBDDWithPOM(manualTests, targetUrl);
                                bddInfo = {
                                    featureFilePath: bddResult.featureFilePath,
                                    stepFilePath: bddResult.stepFilePath,
                                    scenarioCount: bddResult.scenarioCount
                                };
                            } catch (bddErr: any) {
                                console.error('BDD generation failed (non-blocking):', bddErr.message);
                            }
                        } catch (pomErr: any) {
                            console.error('POM generation failed, falling back to inline:', pomErr.message);
                            progress.report({ message: 'Generating automation code...' });
                            automatedCode = await llmService.convertToAutomation(manualTests, targetUrl);
                        }
                    } else {
                        progress.report({ message: 'Generating automation code...' });
                        automatedCode = await llmService.convertToAutomation(manualTests, targetUrl);
                    }

                    // Save test file
                    progress.report({ message: 'Saving test file...' });
                    const testFilePath = await playwrightService.saveTest(automatedCode, targetUrl);
                    lastTestFilePath = testFilePath;

                    const modelUsed = llmService.getLastUsedModelName();
                    const summary = pomInfo.className
                        ? `POM: ${pomInfo.className} + ${bddInfo.scenarioCount || 0} BDD scenarios`
                        : 'Inline automation';
                    
                    vscode.window.showInformationMessage(
                        `✅ Automation generated (${modelUsed}): ${summary} → ${path.basename(testFilePath)}`,
                        'Execute Now', 'Open File'
                    ).then(selection => {
                        if (selection === 'Execute Now') {
                            vscode.commands.executeCommand('playwright-agent.executeTests');
                        } else if (selection === 'Open File') {
                            vscode.workspace.openTextDocument(testFilePath).then(doc => {
                                vscode.window.showTextDocument(doc);
                            });
                        }
                    });
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Automation generation failed: ${error.message}`);
                }
            });
        })
    );

    // CLI: Execute Tests - Pick and run a test file
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.executeTests', async () => {
            let fileToExecute = lastTestFilePath;

            // If no file in memory, let user pick from tests directory
            if (!fileToExecute) {
                const testsDir = path.join(
                    vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '',
                    'Playwright_Automation_Scripts'
                );
                if (fs.existsSync(testsDir)) {
                    const specFiles = fs.readdirSync(testsDir)
                        .filter(f => f.endsWith('.spec.ts'))
                        .sort((a, b) => {
                            const statA = fs.statSync(path.join(testsDir, a));
                            const statB = fs.statSync(path.join(testsDir, b));
                            return statB.mtime.getTime() - statA.mtime.getTime();
                        });

                    if (specFiles.length === 0) {
                        vscode.window.showWarningMessage('No test files found in Playwright_Automation_Scripts/ directory.');
                        return;
                    }

                    const selected = await vscode.window.showQuickPick(specFiles, {
                        placeHolder: 'Select a test file to execute'
                    });
                    if (!selected) { return; }
                    fileToExecute = path.join(testsDir, selected);
                } else {
                    // Try using the currently open file
                    const editor = vscode.window.activeTextEditor;
                    if (editor && editor.document.fileName.endsWith('.spec.ts')) {
                        fileToExecute = editor.document.fileName;
                    } else {
                        vscode.window.showWarningMessage('No test files found. Generate automation first.');
                        return;
                    }
                }
            }

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'Playwright Agent',
                cancellable: false
            }, async (progress) => {
                try {
                    progress.report({ message: `Executing ${path.basename(fileToExecute)}...` });
                    const result = await playwrightService.executeTestWithTask(fileToExecute);

                    const statusIcon = result.success ? '✅' : '❌';
                    const msg = `${statusIcon} ${result.summary.passed}/${result.summary.total} passed (${result.summary.duration})`;

                    if (result.success) {
                        vscode.window.showInformationMessage(msg);
                    } else {
                        vscode.window.showWarningMessage(
                            msg,
                            'Heal Tests', 'View Output'
                        ).then(selection => {
                            if (selection === 'Heal Tests') {
                                // Store failed info for healer
                                lastTestFilePath = fileToExecute;
                                vscode.commands.executeCommand('playwright-agent.healTests');
                            } else if (selection === 'View Output') {
                                const outputChannel = vscode.window.createOutputChannel('Playwright Test Output');
                                outputChannel.clear();
                                outputChannel.appendLine(result.output);
                                outputChannel.show();
                            }
                        });
                    }
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Test execution failed: ${error.message}`);
                }
            });
        })
    );

    // CLI: Heal Tests - Fix broken test files
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.healTests', async () => {
            let fileToHeal = lastTestFilePath;

            // If no file in memory, let user pick
            if (!fileToHeal) {
                const testsDir = path.join(
                    vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '',
                    'Playwright_Automation_Scripts'
                );
                if (fs.existsSync(testsDir)) {
                    const specFiles = fs.readdirSync(testsDir)
                        .filter(f => f.endsWith('.spec.ts'))
                        .sort((a, b) => {
                            const statA = fs.statSync(path.join(testsDir, a));
                            const statB = fs.statSync(path.join(testsDir, b));
                            return statB.mtime.getTime() - statA.mtime.getTime();
                        });

                    if (specFiles.length === 0) {
                        vscode.window.showWarningMessage('No test files found to heal.');
                        return;
                    }

                    const selected = await vscode.window.showQuickPick(specFiles, {
                        placeHolder: 'Select a test file to heal'
                    });
                    if (!selected) { return; }
                    fileToHeal = path.join(testsDir, selected);
                } else {
                    vscode.window.showWarningMessage('No tests directory found.');
                    return;
                }
            }

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'Playwright Agent - Test Healer',
                cancellable: false
            }, async (progress) => {
                try {
                    // Step 1: Run the test to capture fresh errors
                    progress.report({ message: 'Running test to capture errors...' });
                    let errorOutput = '';
                    let failedTests: string[] = [];
                    try {
                        const runResult = await playwrightService.executeTestWithTask(fileToHeal);
                        if (runResult.success) {
                            vscode.window.showInformationMessage('✅ All tests already pass! No healing needed.');
                            return;
                        }
                        errorOutput = runResult.output;
                        failedTests = runResult.tests.filter(t => t.status === 'failed').map(t => t.name);
                    } catch (runErr: any) {
                        errorOutput = runErr.message;
                    }

                    // Step 2: Read original code
                    const originalCode = fs.readFileSync(fileToHeal, 'utf-8');

                    // Step 3: Use LLM to heal — only fixes failed tests, leaves passing tests untouched
                    progress.report({ message: `Healing ${failedTests.length} failed test(s) (${failedTests.join(', ')})...` });
                    const healedCode = await llmService.healTestCode(originalCode, errorOutput, failedTests);

                    if (healedCode !== originalCode) {
                        // Backup and write healed code
                        const backupPath = fileToHeal + '.backup';
                        fs.writeFileSync(backupPath, originalCode);
                        fs.writeFileSync(fileToHeal, healedCode);

                        // Re-run to verify
                        progress.report({ message: 'Re-running healed tests...' });
                        const verifyResult = await playwrightService.executeTestWithTask(fileToHeal);

                        // Detect 0-tests case (file failed to load / syntax error in healed code)
                        if (verifyResult.summary.total === 0) {
                            // Restore from backup since healing produced an invalid file
                            try {
                                fs.writeFileSync(fileToHeal, originalCode);
                                vscode.window.showErrorMessage(
                                    `❌ Healed file produced 0 tests (likely syntax error). Reverted to original. Backup at .backup`
                                );
                            } catch (revertErr: any) {
                                vscode.window.showErrorMessage(
                                    `❌ Healed file produced 0 tests, and revert failed: ${revertErr.message}. Backup at .backup`
                                );
                            }
                        } else if (verifyResult.success) {
                            vscode.window.showInformationMessage(
                                `✅ Test healed! ${verifyResult.summary.passed}/${verifyResult.summary.total} now pass.`
                            );
                        } else {
                            vscode.window.showWarningMessage(
                                `🔧 Healed but ${verifyResult.summary.failed} test(s) still failing. Backup saved as .backup`
                            );
                        }

                        // Update JIRA if tests were triggered from a JIRA workflow
                        if (lastJiraIssueKey && jiraOrchestrator) {
                            try {
                                progress.report({ message: 'Updating JIRA with healed test results...' });
                                await jiraOrchestrator.updateJiraAfterHealing(
                                    lastJiraIssueKey,
                                    verifyResult,
                                    fileToHeal
                                );
                                vscode.window.showInformationMessage(
                                    `📋 JIRA ${lastJiraIssueKey} updated with healed test results.`
                                );
                            } catch (jiraErr: any) {
                                vscode.window.showWarningMessage(
                                    `Tests healed but JIRA update failed: ${jiraErr.message}`
                                );
                            } finally {
                                lastJiraIssueKey = ''; // Clear after update attempt
                            }
                        }

                        // Open healed file
                        const doc = await vscode.workspace.openTextDocument(fileToHeal);
                        await vscode.window.showTextDocument(doc);
                    } else {
                        vscode.window.showInformationMessage('No automatic fixes could be applied. Review errors manually.');
                    }
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Test healing failed: ${error.message}`);
                }
            });
        })
    );

    // CLI: Full Workflow - Generate → Automate → Execute in one command
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.fullWorkflow', async () => {
            const url = await vscode.window.showInputBox({
                prompt: 'Enter the URL to test (full workflow: Generate → Automate → Execute)',
                placeHolder: 'https://www.saucedemo.com/',
                validateInput: (value) => {
                    if (!value || !value.startsWith('http')) {
                        return 'Please enter a valid URL starting with http:// or https://';
                    }
                    return null;
                }
            });
            if (!url) { return; }

            const prompt = await vscode.window.showInputBox({
                prompt: 'Describe the test scenarios',
                placeHolder: 'e.g., Test login, add items to cart, checkout, logout'
            });
            if (!prompt) { return; }

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'Playwright Agent - Full Workflow',
                cancellable: false
            }, async (progress) => {
                try {
                    // Phase 1: Capture page
                    progress.report({ message: '1/4 Capturing page structure...' });
                    let pageContext = '';
                    if (mcpBrowserService) {
                        try {
                            const snapshot = await mcpBrowserService.capturePageStructure(url);
                            if (snapshot && !snapshot.error) {
                                pageContext = mcpBrowserService.formatPageStructure(snapshot);
                            }
                        } catch (err: any) {
                            console.error('Page capture failed:', err.message);
                        }
                    }

                    // Phase 2: Generate manual tests
                    progress.report({ message: '2/4 Generating test cases...' });
                    const manualTests = await llmService.generateManualTests(prompt, url, pageContext);
                    await playwrightService.saveManualTests(manualTests, url);

                    // Phase 3: Convert to automation + POM + BDD
                    progress.report({ message: '3/4 Generating automation + POM + BDD...' });
                    let automatedCode: string;
                    try {
                        const { testCode } = await llmService.convertToAutomationWithPOM(manualTests, url);
                        automatedCode = testCode;
                    } catch {
                        automatedCode = await llmService.convertToAutomation(manualTests, url);
                    }

                    // Generate BDD (non-blocking)
                    try {
                        await llmService.generateBDDWithPOM(manualTests, url);
                    } catch (bddErr: any) {
                        console.error('BDD generation failed:', bddErr.message);
                    }

                    const testFilePath = await playwrightService.saveTest(automatedCode, url);
                    lastTestFilePath = testFilePath;

                    // Phase 4: Execute
                    progress.report({ message: '4/4 Executing tests...' });
                    const result = await playwrightService.executeTestWithTask(testFilePath);

                    const statusIcon = result.success ? '✅' : '❌';
                    const msg = `${statusIcon} Workflow complete: ${result.summary.passed}/${result.summary.total} passed → ${path.basename(testFilePath)}`;

                    if (result.success) {
                        vscode.window.showInformationMessage(msg);
                    } else {
                        vscode.window.showWarningMessage(msg, 'Heal Tests').then(sel => {
                            if (sel === 'Heal Tests') {
                                vscode.commands.executeCommand('playwright-agent.healTests');
                            }
                        });
                    }
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Workflow failed: ${error.message}`);
                }
            });
        })
    );

    // ===================================================================
    // JIRA INTEGRATION COMMANDS
    // ===================================================================

    // JIRA: Configure Connection
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.jiraConfigure', async () => {
            if (!jiraService) { jiraService = new JiraService(); }
            const connected = await jiraService.configureInteractively();
            if (connected) {
                jiraOrchestrator = new JiraTestOrchestrator(
                    jiraService, llmService, playwrightService, mcpBrowserService!
                );
                vscode.window.showInformationMessage('✅ JIRA connected successfully!');
            } else {
                vscode.window.showErrorMessage('JIRA connection failed. Check your credentials.');
            }
        })
    );

    // JIRA: Full Workflow — Ticket → Generate → Execute → Update JIRA
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.jiraRunWorkflow', async () => {
            if (!jiraService?.isConfigured()) {
                const configure = await vscode.window.showWarningMessage(
                    'JIRA is not configured yet.', 'Configure Now', 'Cancel'
                );
                if (configure === 'Configure Now') {
                    await vscode.commands.executeCommand('playwright-agent.jiraConfigure');
                }
                if (!jiraService?.isConfigured()) { return; }
            }

            if (!jiraOrchestrator) {
                jiraOrchestrator = new JiraTestOrchestrator(
                    jiraService!, llmService, playwrightService, mcpBrowserService!
                );
            }

            const issueKey = await vscode.window.showInputBox({
                prompt: 'Enter JIRA Ticket Key',
                placeHolder: 'e.g., PROJ-123, QA-456',
                validateInput: (v) => (!v || !v.includes('-')) ? 'Enter a valid JIRA key (e.g., PROJ-123)' : null
            });
            if (!issueKey) { return; }

            const url = await vscode.window.showInputBox({
                prompt: 'Target URL for testing (optional — will try to extract from ticket)',
                placeHolder: 'https://www.example.com/ (or leave blank)'
            });

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: `JIRA Workflow: ${issueKey}`,
                cancellable: false
            }, async (progress) => {
                try {
                    progress.report({ message: 'Fetching JIRA ticket...' });
                    const result = await jiraOrchestrator!.runFullWorkflow(issueKey.trim(), {
                        targetUrl: url?.trim() || undefined,
                        autoExecute: true,
                        updateJira: true
                    });

                    if (result.error) {
                        vscode.window.showErrorMessage(`JIRA Workflow error: ${result.error}`);
                        return;
                    }

                    const exec = result.executionResult;
                    const statusIcon = exec?.success ? '✅' : '❌';
                    const msg = exec
                        ? `${statusIcon} ${issueKey}: ${exec.summary.passed}/${exec.summary.total} passed (${exec.summary.duration})`
                        : `✅ Tests generated for ${issueKey}`;

                    const jiraStatus = result.jiraUpdated ? ' | JIRA updated' : '';

                    if (exec?.success) {
                        lastJiraIssueKey = ''; // Clear — no healing needed
                        vscode.window.showInformationMessage(`${msg}${jiraStatus}`);
                    } else {
                        vscode.window.showWarningMessage(
                            `${msg}${jiraStatus}`,
                            'Heal Tests', 'View Output'
                        ).then(sel => {
                            if (sel === 'Heal Tests' && result.testFilePath) {
                                lastTestFilePath = result.testFilePath;
                                lastJiraIssueKey = issueKey.trim(); // Track JIRA key for post-heal update
                                vscode.commands.executeCommand('playwright-agent.healTests');
                            } else if (sel === 'View Output' && exec) {
                                const outputChannel = vscode.window.createOutputChannel('Playwright JIRA Test Output');
                                outputChannel.clear();
                                outputChannel.appendLine(exec.output);
                                outputChannel.show();
                            }
                        });
                    }
                } catch (error: any) {
                    vscode.window.showErrorMessage(`JIRA Workflow failed: ${error.message}`);
                }
            });
        })
    );

    // JIRA: Generate Tests from Ticket (without executing)
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.jiraGenerateFromTicket', async () => {
            if (!jiraService?.isConfigured()) {
                vscode.window.showWarningMessage('JIRA not configured. Run "Playwright: Configure JIRA" first.');
                return;
            }

            if (!jiraOrchestrator) {
                jiraOrchestrator = new JiraTestOrchestrator(
                    jiraService!, llmService, playwrightService, mcpBrowserService!
                );
            }

            const issueKey = await vscode.window.showInputBox({
                prompt: 'Enter JIRA Ticket Key to generate tests from',
                placeHolder: 'e.g., PROJ-123'
            });
            if (!issueKey) { return; }

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: `Generating tests from ${issueKey}`,
                cancellable: false
            }, async (progress) => {
                try {
                    progress.report({ message: 'Fetching ticket & generating tests...' });
                    const result = await jiraOrchestrator!.generateFromTicket(issueKey.trim());

                    vscode.window.showInformationMessage(
                        `✅ Tests generated from ${result.issue.key}: ${result.issue.summary}`,
                        'Automate Now', 'Open File'
                    ).then(sel => {
                        if (sel === 'Automate Now') {
                            lastGeneratedManualTests = result.manualTests;
                            lastTargetUrl = '';
                            vscode.commands.executeCommand('playwright-agent.automateTests');
                        } else if (sel === 'Open File') {
                            vscode.workspace.openTextDocument(result.specFilePath).then(doc =>
                                vscode.window.showTextDocument(doc));
                        }
                    });
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Failed to generate from JIRA: ${error.message}`);
                }
            });
        })
    );

    // JIRA: Search Tickets
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.jiraSearch', async () => {
            if (!jiraService?.isConfigured()) {
                vscode.window.showWarningMessage('JIRA not configured. Run "Playwright: Configure JIRA" first.');
                return;
            }

            const vsConfig = vscode.workspace.getConfiguration('playwright-agent.jira');
            const projectKey = vsConfig.get<string>('projectKey') || '';

            const jql = await vscode.window.showInputBox({
                prompt: 'Enter JQL query or leave blank for recent tickets',
                placeHolder: projectKey
                    ? `e.g., project = ${projectKey} AND status = "To Do"`
                    : 'e.g., project = PROJ AND type = Story',
                value: projectKey ? `project = ${projectKey} ORDER BY created DESC` : ''
            });
            if (jql === undefined) { return; }

            try {
                const issues = await jiraService.searchIssues(jql || `ORDER BY created DESC`);
                if (issues.length === 0) {
                    vscode.window.showInformationMessage('No JIRA tickets found.');
                    return;
                }

                const items = issues.map(i => ({
                    label: `${i.key}: ${i.summary}`,
                    description: `[${i.issueType}] ${i.status} — ${i.priority}`,
                    detail: i.description?.substring(0, 150) || '',
                    issueKey: i.key
                }));

                const selected = await vscode.window.showQuickPick(items, {
                    placeHolder: 'Select a ticket to run workflow',
                    matchOnDescription: true,
                    matchOnDetail: true
                });

                if (selected) {
                    const action = await vscode.window.showQuickPick([
                        { label: '🚀 Full Workflow', description: 'Generate → Execute → Update JIRA', value: 'workflow' },
                        { label: '📝 Generate Tests Only', description: 'Create test cases from ticket', value: 'generate' },
                        { label: '📋 View Ticket', description: 'Show ticket details', value: 'view' }
                    ], { placeHolder: `Action for ${selected.issueKey}` });

                    if (action?.value === 'workflow') {
                        vscode.commands.executeCommand('playwright-agent.jiraRunWorkflow');
                    } else if (action?.value === 'generate') {
                        // Generate tests inline
                        lastGeneratedManualTests = '';
                        await vscode.window.withProgress({
                            location: vscode.ProgressLocation.Notification,
                            title: `Generating tests from ${selected.issueKey}`,
                            cancellable: false
                        }, async () => {
                            const genResult = await jiraOrchestrator!.generateFromTicket(selected.issueKey);
                            lastGeneratedManualTests = genResult.manualTests;
                            vscode.window.showInformationMessage(`✅ Tests generated: ${genResult.specFilePath}`);
                        });
                    } else if (action?.value === 'view') {
                        vscode.env.openExternal(vscode.Uri.parse(
                            `${jiraService!.getBaseUrl()}/browse/${selected.issueKey}`
                        ));
                    }
                }
            } catch (error: any) {
                vscode.window.showErrorMessage(`JIRA search failed: ${error.message}`);
            }
        })
    );

    // ===================================================================
    // CLAUDE CODE SUB-AGENT COMMANDS
    // ===================================================================

    // Claude Sub-Agent: Generate Tests
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.claudeGenerateTests', async () => {
            if (!claudeSubAgentService || !(await claudeSubAgentService.isAvailable())) {
                vscode.window.showErrorMessage('Claude Code CLI not found. Install: npm install -g @anthropic-ai/claude-code');
                return;
            }

            const url = await vscode.window.showInputBox({
                prompt: 'Enter the URL to test (Claude Code sub-agent)',
                placeHolder: 'https://www.saucedemo.com/',
                validateInput: (v) => (!v || !v.startsWith('http')) ? 'Enter a valid URL' : null
            });
            if (!url) { return; }

            const requirements = await vscode.window.showInputBox({
                prompt: 'Describe the test scenarios',
                placeHolder: 'e.g., Test login, add to cart, checkout'
            });
            if (!requirements) { return; }

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'Claude Sub-Agent: Generating Tests',
                cancellable: false
            }, async (progress) => {
                try {
                    // Capture page structure first
                    progress.report({ message: 'Capturing page structure...' });
                    let pageSnapshot = '';
                    if (mcpBrowserService) {
                        try {
                            const snapshot = await mcpBrowserService.capturePageStructure(url);
                            if (snapshot && !snapshot.error) {
                                pageSnapshot = mcpBrowserService.formatPageStructure(snapshot);
                            }
                        } catch (err: any) {
                            console.error('Page capture failed:', err.message);
                        }
                    }

                    progress.report({ message: 'Claude sub-agent generating tests...' });
                    const result = await claudeSubAgentService!.generatePlaywrightTests(
                        requirements, url, pageSnapshot
                    );

                    if (result.success) {
                        const testFilePath = await playwrightService.saveTest(result.output, url);
                        lastTestFilePath = testFilePath;
                        vscode.window.showInformationMessage(
                            `✅ Claude sub-agent generated tests → ${path.basename(testFilePath)} (${result.durationMs}ms)`,
                            'Execute', 'Open File'
                        ).then(sel => {
                            if (sel === 'Execute') {
                                vscode.commands.executeCommand('playwright-agent.executeTests');
                            } else if (sel === 'Open File') {
                                vscode.workspace.openTextDocument(testFilePath).then(doc =>
                                    vscode.window.showTextDocument(doc));
                            }
                        });
                    } else {
                        vscode.window.showErrorMessage(`Claude sub-agent failed: ${result.error}`);
                    }
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Sub-agent error: ${error.message}`);
                }
            });
        })
    );

    // Claude Sub-Agent: Heal Tests
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.claudeHealTests', async () => {
            if (!claudeSubAgentService || !(await claudeSubAgentService.isAvailable())) {
                vscode.window.showErrorMessage('Claude Code CLI not found. Install: npm install -g @anthropic-ai/claude-code');
                return;
            }

            let fileToHeal = lastTestFilePath;
            if (!fileToHeal) {
                const testsDir = path.join(
                    vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '', 'Playwright_Automation_Scripts'
                );
                if (fs.existsSync(testsDir)) {
                    const specFiles = fs.readdirSync(testsDir)
                        .filter(f => f.endsWith('.spec.ts'))
                        .sort((a, b) => {
                            return fs.statSync(path.join(testsDir, b)).mtime.getTime() -
                                   fs.statSync(path.join(testsDir, a)).mtime.getTime();
                        });
                    if (specFiles.length === 0) {
                        vscode.window.showWarningMessage('No test files found to heal.');
                        return;
                    }
                    const selected = await vscode.window.showQuickPick(specFiles, {
                        placeHolder: 'Select a test file for Claude to heal'
                    });
                    if (!selected) { return; }
                    fileToHeal = path.join(testsDir, selected);
                } else {
                    vscode.window.showWarningMessage('No tests directory found.');
                    return;
                }
            }

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'Claude Sub-Agent: Healing Tests',
                cancellable: false
            }, async (progress) => {
                try {
                    // Run tests to capture errors
                    progress.report({ message: 'Running test to capture errors...' });
                    let errorOutput = '';
                    try {
                        const runResult = await playwrightService.executeTestWithTask(fileToHeal);
                        if (runResult.success) {
                            vscode.window.showInformationMessage('✅ All tests pass! No healing needed.');
                            return;
                        }
                        errorOutput = runResult.output;
                    } catch (runErr: any) {
                        errorOutput = runErr.message;
                    }

                    const originalCode = fs.readFileSync(fileToHeal, 'utf-8');

                    // Capture page snapshot for context
                    let pageSnapshot = '';
                    if (mcpBrowserService) {
                        const urlMatch = originalCode.match(/page\.goto\s*\(\s*['"`]([^'"`]+)['"`]/);
                        if (urlMatch) {
                            try {
                                const snapshot = await mcpBrowserService.capturePageStructure(urlMatch[1]);
                                if (snapshot && !snapshot.error) {
                                    pageSnapshot = mcpBrowserService.formatPageStructure(snapshot);
                                }
                            } catch { /* non-blocking */ }
                        }
                    }

                    progress.report({ message: 'Claude sub-agent healing tests...' });
                    const result = await claudeSubAgentService!.healFailingTests(
                        originalCode, errorOutput, pageSnapshot
                    );

                    if (result.success && result.output !== originalCode) {
                        const backupPath = fileToHeal + '.backup';
                        fs.writeFileSync(backupPath, originalCode);
                        fs.writeFileSync(fileToHeal, result.output);

                        progress.report({ message: 'Verifying healed tests...' });
                        const verifyResult = await playwrightService.executeTestWithTask(fileToHeal);

                        if (verifyResult.success) {
                            vscode.window.showInformationMessage(
                                `✅ Claude healed! ${verifyResult.summary.passed}/${verifyResult.summary.total} pass (${result.durationMs}ms)`
                            );
                        } else {
                            vscode.window.showWarningMessage(
                                `🔧 Claude healed partially — ${verifyResult.summary.failed} still failing. Backup at .backup`
                            );
                        }

                        const doc = await vscode.workspace.openTextDocument(fileToHeal);
                        await vscode.window.showTextDocument(doc);
                    } else {
                        vscode.window.showInformationMessage('Claude could not determine automatic fixes.');
                    }
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Sub-agent heal error: ${error.message}`);
                }
            });
        })
    );

    // Claude Sub-Agent: Review Tests
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.claudeReviewTests', async () => {
            if (!claudeSubAgentService || !(await claudeSubAgentService.isAvailable())) {
                vscode.window.showErrorMessage('Claude Code CLI not found. Install: npm install -g @anthropic-ai/claude-code');
                return;
            }

            const editor = vscode.window.activeTextEditor;
            if (!editor || !editor.document.fileName.endsWith('.spec.ts')) {
                vscode.window.showWarningMessage('Open a .spec.ts file to review.');
                return;
            }

            const testCode = editor.document.getText();

            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'Claude Sub-Agent: Reviewing Tests',
                cancellable: false
            }, async (progress) => {
                try {
                    progress.report({ message: 'Claude sub-agent reviewing...' });
                    const result = await claudeSubAgentService!.reviewTests(testCode);

                    if (result.success) {
                        const panel = vscode.window.createWebviewPanel(
                            'claudeReview', 'Claude Test Review',
                            vscode.ViewColumn.Beside, {}
                        );
                        panel.webview.html = `<!DOCTYPE html>
<html><head><style>
  body { font-family: var(--vscode-font-family); padding: 20px; background: var(--vscode-editor-background); color: var(--vscode-editor-foreground); }
  pre { white-space: pre-wrap; font-size: 13px; line-height: 1.6; }
</style></head><body>
  <h1>🔍 Claude Test Review</h1>
  <p><em>Completed in ${result.durationMs}ms</em></p>
  <pre>${result.output.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
</body></html>`;
                    } else {
                        vscode.window.showErrorMessage(`Review failed: ${result.error}`);
                    }
                } catch (error: any) {
                    vscode.window.showErrorMessage(`Sub-agent review error: ${error.message}`);
                }
            });
        })
    );

    // Claude Sub-Agent: Check CLI Status
    context.subscriptions.push(
        vscode.commands.registerCommand('playwright-agent.claudeStatus', async () => {
            if (claudeSubAgentService && await claudeSubAgentService.isAvailable()) {
                vscode.window.showInformationMessage('✅ Claude Code CLI is available. Sub-agents are ready.');
            } else {
                vscode.window.showWarningMessage(
                    '⚠️ Claude Code CLI not found. Install: npm install -g @anthropic-ai/claude-code',
                    'Install Now'
                ).then(sel => {
                    if (sel === 'Install Now') {
                        const terminal = vscode.window.createTerminal('Install Claude Code');
                        terminal.sendText('npm install -g @anthropic-ai/claude-code');
                        terminal.show();
                    }
                });
            }
        })
    );

    vscode.window.showInformationMessage(
        '🎭 Playwright Agent ready! Use Command Palette (Ctrl+Shift+P) → "Playwright:" for all commands. UI also at http://localhost:3001',
        'Open UI', 'Generate Tests'
    ).then(selection => {
        if (selection === 'Open UI') {
            vscode.env.openExternal(vscode.Uri.parse('http://localhost:3001'));
        } else if (selection === 'Generate Tests') {
            vscode.commands.executeCommand('playwright-agent.generateFromUrl');
        }
    });
}

export async function deactivate() {
    if (mcpBrowserService) {
        try {
            await mcpBrowserService.dispose();
        } catch (e) {
            console.log('Error disposing browser service:', e);
        }
    }

    if (claudeSubAgentService) {
        claudeSubAgentService.dispose();
    }

    if (jiraService) {
        jiraService.dispose();
    }
    
    if (localServer) {
        await localServer.stop();
    }
    
    // Dispose memory service (saves memory to disk)
    disposeMemoryService();
}
