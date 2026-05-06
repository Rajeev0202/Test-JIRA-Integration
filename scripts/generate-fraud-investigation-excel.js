const XLSX = require('xlsx');
const path = require('path');

const testCases = [
  {
    'Test Case ID': 'TC-001',
    'Module': 'Alert Retrieval & Display',
    'Test Title': 'Agent retrieves and displays a fraud alert from monitoring system',
    'Priority': 'High',
    'Test Type': 'Functional / E2E',
    'Preconditions': 'Analyst is authenticated and on the investigation dashboard. Transaction monitoring system has at least one active unresolved alert.',
    'Test Steps': '1. Analyst logs into the Fraud Investigation Copilot dashboard\n2. Analyst views the alert queue with unresolved alerts\n3. Analyst selects an alert from the queue',
    'Expected Results': 'Agent retrieves alert details from monitoring system.\nAlert ID, alert type, risk score, and trigger rule are displayed.\nAlert creation timestamp shown in local timezone.\nAlert status shows "Under Investigation".',
    'Test Data': 'Alert ID: ALT-2026-00451\nAlert Type: Unusual Transaction\nRisk Score: 72\nTrigger Rule: RULE-VEL-003',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-002',
    'Module': 'Alert Retrieval & Display',
    'Test Title': 'Agent handles alert retrieval when monitoring system is unavailable',
    'Priority': 'High',
    'Test Type': 'Negative / Resilience',
    'Preconditions': 'Analyst is authenticated. Transaction monitoring system API is unreachable (simulated timeout/5xx).',
    'Test Steps': '1. Analyst logs into the dashboard\n2. Monitoring system is temporarily unavailable\n3. Analyst selects an alert ID to investigate',
    'Expected Results': 'Agent displays error: "Unable to retrieve alert data. Monitoring system is currently unavailable."\nAgent suggests "Retry" and "Continue with cached data" options.\nRetrieval failure is logged for observability.',
    'Test Data': 'Simulated: Monitoring API returns 503 or timeout',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-003',
    'Module': 'Alert Retrieval & Display',
    'Test Title': 'Agent displays alert queue with sorting and filtering',
    'Priority': 'Medium',
    'Test Type': 'Functional',
    'Preconditions': 'Analyst is authenticated. Multiple alerts exist with varying risk scores, types, and dates.',
    'Test Steps': '1. Analyst opens alert queue page\n2. Sort alerts by "Risk Score" descending\n3. Filter by type "Unusual Transaction"\n4. Filter by date range "Last 7 days"',
    'Expected Results': 'Alerts sorted from highest to lowest risk score.\nOnly "Unusual Transaction" alerts displayed after type filter.\nOnly alerts from last 7 days shown after date filter.',
    'Test Data': 'At least 10 alerts with varying risk scores (10–95), types, and dates',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-004',
    'Module': 'Customer Information',
    'Test Title': 'Agent retrieves customer profile linked to the alert',
    'Priority': 'High',
    'Test Type': 'Functional / E2E',
    'Preconditions': 'Analyst has selected an active alert. Alert is linked to a valid customer ID.',
    'Test Steps': '1. Analyst selects alert "ALT-2026-00451"\n2. Alert is linked to customer "CUST-78923"\n3. Agent retrieves customer information',
    'Expected Results': 'Customer profile displays: Name, Customer ID, Account Status, Account Open Date, KYC Status, Risk Category, Contact Email (masked), Contact Phone (masked).\nPII is partially masked.\nRetrieval completes under 3 seconds.',
    'Test Data': 'Customer ID: CUST-78923\nName: John A. Smith\nAccount Status: Active\nKYC: Verified\nRisk Category: Medium',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-005',
    'Module': 'Customer Information',
    'Test Title': 'Agent handles missing or invalid customer record',
    'Priority': 'High',
    'Test Type': 'Negative',
    'Preconditions': 'Alert is linked to a customer ID that does not exist in the customer system.',
    'Test Steps': '1. Analyst selects alert linked to customer "CUST-INVALID"\n2. Agent attempts to retrieve customer information',
    'Expected Results': 'Agent displays "Customer record not found for ID: CUST-INVALID".\nAgent suggests "This may indicate a closed account or data migration issue".\nInvestigation continues with available data.\nMissing record flagged in summary.',
    'Test Data': 'Customer ID: CUST-INVALID (non-existent)',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-006',
    'Module': 'Customer Information',
    'Test Title': 'PII masking is enforced on customer data display',
    'Priority': 'Critical',
    'Test Type': 'Security / Compliance',
    'Preconditions': 'Analyst has role "Standard Investigator" without full PII access. Agent has retrieved customer profile.',
    'Test Steps': '1. Agent displays customer profile\n2. Verify email, phone, SSN/tax ID, and DOB masking\n3. Analyst requests "Reveal full PII"\n4. Verify justification prompt and audit logging',
    'Expected Results': 'Email masked as "j.***@email.com".\nPhone masked as "+1-555-XXX-XX89".\nSSN masked as "***-**-XXXX".\nFull DOB not visible.\nUnmasking requires justification.\nUnmasking event logged in audit trail.',
    'Test Data': 'Analyst Role: Standard Investigator\nCustomer: CUST-78923',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-007',
    'Module': 'Transaction History',
    'Test Title': 'Agent retrieves and displays transaction history for flagged customer',
    'Priority': 'High',
    'Test Type': 'Functional / E2E',
    'Preconditions': 'Analyst has an open investigation with linked customer. Customer has transaction history in last 90 days.',
    'Test Steps': '1. Analyst is investigating alert for customer "CUST-78923"\n2. Agent retrieves transaction history for last 90 days\n3. Verify display columns and highlights',
    'Expected Results': 'Transaction list shows: Transaction ID, Date/Time, Amount, Type, Channel, Counterparty, Location, Status.\nSuspicious transactions highlighted in red.\nTotal count and aggregate amount displayed.',
    'Test Data': 'Customer: CUST-78923\nPeriod: Last 90 days',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-008',
    'Module': 'Transaction History',
    'Test Title': 'Agent identifies anomalous transaction patterns',
    'Priority': 'High',
    'Test Type': 'Functional / AI Validation',
    'Preconditions': 'Customer has known anomalous patterns (sudden spike in transaction volume).',
    'Test Steps': '1. Agent retrieves 90 days of transaction history\n2. Agent analyzes transaction patterns\n3. Verify flagged patterns and confidence scores',
    'Expected Results': 'Agent flags: Velocity anomaly, Amount anomaly, Geographic anomaly, Structuring indicator, Time-of-day anomaly.\nEach pattern includes confidence score (0–100).\nNatural language explanation provided for each pattern.',
    'Test Data': 'Customer: CUST-78923\nExpected patterns: velocity spike, geo-anomaly',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-009',
    'Module': 'Transaction History',
    'Test Title': 'Agent handles customer with no transaction history',
    'Priority': 'Medium',
    'Test Type': 'Boundary / Edge Case',
    'Preconditions': 'Customer account exists but has zero transactions.',
    'Test Steps': '1. Analyst investigates alert for customer with no transactions\n2. Agent retrieves transaction history',
    'Expected Results': 'Agent displays "No transactions found for this customer in the selected period".\nSummary notes "New or dormant account — no transaction baseline available".\nInvestigation proceeds to historical case retrieval.',
    'Test Data': 'Customer with 0 transactions',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-010',
    'Module': 'Historical Case Retrieval',
    'Test Title': 'Agent retrieves similar historical investigation cases via vector search',
    'Priority': 'High',
    'Test Type': 'Functional / AI Validation',
    'Preconditions': 'Vector search index contains historical cases. Current alert has identifiable characteristics.',
    'Test Steps': '1. Agent has collected alert, customer, and transaction data\n2. Agent searches for similar historical cases\n3. Verify results display and sorting',
    'Expected Results': 'Up to 5 most relevant cases returned.\nEach case shows: Case ID, Similarity Score (0–100%), Outcome, Investigation Date, Summary.\nSorted by similarity descending.\nRetrieval completes within 5 seconds.',
    'Test Data': 'Historical cases in vector index with known similarity scores',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-011',
    'Module': 'Historical Case Retrieval',
    'Test Title': 'Agent handles no matching historical cases',
    'Priority': 'Medium',
    'Test Type': 'Boundary / Edge Case',
    'Preconditions': 'Current alert pattern is novel with no similar historical cases.',
    'Test Steps': '1. Agent collects investigation data for novel alert\n2. Agent searches for similar historical cases\n3. Vector search returns zero results above threshold',
    'Expected Results': 'Agent displays "No similar historical cases found".\nAgent notes "This appears to be a novel pattern — manual review recommended".\nSummary flags "No historical precedent".',
    'Test Data': 'Novel alert pattern not in historical index',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-012',
    'Module': 'Historical Case Retrieval',
    'Test Title': 'Vector search returns results with low relevance',
    'Priority': 'Medium',
    'Test Type': 'Functional',
    'Preconditions': 'Vector search returns cases but all below 50% similarity.',
    'Test Steps': '1. Agent searches for historical cases\n2. All returned cases have similarity < 50%\n3. Verify warning display',
    'Expected Results': 'Warning: "Low-confidence matches — review with caution".\nResults visually distinguished (dimmed or labeled "Low Match").\nSummary notes "Historical comparisons have low confidence".',
    'Test Data': 'Cases with similarity scores: 35%, 28%, 22%',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-013',
    'Module': 'Investigation Summary',
    'Test Title': 'Agent generates a comprehensive investigation summary',
    'Priority': 'Critical',
    'Test Type': 'Functional / AI Validation / E2E',
    'Preconditions': 'Agent has retrieved alert data, customer info, transactions, and historical cases.',
    'Test Steps': '1. Agent gathers all investigation data for alert\n2. Agent generates investigation summary\n3. Verify all required sections are present',
    'Expected Results': 'Summary includes: Alert Overview, Customer Profile Summary, Transaction Analysis, Historical Case Comparison, Risk Assessment (Low/Med/High/Critical), Recommended Next Steps, Confidence Score.\nGenerated within 10 seconds.\nClear professional language.\nNo raw IDs without labels.',
    'Test Data': 'Alert: ALT-2026-00451\nCustomer: CUST-78923\n3 historical matches',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-014',
    'Module': 'Investigation Summary',
    'Test Title': 'Agent generates recommended next steps based on risk level',
    'Priority': 'High',
    'Test Type': 'Functional / AI Validation',
    'Preconditions': 'Investigation summary has been generated.',
    'Test Steps': '1. Review summary with risk level "High"\n2. Verify next steps match risk level\n3. Verify priority assignments on each step',
    'Expected Results': 'Low: "Close as false positive", "Add to watchlist".\nMedium: "Request documentation", "Escalate to L2".\nHigh: "Escalate to senior analyst", "File SAR", "Block account".\nCritical: "Immediate freeze", "Notify compliance", "File SAR".\nEach step has priority (Immediate / 24h / 7 days).\nAnalyst can accept, modify, or reject.',
    'Test Data': 'Risk Level: High',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-015',
    'Module': 'Investigation Summary',
    'Test Title': 'Agent handles partial data when generating summary',
    'Priority': 'High',
    'Test Type': 'Negative / Resilience',
    'Preconditions': 'Some data sources returned errors (customer timeout, no historical cases).',
    'Test Steps': '1. Alert data retrieved successfully\n2. Customer system returns timeout\n3. No historical cases found\n4. Agent generates summary',
    'Expected Results': 'Summary indicates data source availability: Alert ✅, Customer ❌, Transactions ✅, Historical ⚠️.\nStates "Partial data — some sections may be incomplete".\nLower confidence score due to missing data.\nRecommends "Retry customer data retrieval before final disposition".',
    'Test Data': 'Alert: success\nCustomer: timeout\nTransactions: success\nHistorical: none',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-016',
    'Module': 'Analyst Workflow',
    'Test Title': 'Analyst accepts AI summary and closes the case',
    'Priority': 'High',
    'Test Type': 'E2E / Workflow',
    'Preconditions': 'Investigation summary generated. Analyst has reviewed all sections.',
    'Test Steps': '1. Analyst reviews summary for alert\n2. Clicks "Accept Summary"\n3. Selects disposition "False Positive"\n4. Adds note\n5. Clicks "Close Investigation"',
    'Expected Results': 'Alert status changes to "Closed — False Positive".\nInvestigation saved with AI summary.\nAudit trail logs analyst decision with timestamp.\nCase removed from active queue.',
    'Test Data': 'Alert: ALT-2026-00451\nDisposition: False Positive\nNote: "No suspicious activity identified"',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-017',
    'Module': 'Analyst Workflow',
    'Test Title': 'Analyst modifies the AI-generated summary before closing',
    'Priority': 'Medium',
    'Test Type': 'Functional',
    'Preconditions': 'Investigation summary has been generated.',
    'Test Steps': '1. Analyst reviews summary\n2. Edits Risk Assessment from "Medium" to "High"\n3. Adds next step "Contact customer for verification"\n4. Clicks "Save Modified Summary"',
    'Expected Results': 'Modified summary saved with "Manually Edited" flag.\nOriginal AI version preserved in version history.\nAudit trail logs both AI version and analyst modifications.',
    'Test Data': 'Original Risk: Medium\nModified Risk: High\nAdded Step: Contact customer',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-018',
    'Module': 'Analyst Workflow',
    'Test Title': 'Analyst escalates investigation to senior analyst',
    'Priority': 'High',
    'Test Type': 'Functional / Workflow',
    'Preconditions': 'Investigation summary indicates high risk.',
    'Test Steps': '1. Analyst reviews "High" risk summary\n2. Clicks "Escalate to Senior Analyst"\n3. Selects escalation reason\n4. Assigns to "Senior Analyst Team"',
    'Expected Results': 'Alert status changes to "Escalated".\nSenior analyst team receives notification.\nFull investigation data transferred.\nEscalation logged in audit trail.',
    'Test Data': 'Escalation Reason: Complex pattern requiring senior review\nAssigned To: Senior Analyst Team',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-019',
    'Module': 'Performance & NFR',
    'Test Title': 'End-to-end investigation data retrieval completes within SLA',
    'Priority': 'High',
    'Test Type': 'Performance',
    'Preconditions': 'All backend systems operational. Normal load conditions.',
    'Test Steps': '1. Analyst selects an alert\n2. Agent retrieves all data\n3. Measure time for each system call\n4. Measure total load time',
    'Expected Results': 'Alert Monitoring: < 2s.\nCustomer Information: < 3s.\nTransaction History: < 5s.\nHistorical Cases: < 5s.\nAI Summary: < 10s.\nTotal: < 25 seconds.',
    'Test Data': 'SLA thresholds as defined',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-020',
    'Module': 'Performance & NFR',
    'Test Title': 'Agent handles concurrent investigations by multiple analysts',
    'Priority': 'Medium',
    'Test Type': 'Concurrency / Load',
    'Preconditions': 'Multiple analysts logged in simultaneously.',
    'Test Steps': '1. 10 analysts logged in simultaneously\n2. Each opens a different alert\n3. Verify independent data and response times',
    'Expected Results': 'Each analyst receives independent investigation data.\nNo data leakage between sessions.\nResponse times remain within SLA.\nEach summary unique to its alert.',
    'Test Data': '10 concurrent analyst sessions, 10 different alerts',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-021',
    'Module': 'Performance & NFR',
    'Test Title': 'Audit trail captures all investigation actions',
    'Priority': 'Critical',
    'Test Type': 'Security / Compliance',
    'Preconditions': 'Analyst performs a complete investigation flow.',
    'Test Steps': '1. Complete full investigation for an alert\n2. Review audit trail\n3. Verify all events logged',
    'Expected Results': 'Logged events: Alert Opened, Customer Data Retrieved, Transactions Retrieved, Historical Cases Retrieved, Summary Generated (model + confidence), PII Unmasking (if any), Analyst Decision, Case Closed/Escalated.\nAll entries immutable (append-only).\nRetention per regulatory requirements.',
    'Test Data': 'Complete investigation flow for ALT-2026-00451',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-022',
    'Module': 'Edge Cases & Errors',
    'Test Title': 'Agent handles session timeout during investigation',
    'Priority': 'Medium',
    'Test Type': 'Negative',
    'Preconditions': 'Analyst started investigation and gathered partial data.',
    'Test Steps': '1. Start investigation, gather partial data\n2. Session times out after 30 min inactivity\n3. Analyst logs back in',
    'Expected Results': 'Agent offers to resume previous investigation.\nPreviously gathered data available from cache.\nAnalyst does not need to re-retrieve from all sources.',
    'Test Data': 'Session timeout: 30 minutes',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-023',
    'Module': 'Edge Cases & Errors',
    'Test Title': 'Agent handles extremely large transaction history',
    'Priority': 'Medium',
    'Test Type': 'Boundary / Performance',
    'Preconditions': 'Customer has 50,000+ transactions in last 90 days.',
    'Test Steps': '1. Investigate customer with 50,000+ transactions\n2. Agent retrieves transaction history\n3. Verify pagination and analysis',
    'Expected Results': 'Results paginated (100 per page).\nAI analysis identifies patterns from full dataset.\nSummary notes "High transaction volume — 50,234 transactions analyzed".\nNo browser/UI timeout.',
    'Test Data': 'Customer with 50,000+ transactions',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-024',
    'Module': 'Edge Cases & Errors',
    'Test Title': 'Agent prevents duplicate investigation of same alert by two analysts',
    'Priority': 'High',
    'Test Type': 'Concurrency / Data Integrity',
    'Preconditions': 'Analyst A has opened an alert for investigation.',
    'Test Steps': '1. Analyst A opens alert "ALT-2026-00451"\n2. Analyst B attempts to open the same alert\n3. Verify lock message and options',
    'Expected Results': 'Analyst B sees "This alert is currently being investigated by Analyst A".\nAnalyst B has options: "Request Transfer" or "View Read-Only".\nNo duplicate investigation records created.',
    'Test Data': 'Alert: ALT-2026-00451\nAnalyst A: active\nAnalyst B: attempting access',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-025',
    'Module': 'Edge Cases & Errors',
    'Test Title': 'AI summary does not hallucinate or fabricate data',
    'Priority': 'Critical',
    'Test Type': 'AI Validation / Accuracy',
    'Preconditions': 'Known test dataset with predetermined alert, customer, and transaction data.',
    'Test Steps': '1. Investigate test alert with known data\n2. Agent generates summary\n3. Cross-verify every fact in summary against source data',
    'Expected Results': 'Summary references "Test User Alpha" (not fabricated name).\nStates "15 transactions reviewed, 3 flagged" (exact match).\nReferences exactly 2 historical cases.\nNo facts or figures not in source data.\nConfidence score reflects actual data quality.',
    'Test Data': 'Customer: Test User Alpha\nTransactions: 15 (3 flagged)\nHistorical Matches: 2\nRisk Score: 72',
    'Status': '',
    'Comments': ''
  }
];

// Create workbook
const wb = XLSX.utils.book_new();
const ws = XLSX.utils.json_to_sheet(testCases);

// Set column widths
ws['!cols'] = [
  { wch: 14 },  // Test Case ID
  { wch: 26 },  // Module
  { wch: 58 },  // Test Title
  { wch: 10 },  // Priority
  { wch: 28 },  // Test Type
  { wch: 60 },  // Preconditions
  { wch: 70 },  // Test Steps
  { wch: 80 },  // Expected Results
  { wch: 50 },  // Test Data
  { wch: 12 },  // Status
  { wch: 20 },  // Comments
];

XLSX.utils.book_append_sheet(wb, ws, 'Fraud Investigation Tests');

// Summary sheet
const summaryData = [
  { 'Module': 'Alert Retrieval & Display', 'Test Cases': 'TC-001 – TC-003', 'Count': 3, 'Critical': 0, 'High': 2, 'Medium': 1 },
  { 'Module': 'Customer Information', 'Test Cases': 'TC-004 – TC-006', 'Count': 3, 'Critical': 1, 'High': 2, 'Medium': 0 },
  { 'Module': 'Transaction History', 'Test Cases': 'TC-007 – TC-009', 'Count': 3, 'Critical': 0, 'High': 2, 'Medium': 1 },
  { 'Module': 'Historical Case Retrieval', 'Test Cases': 'TC-010 – TC-012', 'Count': 3, 'Critical': 0, 'High': 1, 'Medium': 2 },
  { 'Module': 'Investigation Summary', 'Test Cases': 'TC-013 – TC-015', 'Count': 3, 'Critical': 1, 'High': 2, 'Medium': 0 },
  { 'Module': 'Analyst Workflow', 'Test Cases': 'TC-016 – TC-018', 'Count': 3, 'Critical': 0, 'High': 2, 'Medium': 1 },
  { 'Module': 'Performance & NFR', 'Test Cases': 'TC-019 – TC-021', 'Count': 3, 'Critical': 1, 'High': 1, 'Medium': 1 },
  { 'Module': 'Edge Cases & Errors', 'Test Cases': 'TC-022 – TC-025', 'Count': 4, 'Critical': 1, 'High': 1, 'Medium': 2 },
  { 'Module': 'TOTAL', 'Test Cases': '', 'Count': 25, 'Critical': 4, 'High': 12, 'Medium': 9 },
];
const ws2 = XLSX.utils.json_to_sheet(summaryData);
ws2['!cols'] = [
  { wch: 28 },
  { wch: 20 },
  { wch: 8 },
  { wch: 10 },
  { wch: 8 },
  { wch: 10 },
];
XLSX.utils.book_append_sheet(wb, ws2, 'Summary');

// Write file
const outputPath = path.join(__dirname, '..', 'specs', 'fraud-investigation-copilot-agent-2026-03-26.xlsx');
XLSX.writeFile(wb, outputPath);
console.log(`Excel file created: ${outputPath}`);
console.log(`Total test cases: ${testCases.length}`);
