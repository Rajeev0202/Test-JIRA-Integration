/**
 * Regenerate the Excel file from the markdown with corrected Expected Results.
 * The bug was: extractExpectedFromSteps captured And lines from Given/When blocks,
 * not just from Then blocks. This script applies the fix.
 */
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

const mdPath = path.join(__dirname, '..', 'specs', 'saucedemo-manual-tests-2026-05-04.md');
const excelPath = path.join(__dirname, '..', 'specs', 'saucedemo-manual-tests-2026-05-04.xlsx');

const content = fs.readFileSync(mdPath, 'utf-8');

// --- Parsing helpers ---

function extractField(text, pattern) {
    const match = text.match(pattern);
    return match ? match[1].trim() : '';
}

function extractMultilineField(text, pattern) {
    const match = text.match(pattern);
    if (!match) return '';
    return match[1]
        .replace(/^\s*[-•]\s*/gm, '')
        .replace(/^\s*\d+\.\s*/gm, '')
        .trim();
}

function extractStepsField(section) {
    const stepsMatch = section.match(/\*\*(?:Test |BDD )?Steps[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Expected|Test Data|Locator)|$)/i);
    if (!stepsMatch) return '';
    let stepsContent = stepsMatch[1];
    const codeBlockMatch = stepsContent.match(/```(?:gherkin)?\s*([\s\S]*?)```/i);
    if (codeBlockMatch) {
        stepsContent = codeBlockMatch[1];
    }
    return stepsContent
        .split(/\n/)
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('```') && !line.startsWith('#'))
        .filter(line => line.match(/^\d+\.|^[-•]|^(?:Given|When|Then|And|But)\b/i))
        .map(line => line.replace(/^\d+\.\s*|^[-•]\s*/, '').trim())
        .filter(line => line)
        .map((step, i) => `${i + 1}. ${step}`)
        .join('\n');
}

/**
 * FIXED: Extract expected results only from Then blocks
 * Tracks Given/When/Then state to only capture Then + its And/But lines
 */
function extractExpectedFromSteps(section) {
    const stepsMatch = section.match(/\*\*(?:Test |BDD )?Steps[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Test Data|Locator|Expected)|$)/i);
    if (!stepsMatch) return '';
    let stepsContent = stepsMatch[1];
    const codeBlockMatch = stepsContent.match(/```(?:gherkin)?\s*([\s\S]*?)```/i);
    if (codeBlockMatch) stepsContent = codeBlockMatch[1];

    const lines = stepsContent.split(/\n/).map(l => l.trim()).filter(l => l);
    const thenLines = [];
    let inThenBlock = false;

    for (const line of lines) {
        if (/^Then\b/i.test(line)) {
            inThenBlock = true;
            thenLines.push(line.replace(/^Then\s+/i, '').trim());
        } else if (inThenBlock && /^And\b/i.test(line)) {
            thenLines.push(line.replace(/^And\s+/i, '').trim());
        } else if (inThenBlock && /^But\b/i.test(line)) {
            thenLines.push(line.replace(/^But\s+/i, '').trim());
        } else if (/^(?:Given|When|Scenario)\b/i.test(line)) {
            inThenBlock = false;
        }
    }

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

function extractTestDataField(section) {
    const dataMatch = section.match(/\*\*Test Data[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Locator|Expected)|\n---\n|\n\n###|$)/i);
    if (dataMatch) {
        const dataContent = dataMatch[1].trim();
        if (dataContent.includes('|')) {
            const tableRows = dataContent
                .split(/\n/)
                .map(line => line.trim())
                .filter(line => line.startsWith('|') && !/^\|[\s-]+\|/.test(line));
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
    // Fallback: Gherkin Examples table
    const examplesMatch = section.match(/Examples:\s*\n(\|[\s\S]*?)(?=```|\n\n|$)/i);
    if (examplesMatch) {
        const tableRows = examplesMatch[1]
            .split(/\n/)
            .map(line => line.trim())
            .filter(line => line.startsWith('|') && !/^\|[\s-]+\|/.test(line));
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

// --- Main parsing ---

const patterns = [
    /###\s*(?:Scenario(?:\s*Outline)?[:\s]*)?(TC-\d+)\s*[-:]+\s*([^\n*]+)/gi,
    /\*\*(TC-\d+)[:\s]+([^\n*]+)\*\*/gi,
    /^(TC-\d+)[:\s]+([^\n]+)/gim
];

const testCases = [];
const seenIds = new Set();

for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
        const tcId = match[1];
        const tcName = match[2].trim();
        if (seenIds.has(tcId)) continue;
        seenIds.add(tcId);

        const startIdx = match.index;
        const nextTcMatch = content.substring(startIdx + match[0].length).match(/(?:###\s*(?:Scenario(?:\s*Outline)?[:\s]*)?TC-|\*\*TC-|^TC-)/im);
        const endIdx = nextTcMatch && nextTcMatch.index !== undefined
            ? startIdx + match[0].length + nextTcMatch.index
            : content.length;
        const section = content.substring(startIdx, endIdx);

        const priority = extractField(section, /\*\*Priority[:\s]*\*\*\s*([^\n*]+)/i) ||
            extractField(section, /Priority[:\s]+([^\n]+)/i) || 'Medium';
        const testType = extractField(section, /\*\*Test Type[:\s]*\*\*\s*([^\n*]+)/i) ||
            extractField(section, /Test Type[:\s]+([^\n]+)/i) || 'Functional';
        const preconditions = extractMultilineField(section, /\*\*Preconditions?[:\s]*\*\*\s*([\s\S]*?)(?=\*\*(?:Test |BDD )?Steps|\*\*Steps|$)/i) || '';
        const testSteps = extractStepsField(section) || '';

        // Use the FIXED expected results extraction
        let expectedResults = extractMultilineField(section, /\*\*Expected (?:Results?|Assertions?)[:\s]*\*\*\s*([\s\S]*?)(?=\n\*\*[A-Z]|$)/i) || '';
        if (!expectedResults) {
            expectedResults = extractExpectedFromSteps(section);
        }

        const testData = extractTestDataField(section) || '';
        const locatorHints = extractMultilineField(section, /\*\*Locator[^*]*\*\*\s*([\s\S]*?)(?=\n\*\*[A-Z]|$)/i) || '';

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

// Sort by TC number
testCases.sort((a, b) => {
    const numA = parseInt(a.id.replace('TC-', ''));
    const numB = parseInt(b.id.replace('TC-', ''));
    return numA - numB;
});

console.log(`Parsed ${testCases.length} test cases from markdown`);

// --- Generate Excel ---
const headers = ['Test Case ID', 'Test Case Name', 'Priority', 'Test Type', 'Preconditions', 'Test Steps', 'Expected Results', 'Test Data', 'Locator Hints'];
const data = [headers];

for (const tc of testCases) {
    data.push([
        tc.id,
        tc.name,
        tc.priority,
        tc.testType,
        tc.preconditions,
        tc.testSteps,
        tc.expectedResults,
        tc.testData,
        tc.locatorHints
    ]);
}

const workbook = XLSX.utils.book_new();
const worksheet = XLSX.utils.aoa_to_sheet(data);
worksheet['!cols'] = [
    { wch: 15 }, { wch: 55 }, { wch: 10 }, { wch: 20 },
    { wch: 50 }, { wch: 60 }, { wch: 60 }, { wch: 30 }, { wch: 50 }
];
XLSX.utils.book_append_sheet(workbook, worksheet, 'Test Cases');
XLSX.writeFile(workbook, excelPath);

console.log(`Excel regenerated at: ${excelPath}`);
console.log('\n--- Verifying Expected Results column ---');
testCases.forEach(tc => {
    const preview = tc.expectedResults.substring(0, 120).replace(/\n/g, ' | ');
    console.log(`${tc.id}: ${preview}`);
});
