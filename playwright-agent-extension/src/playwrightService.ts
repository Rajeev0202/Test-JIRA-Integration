import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { exec } from 'child_process';
import * as XLSX from 'xlsx';

/**
 * Get local date string in format: YYYY-MM-DD
 * @returns Local date string
 */
function getLocalDate(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Get local date and time string suitable for filenames: YYYY-MM-DDTHH-MM-SS
 * @returns Local date and time string for filenames
 */
function getLocalDateTimeForFilename(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}-${minutes}-${seconds}`;
}

/**
 * Test result interface
 */
export interface TestResult {
    name: string;
    status: 'passed' | 'failed' | 'skipped';
    duration?: number;
    error?: string;
}

export interface TestExecutionResult {
    success: boolean;
    summary: {
        total: number;
        passed: number;
        failed: number;
        skipped: number;
        duration: string;
    };
    tests: TestResult[];
    output: string;
}

/**
 * PlaywrightService - Handles test file operations and execution
 */
export class PlaywrightService {
    private context: vscode.ExtensionContext;

    constructor(context: vscode.ExtensionContext) {
        this.context = context;
    }

    /**
     * Get tests directory - always use workspace folder dynamically
     */
    private getTestsDirectory(): string {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            const dir = path.join(workspaceFolders[0].uri.fsPath, 'Playwright_Automation_Scripts');
            console.log('PlaywrightService - testsDir:', dir);
            return dir;
        }
        // Fallback to extension's parent directory
        const fallbackDir = path.join(__dirname, '..', '..', 'Playwright_Automation_Scripts');
        console.log('PlaywrightService - fallback testsDir:', fallbackDir);
        return fallbackDir;
    }

    /**
     * Get specs directory - always use workspace folder dynamically
     */
    private getSpecsDirectory(): string {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            const dir = path.join(workspaceFolders[0].uri.fsPath, 'Manual_Test_Cases');
            console.log('PlaywrightService - specsDir:', dir);
            return dir;
        }
        // Fallback to extension's parent directory
        const fallbackDir = path.join(__dirname, '..', '..', 'Manual_Test_Cases');
        console.log('PlaywrightService - fallback specsDir:', fallbackDir);
        return fallbackDir;
    }

    /**
     * Generate a proper filename from the test content or URL
     * Always includes current date to ensure unique filenames
     */
    private generateTestFilename(code: string, url?: string): string {
        const dateStamp = getLocalDate();
        
        // Try to extract test name from describe block
        const describeMatch = code.match(/test\.describe\(['"]([^'"]+)['"]/);
        if (describeMatch) {
            const name = describeMatch[1]
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')
                .substring(0, 40);
            return `${name}-${dateStamp}.spec.ts`;
        }

        // Try to extract from URL
        if (url) {
            try {
                const urlObj = new URL(url);
                const hostname = urlObj.hostname.replace('www.', '').split('.')[0];
                return `${hostname}-${dateStamp}.spec.ts`;
            } catch {}
        }

        // Fallback to full timestamp
        const timestamp = getLocalDateTimeForFilename();
        return `test-${timestamp}.spec.ts`;
    }

    /**
     * Save automation test code to tests folder
     */
    async saveTest(code: string, url?: string): Promise<string> {
        const testsDir = this.getTestsDirectory();
        console.log('saveTest - saving to testsDir:', testsDir);
        
        // Ensure tests directory exists
        if (!fs.existsSync(testsDir)) {
            fs.mkdirSync(testsDir, { recursive: true });
            console.log('saveTest - created testsDir');
        }

        // Generate proper filename
        const testFilename = this.generateTestFilename(code, url);
        const filePath = path.join(testsDir, testFilename);
        console.log('saveTest - saving file:', filePath);

        // Write the file
        fs.writeFileSync(filePath, code, 'utf-8');
        console.log('saveTest - file saved successfully');

        // Open the file in editor
        try {
            const doc = await vscode.workspace.openTextDocument(filePath);
            await vscode.window.showTextDocument(doc);
        } catch (e) {
            console.log('saveTest - could not open file in editor:', e);
        }

        return filePath;
    }

    /**
     * Save manual test cases to specs folder (both .md and .xlsx formats)
     */
    async saveManualTests(content: string, url?: string): Promise<{ mdPath: string; excelPath: string }> {
        let excelPath = '';
        let filePath = '';
        
        try {
            const specsDir = this.getSpecsDirectory();
            console.log('saveManualTests - saving to specsDir:', specsDir);
            vscode.window.showInformationMessage(`📁 Saving to: ${specsDir}`);
            
            // Ensure specs directory exists
            if (!fs.existsSync(specsDir)) {
                fs.mkdirSync(specsDir, { recursive: true });
                console.log('saveManualTests - created specsDir');
            }

            // Generate filename from URL or timestamp
            let filename = 'manual-tests';
            if (url) {
                try {
                    const urlObj = new URL(url);
                    const hostname = urlObj.hostname.replace('www.', '').split('.')[0];
                    filename = `${hostname}-manual-tests`;
                } catch {}
            }
            
            const timestamp = getLocalDate();
            const specFilename = `${filename}-${timestamp}.md`;
            filePath = path.join(specsDir, specFilename);
            console.log('saveManualTests - saving markdown file:', filePath);

            // Write the markdown file
            fs.writeFileSync(filePath, content, 'utf-8');
            console.log('saveManualTests - markdown file saved successfully');

            // Also generate Excel file
            const excelFilename = `${filename}-${timestamp}.xlsx`;
            excelPath = path.join(specsDir, excelFilename);
            
            console.log('saveManualTests - About to generate Excel at:', excelPath);
            vscode.window.showInformationMessage(`📊 Generating Excel: ${excelFilename}`);
            
            // Generate Excel with direct approach
            this.generateExcelDirect(content, excelPath);
            
            // Verify file was created
            if (fs.existsSync(excelPath)) {
                console.log('saveManualTests - Excel file verified exists:', excelPath);
                vscode.window.showInformationMessage(`✅ Excel created: ${excelFilename}`);
            } else {
                console.error('saveManualTests - Excel file NOT created!');
                vscode.window.showErrorMessage(`❌ Excel file was not created at: ${excelPath}`);
            }

            return { mdPath: filePath, excelPath: excelPath };
        } catch (error: any) {
            console.error('saveManualTests - ERROR:', error.message);
            console.error('saveManualTests - Stack:', error.stack);
            vscode.window.showErrorMessage(`❌ Error saving tests: ${error.message}`);
            return { mdPath: filePath, excelPath: excelPath };
        }
    }

    /**
     * Direct Excel generation - simplified approach
     */
    private generateExcelDirect(content: string, excelPath: string): void {
        try {
            console.log('generateExcelDirect - Starting...');
            
            // Create workbook
            const workbook = XLSX.utils.book_new();
            
            // Create simple data - just headers and content for now
            const data: string[][] = [
                ['Test Case ID', 'Test Case Name', 'Priority', 'Test Type', 'Preconditions', 'Test Steps', 'Expected Results', 'Test Data', 'Locator Hints']
            ];
            
            // Try both parsers and use whichever finds more test cases
            let testCases = this.parseMarkdownToTestCases(content);
            console.log('generateExcelDirect - Full parser found:', testCases.length);
            const simpleTCs = this.extractTestCasesSimple(content);
            console.log('generateExcelDirect - Simple parser found:', simpleTCs.length);
            if (simpleTCs.length > testCases.length) {
                console.log('generateExcelDirect - Using simple parser (found more TCs)');
                testCases = simpleTCs;
            }
            
            if (testCases.length > 0) {
                for (const tc of testCases) {
                    data.push([
                        tc.id || '',
                        tc.name || '',
                        tc.priority || 'Medium',
                        tc.testType || 'Functional',
                        tc.preconditions || '',
                        tc.testSteps || '',
                        tc.expectedResults || '',
                        tc.testData || '',
                        tc.locatorHints || ''
                    ]);
                }
            } else {
                // Fallback: add content as single row
                data.push(['TC-001', 'Manual Test Cases', 'High', 'Functional', '', content.substring(0, 30000), '', '', '']);
            }
            
            // Create worksheet
            const worksheet = XLSX.utils.aoa_to_sheet(data);
            
            // Set column widths
            worksheet['!cols'] = [
                { wch: 15 }, { wch: 40 }, { wch: 10 }, { wch: 12 },
                { wch: 50 }, { wch: 60 }, { wch: 50 }, { wch: 30 }, { wch: 50 }
            ];
            
            // Add to workbook and write
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Test Cases');
            XLSX.writeFile(workbook, excelPath);
            
            console.log('generateExcelDirect - SUCCESS! File written to:', excelPath);
        } catch (error: any) {
            console.error('generateExcelDirect - FAILED:', error.message);
            console.error('generateExcelDirect - Stack:', error.stack);
            vscode.window.showErrorMessage(`❌ Excel generation failed: ${error.message}`);
            throw error; // Re-throw so caller knows it failed
        }
    }

    /**
     * Parse markdown test cases and generate Excel file
     * Uses multiple parsing strategies to handle different markdown formats
     */
    private generateExcelFromMarkdown(markdownContent: string, excelPath: string): void {
        try {
            console.log('generateExcelFromMarkdown - Starting Excel generation');
            console.log('generateExcelFromMarkdown - Content length:', markdownContent.length);
            
            // Try to parse test cases from markdown
            let testCases = this.parseMarkdownToTestCases(markdownContent);
            console.log('generateExcelFromMarkdown - Parsed test cases:', testCases.length);
            
            // If no test cases found, create a simple Excel with the raw content
            if (testCases.length === 0) {
                console.log('generateExcelFromMarkdown - No structured test cases found, creating raw content Excel');
                testCases = this.extractTestCasesSimple(markdownContent);
                console.log('generateExcelFromMarkdown - Simple extraction found:', testCases.length);
            }
            
            // Create workbook and worksheet
            const workbook = XLSX.utils.book_new();
            
            // Define headers
            const headers = [
                'Test Case ID',
                'Test Case Name',
                'Priority',
                'Test Type',
                'Preconditions',
                'Test Steps',
                'Expected Results',
                'Test Data',
                'Locator Hints'
            ];
            
            // Create data array with headers
            const data: string[][] = [headers];
            
            // Add test cases
            for (const tc of testCases) {
                data.push([
                    tc.id || '',
                    tc.name || '',
                    tc.priority || '',
                    tc.testType || '',
                    tc.preconditions || '',
                    tc.testSteps || '',
                    tc.expectedResults || '',
                    tc.testData || '',
                    tc.locatorHints || ''
                ]);
            }
            
            // If still no data, add raw content as single row
            if (data.length === 1) {
                console.log('generateExcelFromMarkdown - Adding raw markdown content');
                data.push(['TC-001', 'Manual Test Cases', 'High', 'Functional', '', markdownContent.substring(0, 5000), '', '', '']);
            }
            
            // Create worksheet from data
            const worksheet = XLSX.utils.aoa_to_sheet(data);
            
            // Set column widths
            worksheet['!cols'] = [
                { wch: 15 },  // Test Case ID
                { wch: 40 },  // Test Case Name
                { wch: 10 },  // Priority
                { wch: 12 },  // Test Type
                { wch: 50 },  // Preconditions
                { wch: 60 },  // Test Steps
                { wch: 50 },  // Expected Results
                { wch: 30 },  // Test Data
                { wch: 50 }   // Locator Hints
            ];
            
            // Add worksheet to workbook
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Test Cases');
            
            // Write to file
            XLSX.writeFile(workbook, excelPath);
            
            console.log(`generateExcelFromMarkdown - Excel file generated with ${data.length - 1} rows at: ${excelPath}`);
            vscode.window.showInformationMessage(`📊 Excel generated with ${data.length - 1} test case(s)`);
        } catch (error: any) {
            console.error('generateExcelFromMarkdown - FAILED:', error.message);
            console.error('generateExcelFromMarkdown - Stack:', error.stack);
            vscode.window.showErrorMessage(`❌ Failed to generate Excel: ${error.message}`);
        }
    }

    /**
     * Parse a Gherkin Examples table from a section and return header + data rows.
     * Returns null if no Examples table is found.
     */
    private parseExamplesTable(section: string): { headers: string[]; rows: string[][] } | null {
        // Match Examples table inside gherkin code blocks or plain text
        const examplesMatch = section.match(/Examples:\s*\n(\|[\s\S]*?)(?=```|\n\n(?!\|)|$)/i);
        if (!examplesMatch) return null;

        const tableLines = examplesMatch[1]
            .split(/\n/)
            .map(line => line.trim())
            .filter(line => line.startsWith('|') && !line.match(/^\|[\s-]+\|$/)); // skip separator rows

        if (tableLines.length < 2) return null;

        const parseCells = (row: string) => row.split('|').map(c => c.trim()).filter(c => c !== '');
        const headers = parseCells(tableLines[0]);
        const rows = tableLines.slice(1).map(parseCells);

        return { headers, rows };
    }

    /**
     * Expand Scenario Outline test cases that have Examples tables into individual rows.
     * A single Scenario Outline TC with N data rows becomes N test case entries,
     * each with substituted step text and its own test data.
     * This ensures the Excel row count matches the actual test execution count.
     */
    private expandScenarioOutlines(testCases: Array<{
        id: string; name: string; priority: string; testType: string;
        preconditions: string; testSteps: string; expectedResults: string;
        testData: string; locatorHints: string;
    }>, content: string): Array<{
        id: string; name: string; priority: string; testType: string;
        preconditions: string; testSteps: string; expectedResults: string;
        testData: string; locatorHints: string;
    }> {
        const expanded: typeof testCases = [];

        for (const tc of testCases) {
            // Find the original section for this TC to look for Examples table
            const sectionPattern = new RegExp(
                `###\\s*(?:Scenario\\s*Outline)[:\\s]*${tc.id.replace('-', '\\-')}[\\s\\S]*?(?=###\\s*(?:Scenario|TC-)|## Test Execution|$)`,
                'i'
            );
            const sectionMatch = content.match(sectionPattern);

            if (!sectionMatch) {
                // Not a Scenario Outline, keep as-is
                expanded.push(tc);
                continue;
            }

            const examples = this.parseExamplesTable(sectionMatch[0]);
            if (!examples || examples.rows.length === 0) {
                expanded.push(tc);
                continue;
            }

            // Expand: create one test case per Examples row
            for (let i = 0; i < examples.rows.length; i++) {
                const row = examples.rows[i];
                const suffix = `(Data Set ${i + 1}/${examples.rows.length})`;
                const dataLabel = examples.headers.map((h, j) => `${h}: ${row[j] || '(empty)'}`).join(', ');

                // Substitute <placeholder> in steps and expected results
                let expandedSteps = tc.testSteps;
                let expandedExpected = tc.expectedResults;
                for (let j = 0; j < examples.headers.length; j++) {
                    const placeholder = new RegExp(`<${examples.headers[j]}>`, 'gi');
                    const value = row[j] || '';
                    expandedSteps = expandedSteps.replace(placeholder, value || '(empty)');
                    expandedExpected = expandedExpected.replace(placeholder, value || '(empty)');
                }

                expanded.push({
                    id: `${tc.id}-${i + 1}`,
                    name: `${tc.name} ${suffix}`,
                    priority: tc.priority,
                    testType: tc.testType,
                    preconditions: tc.preconditions,
                    testSteps: expandedSteps,
                    expectedResults: expandedExpected,
                    testData: dataLabel,
                    locatorHints: tc.locatorHints
                });
            }
        }

        return expanded;
    }

    /**
     * Simple extraction of test cases using multiple patterns
     */
    private extractTestCasesSimple(content: string): Array<{
        id: string;
        name: string;
        priority: string;
        testType: string;
        preconditions: string;
        testSteps: string;
        expectedResults: string;
        testData: string;
        locatorHints: string;
    }> {
        const testCases: Array<{
            id: string;
            name: string;
            priority: string;
            testType: string;
            preconditions: string;
            testSteps: string;
            expectedResults: string;
            testData: string;
            locatorHints: string;
        }> = [];
        
        // Try multiple patterns to find test cases
        // Pattern 1: ### Scenario: TC-XXX - Title  or  ### Scenario Outline: TC-XXX - Title
        // Pattern 2: ### TC-XXX: Title
        // Pattern 3: **TC-XXX: Title**
        // Pattern 4: TC-XXX: Title
        const patterns = [
            /###\s*(?:Scenario(?:\s*Outline)?[:\s]*)?(TC-\d+)\s*[-:]+\s*([^\n*]+)/gi,
            /\*\*(TC-\d+)[:\s]+([^\n*]+)\*\*/gi,
            /^(TC-\d+)[:\s]+([^\n]+)/gim
        ];
        
        for (const pattern of patterns) {
            let match;
            while ((match = pattern.exec(content)) !== null) {
                const tcId = match[1];
                const tcName = match[2].trim();
                
                // Check if we already have this TC
                if (!testCases.find(tc => tc.id === tcId)) {
                    // Find the section for this test case
                    const startIdx = match.index;
                    const nextTcMatch = content.substring(startIdx + match[0].length).match(/(?:###\s*(?:Scenario(?:\s*Outline)?[:\s]*)?TC-|\*\*TC-|^TC-)/im);
                    const endIdx = nextTcMatch && nextTcMatch.index !== undefined 
                        ? startIdx + match[0].length + nextTcMatch.index 
                        : content.length;
                    const section = content.substring(startIdx, endIdx);
                    
                    // Extract fields with flexible patterns
                    const priority = this.extractField(section, /\*\*Priority[:\s]*\*\*\s*([^\n*]+)/i) || 
                                   this.extractField(section, /Priority[:\s]+([^\n]+)/i) || 'Medium';
                    
                    const testType = this.extractField(section, /\*\*Test Type[:\s]*\*\*\s*([^\n*]+)/i) ||
                                   this.extractField(section, /Test Type[:\s]+([^\n]+)/i) || 'Functional';
                    
                    const preconditions = this.extractMultilineField(section, /\*\*Preconditions?[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Test |BDD )?Steps|\*\*Steps|$)/i) ||
                                        this.extractMultilineField(section, /Preconditions?[:\s]+([\s\S]*?)(?=(?:Test |BDD )?Steps|$)/i) || '';
                    
                    const testSteps = this.extractStepsField(section) ||
                                    this.extractMultilineField(section, /\*\*Test Steps?[:\s]*\*\*\s*([\s\S]*?)(?=\*\*Expected|$)/i) || '';
                    
                    let expectedResults = this.extractMultilineField(section, /\*\*Expected (?:Results?|Assertions?)[:\s]*\*\*\s*([\s\S]*?)(?=\n\*\*[A-Z]|$)/i) ||
                                          this.extractMultilineField(section, /Expected (?:Results?|Assertions?)[:\s]+([\s\S]*?)(?=\n[A-Z]|$)/i) || '';
                    if (!expectedResults) {
                        expectedResults = this.extractExpectedFromSteps(section);
                    }
                    
                    const testData = this.extractTestDataField(section) ||
                                   this.extractMultilineField(section, /\*\*Test Data[:\s]*\*\*\s*([\s\S]*?)(?=\*\*Locator|$)/i) || '';
                    
                    const locatorHints = this.extractMultilineField(section, /\*\*Locator[^*]*\*\*\s*([\s\S]*?)(?=\n\*\*[A-Z]|$)/i) ||
                                       this.extractMultilineField(section, /Locator[^:]*[:\s]+([\s\S]*?)(?=\n[A-Z]|$)/i) || '';
                    
                    testCases.push({
                        id: tcId,
                        name: tcName,
                        priority: priority.trim(),
                        testType: testType.trim(),
                        preconditions: preconditions.trim(),
                        testSteps: testSteps.trim(),
                        expectedResults: expectedResults.trim(),
                        testData: testData.trim(),
                        locatorHints: locatorHints.trim()
                    });
                }
            }
        }
        
        // Expand Scenario Outlines with Examples tables into individual test case rows
        return this.expandScenarioOutlines(testCases, content);
    }
    
    private extractField(text: string, pattern: RegExp): string {
        const match = text.match(pattern);
        return match ? match[1].trim() : '';
    }
    
    private extractMultilineField(text: string, pattern: RegExp): string {
        const match = text.match(pattern);
        if (!match) return '';
        return match[1]
            .replace(/^\s*[-•]\s*/gm, '')
            .replace(/^\s*\d+\.\s*/gm, '')
            .trim();
    }

    /**
     * Extract steps from BDD Steps or Test Steps, including gherkin code blocks
     */
    private extractStepsField(section: string): string {
        const stepsMatch = section.match(/\*\*(?:Test |BDD )?Steps[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Expected|Test Data|Locator)|$)/i);
        if (!stepsMatch) return '';
        let stepsContent = stepsMatch[1];
        // Extract from gherkin code blocks if present
        const codeBlockMatch = stepsContent.match(/```(?:gherkin)?\s*([\s\S]*?)```/i);
        if (codeBlockMatch) {
            stepsContent = codeBlockMatch[1];
        }
        return stepsContent
            .split(/\n/)
            .map(line => line.trim())
            .filter(line => line && !line.startsWith('```'))
            .filter(line => line.match(/^\d+\.|^[-•]|^(?:Given|When|Then|And|But)\b/i))
            .map(line => line.replace(/^\d+\.\s*|^[-•]\s*/, '').trim())
            .filter(line => line)
            .map((step, i) => `${i + 1}. ${step}`)
            .join('\n');
    }

    /**
     * Fallback: extract expected results from Then/And lines in BDD steps
     * Properly tracks Given/When/Then blocks so only Then-block lines are captured
     */
    private extractExpectedFromSteps(section: string): string {
        const stepsMatch = section.match(/\*\*(?:Test |BDD )?Steps[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Test Data|Locator|Expected)|$)/i);
        if (!stepsMatch) return '';
        let stepsContent = stepsMatch[1];
        const codeBlockMatch = stepsContent.match(/```(?:gherkin)?\s*([\s\S]*?)```/i);
        if (codeBlockMatch) stepsContent = codeBlockMatch[1];
        
        const lines = stepsContent.split(/\n/).map(line => line.trim()).filter(line => line);
        const thenLines: string[] = [];
        let inThenBlock = false;
        
        for (const line of lines) {
            if (line.match(/^Then\b/i)) {
                inThenBlock = true;
                thenLines.push(line.replace(/^Then\s+/i, '').trim());
            } else if (inThenBlock && line.match(/^And\b/i)) {
                thenLines.push(line.replace(/^And\s+/i, '').trim());
            } else if (inThenBlock && line.match(/^But\b/i)) {
                thenLines.push(line.replace(/^But\s+/i, '').trim());
            } else if (line.match(/^(?:Given|When|Scenario)\b/i)) {
                inThenBlock = false;
            }
        }
        
        // Convert to numbered plain-English expected results
        if (thenLines.length === 0) return '';
        return thenLines
            .map(line => line
                .replace(/^the\s+/i, 'The ')
                .replace(/^a\s+/i, 'A ')
                .replace(/^an\s+/i, 'An ')
                .replace(/should be /g, 'is ')
                .replace(/should display /g, 'displays ')
                .replace(/should contain /g, 'contains ')
                .replace(/should have /g, 'has ')
                .replace(/should not be /g, 'is not ')
                .replace(/should no longer be /g, 'is no longer ')
                .replace(/should still /g, 'still ')
            )
            .map((line, i) => `${i + 1}. ${line.charAt(0).toUpperCase() + line.slice(1)}`)
            .join('\n');
    }

    /**
     * Extract test data from bullet lists or markdown tables
     */
    private extractTestDataField(section: string): string {
        const dataMatch = section.match(/\*\*Test Data[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Locator|Expected)|\n---\n|\n\n###|$)/i);
        if (dataMatch) {
            const dataContent = dataMatch[1].trim();
            // Handle markdown tables
            if (dataContent.includes('|')) {
                const tableRows = dataContent
                    .split(/\n/)
                    .map(line => line.trim())
                    .filter(line => line.startsWith('|') && !line.match(/^\|[\s-]+\|/));
                if (tableRows.length > 1) {
                    const dataRows = tableRows.slice(1);
                    return dataRows
                        .map(row => {
                            const cells = row.split('|').map(c => c.trim()).filter(c => c);
                            return cells.length >= 2 ? `${cells[0]}: ${cells[1]}` : cells.join(', ');
                        })
                        .join('\n');
                }
            }
            const result = dataContent
                .split(/\n/)
                .map(line => line.replace(/^[-•]\s*/, '').trim())
                .filter(line => line && !line.startsWith('**'))
                .join('\n');
            if (result) return result;
        }
        // Fallback: extract test data from gherkin Examples table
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
                return dataRows.join('\n');
            }
        }
        return '';
    }

    /**
     * Parse markdown content to extract test cases
     */
    private parseMarkdownToTestCases(content: string): Array<{
        id: string;
        name: string;
        priority: string;
        testType: string;
        preconditions: string;
        testSteps: string;
        expectedResults: string;
        testData: string;
        locatorHints: string;
    }> {
        const testCases: Array<{
            id: string;
            name: string;
            priority: string;
            testType: string;
            preconditions: string;
            testSteps: string;
            expectedResults: string;
            testData: string;
            locatorHints: string;
        }> = [];
        
        // Split by horizontal rule separators (---)
        let sections = content.split(/\n---\s*\n/);
        
        // Count TC headers in content to detect if --- split missed some
        const tcHeaderCount = (content.match(/###\s+(?:Scenario(?:\s*Outline)?[:\s]*)?(TC-\d+)/gi) || []).length;
        
        // If --- split found fewer sections than TC headers, re-split by TC headers instead
        if (tcHeaderCount > 1 && sections.filter(s => s.match(/###\s+(?:Scenario(?:\s*Outline)?[:\s]*)?(TC-\d+)/)).length < tcHeaderCount) {
            sections = content.split(/(?=###\s+(?:Scenario(?:\s*Outline)?[:\s]*)?TC-\d+)/i);
        }
        
        for (const section of sections) {
            // Look for test case header - support multiple formats:
            // "### TC-001: Title", "### Scenario: TC-001 - Title", "### Scenario Outline: TC-001 - Title"
            const tcMatch = section.match(/###\s+(?:Scenario(?:\s*Outline)?[:\s]*)?(TC-\d+)\s*[-:]\s*(.+)/);
            if (!tcMatch) continue;
            
            const tcId = tcMatch[1];
            const tcName = tcMatch[2].trim();
            
            // Extract Priority
            const priorityMatch = section.match(/\*\*Priority[:\s]*\*\*\s*(.+)/i);
            const priority = priorityMatch ? priorityMatch[1].trim() : '';
            
            // Extract Test Type
            const testTypeMatch = section.match(/\*\*Test Type[:\s]*\*\*\s*(.+)/i);
            const testType = testTypeMatch ? testTypeMatch[1].trim() : '';
            
            // Extract Preconditions
            const preconditionsMatch = section.match(/\*\*Preconditions?[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Test |BDD )?Steps|$)/i);
            const preconditions = preconditionsMatch 
                ? preconditionsMatch[1].replace(/^\s*[-]\s*/gm, '').trim()
                : '';
            
            // Extract Test Steps / BDD Steps (including gherkin code blocks)
            const testSteps = this.extractStepsField(section);
            
            // Extract Expected Results / Expected Assertions
            let expectedResults = '';
            const expectedResultsMatch = section.match(/\*\*Expected (?:Results?|Assertions?)[:\s]*\*\*\s*([\s\S]*?)(?=\n\*\*[A-Z]|$)/i);
            if (expectedResultsMatch) {
                expectedResults = expectedResultsMatch[1].replace(/^\s*[-]\s*/gm, '').trim();
            }
            // Fallback: extract Then/And assertions from BDD steps
            if (!expectedResults) {
                expectedResults = this.extractExpectedFromSteps(section);
            }
            
            // Extract Test Data (supports markdown tables and bullet lists)
            const testData = this.extractTestDataField(section);
            
            // Extract Locator Hints (flexible label matching, stops at next bold field)
            const locatorHintsMatch = section.match(/\*\*Locator[^*]*\*\*\s*([\s\S]*?)(?=\n\*\*[A-Z]|$)/i);
            const locatorHints = locatorHintsMatch 
                ? locatorHintsMatch[1].replace(/^\s*[-]\s*/gm, '').trim()
                : '';
            
            testCases.push({
                id: tcId,
                name: tcName,
                priority,
                testType,
                preconditions,
                testSteps,
                expectedResults,
                testData,
                locatorHints
            });
        }
        
        // Expand Scenario Outlines with Examples tables into individual test case rows
        return this.expandScenarioOutlines(testCases, content);
    }

    /**
     * Enhance test code with best practices
     */
    enhanceTestCode(code: string): string {
        let enhanced = code;

        // Add imports if missing
        if (!enhanced.includes("import { test, expect }")) {
            enhanced = `import { test, expect } from '@playwright/test';\n\n${enhanced}`;
        }

        // Replace deprecated patterns
        enhanced = enhanced.replace(/page\.\$\(/g, 'page.locator(');
        enhanced = enhanced.replace(/page\.\$\$/g, 'page.locator');

        // Ensure assertions use await
        enhanced = enhanced.replace(/([^await]\s*)expect\(/g, '$1await expect(');

        return enhanced;
    }

    /**
     * Execute a Playwright test file
     */
    async executeTest(filePath: string): Promise<{ success: boolean; output: string }> {
        return new Promise((resolve) => {
            const terminal = vscode.window.createTerminal('Playwright Tests');
            terminal.show();

            // Get workspace folder
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || process.cwd();
            
            // Run the test using config-defined reporters (includes custom html-link-reporter with durations)
            terminal.sendText(`cd "${workspaceFolder}"`);
            terminal.sendText(`npx playwright test "${filePath}"`);

            // We can't easily capture terminal output, so we'll return success
            // In a real implementation, you'd use a task or child_process
            setTimeout(() => {
                resolve({
                    success: true,
                    output: 'Test execution started in terminal. Check the terminal for results.'
                });
            }, 1000);
        });
    }

    /**
     * Execute test using VS Code Task and capture results
     */
    async executeTestWithTask(filePath: string, grepFilter?: string[]): Promise<TestExecutionResult> {
        console.log('executeTestWithTask called with:', filePath, 'grep:', grepFilter);
        
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        
        // Verify file exists
        if (!fs.existsSync(filePath)) {
            const errorMsg = `Test file not found: ${filePath}`;
            console.error(errorMsg);
            vscode.window.showErrorMessage(errorMsg);
            throw new Error(errorMsg);
        }

        console.log('File exists, workspace folder:', workspaceFolder?.uri.fsPath);

        // Determine working directory and file path
        let cwd: string;
        let testPath: string;
        
        if (workspaceFolder) {
            cwd = workspaceFolder.uri.fsPath;
            testPath = path.relative(cwd, filePath);
        } else {
            cwd = path.dirname(filePath);
            testPath = path.basename(filePath);
        }

        // Convert backslashes to forward slashes for Playwright CLI
        testPath = testPath.replace(/\\/g, '/');

        console.log('Running from:', cwd, 'test:', testPath);

        // Execute test using reporters from playwright.config.ts (includes custom html-link-reporter with duration)
        return new Promise((resolve) => {
            // Don't override reporters - use what's in playwright.config.ts which includes:
            // - list reporter (console output)
            // - html reporter (Playwright's built-in)
            // - ./reporters/html-link-reporter.ts (custom reporter with proper test names & durations)
            let command = `npx playwright test "${testPath}"`;
            
            // If grep filter is provided, add --grep to run only specific (failed) tests
            if (grepFilter && grepFilter.length > 0) {
                // Escape special regex characters in test names and join with OR
                const escapedNames = grepFilter.map(name => 
                    name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                );
                const grepPattern = escapedNames.join('|');
                command += ` --grep "${grepPattern}"`;
                console.log('Running only failed tests with --grep:', grepPattern);
            }
            
            // Also show in terminal for visibility
            const terminal = vscode.window.createTerminal({
                name: 'Playwright Test',
                cwd: cwd
            });
            terminal.show();
            terminal.sendText(command);

            // Run command to capture output
            exec(command, { cwd, maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
                const output = stdout + stderr;
                console.log('Test output:', output);
                
                // Try to read the results from the custom reporter's JSON file first
                // The custom reporter (html-link-reporter.ts) generates latest-results.json with proper test names and durations
                const testResultsDir = path.join(cwd, 'Execution_Test_Results');
                const latestJsonPath = path.join(testResultsDir, 'latest-results.json');
                
                let result: TestExecutionResult;
                
                if (fs.existsSync(latestJsonPath)) {
                    try {
                        const jsonContent = fs.readFileSync(latestJsonPath, 'utf-8');
                        const reporterResult = JSON.parse(jsonContent);
                        console.log('Using custom reporter results from:', latestJsonPath);
                        
                        // Map the custom reporter format to our TestExecutionResult format
                        result = {
                            success: reporterResult.success,
                            summary: {
                                total: reporterResult.summary.total,
                                passed: reporterResult.summary.passed,
                                failed: reporterResult.summary.failed,
                                skipped: reporterResult.summary.skipped,
                                duration: reporterResult.summary.duration || '0s'
                            },
                            tests: reporterResult.tests.map((t: any) => ({
                                name: t.name,
                                status: t.status,
                                duration: t.duration, // Already in milliseconds from custom reporter
                                error: t.error
                            })),
                            output
                        };
                    } catch (parseError: any) {
                        console.error('Failed to parse custom reporter JSON, falling back to console parsing:', parseError.message);
                        result = this.parseTestOutput(output, error === null, testPath);
                    }
                } else {
                    console.log('Custom reporter JSON not found, falling back to console parsing');
                    result = this.parseTestOutput(output, error === null, testPath);
                }
                
                // Save test results report to test-results folder (timestamped copy)
                this.saveTestResultsReport(result, testPath, cwd);
                
                resolve(result);
            });
        });
    }

    /**
     * Save test results to a report file in test-results folder
     */
    private saveTestResultsReport(result: TestExecutionResult, testFileName: string, workspaceDir: string): void {
        try {
            const testResultsDir = path.join(workspaceDir, 'Execution_Test_Results');
            
            // Create test-results directory if it doesn't exist
            if (!fs.existsSync(testResultsDir)) {
                fs.mkdirSync(testResultsDir, { recursive: true });
            }
            
            const timestamp = getLocalDateTimeForFilename();
            const baseFileName = path.basename(testFileName, '.spec.ts');
            const reportFileName = `${baseFileName}-results-${timestamp}.html`;
            const reportPath = path.join(testResultsDir, reportFileName);
            
            // Generate HTML report
            const htmlReport = this.generateHtmlReport(result, testFileName);
            fs.writeFileSync(reportPath, htmlReport);
            
            // Also save a JSON report for programmatic access
            const jsonReportPath = path.join(testResultsDir, `${baseFileName}-results-${timestamp}.json`);
            fs.writeFileSync(jsonReportPath, JSON.stringify(result, null, 2));
            
            // Note: The Playwright HTML report is opened via globalTeardown.ts
            // We no longer use the custom html-link-reporter
            const latestReportPath = path.join(testResultsDir, 'latest-results.html');
            const latestJsonPath = path.join(testResultsDir, 'latest-results.json');
            
            console.log('Test results report saved to:', reportPath);
            
            // Display test results summary in VS Code (no auto-open - globalTeardown handles it)
            // this.displayTestResultsAsLinks(result, reportPath, jsonReportPath, latestReportPath, latestJsonPath, workspaceDir);
            
            // Don't auto-open here - the Playwright HTML report opens via globalTeardown.ts
        } catch (error: any) {
            console.error('Failed to save test results report:', error.message);
        }
    }

    /**
     * Display test results with clickable browser links in VS Code Output Channel
     */
    private displayTestResultsAsLinks(
        result: TestExecutionResult, 
        htmlReportPath: string, 
        jsonReportPath: string,
        latestHtmlPath: string,
        latestJsonPath: string,
        workspaceDir: string
    ): void {
        // Create or get the output channel
        const outputChannel = vscode.window.createOutputChannel('Playwright Test Results', { log: true });
        outputChannel.clear();
        outputChannel.show(true);
        
        // Convert file paths to file:// URLs for browser opening
        const toFileUrl = (filePath: string): string => {
            // Normalize path and convert to file:// URL format
            const normalizedPath = filePath.replace(/\\/g, '/');
            return `file:///${normalizedPath}`;
        };
        
        const htmlReportUrl = toFileUrl(htmlReportPath);
        const jsonReportUrl = toFileUrl(jsonReportPath);
        const latestHtmlUrl = toFileUrl(latestHtmlPath);
        const latestJsonUrl = toFileUrl(latestJsonPath);
        
        // Display header
        outputChannel.appendLine('═══════════════════════════════════════════════════════════════');
        outputChannel.appendLine('                    📊 TEST EXECUTION RESULTS                   ');
        outputChannel.appendLine('═══════════════════════════════════════════════════════════════');
        outputChannel.appendLine('');
        
        // Display summary
        const statusIcon = result.success ? '✅' : '❌';
        const statusText = result.success ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED';
        outputChannel.appendLine(`Status: ${statusIcon} ${statusText}`);
        outputChannel.appendLine('');
        outputChannel.appendLine('📈 Summary:');
        outputChannel.appendLine(`   Total:   ${result.summary.total}`);
        outputChannel.appendLine(`   Passed:  ${result.summary.passed} ✓`);
        outputChannel.appendLine(`   Failed:  ${result.summary.failed} ✗`);
        outputChannel.appendLine(`   Skipped: ${result.summary.skipped} ○`);
        outputChannel.appendLine(`   Duration: ${result.summary.duration}`);
        outputChannel.appendLine('');
        
        // Display individual test results
        outputChannel.appendLine('───────────────────────────────────────────────────────────────');
        outputChannel.appendLine('📋 Test Results:');
        outputChannel.appendLine('───────────────────────────────────────────────────────────────');
        
        for (const test of result.tests) {
            const icon = test.status === 'passed' ? '✓' : test.status === 'failed' ? '✗' : '○';
            const statusColor = test.status === 'passed' ? 'PASS' : test.status === 'failed' ? 'FAIL' : 'SKIP';
            const duration = test.duration ? ` (${test.duration}ms)` : '';
            outputChannel.appendLine(`   ${icon} [${statusColor}] ${test.name}${duration}`);
        }
        
        outputChannel.appendLine('');
        outputChannel.appendLine('───────────────────────────────────────────────────────────────');
        outputChannel.appendLine('📁 Test Result Files (Ctrl+Click to open in Browser):');
        outputChannel.appendLine('───────────────────────────────────────────────────────────────');
        outputChannel.appendLine('');
        
        // Display clickable file:// URLs that open in browser
        outputChannel.appendLine(`   📄 HTML Report:   ${htmlReportUrl}`);
        outputChannel.appendLine(`   📄 JSON Report:   ${jsonReportUrl}`);
        outputChannel.appendLine('');
        outputChannel.appendLine('   📌 Latest Results:');
        outputChannel.appendLine(`      HTML: ${latestHtmlUrl}`);
        outputChannel.appendLine(`      JSON: ${latestJsonUrl}`);
        outputChannel.appendLine('');
        outputChannel.appendLine('═══════════════════════════════════════════════════════════════');
        outputChannel.appendLine('');
        
        // Show VS Code information message with quick actions to open in browser
        vscode.window.showInformationMessage(
            `📊 Test Results: ${result.summary.passed}/${result.summary.total} passed`,
            'Open HTML in Browser',
            'Open JSON in Browser',
            'View Output'
        ).then(selection => {
            if (selection === 'Open HTML in Browser') {
                vscode.env.openExternal(vscode.Uri.parse(latestHtmlUrl));
            } else if (selection === 'Open JSON in Browser') {
                vscode.env.openExternal(vscode.Uri.parse(latestJsonUrl));
            } else if (selection === 'View Output') {
                outputChannel.show(true);
            }
        });
    }

    /**
     * Generate HTML test results report
     */
    private generateHtmlReport(result: TestExecutionResult, testFileName: string): string {
        const passedTests = result.tests.filter(t => t.status === 'passed');
        const failedTests = result.tests.filter(t => t.status === 'failed');
        const skippedTests = result.tests.filter(t => t.status === 'skipped');
        
        const timestamp = new Date().toLocaleString();
        
        const passedTestsHtml = passedTests.length > 0 
            ? passedTests.map(t => `
                <tr class="passed-row">
                    <td>✓</td>
                    <td>${this.escapeHtml(t.name)}</td>
                    <td>PASSED</td>
                    <td>${t.duration ? t.duration + 'ms' : '-'}</td>
                </tr>
            `).join('')
            : '<tr><td colspan="4" class="no-tests">No passed tests</td></tr>';
        
        const failedTestsHtml = failedTests.length > 0 
            ? failedTests.map(t => `
                <tr class="failed-row">
                    <td>✗</td>
                    <td>${this.escapeHtml(t.name)}</td>
                    <td>FAILED</td>
                    <td>${t.duration ? t.duration + 'ms' : '-'}</td>
                </tr>
            `).join('')
            : '<tr><td colspan="4" class="no-tests">No failed tests</td></tr>';
        
        const skippedTestsHtml = skippedTests.length > 0 
            ? skippedTests.map(t => `
                <tr class="skipped-row">
                    <td>○</td>
                    <td>${this.escapeHtml(t.name)}</td>
                    <td>SKIPPED</td>
                    <td>-</td>
                </tr>
            `).join('')
            : '';

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Results - ${this.escapeHtml(testFileName)}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            color: #e8e8e8;
            min-height: 100vh;
            padding: 20px;
        }
        .container {
            max-width: 1000px;
            margin: 0 auto;
        }
        .header {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 24px;
            text-align: center;
        }
        .header h1 {
            font-size: 1.8rem;
            margin-bottom: 8px;
            color: #fff;
        }
        .header .subtitle {
            color: #a0a0a0;
            font-size: 0.9rem;
        }
        .header .file-name {
            color: #60a5fa;
            font-family: monospace;
            margin-top: 8px;
        }
        .summary {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 16px;
            margin-bottom: 24px;
        }
        .summary-card {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 12px;
            padding: 20px;
            text-align: center;
        }
        .summary-card .value {
            font-size: 2.5rem;
            font-weight: bold;
            margin-bottom: 4px;
        }
        .summary-card .label {
            color: #a0a0a0;
            font-size: 0.85rem;
            text-transform: uppercase;
        }
        .summary-card.total .value { color: #60a5fa; }
        .summary-card.passed .value { color: #22c55e; }
        .summary-card.failed .value { color: #ef4444; }
        .summary-card.skipped .value { color: #f59e0b; }
        
        .results-section {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 12px;
            padding: 20px;
            margin-bottom: 20px;
        }
        .results-section h2 {
            margin-bottom: 16px;
            padding-bottom: 8px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.2);
        }
        .results-section.passed h2 { color: #22c55e; }
        .results-section.failed h2 { color: #ef4444; }
        .results-section.skipped h2 { color: #f59e0b; }
        
        table {
            width: 100%;
            border-collapse: collapse;
        }
        th, td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        th {
            color: #a0a0a0;
            font-weight: 600;
            text-transform: uppercase;
            font-size: 0.75rem;
        }
        .passed-row td:first-child { color: #22c55e; }
        .failed-row td:first-child { color: #ef4444; }
        .skipped-row td:first-child { color: #f59e0b; }
        .no-tests {
            text-align: center;
            color: #666;
            font-style: italic;
        }
        
        .status-badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 0.8rem;
            font-weight: 600;
        }
        .status-badge.passed { background: rgba(34, 197, 94, 0.2); color: #22c55e; }
        .status-badge.failed { background: rgba(239, 68, 68, 0.2); color: #ef4444; }
        .status-badge.skipped { background: rgba(245, 158, 11, 0.2); color: #f59e0b; }
        
        .footer {
            text-align: center;
            color: #666;
            font-size: 0.8rem;
            margin-top: 24px;
        }
        
        .overall-status {
            text-align: center;
            padding: 16px;
            border-radius: 8px;
            margin-bottom: 24px;
            font-size: 1.2rem;
            font-weight: bold;
        }
        .overall-status.success {
            background: rgba(34, 197, 94, 0.2);
            color: #22c55e;
            border: 1px solid #22c55e;
        }
        .overall-status.failure {
            background: rgba(239, 68, 68, 0.2);
            color: #ef4444;
            border: 1px solid #ef4444;
        }
        
        .open-browser-section {
            background: rgba(96, 165, 250, 0.1);
            border: 1px solid rgba(96, 165, 250, 0.3);
            border-radius: 12px;
            padding: 20px;
            margin-top: 24px;
            text-align: center;
        }
        .browser-info {
            color: #60a5fa;
            font-size: 1rem;
            margin-bottom: 16px;
        }
        .open-browser-btn {
            display: inline-block;
            background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
            color: white;
            text-decoration: none;
            padding: 12px 28px;
            border-radius: 8px;
            font-weight: 600;
            font-size: 1rem;
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(99, 102, 241, 0.3);
        }
        .open-browser-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(99, 102, 241, 0.4);
        }
        .browser-url {
            margin-top: 16px;
            font-size: 0.85rem;
        }
        .url-label {
            color: #a0a0a0;
        }
        .url-link {
            color: #60a5fa;
            text-decoration: none;
            font-family: monospace;
            background: rgba(0, 0, 0, 0.3);
            padding: 4px 8px;
            border-radius: 4px;
            margin-left: 8px;
        }
        .url-link:hover {
            text-decoration: underline;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📊 Test Execution Report</h1>
            <p class="subtitle">Generated on ${timestamp}</p>
            <p class="file-name">${this.escapeHtml(testFileName)}</p>
        </div>
        
        <div class="overall-status ${result.success ? 'success' : 'failure'}">
            ${result.success ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}
        </div>
        
        <div class="summary">
            <div class="summary-card total">
                <div class="value">${result.summary.total}</div>
                <div class="label">Total Tests</div>
            </div>
            <div class="summary-card passed">
                <div class="value">${result.summary.passed}</div>
                <div class="label">Passed</div>
            </div>
            <div class="summary-card failed">
                <div class="value">${result.summary.failed}</div>
                <div class="label">Failed</div>
            </div>
            <div class="summary-card skipped">
                <div class="value">${result.summary.skipped}</div>
                <div class="label">Skipped</div>
            </div>
        </div>
        
        ${failedTests.length > 0 ? `
        <div class="results-section failed">
            <h2>❌ Failed Tests (${failedTests.length})</h2>
            <table>
                <thead>
                    <tr>
                        <th width="40">Status</th>
                        <th>Test Name</th>
                        <th width="100">Result</th>
                        <th width="100">Duration</th>
                    </tr>
                </thead>
                <tbody>
                    ${failedTestsHtml}
                </tbody>
            </table>
        </div>
        ` : ''}
        
        <div class="results-section passed">
            <h2>✅ Passed Tests (${passedTests.length})</h2>
            <table>
                <thead>
                    <tr>
                        <th width="40">Status</th>
                        <th>Test Name</th>
                        <th width="100">Result</th>
                        <th width="100">Duration</th>
                    </tr>
                </thead>
                <tbody>
                    ${passedTestsHtml}
                </tbody>
            </table>
        </div>
        
        ${skippedTests.length > 0 ? `
        <div class="results-section skipped">
            <h2>⏭️ Skipped Tests (${skippedTests.length})</h2>
            <table>
                <thead>
                    <tr>
                        <th width="40">Status</th>
                        <th>Test Name</th>
                        <th width="100">Result</th>
                        <th width="100">Duration</th>
                    </tr>
                </thead>
                <tbody>
                    ${skippedTestsHtml}
                </tbody>
            </table>
        </div>
        ` : ''}
        
        <div class="footer">
            <p>Generated by Playwright Agent Extension</p>
            <p>Duration: ${result.summary.duration}</p>
        </div>
        
        <div class="open-browser-section">
            <p class="browser-info">📌 To view this report in your browser:</p>
            <a href="http://localhost:3001/test-results/latest-results.html" target="_blank" class="open-browser-btn">
                🌐 Open in Browser
            </a>
            <p class="browser-url">
                <span class="url-label">Direct URL:</span>
                <a href="http://localhost:3001/test-results/latest-results.html" class="url-link">
                    http://localhost:3001/test-results/latest-results.html
                </a>
            </p>
        </div>
    </div>
</body>
</html>`;
    }

    /**
     * Escape HTML special characters
     */
    private escapeHtml(text: string): string {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * Parse Playwright test output to extract results
     * @param output - Raw output from Playwright test execution
     * @param exitSuccess - Whether the test execution exited successfully
     * @param testFileName - Optional: filter results to only this test file
     */
    private parseTestOutput(output: string, exitSuccess: boolean, testFileName?: string): TestExecutionResult {
        const tests: TestResult[] = [];
        const testNames = new Set<string>(); // Track unique test names to avoid duplicates
        const lines = output.split('\n');
        
        let summaryPassed = 0;
        let summaryFailed = 0;
        let summarySkipped = 0;
        let totalDuration = '0s';
        
        // Extract just the file name without path for matching
        const targetFile = testFileName ? path.basename(testFileName) : '';

        for (const line of lines) {
            // Skip lines that don't belong to our target file (if specified)
            if (targetFile && !line.includes(targetFile) && 
                !line.includes('passed') && !line.includes('failed') && !line.includes('skipped')) {
                // Check if this is a result line from a different file
                if (line.match(/\.spec\.ts:\d+:\d+/) && !line.includes(targetFile)) {
                    continue; // Skip results from other test files
                }
            }
            
            // Match passed tests with "ok" prefix (list reporter format)
            // Format: ok 1 [chromium] › tests\file.spec.ts:8:7 › Describe › Test Name (2.0s)
            if (line.trim().startsWith('ok ')) {
                const durationMatch = line.match(/\((\d+(?:\.\d+)?(?:ms|s|m))\)\s*$/);
                if (durationMatch) {
                    // Extract test name: everything after the last › and before the duration
                    const beforeDuration = line.substring(0, line.lastIndexOf('(')).trim();
                    // Split by › (using regex to handle different arrow characters)
                    const parts = beforeDuration.split(/\s*[›>]\s*/);
                    const testName = parts[parts.length - 1].trim();
                    if (testName && testName.length > 0 && !testNames.has(testName)) {
                        testNames.add(testName);
                        tests.push({
                            name: testName,
                            status: 'passed',
                            duration: this.parseDuration(durationMatch[1])
                        });
                        continue;
                    }
                }
            }
            
            // Match passed tests: ✓ followed by test info
            // Format: ✓  1 file.spec.ts:10:7 › Describe › Test Name (2.0s)
            if (/^[\s✓√✔]/.test(line) && line.includes('(') && line.includes('s)')) {
                const durationMatch = line.match(/\((\d+(?:\.\d+)?(?:ms|s|m))\)\s*$/);
                if (durationMatch) {
                    const beforeDuration = line.substring(0, line.lastIndexOf('(')).trim();
                    const parts = beforeDuration.split(/\s*[›>]\s*/);
                    const testName = parts[parts.length - 1].trim();
                    if (testName && testName.length > 0 && !testName.endsWith('.ts') && !testName.endsWith('.js') && !testNames.has(testName)) {
                        testNames.add(testName);
                        tests.push({
                            name: testName,
                            status: 'passed',
                            duration: this.parseDuration(durationMatch[1])
                        });
                        continue;
                    }
                }
            }

            // Match failed tests with "fail" prefix (list reporter format)
            if (line.trim().startsWith('fail ')) {
                const durationMatch = line.match(/\((\d+(?:\.\d+)?(?:ms|s|m))\)\s*$/);
                if (durationMatch) {
                    const beforeDuration = line.substring(0, line.lastIndexOf('(')).trim();
                    const parts = beforeDuration.split(/\s*[›>]\s*/);
                    const testName = parts[parts.length - 1].trim();
                    if (testName && testName.length > 0 && !testNames.has(testName)) {
                        testNames.add(testName);
                        tests.push({
                            name: testName,
                            status: 'failed',
                            duration: this.parseDuration(durationMatch[1])
                        });
                        continue;
                    }
                }
            }

            // Match failed tests: ✘ or × or ✗
            if (/^[\s✘×✗]/.test(line) && line.includes('(') && line.includes('s)')) {
                const durationMatch = line.match(/\((\d+(?:\.\d+)?(?:ms|s|m))\)\s*$/);
                if (durationMatch) {
                    const beforeDuration = line.substring(0, line.lastIndexOf('(')).trim();
                    const parts = beforeDuration.split(/\s*[›>]\s*/);
                    const testName = parts[parts.length - 1].trim();
                    if (testName && testName.length > 0 && !testName.endsWith('.ts') && !testName.endsWith('.js') && !testNames.has(testName)) {
                        testNames.add(testName);
                        tests.push({
                            name: testName,
                            status: 'failed',
                            duration: this.parseDuration(durationMatch[1])
                        });
                        continue;
                    }
                }
            }

            // Match skipped tests more carefully - they have ○ or - at the start followed by test info
            // Only match lines that look like actual skipped test entries
            const skippedMatch = line.match(/^\s*[-○]\s*\d*\s*(?:[\w\-]+\.spec\.ts:\d+:\d+\s*›\s*)(.+)/);
            if (skippedMatch && !line.includes('Running') && !line.includes('worker')) {
                const fullMatch = skippedMatch[1].trim();
                const parts = fullMatch.split('›');
                const testName = parts[parts.length - 1].trim();
                // Make sure this looks like a test name, not a file or other output
                if (!testName.endsWith('.ts') && !testName.endsWith('.js') && 
                    testName.length > 3 && !testNames.has(testName)) {
                    testNames.add(testName);
                    tests.push({
                        name: testName,
                        status: 'skipped'
                    });
                }
                continue;
            }

            // Match summary line: "X passed", "X failed", "X skipped"
            // This is the authoritative count from Playwright
            const summaryMatch = line.match(/^\s*(\d+)\s+(passed|failed|skipped)/);
            if (summaryMatch) {
                const count = parseInt(summaryMatch[1]);
                const status = summaryMatch[2];
                if (status === 'passed') summaryPassed = count;
                else if (status === 'failed') summaryFailed = count;
                else if (status === 'skipped') summarySkipped = count;
            }

            // Match duration from summary line
            const durationMatch = line.match(/\((\d+(?:\.\d+)?(?:ms|s|m))\)\s*$/);
            if (durationMatch && (line.includes('passed') || line.includes('failed'))) {
                totalDuration = durationMatch[1];
            }
        }

        // Calculate actual counts from parsed tests
        const actualPassed = tests.filter(t => t.status === 'passed').length;
        const actualFailed = tests.filter(t => t.status === 'failed').length;
        const actualSkipped = tests.filter(t => t.status === 'skipped').length;

        // Use summary counts from Playwright as authoritative source if available
        // This ensures accuracy even if parsing missed some tests
        const finalPassed = summaryPassed > 0 ? summaryPassed : actualPassed;
        const finalFailed = summaryFailed > 0 ? summaryFailed : actualFailed;
        const finalSkipped = summarySkipped > 0 ? summarySkipped : actualSkipped;
        const finalTotal = finalPassed + finalFailed + finalSkipped;

        // If we have summary counts but fewer parsed tests, adjust the tests array
        // to match the summary (create placeholder entries for missing tests)
        if (tests.length < finalTotal) {
            const missingPassed = finalPassed - actualPassed;
            const missingFailed = finalFailed - actualFailed;
            
            for (let i = 0; i < missingPassed; i++) {
                tests.push({ name: `Passed Test ${actualPassed + i + 1}`, status: 'passed' });
            }
            for (let i = 0; i < missingFailed; i++) {
                tests.push({ name: `Failed Test ${actualFailed + i + 1}`, status: 'failed' });
            }
        }

        // Determine success based on summary failed count (authoritative)
        const isSuccess = finalFailed === 0 && exitSuccess;

        return {
            success: isSuccess,
            summary: {
                total: finalTotal,
                passed: finalPassed,
                failed: finalFailed,
                skipped: finalSkipped,
                duration: totalDuration
            },
            tests,
            output
        };
    }

    /**
     * Parse duration string to milliseconds
     */
    private parseDuration(durationStr: string): number {
        const num = parseFloat(durationStr);
        if (durationStr.includes('ms')) {
            return num;
        } else if (durationStr.includes('s')) {
            return num * 1000;
        } else if (durationStr.includes('m')) {
            return num * 60000;
        }
        return num;
    }
}
