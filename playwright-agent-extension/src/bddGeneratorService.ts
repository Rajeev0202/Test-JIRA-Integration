import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { POMGenerationResult } from './pomGeneratorService';

/**
 * Result of BDD generation: feature file + step definitions
 */
export interface BDDGenerationResult {
    featureFile: string;      // Gherkin feature file content
    featureFilePath: string;  // Where the feature file was saved
    stepDefinitions: string;  // Step definition TypeScript code
    stepFilePath: string;     // Where the step definitions were saved
    featureName: string;      // Name of the feature
    scenarioCount: number;    // Number of scenarios generated
}

/**
 * BDDGeneratorService - Generates Gherkin feature files and step definitions
 * that use POM classes for Playwright BDD testing.
 */
export class BDDGeneratorService {

    /**
     * Get the features directory in the workspace
     */
    private getFeaturesDirectory(): string {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            return path.join(workspaceFolders[0].uri.fsPath, 'features');
        }
        return path.join(__dirname, '..', '..', 'features');
    }

    /**
     * Get the step definitions directory
     */
    private getStepsDirectory(): string {
        return path.join(this.getFeaturesDirectory(), 'steps');
    }

    /**
     * Check if a feature file already exists for this feature name.
     * Returns the file path if it exists, null otherwise.
     */
    featureFileExists(featureName: string): string | null {
        const featuresDir = this.getFeaturesDirectory();
        const fileName = featureName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '.feature';
        const filePath = path.join(featuresDir, fileName);
        return fs.existsSync(filePath) ? filePath : null;
    }

    /**
     * Check if step definitions already exist for this feature name.
     * Returns the file path if it exists, null otherwise.
     */
    stepFileExists(featureName: string): string | null {
        const stepsDir = this.getStepsDirectory();
        const fileName = featureName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '.steps.ts';
        const filePath = path.join(stepsDir, fileName);
        return fs.existsSync(filePath) ? filePath : null;
    }

    /**
     * Read an existing feature file's content
     */
    readFeatureFile(filePath: string): string {
        return fs.readFileSync(filePath, 'utf-8');
    }

    /**
     * Read existing step definitions content
     */
    readStepFile(filePath: string): string {
        return fs.readFileSync(filePath, 'utf-8');
    }

    /**
     * Save a feature file to the features/ directory
     */
    async saveFeatureFile(content: string, featureName: string): Promise<string> {
        const featuresDir = this.getFeaturesDirectory();
        if (!fs.existsSync(featuresDir)) {
            fs.mkdirSync(featuresDir, { recursive: true });
        }

        const fileName = featureName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '.feature';
        const filePath = path.join(featuresDir, fileName);
        fs.writeFileSync(filePath, content, 'utf-8');

        try {
            const doc = await vscode.workspace.openTextDocument(filePath);
            await vscode.window.showTextDocument(doc);
        } catch (e) {
            console.log('Could not open feature file in editor:', e);
        }

        return filePath;
    }

    /**
     * Save step definitions to features/steps/ directory
     */
    async saveStepDefinitions(content: string, featureName: string): Promise<string> {
        const stepsDir = this.getStepsDirectory();
        if (!fs.existsSync(stepsDir)) {
            fs.mkdirSync(stepsDir, { recursive: true });
        }

        const fileName = featureName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '.steps.ts';
        const filePath = path.join(stepsDir, fileName);
        fs.writeFileSync(filePath, content, 'utf-8');

        return filePath;
    }

    /**
     * Generate a Gherkin feature file from manual test cases (rule-based fallback)
     */
    generateFeatureFromManualTests(manualTests: string, url: string, featureName?: string): string {
        const name = featureName || this.inferFeatureName(url, manualTests);
        const scenarios = this.parseManualTestsToScenarios(manualTests);

        let feature = `@${name.toLowerCase().replace(/\s+/g, '-')}\n`;
        feature += `Feature: ${name}\n`;
        feature += `  As a user\n`;
        feature += `  I want to interact with the application\n`;
        feature += `  So that I can verify the expected behavior\n\n`;
        feature += `  Background:\n`;
        feature += `    Given I am on the "${url}" page\n\n`;

        for (const scenario of scenarios) {
            feature += `  ${scenario.isOutline ? 'Scenario Outline' : 'Scenario'}: ${scenario.name}\n`;
            for (const step of scenario.steps) {
                feature += `    ${step}\n`;
            }
            if (scenario.examples) {
                feature += `\n    Examples:\n`;
                feature += scenario.examples + '\n';
            }
            feature += '\n';
        }

        return feature;
    }

    /**
     * Generate step definitions that use POM classes (rule-based fallback)
     */
    generateStepDefinitionsFromPOM(featureContent: string, pomResult: POMGenerationResult): string {
        const pomImportPath = `../../pages/${pomResult.fileName.replace(/\.ts$/, '')}`;
        const instanceName = this.toCamelCase(pomResult.className);

        let steps = `import { createBdd } from 'playwright-bdd';\n`;
        steps += `import { ${pomResult.className} } from '${pomImportPath}';\n\n`;
        steps += `const { Given, When, Then } = createBdd();\n\n`;
        steps += `let ${instanceName}: ${pomResult.className};\n\n`;

        // Parse Given/When/Then steps from feature
        const stepPatterns = this.extractStepPatterns(featureContent);

        // Generate Given steps
        for (const step of stepPatterns.given) {
            steps += `Given('${this.escapeStepPattern(step)}', async ({ page }) => {\n`;
            steps += this.generateStepBody('Given', step, instanceName, pomResult);
            steps += `});\n\n`;
        }

        // Generate When steps
        for (const step of stepPatterns.when) {
            steps += `When('${this.escapeStepPattern(step)}', async ({ page }) => {\n`;
            steps += this.generateStepBody('When', step, instanceName, pomResult);
            steps += `});\n\n`;
        }

        // Generate Then steps
        for (const step of stepPatterns.then) {
            steps += `Then('${this.escapeStepPattern(step)}', async ({ page }) => {\n`;
            steps += this.generateStepBody('Then', step, instanceName, pomResult);
            steps += `});\n\n`;
        }

        return steps;
    }

    /**
     * Infer a feature name from URL or manual test content
     */
    private inferFeatureName(url: string, content: string): string {
        // Try to extract from URL
        if (url) {
            try {
                const urlObj = new URL(url);
                const host = urlObj.hostname.replace('www.', '').split('.')[0];
                const pathPart = urlObj.pathname.replace(/\//g, ' ').trim();
                if (pathPart) {
                    return this.toTitleCase(`${host} ${pathPart}`);
                }
                return this.toTitleCase(`${host} Login`);
            } catch { /* fallthrough */ }
        }

        // Try to extract from content headers
        const featureMatch = content.match(/(?:Feature|Test|Verify|Scenario)[\s:]+(.+)/i);
        if (featureMatch) {
            return featureMatch[1].trim().substring(0, 60);
        }

        return 'User Authentication';
    }

    /**
     * Parse manual test cases into scenario objects
     */
    private parseManualTestsToScenarios(manualTests: string): Array<{
        name: string;
        steps: string[];
        isOutline: boolean;
        examples?: string;
    }> {
        const scenarios: Array<{ name: string; steps: string[]; isOutline: boolean; examples?: string }> = [];
        const lines = manualTests.split('\n');
        let currentScenario: { name: string; steps: string[]; isOutline: boolean; examples?: string } | null = null;

        for (const line of lines) {
            const trimmed = line.trim();

            // Detect test case headers (## TC-001, ### Test Case, etc.)
            const tcMatch = trimmed.match(/^#{1,4}\s*(?:TC[-_]?\d+[:\s]*|Test\s*Case\s*\d*[:\s]*)?(.+)/i);
            if ((tcMatch && !trimmed.toLowerCase().startsWith('###')) || trimmed.match(/^#{2}\s*TC/i)) {
                if (currentScenario && currentScenario.steps.length > 0) {
                    scenarios.push(currentScenario);
                }
                currentScenario = {
                    name: (tcMatch?.[1] || 'Test Scenario').replace(/[*_]/g, '').trim(),
                    steps: [],
                    isOutline: false
                };
                continue;
            }

            if (!currentScenario) continue;

            // Detect steps from manual test format
            // Pattern: "1. Navigate to..." or "- Enter username..." or "Step: ..."
            const stepMatch = trimmed.match(/^(?:\d+[.)]\s*|[-*]\s*|Step\s*\d*[:.]\s*)/i);
            if (stepMatch) {
                const stepText = trimmed.replace(/^(?:\d+[.)]\s*|[-*]\s*|Step\s*\d*[:.]\s*)/i, '').trim();
                if (stepText.length > 5) {
                    const gherkinStep = this.convertToGherkinStep(stepText, currentScenario.steps.length);
                    if (gherkinStep) {
                        currentScenario.steps.push(gherkinStep);
                    }
                }
            }

            // Detect expected result patterns
            const expectedMatch = trimmed.match(/^(?:Expected\s*(?:Result)?[:.]\s*|Verify[:.]\s*|Assert[:.]\s*|Then[:.]\s*)/i);
            if (expectedMatch) {
                const expText = trimmed.replace(/^(?:Expected\s*(?:Result)?[:.]\s*|Verify[:.]\s*|Assert[:.]\s*|Then[:.]\s*)/i, '').trim();
                if (expText.length > 5) {
                    currentScenario.steps.push(`Then ${expText}`);
                }
            }
        }

        if (currentScenario && currentScenario.steps.length > 0) {
            scenarios.push(currentScenario);
        }

        // If no scenarios were parsed, create a generic one
        if (scenarios.length === 0) {
            scenarios.push({
                name: 'Basic user interaction',
                steps: [
                    'Given I am on the application page',
                    'When I interact with the page elements',
                    'Then I should see the expected results'
                ],
                isOutline: false
            });
        }

        return scenarios;
    }

    /**
     * Convert a manual test step into a Gherkin step
     */
    private convertToGherkinStep(text: string, stepIndex: number): string | null {
        const lower = text.toLowerCase();

        // Navigation steps → Given
        if (lower.match(/^(navigate|go to|open|visit|launch|load|browse)/)) {
            return `Given I ${text.charAt(0).toLowerCase() + text.slice(1)}`;
        }

        // Input/action steps → When
        if (lower.match(/^(enter|type|fill|input|click|press|select|check|uncheck|submit|drag|scroll|hover|tap)/)) {
            return `When I ${text.charAt(0).toLowerCase() + text.slice(1)}`;
        }

        // Verification steps → Then
        if (lower.match(/^(verify|assert|expect|should|confirm|check that|ensure|validate|see|observe)/)) {
            return `Then I should ${text.replace(/^(verify|assert|expect|should|confirm|check that|ensure|validate|see|observe)\s*/i, '').trim()}`;
        }

        // Use step position to guess keyword
        if (stepIndex === 0) {
            return `Given I ${text.charAt(0).toLowerCase() + text.slice(1)}`;
        } else if (lower.match(/(should|is displayed|is visible|appears|shows|error|success|message|redirected)/)) {
            return `Then I should see ${text}`;
        } else {
            return `When I ${text.charAt(0).toLowerCase() + text.slice(1)}`;
        }
    }

    /**
     * Extract unique step patterns from a feature file
     */
    private extractStepPatterns(featureContent: string): { given: string[]; when: string[]; then: string[] } {
        const given = new Set<string>();
        const when = new Set<string>();
        const then = new Set<string>();

        const lines = featureContent.split('\n');
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('Given ')) given.add(trimmed.replace(/^Given /, ''));
            else if (trimmed.startsWith('When ')) when.add(trimmed.replace(/^When /, ''));
            else if (trimmed.startsWith('Then ')) then.add(trimmed.replace(/^Then /, ''));
            else if (trimmed.startsWith('And ')) {
                // "And" continues previous keyword context - add to last used set
                // Simple heuristic: check what came before
            }
        }

        return { given: [...given], when: [...when], then: [...then] };
    }

    /**
     * Generate the body of a step definition using POM
     */
    private generateStepBody(keyword: string, stepText: string, instanceName: string, pomResult: POMGenerationResult): string {
        const lower = stepText.toLowerCase();
        let body = '';

        // Navigation
        if (lower.includes('on the') && lower.includes('page') || lower.includes('navigate') || lower.includes('go to')) {
            body += `  ${instanceName} = new ${pomResult.className}(page);\n`;
            body += `  await ${instanceName}.goto();\n`;
            return body;
        }

        // Login action
        if (lower.includes('enter') && (lower.includes('username') || lower.includes('credentials'))) {
            const userMatch = lower.match(/["']([^"']+)["']/);
            body += `  // Fill credentials using POM\n`;
            body += `  await ${instanceName}.fillUsername('${userMatch ? userMatch[1] : 'standard_user'}');\n`;
            return body;
        }

        if (lower.includes('enter') && lower.includes('password')) {
            const passMatch = lower.match(/["']([^"']+)["']/);
            body += `  await ${instanceName}.fillPassword('${passMatch ? passMatch[1] : 'secret_sauce'}');\n`;
            return body;
        }

        // Click login
        if (lower.includes('click') && lower.includes('login')) {
            body += `  await ${instanceName}.clickLogin();\n`;
            return body;
        }

        // Generic click
        if (lower.includes('click')) {
            body += `  // TODO: Use POM method for this action\n`;
            body += `  // await ${instanceName}.clickSomeElement();\n`;
            return body;
        }

        // Verification - visible
        if (lower.includes('should') && (lower.includes('see') || lower.includes('visible') || lower.includes('displayed'))) {
            body += `  // Verify expected element is visible\n`;
            body += `  // await expect(${instanceName}.someElement).toBeVisible();\n`;
            return body;
        }

        // Verification - URL
        if (lower.includes('redirected') || lower.includes('url') || lower.includes('page')) {
            body += `  // Verify navigation\n`;
            body += `  // await ${instanceName}.expectToBeOnPage();\n`;
            return body;
        }

        // Verification - error message
        if (lower.includes('error')) {
            body += `  // Verify error message\n`;
            body += `  // await ${instanceName}.expectErrorMessage('expected error text');\n`;
            return body;
        }

        // Default
        body += `  // TODO: Implement this step using POM\n`;
        return body;
    }

    /**
     * Escape special regex characters in step patterns for cucumber
     */
    private escapeStepPattern(pattern: string): string {
        return pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    /**
     * Count the number of scenarios in a feature file
     */
    countScenarios(featureContent: string): number {
        return (featureContent.match(/^\s*Scenario(?:\s+Outline)?:/gm) || []).length;
    }

    private toCamelCase(str: string): string {
        return str.charAt(0).toLowerCase() + str.slice(1);
    }

    private toTitleCase(str: string): string {
        return str.replace(/\b\w/g, c => c.toUpperCase());
    }
}
