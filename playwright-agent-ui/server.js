const express = require('express');
const cors = require('cors');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');
const XLSX = require('xlsx');
require('dotenv').config();

/**
 * Get local date string in format: YYYY-MM-DD
 * @returns {string} Local date
 */
function getLocalDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Get local date and time string in format: YYYY-MM-DD HH:MM:SS
 * @returns {string} Local date and time
 */
function getLocalDateTime() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Store for active sessions and generated tests
const sessions = new Map();
const generatedTests = new Map();

// LLM Service Configuration
const LLMService = require('./services/llm-service');
const PlaywrightMCPService = require('./services/playwright-mcp-service');

/**
 * Parse manual test cases from markdown content and generate Excel file
 * @param {string} markdownContent - The markdown content with test cases
 * @param {string} prompt - The original prompt/requirement
 * @param {string} url - The URL being tested
 * @returns {Promise<string>} - Path to the generated Excel file
 */
async function generateExcelFromTestCases(markdownContent, prompt, url) {
    try {
        const specsDir = path.join(__dirname, '..', 'specs');
        
        // Ensure specs directory exists
        await fs.mkdir(specsDir, { recursive: true });
        
        // Parse test cases from markdown
        const testCases = parseTestCasesFromMarkdown(markdownContent);
        
        if (testCases.length === 0) {
            console.log('⚠️ No test cases found to export to Excel');
            return null;
        }
        
        // Create workbook and worksheet
        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.json_to_sheet(testCases);
        
        // Set column widths
        const colWidths = [
            { wch: 12 },  // Test Case ID
            { wch: 45 },  // Test Title
            { wch: 10 },  // Priority
            { wch: 12 },  // Test Type
            { wch: 50 },  // Preconditions
            { wch: 60 },  // Test Steps
            { wch: 60 },  // Expected Results
            { wch: 30 },  // Test Data
            { wch: 70 },  // Locator Hints
            { wch: 12 },  // Status
            { wch: 30 }   // Comments
        ];
        worksheet['!cols'] = colWidths;
        
        // Add worksheet to workbook
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Manual Test Cases');
        
        // Generate filename with timestamp
        const timestamp = getLocalDate();
        const sanitizedPrompt = prompt.substring(0, 30).replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
        const outputFile = path.join(specsDir, `manual-tests-${sanitizedPrompt}-${timestamp}.xlsx`);
        
        // Write file
        XLSX.writeFile(workbook, outputFile);
        
        console.log(`✅ Excel file generated: ${outputFile}`);
        console.log(`📊 Total test cases exported: ${testCases.length}`);
        
        return outputFile;
    } catch (error) {
        console.error('Error generating Excel file:', error);
        return null;
    }
}

/**
 * Parse test cases from markdown content
 * @param {string} markdown - The markdown content
 * @returns {Array} - Array of test case objects
 */
function parseTestCasesFromMarkdown(markdown) {
    const testCases = [];
    
    // Split by test case sections using --- separators or headers
    // Support formats: "### TC-001: Title", "### Scenario: TC-001 - Title", "**TC-001: Title**"
    const sections = markdown.split(/(?=###\s*(?:Scenario(?:\s*Outline)?:\s*)?TC-|\*\*TC-)/i);
    
    for (const section of sections) {
        if (!section.trim()) continue;
        
        // Extract test case ID and title - support multiple header formats
        const headerMatch = section.match(/(?:###\s*(?:Scenario(?:\s*Outline)?[:\s]*)?|(?:\*\*))?(TC-\d+)\s*[-:]+\s*([^\n*]+)/i);
        if (!headerMatch) continue;
        
        const testCaseId = headerMatch[1].toUpperCase();
        const testTitle = headerMatch[2].replace(/\*+/g, '').trim();
        
        // Extract Priority
        const priorityMatch = section.match(/\*\*Priority[:\s]*\*\*\s*(\w+)/i);
        const priority = priorityMatch ? priorityMatch[1] : 'Medium';
        
        // Extract Test Type
        const typeMatch = section.match(/\*\*Test Type[:\s]*\*\*\s*(\w+)/i);
        const testType = typeMatch ? typeMatch[1] : 'Functional';
        
        // Extract Preconditions
        const preconditionsMatch = section.match(/\*\*Preconditions?[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Test |BDD )?Steps|\*\*Steps|$)/i);
        let preconditions = '';
        if (preconditionsMatch) {
            preconditions = preconditionsMatch[1]
                .split(/\n/)
                .map(line => line.replace(/^\s*[-•]\s*/, '').trim())
                .filter(line => line && !line.startsWith('**'))
                .join('\n');
        }
        
        // Extract Test Steps - support "Test Steps", "Steps", and "BDD Steps" (including gherkin code blocks)
        const stepsMatch = section.match(/\*\*(?:Test |BDD )?Steps[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Expected|Test Data|Locator)|$)/i);
        let testSteps = '';
        if (stepsMatch) {
            let stepsContent = stepsMatch[1];
            // Extract content from gherkin/text code blocks if present
            const codeBlockMatch = stepsContent.match(/```(?:gherkin)?\s*([\s\S]*?)```/i);
            if (codeBlockMatch) {
                stepsContent = codeBlockMatch[1];
            }
            testSteps = stepsContent
                .split(/\n/)
                .map(line => line.trim())
                .filter(line => line && !line.startsWith('```'))
                .filter(line => line.match(/^\d+\.|^[-•]|^(?:Given|When|Then|And|But)\b/i))
                .map(line => line.replace(/^\d+\.\s*|^[-•]\s*/, '').trim())
                .filter(line => line)
                .map((step, i) => `${i + 1}. ${step}`)
                .join('\n');
        }
        
        // Extract Expected Results
        const expectedMatch = section.match(/\*\*Expected Results?[:\s]*\*\*\s*([\s\S]*?)(?=\*\*Test Data|\*\*Locator|$)/i);
        let expectedResults = '';
        if (expectedMatch) {
            expectedResults = expectedMatch[1]
                .split(/\n/)
                .map(line => line.replace(/^[-•]\s*/, '').trim())
                .filter(line => line && !line.startsWith('**'))
                .join(' ');
        }
        
        // Extract Test Data - support both bullet lists and markdown tables
        const dataMatch = section.match(/\*\*Test Data[:\s]*\*\*\s*([\s\S]*?)(?=\*\*Locator|\n---\n|\n\n###|$)/i);
        let testData = '';
        if (dataMatch) {
            const dataContent = dataMatch[1].trim();
            // Check if it's a markdown table
            if (dataContent.includes('|')) {
                const tableRows = dataContent
                    .split(/\n/)
                    .map(line => line.trim())
                    .filter(line => line.startsWith('|') && !line.match(/^\|[\s-]+\|/));
                // Skip the header row, extract data rows as "Field: Value" pairs
                const headerRow = tableRows[0];
                if (headerRow) {
                    const dataRows = tableRows.slice(1);
                    testData = dataRows
                        .map(row => {
                            const cells = row.split('|').map(c => c.trim()).filter(c => c);
                            return cells.length >= 2 ? `${cells[0]}: ${cells[1]}` : cells.join(', ');
                        })
                        .join('\n');
                }
            } else {
                testData = dataContent
                    .split(/\n/)
                    .map(line => line.replace(/^[-•]\s*/, '').trim())
                    .filter(line => line && !line.startsWith('**'))
                    .join('\n');
            }
        }
        // Fallback: extract test data from gherkin Examples table if no Test Data section found
        if (!testData) {
            const examplesMatch = section.match(/Examples:\s*\n(\|[\s\S]*?)(?=```|\n\n|$)/i);
            if (examplesMatch) {
                const tableRows = examplesMatch[1]
                    .split(/\n/)
                    .map(line => line.trim())
                    .filter(line => line.startsWith('|') && !line.match(/^\|[\s-]+\|/));
                if (tableRows.length > 1) {
                    const headers = tableRows[0].split('|').map(c => c.trim()).filter(c => c);
                    const dataRows = tableRows.slice(1).map(row => {
                        const cells = row.split('|').map(c => c.trim()).filter(c => c);
                        return headers.map((h, i) => `${h}: ${cells[i] || ''}`).join(', ');
                    });
                    testData = dataRows.join('\n');
                }
            }
        }
        
        // Extract Locator Hints - support "Locator Hints", "Locator Hints for Automation", etc.
        const locatorMatch = section.match(/\*\*Locator[^*]*\*\*\s*([\s\S]*?)(?=\n---\n|###|$)/i);
        let locatorHints = '';
        if (locatorMatch) {
            locatorHints = locatorMatch[1]
                .split(/\n/)
                .map(line => line.replace(/^[-•]\s*/, '').trim())
                .filter(line => line && !line.startsWith('**'))
                .join('\n');
        }
        
        testCases.push({
            'Test Case ID': testCaseId,
            'Test Title': testTitle,
            'Priority': priority,
            'Test Type': testType,
            'Preconditions': preconditions,
            'Test Steps': testSteps,
            'Expected Results': expectedResults,
            'Test Data': testData,
            'Locator Hints': locatorHints,
            'Status': '',
            'Comments': ''
        });
    }
    
    return testCases;
}

const llmService = new LLMService();
const playwrightService = new PlaywrightMCPService();

// Load instructions file
async function loadInstructions() {
    try {
        const instructionsPath = path.join(__dirname, '..', '.github', 'agents', 'playwright-agent.md');
        const content = await fs.readFile(instructionsPath, 'utf-8');
        return content;
    } catch (error) {
        console.error('Error loading instructions:', error);
        return '';
    }
}

// API Routes

/**
 * POST /api/generate
 * Generate MANUAL test cases first by navigating to the website using Playwright MCP
 */
app.post('/api/generate', async (req, res) => {
    try {
        const { prompt, url } = req.body;
        
        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }

        if (!url) {
            return res.status(400).json({ error: 'URL is required for test generation. Please provide the website URL.' });
        }

        const sessionId = uuidv4();
        
        console.log(`\n📝 Generating MANUAL test cases for: ${prompt.substring(0, 50)}...`);
        console.log(`🌐 Target URL: ${url}`);
        
        // Step 1: Navigate to the website and explore
        let pageContext = null;
        let navigationLog = [];
        
        try {
            navigationLog.push(`🚀 Starting browser...`);
            navigationLog.push(`🌐 Navigating to: ${url}`);
            
            // Use Playwright MCP to navigate and explore the page
            pageContext = await playwrightService.navigateAndExplore(url);
            
            if (pageContext.success) {
                navigationLog.push(`✅ Successfully navigated to: ${pageContext.title}`);
                navigationLog.push(`📸 Page snapshot captured`);
                navigationLog.push(`🔍 Found ${pageContext.elements?.buttons?.length || 0} buttons`);
                navigationLog.push(`🔍 Found ${pageContext.elements?.links?.length || 0} links`);
                navigationLog.push(`🔍 Found ${pageContext.elements?.inputs?.length || 0} input fields`);
                navigationLog.push(`🔍 Found ${pageContext.elements?.forms?.length || 0} forms`);
                console.log(`✅ Page explored: ${pageContext.title}`);
            } else {
                navigationLog.push(`⚠️ Navigation issue: ${pageContext.error}`);
                console.log(`⚠️ Page exploration failed: ${pageContext.error}`);
            }
        } catch (e) {
            navigationLog.push(`❌ Navigation error: ${e.message}`);
            console.log(`⚠️ Could not navigate: ${e.message}`);
        }
        
        // Step 2: Generate MANUAL test cases based on page context
        const manualTestCases = await llmService.generateManualTestCases(
            prompt, 
            url, 
            pageContext
        );
        
        // Step 3: Save manual test cases to markdown file in specs folder
        const specsDir = path.join(__dirname, '..', 'specs');
        await fs.mkdir(specsDir, { recursive: true });
        
        const timestamp = getLocalDate();
        const sanitizedPrompt = prompt.substring(0, 30).replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
        const mdFileName = `manual-tests-${sanitizedPrompt}-${timestamp}.md`;
        const mdFilePath = path.join(specsDir, mdFileName);
        
        await fs.writeFile(mdFilePath, manualTestCases.content);
        console.log(`✅ Markdown file saved: ${mdFilePath}`);
        navigationLog.push(`📄 Markdown file saved: ${mdFileName}`);
        
        // Step 4: Generate Excel file from manual test cases
        const excelFilePath = await generateExcelFromTestCases(manualTestCases.content, prompt, url);
        if (excelFilePath) {
            const excelFileName = path.basename(excelFilePath);
            navigationLog.push(`📊 Excel file generated: ${excelFileName}`);
        }
        
        // Store the session data
        const testData = {
            id: sessionId,
            prompt: prompt,
            url: url,
            manualTestCases: manualTestCases.content,
            pageContext: pageContext,
            navigationLog: navigationLog,
            status: 'manual-generated',
            createdAt: new Date().toISOString(),
            usedMCP: !!pageContext?.success,
            mdFilePath: mdFilePath,
            excelFilePath: excelFilePath
        };
        
        generatedTests.set(sessionId, testData);
        
        console.log(`✅ Manual test cases generated (Session: ${sessionId.substring(0, 8)})`);
        
        res.json({
            success: true,
            sessionId: sessionId,
            generatedTest: manualTestCases.content,
            testType: 'manual',
            navigationLog: navigationLog,
            mdFilePath: mdFilePath,
            excelFilePath: excelFilePath,
            pageContext: pageContext?.success ? {
                title: pageContext.title,
                url: pageContext.url,
                elementCounts: {
                    buttons: pageContext.elements?.buttons?.length || 0,
                    links: pageContext.elements?.links?.length || 0,
                    inputs: pageContext.elements?.inputs?.length || 0,
                    forms: pageContext.elements?.forms?.length || 0
                }
            } : null,
            message: pageContext?.success 
                ? 'Manual test cases generated after navigating with Playwright MCP' 
                : 'Manual test cases generated (navigation limited)'
        });
        
    } catch (error) {
        console.error('Error generating tests:', error);
        res.status(500).json({ error: 'Failed to generate test cases', details: error.message });
    }
});

/**
 * POST /api/automate
 * Convert manual test cases to automated Playwright scripts using MCP
 */
app.post('/api/automate', async (req, res) => {
    try {
        const { sessionId, testCode, url } = req.body;
        
        if (!testCode) {
            return res.status(400).json({ error: 'Test code is required' });
        }

        const automationSessionId = sessionId || uuidv4();
        
        console.log(`\n🔧 Automating test cases for session: ${automationSessionId.substring(0, 8)}`);
        
        // Get stored session data if available
        const storedData = generatedTests.get(sessionId);
        const pageContext = storedData?.pageContext;
        
        // Convert manual test cases to automated Playwright code
        const automatedCode = await llmService.convertToAutomatedTest(
            testCode,
            url,
            pageContext
        );
        
        // Use Playwright MCP to validate and enhance the test
        const result = await playwrightService.automateTest(automatedCode.content, url);
        
        // Save the automated test to file with date stamp
        const dateStamp = getLocalDate();
        const testFileName = `test-${automationSessionId.substring(0, 8)}-${dateStamp}.spec.ts`;
        const testsDir = path.join(__dirname, '..', 'tests');
        
        // Ensure tests directory exists
        await fs.mkdir(testsDir, { recursive: true });
        
        const testFilePath = path.join(testsDir, testFileName);
        await fs.writeFile(testFilePath, result.enhancedCode || testCode);
        
        // Update stored test data
        const testData = generatedTests.get(automationSessionId) || {
            id: automationSessionId,
            createdAt: new Date().toISOString()
        };
        
        testData.automatedCode = result.enhancedCode || testCode;
        testData.testFilePath = testFilePath;
        testData.testFileName = testFileName;
        testData.status = 'automated';
        testData.automationLog = result.log;
        
        generatedTests.set(automationSessionId, testData);
        
        res.json({
            success: true,
            sessionId: automationSessionId,
            testFileName: testFileName,
            testFilePath: testFilePath,
            enhancedCode: result.enhancedCode || testCode,
            log: result.log,
            message: 'Test automated and saved successfully'
        });
        
    } catch (error) {
        console.error('Error automating test:', error);
        res.status(500).json({ error: 'Failed to automate test', details: error.message });
    }
});

/**
 * POST /api/execute
 * Execute the automated test script
 */
app.post('/api/execute', async (req, res) => {
    try {
        const { sessionId, testFileName, testFilePath } = req.body;
        
        let fileToExecute = testFilePath;
        
        if (!fileToExecute && sessionId) {
            const testData = generatedTests.get(sessionId);
            if (testData && testData.testFilePath) {
                fileToExecute = testData.testFilePath;
            }
        }
        
        if (!fileToExecute && testFileName) {
            fileToExecute = path.join(__dirname, '..', 'tests', testFileName);
        }
        
        if (!fileToExecute) {
            return res.status(400).json({ error: 'No test file specified for execution' });
        }

        // Execute the test using Playwright
        const result = await executePlaywrightTest(fileToExecute);
        
        // Update stored test data
        if (sessionId && generatedTests.has(sessionId)) {
            const testData = generatedTests.get(sessionId);
            testData.lastExecution = {
                timestamp: new Date().toISOString(),
                result: result
            };
            testData.status = result.success ? 'passed' : 'failed';
            generatedTests.set(sessionId, testData);
        }
        
        res.json({
            success: result.success,
            output: result.output,
            error: result.error,
            duration: result.duration,
            message: result.success ? 'Test executed successfully' : 'Test execution failed'
        });
        
    } catch (error) {
        console.error('Error executing test:', error);
        res.status(500).json({ error: 'Failed to execute test', details: error.message });
    }
});

/**
 * POST /api/heal
 * Self-healing: Analyze failed tests, apply automatic fixes, and re-run
 */
app.post('/api/heal', async (req, res) => {
    try {
        const { sessionId, testFileName, testFilePath } = req.body;
        
        let fileToHeal = testFilePath;
        
        if (!fileToHeal && sessionId) {
            const testData = generatedTests.get(sessionId);
            if (testData && testData.testFilePath) {
                fileToHeal = testData.testFilePath;
            }
        }
        
        if (!fileToHeal && testFileName) {
            fileToHeal = path.join(__dirname, '..', 'tests', testFileName);
        }
        
        if (!fileToHeal) {
            return res.status(400).json({ error: 'No test file specified for healing' });
        }

        console.log(`\n🩹 Healing test file: ${fileToHeal}`);
        
        // Read current test code
        let testCode = await fs.readFile(fileToHeal, 'utf-8');
        const originalCode = testCode;
        const fixes = [];
        
        // Apply automatic healing fixes
        // Fix 1: Remove markdown code fences
        if (testCode.includes('```typescript') || testCode.includes('```')) {
            testCode = testCode.replace(/^```typescript\s*\n?/gm, '');
            testCode = testCode.replace(/^```\s*$/gm, '');
            fixes.push('Removed markdown code fences');
        }
        
        // Fix 2: Fix common locator issues for SauceDemo
        if (testCode.includes("getByLabel('Username')")) {
            testCode = testCode.replace(/getByLabel\(['"]Username['"]\)/g, "getByPlaceholder('Username')");
            fixes.push("Fixed Username locator: getByLabel → getByPlaceholder");
        }
        if (testCode.includes("getByLabel('Password')")) {
            testCode = testCode.replace(/getByLabel\(['"]Password['"]\)/g, "getByPlaceholder('Password')");
            fixes.push("Fixed Password locator: getByLabel → getByPlaceholder");
        }
        
        // Fix 3: Fix cart locator
        if (testCode.includes("name: 'cart'") || testCode.includes("name: \"cart\"")) {
            testCode = testCode.replace(/getByRole\(['"]link['"],\s*\{\s*name:\s*['"]cart['"]\s*\}\)/gi, "locator('.shopping_cart_link')");
            fixes.push("Fixed cart link locator → .shopping_cart_link");
        }
        
        // Fix 4: Fix invalid URLs
        if (testCode.includes('https:saucedemo') || testCode.includes('https://saucedemo.com')) {
            testCode = testCode.replace(/https:saucedemo/g, 'https://www.saucedemo');
            testCode = testCode.replace(/https:\/\/saucedemo\.com/g, 'https://www.saucedemo.com');
            fixes.push("Fixed invalid SauceDemo URLs");
        }
        
        // Fix 5: Fix missing awaits on expect
        const missingAwaitRegex = /(?<!await\s)expect\(([^)]+)\)\.(toBeVisible|toHaveText|toContainText|toHaveURL|toHaveCount|toBeEnabled|toBeDisabled|toBeChecked)/g;
        if (missingAwaitRegex.test(testCode)) {
            testCode = testCode.replace(missingAwaitRegex, 'await expect($1).$2');
            fixes.push("Added missing await on web-first assertions");
        }
        
        // Fix 6: Fix networkidle (deprecated in newer Playwright)
        if (testCode.includes("'networkidle'")) {
            testCode = testCode.replace(/waitForLoadState\(['"]networkidle['"]\)/g, "waitForLoadState('domcontentloaded')");
            fixes.push("Replaced deprecated networkidle → domcontentloaded");
        }
        
        if (fixes.length > 0) {
            // Save healed code
            await fs.writeFile(fileToHeal, testCode, 'utf-8');
            console.log(`🩹 Applied ${fixes.length} fix(es):`);
            fixes.forEach(f => console.log(`  🔧 ${f}`));
        } else {
            console.log('🩹 No automatic fixes needed, re-running tests...');
            fixes.push('No automatic fixes needed - re-running tests');
        }
        
        // Re-execute the test
        const result = await executePlaywrightTest(fileToHeal);
        
        // Update stored test data
        if (sessionId && generatedTests.has(sessionId)) {
            const testData = generatedTests.get(sessionId);
            testData.lastHeal = {
                timestamp: new Date().toISOString(),
                fixes: fixes,
                result: result
            };
            testData.status = result.success ? 'healed' : 'failed';
            generatedTests.set(sessionId, testData);
        }
        
        res.json({
            success: result.success,
            healedCode: testCode !== originalCode ? testCode : null,
            fixes: fixes,
            executionResult: {
                success: result.success,
                output: result.output,
                error: result.error,
                duration: result.duration
            },
            message: result.success 
                ? `Tests healed successfully! Applied ${fixes.length} fix(es).`
                : 'Healing attempted but tests still failing.'
        });
        
    } catch (error) {
        console.error('Error healing test:', error);
        res.status(500).json({ error: 'Failed to heal test', details: error.message });
    }
});

/**
 * GET /api/tests
 * Get all generated tests
 */
app.get('/api/tests', (req, res) => {
    const tests = Array.from(generatedTests.values());
    res.json({ tests });
});

/**
 * GET /api/test-files
 * Get list of last 5 test files from the tests directory (sorted by modification date)
 */
app.get('/api/test-files', async (req, res) => {
    try {
        const testsDir = path.join(__dirname, '..', 'tests');
        
        // Check if tests directory exists
        try {
            await fs.access(testsDir);
        } catch {
            return res.json({ files: [] });
        }
        
        // Read all .spec.ts files from tests directory
        const allFiles = await fs.readdir(testsDir);
        const specFiles = allFiles.filter(file => file.endsWith('.spec.ts'));
        
        // Get file stats for sorting by modification time
        const filesWithStats = await Promise.all(
            specFiles.map(async (file) => {
                const filePath = path.join(testsDir, file);
                const stats = await fs.stat(filePath);
                return {
                    name: file,
                    path: filePath,
                    modifiedAt: stats.mtime,
                    createdAt: stats.birthtime
                };
            })
        );
        
        // Sort by modification date (newest first) and take last 5
        const sortedFiles = filesWithStats
            .sort((a, b) => b.modifiedAt - a.modifiedAt)
            .slice(0, 5);
        
        res.json({
            files: sortedFiles.map(f => ({
                name: f.name,
                path: f.path,
                modifiedAt: f.modifiedAt.toISOString()
            }))
        });
        
    } catch (error) {
        console.error('Error listing test files:', error);
        res.status(500).json({ error: 'Failed to list test files', details: error.message });
    }
});

/**
 * GET /api/tests/:sessionId
 * Get specific test by session ID
 */
app.get('/api/tests/:sessionId', (req, res) => {
    const { sessionId } = req.params;
    const testData = generatedTests.get(sessionId);
    
    if (!testData) {
        return res.status(404).json({ error: 'Test not found' });
    }
    
    res.json(testData);
});

/**
 * DELETE /api/tests/:sessionId
 * Delete a generated test
 */
app.delete('/api/tests/:sessionId', async (req, res) => {
    const { sessionId } = req.params;
    const testData = generatedTests.get(sessionId);
    
    if (!testData) {
        return res.status(404).json({ error: 'Test not found' });
    }
    
    // Delete test file if exists
    if (testData.testFilePath) {
        try {
            await fs.unlink(testData.testFilePath);
        } catch (err) {
            console.warn('Could not delete test file:', err.message);
        }
    }
    
    generatedTests.delete(sessionId);
    res.json({ success: true, message: 'Test deleted successfully' });
});

/**
 * Execute Playwright test using CLI
 */
async function executePlaywrightTest(testFilePath) {
    return new Promise((resolve) => {
        const startTime = Date.now();
        let output = '';
        let errorOutput = '';
        
        const playwrightProcess = spawn('npx', ['playwright', 'test', testFilePath, '--reporter=list'], {
            cwd: path.join(__dirname, '..'),
            shell: true
        });
        
        playwrightProcess.stdout.on('data', (data) => {
            output += data.toString();
        });
        
        playwrightProcess.stderr.on('data', (data) => {
            errorOutput += data.toString();
        });
        
        playwrightProcess.on('close', (code) => {
            const duration = Date.now() - startTime;
            resolve({
                success: code === 0,
                output: output,
                error: errorOutput,
                exitCode: code,
                duration: duration
            });
        });
        
        playwrightProcess.on('error', (err) => {
            resolve({
                success: false,
                output: '',
                error: err.message,
                duration: Date.now() - startTime
            });
        });
    });
}

// Serve the main UI
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║           Playwright Agent UI Server Started              ║
╠═══════════════════════════════════════════════════════════╣
║  🚀 Server running at: http://localhost:${PORT}              ║
║  📝 API Endpoints:                                        ║
║     POST /api/generate  - Generate test cases             ║
║     POST /api/automate  - Automate generated scripts      ║
║     POST /api/execute   - Execute test scripts            ║
║     POST /api/heal      - Self-heal & re-run tests        ║
║     GET  /api/tests     - List all tests                  ║
╚═══════════════════════════════════════════════════════════╝
    `);
});

module.exports = app;
