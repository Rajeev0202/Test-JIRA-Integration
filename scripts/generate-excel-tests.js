const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

// Manual Test Cases Data
const testCases = [
  {
    'Test Case ID': 'TC-001',
    'Test Title': 'Successful Login with Valid Credentials',
    'Priority': 'High',
    'Test Type': 'Functional',
    'Preconditions': 'User is on the login page (https://www.saucedemo.com/)',
    'Test Steps': '1. Enter valid username in "Username" field\n2. Enter valid password in "Password" field\n3. Click the "Login" button',
    'Expected Results': 'User is successfully logged in and navigated to products page (https://www.saucedemo.com/inventory.html). Products page displays list of products.',
    'Test Data': 'Username: standard_user\nPassword: secret_sauce',
    'Locator Hints': 'Username: getByPlaceholder(\'Username\')\nPassword: getByPlaceholder(\'Password\')\nLogin: getByRole(\'button\', { name: \'Login\' })',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-002',
    'Test Title': 'Login with Invalid Credentials',
    'Priority': 'High',
    'Test Type': 'Negative',
    'Preconditions': 'User is on the login page (https://www.saucedemo.com/)',
    'Test Steps': '1. Enter invalid username in "Username" field\n2. Enter invalid password in "Password" field\n3. Click the "Login" button',
    'Expected Results': 'Error message displayed: "Epic sadface: Username and password do not match any user in this service". User remains on login page.',
    'Test Data': 'Username: invalid_user\nPassword: wrong_password',
    'Locator Hints': 'Username: getByPlaceholder(\'Username\')\nPassword: getByPlaceholder(\'Password\')\nLogin: getByRole(\'button\', { name: \'Login\' })\nError: getByText(\'Epic sadface: Username and password do not match any user in this service\')',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-003',
    'Test Title': 'Login with Empty Credentials',
    'Priority': 'Medium',
    'Test Type': 'Negative',
    'Preconditions': 'User is on the login page (https://www.saucedemo.com/)',
    'Test Steps': '1. Leave "Username" field empty\n2. Leave "Password" field empty\n3. Click the "Login" button',
    'Expected Results': 'Error message displayed: "Epic sadface: Username is required". User remains on login page.',
    'Test Data': 'Username: (empty)\nPassword: (empty)',
    'Locator Hints': 'Username: getByPlaceholder(\'Username\')\nPassword: getByPlaceholder(\'Password\')\nLogin: getByRole(\'button\', { name: \'Login\' })\nError: getByText(\'Epic sadface: Username is required\')',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-004',
    'Test Title': 'View Products After Successful Login',
    'Priority': 'High',
    'Test Type': 'Functional',
    'Preconditions': 'User is logged in with valid credentials and on products page (https://www.saucedemo.com/inventory.html)',
    'Test Steps': '1. Verify presence of product list on products page\n2. Verify each product has name, price, and "Add to cart" button',
    'Expected Results': 'Products page displays list of products with names, prices, and "Add to cart" buttons.',
    'Test Data': 'Username: standard_user\nPassword: secret_sauce',
    'Locator Hints': 'Product list: locator(\'.inventory_list\')\nProduct name: locator(\'.inventory_item_name\')\nProduct price: locator(\'.inventory_item_price\')\nAdd to cart: getByRole(\'button\', { name: \'Add to cart\' })',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-005',
    'Test Title': 'Logout After Viewing Products',
    'Priority': 'High',
    'Test Type': 'Functional',
    'Preconditions': 'User is logged in with valid credentials and on products page (https://www.saucedemo.com/inventory.html)',
    'Test Steps': '1. Click the "Open Menu" button\n2. Click the "Logout" link',
    'Expected Results': 'User is logged out and redirected to login page (https://www.saucedemo.com/).',
    'Test Data': 'Username: standard_user\nPassword: secret_sauce',
    'Locator Hints': 'Menu: getByRole(\'button\', { name: \'Open Menu\' })\nLogout: getByRole(\'link\', { name: \'Logout\' })',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-006',
    'Test Title': 'Logout Without Viewing Products',
    'Priority': 'Medium',
    'Test Type': 'Functional',
    'Preconditions': 'User is logged in with valid credentials and on products page (https://www.saucedemo.com/inventory.html)',
    'Test Steps': '1. Immediately after login, click "Open Menu" button\n2. Click the "Logout" link',
    'Expected Results': 'User is logged out and redirected to login page (https://www.saucedemo.com/).',
    'Test Data': 'Username: standard_user\nPassword: secret_sauce',
    'Locator Hints': 'Menu: getByRole(\'button\', { name: \'Open Menu\' })\nLogout: getByRole(\'link\', { name: \'Logout\' })',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-007',
    'Test Title': 'Attempt to View Products Without Logging In',
    'Priority': 'High',
    'Test Type': 'Negative',
    'Preconditions': 'User is on the login page (https://www.saucedemo.com/)',
    'Test Steps': '1. Directly navigate to products page (https://www.saucedemo.com/inventory.html) without logging in',
    'Expected Results': 'User is redirected back to login page (https://www.saucedemo.com/).',
    'Test Data': 'N/A',
    'Locator Hints': 'Login page URL: toHaveURL(\'https://www.saucedemo.com/\')',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-008',
    'Test Title': 'Verify Logout Button Visibility After Login',
    'Priority': 'Medium',
    'Test Type': 'Functional',
    'Preconditions': 'User is logged in with valid credentials and on products page (https://www.saucedemo.com/inventory.html)',
    'Test Steps': '1. Click the "Open Menu" button\n2. Verify "Logout" link is visible',
    'Expected Results': 'The "Logout" link is visible in the menu.',
    'Test Data': 'Username: standard_user\nPassword: secret_sauce',
    'Locator Hints': 'Menu: getByRole(\'button\', { name: \'Open Menu\' })\nLogout: getByRole(\'link\', { name: \'Logout\' })',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-009',
    'Test Title': 'Verify URL After Logout',
    'Priority': 'High',
    'Test Type': 'Functional',
    'Preconditions': 'User is logged in with valid credentials and on products page (https://www.saucedemo.com/inventory.html)',
    'Test Steps': '1. Click the "Open Menu" button\n2. Click the "Logout" link\n3. Verify URL after logout',
    'Expected Results': 'User is redirected to login page with URL https://www.saucedemo.com/.',
    'Test Data': 'Username: standard_user\nPassword: secret_sauce',
    'Locator Hints': 'Menu: getByRole(\'button\', { name: \'Open Menu\' })\nLogout: getByRole(\'link\', { name: \'Logout\' })\nLogin URL: toHaveURL(\'https://www.saucedemo.com/\')',
    'Status': '',
    'Comments': ''
  },
  {
    'Test Case ID': 'TC-010',
    'Test Title': 'Verify Error Message for Locked Out User',
    'Priority': 'High',
    'Test Type': 'Negative',
    'Preconditions': 'User is on the login page (https://www.saucedemo.com/)',
    'Test Steps': '1. Enter locked-out username in "Username" field\n2. Enter valid password in "Password" field\n3. Click the "Login" button',
    'Expected Results': 'Error message displayed: "Epic sadface: Sorry, this user has been locked out." User remains on login page.',
    'Test Data': 'Username: locked_out_user\nPassword: secret_sauce',
    'Locator Hints': 'Username: getByPlaceholder(\'Username\')\nPassword: getByPlaceholder(\'Password\')\nLogin: getByRole(\'button\', { name: \'Login\' })\nError: getByText(\'Epic sadface: Sorry, this user has been locked out.\')',
    'Status': '',
    'Comments': ''
  }
];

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
const timestamp = new Date().toISOString().split('T')[0];
const outputDir = path.join(__dirname, '..', 'specs');
const outputFile = path.join(outputDir, `saucedemo-manual-tests-${timestamp}.xlsx`);

// Write file
XLSX.writeFile(workbook, outputFile);

console.log(`✅ Excel file generated successfully: ${outputFile}`);
console.log(`📊 Total test cases: ${testCases.length}`);
