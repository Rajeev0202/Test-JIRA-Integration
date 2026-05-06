import type {
    FullConfig,
    FullResult,
    Reporter,
    Suite,
    TestCase,
    TestResult,
} from '@playwright/test/reporter';
import * as fs from 'fs';
import * as path from 'path';
import { exec, execSync } from 'child_process';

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
 * Get local date and time string for display: YYYY-MM-DD HH:MM:SS
 * @returns Local date and time string for display
 */
function getLocalDateTime(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

interface TestResultData {
    name: string;
    status: 'passed' | 'failed' | 'skipped' | 'timedOut' | 'interrupted';
    duration: number;
    error?: string;
}

class HtmlLinkReporter implements Reporter {
    private results: TestResultData[] = [];
    private startTime: number = 0;
    private outputDir: string = 'Execution_Test_Results';
    private testFileName: string = 'test';

    onBegin(config: FullConfig, suite: Suite) {
        this.startTime = Date.now();
        this.results = [];
        
        // Get test file name from the first test
        const allTests = this.getAllTests(suite);
        if (allTests.length > 0) {
            const testFile = allTests[0].location.file;
            this.testFileName = path.basename(testFile, '.spec.ts');
        }
    }

    private getAllTests(suite: Suite): TestCase[] {
        const tests: TestCase[] = [];
        for (const test of suite.tests) {
            tests.push(test);
        }
        for (const child of suite.suites) {
            tests.push(...this.getAllTests(child));
        }
        return tests;
    }

    onTestEnd(test: TestCase, result: TestResult) {
        const testResult: TestResultData = {
            name: test.title,
            status: result.status,
            duration: result.duration,
        };

        if (result.status === 'failed' && result.errors.length > 0) {
            testResult.error = result.errors.map(e => e.message).join('\n');
        }

        this.results.push(testResult);
    }

    onEnd(result: FullResult) {
        const duration = Date.now() - this.startTime;
        const passed = this.results.filter(r => r.status === 'passed').length;
        const failed = this.results.filter(r => r.status === 'failed').length;
        const skipped = this.results.filter(r => r.status === 'skipped').length;

        // Create output directory if it doesn't exist
        if (!fs.existsSync(this.outputDir)) {
            fs.mkdirSync(this.outputDir, { recursive: true });
        }

        const timestamp = getLocalDateTimeForFilename();
        const htmlFileName = `${this.testFileName}-results-${timestamp}.html`;
        const jsonFileName = `${this.testFileName}-results-${timestamp}.json`;
        
        const htmlPath = path.join(this.outputDir, htmlFileName);
        const jsonPath = path.join(this.outputDir, jsonFileName);
        const latestHtmlPath = path.join(this.outputDir, 'latest-results.html');
        const latestJsonPath = path.join(this.outputDir, 'latest-results.json');

        // Get absolute paths for file:// links
        const absoluteHtmlPath = path.resolve(htmlPath);
        const absoluteJsonPath = path.resolve(jsonPath);
        const absoluteLatestHtmlPath = path.resolve(latestHtmlPath);
        const absoluteLatestJsonPath = path.resolve(latestJsonPath);

        const summary = {
            total: this.results.length,
            passed,
            failed,
            skipped,
            duration: this.formatDuration(duration),
        };

        // Generate JSON report
        // Map results to include formatted duration
        const testsWithFormattedDuration = this.results.map(t => ({
            name: t.name,
            status: t.status,
            duration: t.duration,
            durationFormatted: this.formatDuration(t.duration),
            ...(t.error ? { error: t.error } : {})
        }));

        const jsonReport = {
            success: failed === 0 && this.results.length > 0,
            summary,
            tests: testsWithFormattedDuration,
            output: '',
            reportLinks: {
                html: this.toFileUrl(absoluteHtmlPath),
                json: this.toFileUrl(absoluteJsonPath),
                latestHtml: this.toFileUrl(absoluteLatestHtmlPath),
                latestJson: this.toFileUrl(absoluteLatestJsonPath),
            }
        };

        // Generate HTML report with clickable links
        const htmlReport = this.generateHtmlReport(summary, absoluteHtmlPath, absoluteJsonPath);

        // Write reports
        fs.writeFileSync(htmlPath, htmlReport);
        fs.writeFileSync(jsonPath, JSON.stringify(jsonReport, null, 2));
        fs.writeFileSync(latestHtmlPath, htmlReport);
        fs.writeFileSync(latestJsonPath, JSON.stringify(jsonReport, null, 2));

        // Create clickable links file in test-results folder (as HTML for browser opening)
        const linksFilePath = path.join(this.outputDir, 'test-results-links.html');
        const linksContent = this.generateLinksFile(summary, absoluteHtmlPath, absoluteJsonPath, absoluteLatestHtmlPath, absoluteLatestJsonPath);
        fs.writeFileSync(linksFilePath, linksContent);

        // Print clickable links to console
        console.log('\n');
        console.log('═══════════════════════════════════════════════════════════════');
        console.log('                    📊 TEST RESULTS SAVED                        ');
        console.log('═══════════════════════════════════════════════════════════════');
        console.log('');
        console.log(`📈 Summary: ${passed}/${summary.total} passed, ${failed} failed, ${skipped} skipped`);
        console.log(`⏱️  Duration: ${summary.duration}`);
        console.log('');
        console.log('📁 Click links below to open in browser:');
        console.log('───────────────────────────────────────────────────────────────');
        console.log(`   📄 HTML Report: ${this.toFileUrl(absoluteHtmlPath)}`);
        console.log(`   📄 JSON Report: ${this.toFileUrl(absoluteJsonPath)}`);
        console.log('');
        console.log('   📌 Latest Results:');
        console.log(`      HTML: ${this.toFileUrl(absoluteLatestHtmlPath)}`);
        console.log(`      JSON: ${this.toFileUrl(absoluteLatestJsonPath)}`);
        console.log('');
        console.log(`   📋 Links File: ${path.resolve(linksFilePath)}`);
        console.log('');
        console.log('═══════════════════════════════════════════════════════════════');
        console.log('');
        
        // Don't auto-open - the main Playwright HTML report opens via onExit archive step
        // Users can click the links in console if they want the custom report
        // this.openInBrowser(absoluteLatestHtmlPath);
    }

    async onExit() {
        // Archive and open the Playwright HTML report.
        // This runs AFTER all reporters (including the built-in HTML reporter)
        // have fully finished writing, so the report file is guaranteed to be up-to-date.
        const workspaceDir = process.cwd();
        const reportBaseDir = path.join(workspaceDir, 'Playwright Test Report');
        const latestReportDir = path.join(reportBaseDir, 'latest');
        const reportPath = path.join(latestReportDir, 'index.html');

        if (!fs.existsSync(reportPath)) {
            console.log(`❌ Playwright HTML report not found at: ${reportPath}`);
            return;
        }

        // Create timestamped archive
        const now = new Date();
        const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}-${String(now.getSeconds()).padStart(2, '0')}`;
        const archivedReportDir = path.join(reportBaseDir, `report-${timestamp}`);

        let fileToOpen = reportPath;

        try {
            this.copyDirSync(latestReportDir, archivedReportDir);
            console.log(`✅ Report archived to: ${archivedReportDir}`);
        } catch (error) {
            console.log(`⚠️  Failed to archive report: ${(error as Error).message}`);
        }

        // Rename index.html to Test-Execution-Report.html in archived folder
        try {
            const archivedIndexPath = path.join(archivedReportDir, 'index.html');
            const archivedReportPath = path.join(archivedReportDir, 'Test-Execution-Report.html');
            if (fs.existsSync(archivedIndexPath)) {
                if (fs.existsSync(archivedReportPath)) {
                    fs.unlinkSync(archivedReportPath);
                }
                fs.renameSync(archivedIndexPath, archivedReportPath);
                fileToOpen = archivedReportPath;
            }
        } catch (error) {
            console.log(`⚠️  Failed to rename archived report: ${(error as Error).message}`);
        }

        // Also create a copy in the latest folder
        try {
            const latestReportFile = path.join(latestReportDir, 'Test-Execution-Report.html');
            if (fs.existsSync(reportPath)) {
                fs.copyFileSync(reportPath, latestReportFile);
            }
        } catch (error) {
            console.log(`⚠️  Failed to copy report in latest folder: ${(error as Error).message}`);
        }

        // Open the report in browser
        console.log('🌐 Opening Playwright HTML report in browser...');
        this.openReportInBrowser(fileToOpen);
    }

    private copyDirSync(src: string, dest: string) {
        if (!fs.existsSync(dest)) {
            fs.mkdirSync(dest, { recursive: true });
        }
        const entries = fs.readdirSync(src, { withFileTypes: true });
        for (const entry of entries) {
            const srcPath = path.join(src, entry.name);
            const destPath = path.join(dest, entry.name);
            if (entry.isDirectory()) {
                this.copyDirSync(srcPath, destPath);
            } else {
                fs.copyFileSync(srcPath, destPath);
            }
        }
    }

    private openReportInBrowser(filePath: string): void {
        try {
            execSync(`powershell -NoProfile -Command "Start-Process '${filePath.replace(/'/g, "''")}'"`, {
                stdio: 'ignore',
                windowsHide: true,
            });
        } catch {
            try {
                execSync(`cmd /c start "" "${filePath}"`, {
                    stdio: 'ignore',
                    windowsHide: true,
                });
            } catch {
                console.log(`⚠️  Could not auto-open report. Open manually:\n   ${filePath}`);
            }
        }
    }

    private generateLinksFile(summary: any, htmlPath: string, jsonPath: string, latestHtmlPath: string, latestJsonPath: string): string {
        const timestamp = getLocalDateTime();
        const statusEmoji = summary.failed === 0 ? '✅' : '❌';
        const statusText = summary.failed === 0 ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED';
        const statusClass = summary.failed === 0 ? 'success' : 'failure';
        
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Results Links</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            color: #e8e8e8;
            min-height: 100vh;
            padding: 40px 20px;
        }
        .container { max-width: 800px; margin: 0 auto; }
        .header {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 24px;
            text-align: center;
        }
        .header h1 { font-size: 1.8rem; margin-bottom: 8px; color: #fff; }
        .header .subtitle { color: #a0a0a0; font-size: 0.9rem; }
        
        .status {
            text-align: center;
            padding: 16px;
            border-radius: 8px;
            margin-bottom: 24px;
            font-size: 1.2rem;
            font-weight: bold;
        }
        .status.success { background: rgba(34, 197, 94, 0.2); color: #22c55e; border: 1px solid #22c55e; }
        .status.failure { background: rgba(239, 68, 68, 0.2); color: #ef4444; border: 1px solid #ef4444; }
        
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
        .summary-card .value { font-size: 2rem; font-weight: bold; margin-bottom: 4px; }
        .summary-card .label { color: #a0a0a0; font-size: 0.85rem; text-transform: uppercase; }
        .summary-card.total .value { color: #60a5fa; }
        .summary-card.passed .value { color: #22c55e; }
        .summary-card.failed .value { color: #ef4444; }
        .summary-card.duration .value { color: #f59e0b; font-size: 1.5rem; }
        
        .links-section {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 20px;
        }
        .links-section h2 {
            color: #60a5fa;
            margin-bottom: 20px;
            padding-bottom: 10px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.2);
        }
        .link-group { margin-bottom: 20px; }
        .link-group h3 { color: #a0a0a0; font-size: 0.9rem; margin-bottom: 12px; text-transform: uppercase; }
        
        .link-btn {
            display: block;
            background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
            color: white;
            text-decoration: none;
            padding: 14px 20px;
            border-radius: 8px;
            font-weight: 600;
            font-size: 1rem;
            margin-bottom: 10px;
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(99, 102, 241, 0.3);
        }
        .link-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(99, 102, 241, 0.4);
        }
        .link-btn.secondary {
            background: linear-gradient(135deg, #374151 0%, #4b5563 100%);
            box-shadow: 0 4px 15px rgba(55, 65, 81, 0.3);
        }
        .link-btn.secondary:hover {
            box-shadow: 0 6px 20px rgba(55, 65, 81, 0.4);
        }
        .link-btn .icon { margin-right: 8px; }
        
        .footer {
            text-align: center;
            color: #666;
            font-size: 0.8rem;
            margin-top: 24px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📊 Test Results Links</h1>
            <p class="subtitle">Generated: ${timestamp}</p>
        </div>
        
        <div class="status ${statusClass}">
            ${statusEmoji} ${statusText}
        </div>
        
        <div class="summary">
            <div class="summary-card total">
                <div class="value">${summary.total}</div>
                <div class="label">Total</div>
            </div>
            <div class="summary-card passed">
                <div class="value">${summary.passed}</div>
                <div class="label">Passed</div>
            </div>
            <div class="summary-card failed">
                <div class="value">${summary.failed}</div>
                <div class="label">Failed</div>
            </div>
            <div class="summary-card duration">
                <div class="value">${summary.duration}</div>
                <div class="label">Duration</div>
            </div>
        </div>
        
        <div class="links-section">
            <h2>📁 Open Test Reports</h2>
            
            <div class="link-group">
                <h3>Current Test Run</h3>
                <a href="${this.toFileUrl(htmlPath)}" class="link-btn" target="_blank">
                    <span class="icon">📄</span> Open HTML Report
                </a>
                <a href="${this.toFileUrl(jsonPath)}" class="link-btn secondary" target="_blank">
                    <span class="icon">📋</span> Open JSON Report
                </a>
            </div>
            
            <div class="link-group">
                <h3>Latest Results (Always Updated)</h3>
                <a href="${this.toFileUrl(latestHtmlPath)}" class="link-btn" target="_blank">
                    <span class="icon">🔄</span> Open Latest HTML Report
                </a>
                <a href="${this.toFileUrl(latestJsonPath)}" class="link-btn secondary" target="_blank">
                    <span class="icon">🔄</span> Open Latest JSON Report
                </a>
            </div>
        </div>
        
        <div class="footer">
            <p>Double-click this file in File Explorer to open in browser</p>
            <p>Then click any button above to view the report</p>
        </div>
    </div>
</body>
</html>`;
    }

    private toFileUrl(filePath: string): string {
        const normalizedPath = filePath.replace(/\\/g, '/');
        return `file:///${normalizedPath}`;
    }

    private openInBrowser(filePath: string): void {
        const platform = process.platform;
        const { execSync } = require('child_process');
        
        try {
            if (platform === 'win32') {
                // Windows - use PowerShell Start-Process for reliable browser opening
                execSync(`powershell -Command "Start-Process '${filePath}'"`, { stdio: 'ignore' });
            } else if (platform === 'darwin') {
                // macOS
                execSync(`open "${filePath}"`, { stdio: 'ignore' });
            } else {
                // Linux
                execSync(`xdg-open "${filePath}"`, { stdio: 'ignore' });
            }
            console.log(`\n🌐 Opening test results in browser...`);
        } catch (error) {
            console.log(`\n🌐 Test results saved. Open this file in browser:`);
            console.log(`   ${filePath}`);
        }
    }

    private formatDuration(ms: number): string {
        if (ms < 1000) return `${ms}ms`;
        const seconds = ms / 1000;
        if (seconds < 60) return `${seconds.toFixed(1)}s`;
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = (seconds % 60).toFixed(1);
        return `${minutes}m ${remainingSeconds}s`;
    }

    private escapeHtml(text: string): string {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    private generateHtmlReport(summary: any, htmlPath: string, jsonPath: string): string {
        const passedTests = this.results.filter(t => t.status === 'passed');
        const failedTests = this.results.filter(t => t.status === 'failed');
        const skippedTests = this.results.filter(t => t.status === 'skipped');
        
        const timestamp = getLocalDateTime();
        const success = failedTests.length === 0;

        const passedTestsHtml = passedTests.length > 0 
            ? passedTests.map(t => `
                <tr class="passed-row">
                    <td>✓</td>
                    <td>${this.escapeHtml(t.name)}</td>
                    <td><span class="status-badge passed">PASSED</span></td>
                    <td>${this.formatDuration(t.duration)}</td>
                </tr>
            `).join('')
            : '<tr><td colspan="4" class="no-tests">No passed tests</td></tr>';
        
        const failedTestsHtml = failedTests.length > 0 
            ? failedTests.map(t => `
                <tr class="failed-row">
                    <td>✗</td>
                    <td>
                        ${this.escapeHtml(t.name)}
                        ${t.error ? `<div class="error-message">${this.escapeHtml(t.error)}</div>` : ''}
                    </td>
                    <td><span class="status-badge failed">FAILED</span></td>
                    <td>${this.formatDuration(t.duration)}</td>
                </tr>
            `).join('')
            : '';
        
        const skippedTestsHtml = skippedTests.length > 0 
            ? skippedTests.map(t => `
                <tr class="skipped-row">
                    <td>○</td>
                    <td>${this.escapeHtml(t.name)}</td>
                    <td><span class="status-badge skipped">SKIPPED</span></td>
                    <td>N/A</td>
                </tr>
            `).join('')
            : '';

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Results - ${this.testFileName}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            color: #e8e8e8;
            min-height: 100vh;
            padding: 20px;
        }
        .container { max-width: 1000px; margin: 0 auto; }
        .header {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 24px;
            text-align: center;
        }
        .header h1 { font-size: 1.8rem; margin-bottom: 8px; color: #fff; }
        .header .subtitle { color: #a0a0a0; font-size: 0.9rem; }
        .header .file-name { color: #60a5fa; font-family: monospace; margin-top: 8px; }
        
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
        .summary-card .value { font-size: 2.5rem; font-weight: bold; margin-bottom: 4px; }
        .summary-card .label { color: #a0a0a0; font-size: 0.85rem; text-transform: uppercase; }
        .summary-card.total .value { color: #60a5fa; }
        .summary-card.passed .value { color: #22c55e; }
        .summary-card.failed .value { color: #ef4444; }
        .summary-card.skipped .value { color: #f59e0b; }
        
        .overall-status {
            text-align: center;
            padding: 16px;
            border-radius: 8px;
            margin-bottom: 24px;
            font-size: 1.2rem;
            font-weight: bold;
        }
        .overall-status.success { background: rgba(34, 197, 94, 0.2); color: #22c55e; border: 1px solid #22c55e; }
        .overall-status.failure { background: rgba(239, 68, 68, 0.2); color: #ef4444; border: 1px solid #ef4444; }
        
        .results-section {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 12px;
            padding: 20px;
            margin-bottom: 20px;
        }
        .results-section h2 { margin-bottom: 16px; padding-bottom: 8px; border-bottom: 1px solid rgba(255, 255, 255, 0.2); }
        .results-section.passed h2 { color: #22c55e; }
        .results-section.failed h2 { color: #ef4444; }
        .results-section.skipped h2 { color: #f59e0b; }
        
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid rgba(255, 255, 255, 0.1); }
        th { color: #a0a0a0; font-weight: 600; text-transform: uppercase; font-size: 0.75rem; }
        .passed-row td:first-child { color: #22c55e; }
        .failed-row td:first-child { color: #ef4444; }
        .skipped-row td:first-child { color: #f59e0b; }
        .no-tests { text-align: center; color: #666; font-style: italic; }
        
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
        
        .error-message {
            margin-top: 8px;
            padding: 8px;
            background: rgba(239, 68, 68, 0.1);
            border-radius: 4px;
            font-family: monospace;
            font-size: 0.85rem;
            color: #f87171;
            white-space: pre-wrap;
            word-break: break-word;
        }
        
        .footer { text-align: center; color: #666; font-size: 0.8rem; margin-top: 24px; }
        
        .links-section {
            background: rgba(96, 165, 250, 0.1);
            border: 1px solid rgba(96, 165, 250, 0.3);
            border-radius: 12px;
            padding: 20px;
            margin-top: 24px;
        }
        .links-section h3 { color: #60a5fa; margin-bottom: 16px; }
        .link-item {
            margin: 8px 0;
            padding: 8px 12px;
            background: rgba(0, 0, 0, 0.2);
            border-radius: 6px;
        }
        .link-item a {
            color: #60a5fa;
            text-decoration: none;
            font-family: monospace;
            word-break: break-all;
        }
        .link-item a:hover { text-decoration: underline; color: #93c5fd; }
        .link-label { color: #a0a0a0; margin-right: 8px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📊 Test Execution Report</h1>
            <p class="subtitle">Generated on ${timestamp}</p>
            <p class="file-name">${this.testFileName}.spec.ts</p>
        </div>
        
        <div class="overall-status ${success ? 'success' : 'failure'}">
            ${success ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}
        </div>
        
        <div class="summary">
            <div class="summary-card total">
                <div class="value">${summary.total}</div>
                <div class="label">Total Tests</div>
            </div>
            <div class="summary-card passed">
                <div class="value">${summary.passed}</div>
                <div class="label">Passed</div>
            </div>
            <div class="summary-card failed">
                <div class="value">${summary.failed}</div>
                <div class="label">Failed</div>
            </div>
            <div class="summary-card skipped">
                <div class="value">${summary.skipped}</div>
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
                <tbody>${failedTestsHtml}</tbody>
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
                <tbody>${passedTestsHtml}</tbody>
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
                <tbody>${skippedTestsHtml}</tbody>
            </table>
        </div>
        ` : ''}
        
        <div class="links-section">
            <h3>📁 Report Files (Click to Open in Browser)</h3>
            <div class="link-item">
                <span class="link-label">📄 HTML Report:</span>
                <a href="${this.toFileUrl(htmlPath)}" target="_blank">${this.toFileUrl(htmlPath)}</a>
            </div>
            <div class="link-item">
                <span class="link-label">📄 JSON Report:</span>
                <a href="${this.toFileUrl(jsonPath)}" target="_blank">${this.toFileUrl(jsonPath)}</a>
            </div>
        </div>
        
        <div class="footer">
            <p>Generated by Playwright HTML Link Reporter</p>
            <p>Duration: ${summary.duration}</p>
        </div>
    </div>
</body>
</html>`;
    }
}

export default HtmlLinkReporter;
