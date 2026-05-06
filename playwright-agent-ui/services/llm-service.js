/**
 * Enhanced LLM Service - Properly integrates with Playwright instructions
 * and uses MCP tools for intelligent test generation
 */

const fs = require('fs').promises;
const path = require('path');

// Disable SSL verification for corporate environments
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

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

class LLMService {
    constructor() {
        this.provider = process.env.LLM_PROVIDER || 'openai';
        this.instructions = null;
        this.initializeProvider();
        this.loadInstructions();
    }

    /**
     * Load Playwright test generation instructions from workspace
     */
    async loadInstructions() {
        try {
            const instructionsPath = path.join(__dirname, '..', '..', '.github', 'agents', 'playwright-agent.md');
            this.instructions = await fs.readFile(instructionsPath, 'utf-8');
            console.log('✅ Loaded Playwright instructions file');
        } catch (error) {
            console.warn('⚠️ Could not load instructions file:', error.message);
            this.instructions = this.getDefaultInstructions();
        }
    }

    /**
     * Get default instructions if file not found
     */
    getDefaultInstructions() {
        return `
## Test Writing Guidelines

### Code Quality Standards
- **Locators**: Prioritize user-facing, role-based locators (getByRole, getByLabel, getByText, etc.)
- **Assertions**: Use auto-retrying web-first assertions with await
- **Timeouts**: Rely on Playwright's built-in auto-waiting mechanisms
- **Clarity**: Use descriptive test and step titles

### Test Structure
- Start with: import { test, expect } from '@playwright/test';
- Group related tests under test.describe()
- Use beforeEach for common setup actions
- Use test.step() to group interactions

### Best Practices
- Use toMatchAriaSnapshot for UI structure verification
- Use toHaveCount for element counts
- Use toHaveText for exact matches, toContainText for partial
- Use toHaveURL for navigation verification
`;
    }

    initializeProvider() {
        const hasOpenAIKey = process.env.OPENAI_API_KEY && !process.env.OPENAI_API_KEY.includes('your_');
        const hasAzureKey = process.env.AZURE_OPENAI_API_KEY && !process.env.AZURE_OPENAI_API_KEY.includes('your_');
        const hasAnthropicKey = process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.includes('your_');

        if (!hasOpenAIKey && !hasAzureKey && !hasAnthropicKey) {
            console.warn('⚠️  No LLM API key configured. Using ENHANCED mock mode with instructions.');
            this.provider = 'mock';
            return;
        }

        switch (this.provider) {
            case 'openai':
                if (hasOpenAIKey) this.initOpenAI();
                else this.provider = 'mock';
                break;
            case 'azure':
                if (hasAzureKey) this.initAzureOpenAI();
                else this.provider = 'mock';
                break;
            case 'anthropic':
                if (hasAnthropicKey) this.initAnthropic();
                else this.provider = 'mock';
                break;
            default:
                this.provider = 'mock';
        }
    }

    initOpenAI() {
        const OpenAI = require('openai');
        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
            timeout: 60000
        });
        this.model = process.env.OPENAI_MODEL || 'gpt-4';
        console.log(`✅ OpenAI initialized with model: ${this.model}`);
    }

    initAzureOpenAI() {
        const OpenAI = require('openai');
        this.client = new OpenAI({
            apiKey: process.env.AZURE_OPENAI_API_KEY,
            baseURL: `${process.env.AZURE_OPENAI_ENDPOINT}/openai/deployments/${process.env.AZURE_OPENAI_DEPLOYMENT}`,
            defaultQuery: { 'api-version': '2024-02-15-preview' },
            defaultHeaders: { 'api-key': process.env.AZURE_OPENAI_API_KEY },
            timeout: 60000
        });
        this.model = process.env.AZURE_OPENAI_DEPLOYMENT;
        console.log(`✅ Azure OpenAI initialized with deployment: ${this.model}`);
    }

    initAnthropic() {
        this.anthropicApiKey = process.env.ANTHROPIC_API_KEY;
        this.model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';
        console.log(`✅ Anthropic initialized with model: ${this.model}`);
    }

    /**
     * Build system prompt with loaded instructions
     */
    buildSystemPrompt(pageContext = null) {
        const instructions = this.instructions || this.getDefaultInstructions();
        
        let systemPrompt = `You are an expert Playwright Test Engineer. Your task is to generate comprehensive, production-ready Playwright test cases.

${instructions}

CRITICAL RULES:
1. Always use TypeScript with proper imports: import { test, expect } from '@playwright/test'
2. Use role-based locators: getByRole(), getByLabel(), getByText(), getByPlaceholder()
3. Wrap logical sections in test.step() for better reporting
4. Use web-first assertions that auto-wait: await expect(locator).toBeVisible()
5. Group related tests in test.describe() blocks
6. Use beforeEach for common navigation and setup
7. Include meaningful test descriptions

OUTPUT FORMAT:
- Return ONLY valid TypeScript Playwright test code
- Do not include explanations outside of code comments
- Include JSDoc comments for complex logic
`;

        if (pageContext) {
            systemPrompt += `\n\nPAGE CONTEXT (from Playwright MCP browser snapshot):
${pageContext}

Use this page structure to generate accurate locators and meaningful assertions.`;
        }

        return systemPrompt;
    }

    /**
     * Generate test with context from Playwright MCP
     */
    async generateTestWithContext(userPrompt, url, pageContext = null) {
        const systemPrompt = this.buildSystemPrompt(pageContext);
        
        const userMessage = `Generate Playwright tests for:

**Target URL:** ${url || 'https://example.com'}

**Test Requirements:**
${userPrompt}

${pageContext ? `**Page Elements Available:**\n${this.formatPageContext(pageContext)}` : ''}

Generate complete, runnable test code following all the guidelines.`;

        return await this.generateCompletion(systemPrompt, userMessage);
    }

    formatPageContext(pageContext) {
        if (!pageContext) return 'No page context available';
        if (typeof pageContext === 'string') return pageContext.substring(0, 3000);
        if (pageContext.snapshot) return pageContext.snapshot.substring(0, 3000);
        return JSON.stringify(pageContext, null, 2).substring(0, 3000);
    }

    /**
     * Generate MANUAL test cases based on page exploration
     * This is called when user clicks "Generate Test" button
     * Returns human-readable test cases, not code
     */
    async generateManualTestCases(userPrompt, url, pageContext) {
        console.log('📋 Generating MANUAL test cases...');
        
        if (this.provider !== 'mock') {
            // Use real LLM for manual test case generation
            const systemPrompt = this.buildManualTestCasePrompt();
            const userMessage = this.buildManualTestCaseRequest(userPrompt, url, pageContext);
            return await this.generateCompletion(systemPrompt, userMessage);
        }
        
        // Mock mode - generate manual test cases based on page context
        return this.generateMockManualTestCases(userPrompt, url, pageContext);
    }

    /**
     * Build system prompt for manual test case generation
     */
    buildManualTestCasePrompt() {
        return `You are a Senior QA Test Engineer. Your task is to generate comprehensive MANUAL test cases based on the provided web page information.

OUTPUT FORMAT - Generate test cases in this exact format:

# Test Case Document
## Application: [Application Name]
## URL: [URL]
## Generated: [Date]

---

### TC-001: [Test Case Title]
**Priority:** High/Medium/Low
**Type:** Functional/UI/Accessibility/Performance

**Preconditions:**
- [List any preconditions]

**Test Steps:**
1. [Step 1 - Clear action]
2. [Step 2 - Clear action]
3. [Continue steps...]

**Expected Results:**
- [Expected outcome 1]
- [Expected outcome 2]

**Test Data:** (if applicable)
- [Any test data needed]

---

GUIDELINES:
1. Each test case should be independent and atomic
2. Steps should be clear enough for any tester to follow
3. Include both positive and negative test scenarios
4. Cover edge cases and boundary conditions
5. Include accessibility checks where relevant
6. Consider different user roles if applicable
7. Include validation of error messages
8. Test form validations thoroughly`;
    }

    /**
     * Build user request for manual test case generation
     */
    buildManualTestCaseRequest(userPrompt, url, pageContext) {
        let request = `Generate comprehensive MANUAL test cases for:

**URL:** ${url}

**Test Requirements from User:**
${userPrompt}

`;

        if (pageContext?.success && pageContext.elements) {
            request += `\n**Page Elements Discovered by Playwright MCP:**\n`;
            
            if (pageContext.title) {
                request += `\n- Page Title: "${pageContext.title}"`;
            }
            
            if (pageContext.elements.headings?.length > 0) {
                request += `\n- Headings: ${pageContext.elements.headings.map(h => `${h.level}: "${h.text}"`).join(', ')}`;
            }
            
            if (pageContext.elements.buttons?.length > 0) {
                request += `\n- Buttons (${pageContext.elements.buttons.length}): ${pageContext.elements.buttons.slice(0, 5).map(b => `"${b.text}"`).join(', ')}`;
            }
            
            if (pageContext.elements.links?.length > 0) {
                request += `\n- Links (${pageContext.elements.links.length}): ${pageContext.elements.links.slice(0, 5).map(l => `"${l.text}"`).join(', ')}`;
            }
            
            if (pageContext.elements.inputs?.length > 0) {
                request += `\n- Input Fields (${pageContext.elements.inputs.length}):`;
                pageContext.elements.inputs.slice(0, 10).forEach(input => {
                    const label = input.label || input.placeholder || input.name || input.type;
                    request += `\n  • ${input.type}: "${label}" ${input.required ? '(required)' : ''}`;
                });
            }
            
            if (pageContext.elements.forms?.length > 0) {
                request += `\n- Forms (${pageContext.elements.forms.length}): ${pageContext.elements.forms.map(f => `${f.method?.toUpperCase()} form with ${f.fieldCount} fields`).join(', ')}`;
            }
            
            if (pageContext.elements.navigation?.length > 0) {
                request += `\n- Navigation menus: ${pageContext.elements.navigation.length} (with ${pageContext.elements.navigation.reduce((sum, n) => sum + n.linkCount, 0)} total links)`;
            }
        }

        request += `\n\nGenerate at least 5-10 detailed manual test cases covering the main functionality and edge cases.`;
        
        return request;
    }

    /**
     * Generate mock manual test cases based on page context
     */
    generateMockManualTestCases(userPrompt, url, pageContext) {
        const testName = this.extractTestName(userPrompt);
        const timestamp = getLocalDateTime();
        
        // Parse combinations from user prompt
        const combinations = this.parseTestCombinations(userPrompt);
        const features = this.parseFeatures(userPrompt);
        
        let testCases = `# Manual Test Case Document

## Application: ${testName}
## URL: ${url}
## Generated: ${timestamp}
## Generated by: Playwright MCP Agent

---

## User Requirements Analysis
**Original Prompt:**
${userPrompt}

**Identified Features:** ${features.join(', ') || 'General functionality'}
**Test Combinations Requested:** ${combinations.length || 'Standard coverage'}

---

`;
        let tcNumber = 1;

        // If user specified combinations, generate test cases for each combination
        if (combinations.length > 0) {
            testCases += `## Test Case Combinations\n\n`;
            
            combinations.forEach((combo) => {
                const comboSteps = combo.split('→').map(s => s.trim());
                const title = combo.replace(/→/g, ' - ');
                
                testCases += this.generateManualTC(tcNumber++, `E2E: ${title}`, 'High', 'End-to-End', 
                    this.generateStepsForCombination(comboSteps, url),
                    this.generateExpectedResultsForCombination(comboSteps)
                );
            });
        }

        // Generate feature-specific test cases based on user prompt
        if (features.includes('login')) {
            testCases += `\n## Login Feature Test Cases\n\n`;
            
            testCases += this.generateManualTC(tcNumber++, 'Login - Valid Credentials', 'High', 'Functional', [
                `Navigate to ${url}`,
                'Locate the username/email input field',
                'Enter valid username: "standard_user" or valid email',
                'Locate the password input field',
                'Enter valid password: "secret_sauce" or valid password',
                'Click the Login/Sign In button',
                'Wait for page to load'
            ], [
                'User is successfully authenticated',
                'User is redirected to home/dashboard/products page',
                'User session is established (check cookies/storage)',
                'Username or welcome message is displayed',
                'No error messages shown'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'Login - Invalid Username', 'High', 'Negative', [
                `Navigate to ${url}`,
                'Enter invalid username: "invalid_user"',
                'Enter valid password',
                'Click the Login button'
            ], [
                'Login is rejected',
                'Error message is displayed indicating invalid credentials',
                'User remains on login page',
                'Password field is cleared for security'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'Login - Invalid Password', 'High', 'Negative', [
                `Navigate to ${url}`,
                'Enter valid username',
                'Enter invalid password: "wrong_password"',
                'Click the Login button'
            ], [
                'Login is rejected',
                'Error message indicates authentication failure',
                'User remains on login page',
                'Account is not locked after first attempt'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'Login - Empty Fields', 'Medium', 'Validation', [
                `Navigate to ${url}`,
                'Leave username field empty',
                'Leave password field empty',
                'Click the Login button'
            ], [
                'Form validation prevents submission',
                'Error message indicates required fields',
                'User remains on login page'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'Login - Locked User', 'High', 'Negative', [
                `Navigate to ${url}`,
                'Enter locked user credentials: "locked_out_user"',
                'Enter valid password',
                'Click the Login button'
            ], [
                'Login is rejected',
                'Error message indicates user is locked out',
                'User cannot access the application'
            ]);
        }

        if (features.includes('viewproducts') || features.includes('products')) {
            testCases += `\n## View Products Feature Test Cases\n\n`;
            
            testCases += this.generateManualTC(tcNumber++, 'View Products - Display Product List', 'High', 'Functional', [
                'Login with valid credentials',
                'Navigate to products/inventory page',
                'Observe the product listing'
            ], [
                'Product list is displayed',
                'Each product shows: name, description, price, image',
                'Add to Cart button is visible for each product',
                'Product count is displayed'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'View Products - Product Details', 'Medium', 'Functional', [
                'Login and navigate to products page',
                'Click on a product name or image',
                'View the product details page'
            ], [
                'Product detail page opens',
                'Full product description is visible',
                'Price is displayed',
                'Add to Cart button is available',
                'Back to products link is available'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'View Products - Sort Functionality', 'Medium', 'Functional', [
                'Login and navigate to products page',
                'Locate the sort dropdown',
                'Select "Price (low to high)"',
                'Select "Price (high to low)"',
                'Select "Name (A to Z)"',
                'Select "Name (Z to A)"'
            ], [
                'Products are sorted correctly by each option',
                'Sort selection is reflected in the dropdown',
                'Products re-arrange without page reload'
            ]);
        }

        if (features.includes('addtocart') || features.includes('cart')) {
            testCases += `\n## Add to Cart Feature Test Cases\n\n`;
            
            testCases += this.generateManualTC(tcNumber++, 'Add to Cart - Single Product', 'High', 'Functional', [
                'Login with valid credentials',
                'Navigate to products page',
                'Click "Add to Cart" for a product',
                'Observe the cart icon/badge'
            ], [
                'Product is added to cart',
                'Cart badge shows "1"',
                'Button changes to "Remove"',
                'Cart icon is updated'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'Add to Cart - Multiple Products', 'High', 'Functional', [
                'Login with valid credentials',
                'Navigate to products page',
                'Add 3 different products to cart',
                'Observe cart badge after each addition'
            ], [
                'All products are added to cart',
                'Cart badge shows correct count (3)',
                'Each "Add to Cart" button changes to "Remove"'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'View Cart - Verify Cart Contents', 'High', 'Functional', [
                'Add products to cart',
                'Click on the cart icon',
                'Review cart contents'
            ], [
                'Cart page displays all added products',
                'Product names, quantities, and prices are correct',
                'Total calculation is accurate',
                'Continue Shopping and Checkout buttons are visible'
            ]);
        }

        if (features.includes('removefromcart') || features.includes('remove')) {
            testCases += `\n## Remove from Cart Feature Test Cases\n\n`;
            
            testCases += this.generateManualTC(tcNumber++, 'Remove from Cart - Single Item', 'High', 'Functional', [
                'Add products to cart',
                'Navigate to cart page',
                'Click "Remove" for one product'
            ], [
                'Product is removed from cart',
                'Cart badge count decreases by 1',
                'Product no longer appears in cart',
                'Total is recalculated'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'Remove from Cart - From Product Page', 'Medium', 'Functional', [
                'Add a product to cart',
                'On products page, click "Remove" button',
                'Verify cart is updated'
            ], [
                'Product is removed from cart',
                'Button changes back to "Add to Cart"',
                'Cart badge reflects the change'
            ]);
        }

        if (features.includes('checkout')) {
            testCases += `\n## Checkout Feature Test Cases\n\n`;
            
            testCases += this.generateManualTC(tcNumber++, 'Checkout - Complete Flow', 'High', 'E2E', [
                'Login and add products to cart',
                'Navigate to cart and click Checkout',
                'Enter First Name, Last Name, Zip Code',
                'Click Continue',
                'Review order summary',
                'Click Finish'
            ], [
                'Checkout step 1: User info form is displayed',
                'Checkout step 2: Order summary shows correct items and total',
                'Order is placed successfully',
                'Confirmation message is displayed',
                'Order complete page shows thank you message'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'Checkout - Validation', 'High', 'Validation', [
                'Navigate to checkout with items in cart',
                'Leave all fields empty',
                'Click Continue'
            ], [
                'Validation error is displayed',
                'User cannot proceed without required info',
                'Error message identifies missing fields'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'Checkout - Cancel', 'Medium', 'Functional', [
                'Navigate to checkout',
                'Click Cancel button'
            ], [
                'User is returned to cart or products page',
                'Cart contents are preserved'
            ]);
        }

        if (features.includes('logout')) {
            testCases += `\n## Logout Feature Test Cases\n\n`;
            
            testCases += this.generateManualTC(tcNumber++, 'Logout - Successful Logout', 'High', 'Functional', [
                'Login with valid credentials',
                'Click on hamburger menu (if applicable)',
                'Click Logout option'
            ], [
                'User is logged out successfully',
                'User is redirected to login page',
                'Session is terminated',
                'Cannot access protected pages without re-login'
            ]);

            testCases += this.generateManualTC(tcNumber++, 'Logout - Session Verification', 'Medium', 'Security', [
                'Login and perform some actions',
                'Logout from the application',
                'Press browser back button',
                'Try to access products page directly via URL'
            ], [
                'User cannot access protected pages after logout',
                'Redirected to login page',
                'No cached sensitive data is accessible'
            ]);
        }

        // If no specific features detected, generate based on page context
        if (features.length === 0 && pageContext?.success && pageContext.elements) {
            testCases += `\n## Page-Based Test Cases\n\n`;
            
            if (pageContext.elements.inputs?.length > 0) {
                testCases += this.generateManualTC(tcNumber++, 'Form Input Validation', 'High', 'Functional', [
                    `Navigate to ${url}`,
                    ...pageContext.elements.inputs.slice(0, 5).map((input, idx) => {
                        const label = input.label || input.placeholder || input.name || `Field ${idx + 1}`;
                        return `Enter valid data in "${label}" field`;
                    }),
                    'Submit the form'
                ], [
                    'Form accepts valid input',
                    'Form submits successfully',
                    'Appropriate response is received'
                ]);
            }

            if (pageContext.elements.buttons?.length > 0) {
                testCases += this.generateManualTC(tcNumber++, 'Button Functionality', 'Medium', 'Functional', [
                    `Navigate to ${url}`,
                    ...pageContext.elements.buttons.slice(0, 3).map(btn => 
                        `Click "${btn.text || 'button'}" button and observe action`
                    )
                ], [
                    'Each button performs expected action',
                    'Visual feedback on click',
                    'No errors occur'
                ]);
            }
        }

        // Add summary table
        testCases += `\n---\n\n## Test Case Summary\n\n`;
        testCases += `| TC # | Title | Priority | Type |\n`;
        testCases += `|------|-------|----------|------|\n`;
        for (let i = 1; i < tcNumber; i++) {
            testCases += `| TC-${String(i).padStart(3, '0')} | See above | - | - |\n`;
        }

        console.log(`📋 Generated ${tcNumber - 1} manual test cases based on prompt analysis`);
        return {
            content: testCases,
            usage: { mock: true, manual: true, testCaseCount: tcNumber - 1 }
        };
    }

    /**
     * Parse test combinations from user prompt (e.g., "Login → ViewProducts → AddToCart")
     */
    parseTestCombinations(prompt) {
        const combinations = [];
        const lines = prompt.split('\n');
        
        for (const line of lines) {
            // Match patterns like "Login → ViewProducts → AddToCart" or "Login -> ViewProducts"
            if (line.includes('→') || line.includes('->')) {
                const combo = line.replace(/->/g, '→').replace(/^[\s\-\*]+/, '').trim();
                if (combo.includes('→')) {
                    combinations.push(combo);
                }
            }
        }
        
        return combinations;
    }

    /**
     * Parse features/actions from user prompt
     */
    parseFeatures(prompt) {
        const lower = prompt.toLowerCase();
        const features = [];
        
        const featurePatterns = {
            'login': /\blogin\b|\bsign\s*in\b|\bauth\b|\bcredential/i,
            'viewproducts': /\bview\s*product|\bproduct\s*list|\binventory\b|\bbrowse\s*product/i,
            'addtocart': /\badd\s*to\s*cart\b|\badd.*cart\b|\bcart\s*add/i,
            'removefromcart': /\bremove\s*(from)?\s*cart\b|\bcart\s*remove\b|\bdelete.*cart/i,
            'checkout': /\bcheckout\b|\bcheck\s*out\b|\bpurchase\b|\bbuy\b|\bplace\s*order/i,
            'logout': /\blogout\b|\blog\s*out\b|\bsign\s*out\b/i,
            'search': /\bsearch\b|\bfind\b|\bquery\b/i,
            'cart': /\bcart\b|\bbasket\b|\bshopping\s*cart/i,
            'products': /\bproduct/i
        };
        
        for (const [feature, pattern] of Object.entries(featurePatterns)) {
            if (pattern.test(lower)) {
                features.push(feature);
            }
        }
        
        return features;
    }

    /**
     * Generate steps for a combination test
     */
    generateStepsForCombination(steps, url) {
        const testSteps = [`Navigate to ${url}`];
        
        for (const step of steps) {
            const stepLower = step.toLowerCase();
            
            if (stepLower.includes('login')) {
                testSteps.push('Enter valid username in the username field');
                testSteps.push('Enter valid password in the password field');
                testSteps.push('Click the Login button');
                testSteps.push('Verify successful login');
            } else if (stepLower.includes('viewproduct') || stepLower.includes('product')) {
                testSteps.push('Navigate to products/inventory page');
                testSteps.push('Verify products are displayed');
                testSteps.push('Browse through available products');
            } else if (stepLower.includes('addtocart') || stepLower.includes('add')) {
                testSteps.push('Select a product to add');
                testSteps.push('Click "Add to Cart" button');
                testSteps.push('Verify cart badge is updated');
            } else if (stepLower.includes('removefromcart') || stepLower.includes('remove')) {
                testSteps.push('Navigate to shopping cart');
                testSteps.push('Click "Remove" for the product');
                testSteps.push('Verify product is removed from cart');
            } else if (stepLower.includes('checkout')) {
                testSteps.push('Click on cart icon');
                testSteps.push('Click Checkout button');
                testSteps.push('Fill in checkout information');
                testSteps.push('Complete the purchase');
            } else if (stepLower.includes('logout')) {
                testSteps.push('Open menu/navigation');
                testSteps.push('Click Logout option');
                testSteps.push('Verify user is logged out');
            }
        }
        
        return testSteps;
    }

    /**
     * Generate expected results for a combination test
     */
    generateExpectedResultsForCombination(steps) {
        const results = [];
        
        for (const step of steps) {
            const stepLower = step.toLowerCase();
            
            if (stepLower.includes('login')) {
                results.push('User is successfully logged in');
                results.push('Redirected to main application page');
            } else if (stepLower.includes('viewproduct') || stepLower.includes('product')) {
                results.push('Products page is displayed');
                results.push('All products are visible with correct details');
            } else if (stepLower.includes('addtocart') || stepLower.includes('add')) {
                results.push('Product is added to cart');
                results.push('Cart count is incremented');
            } else if (stepLower.includes('removefromcart') || stepLower.includes('remove')) {
                results.push('Product is removed from cart');
                results.push('Cart count is decremented');
            } else if (stepLower.includes('checkout')) {
                results.push('Order is placed successfully');
                results.push('Confirmation is displayed');
            } else if (stepLower.includes('logout')) {
                results.push('User is logged out');
                results.push('Redirected to login page');
            }
        }
        
        results.push('No errors throughout the flow');
        results.push('All transitions are smooth');
        
        return results;
    }

    /**
     * Helper to generate a single manual test case
     */
    generateManualTC(number, title, priority, type, steps, expectedResults, testData = null) {
        let tc = `### TC-${String(number).padStart(3, '0')}: ${title}
**Priority:** ${priority}
**Type:** ${type}

**Preconditions:**
- Application is accessible
- User has necessary permissions (if applicable)

**Test Steps:**
`;
        steps.forEach((step, idx) => {
            tc += `${idx + 1}. ${step}\n`;
        });

        tc += `\n**Expected Results:**\n`;
        expectedResults.forEach(result => {
            tc += `- ${result}\n`;
        });

        if (testData) {
            tc += `\n**Test Data:**\n`;
            testData.forEach(data => {
                tc += `- ${data}\n`;
            });
        }

        tc += `\n---\n\n`;
        return tc;
    }

    /**
     * Convert manual test cases to automated Playwright code
     */
    async convertToAutomatedTest(manualTestCases, url, pageContext) {
        console.log('🔄 Converting manual test cases to automated Playwright code...');
        
        if (this.provider !== 'mock') {
            // Use real LLM for conversion
            const systemPrompt = this.buildAutomationConversionPrompt();
            const userMessage = `Convert these manual test cases to automated Playwright tests:

${manualTestCases}

URL: ${url}
${pageContext ? `Page Context: ${JSON.stringify(pageContext.elements, null, 2).substring(0, 2000)}` : ''}`;
            
            return await this.generateCompletion(systemPrompt, userMessage);
        }
        
        // Mock mode - generate automated test from manual test cases
        return this.generateMockAutomatedFromManual(manualTestCases, url, pageContext);
    }

    /**
     * Build prompt for converting manual tests to automation
     */
    buildAutomationConversionPrompt() {
        const instructions = this.instructions || this.getDefaultInstructions();
        
        return `You are an expert Playwright Test Automation Engineer. Convert the provided manual test cases into automated Playwright tests.

${instructions}

CONVERSION RULES:
1. Each manual test case becomes a test() function
2. Use role-based locators: getByRole(), getByLabel(), getByText()
3. Wrap test steps in test.step() for better reporting
4. Add proper assertions for each expected result
5. Use web-first assertions with await
6. Handle async operations properly
7. Add proper error handling

OUTPUT: Return ONLY valid TypeScript Playwright test code.`;
    }

    /**
     * Generate mock automated code from manual test cases
     */
    generateMockAutomatedFromManual(manualTestCases, url, pageContext) {
        // Extract test cases from the manual format
        const tcMatches = manualTestCases.matchAll(/### TC-(\d+): ([^\n]+)/g);
        const testCases = Array.from(tcMatches);
        
        let automatedCode = `import { test, expect } from '@playwright/test';

/**
 * Automated Playwright Tests
 * Converted from Manual Test Cases
 * URL: ${url}
 * Generated: ${getLocalDateTime()}
 */

test.describe('Automated Test Suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('${url}');
    await page.waitForLoadState('networkidle');
  });

`;

        // Generate a test for each manual test case
        testCases.forEach(([, num, title]) => {
            const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            automatedCode += `
  test('TC-${num}: ${title}', async ({ page }) => {
    await test.step('Verify page is loaded', async () => {
      await expect(page.locator('body')).toBeVisible();
    });

    await test.step('Execute test steps', async () => {
      // TODO: Implement specific test steps for: ${title}
      await expect(page.locator('body')).toBeVisible();
    });

    await test.step('Verify expected results', async () => {
      // TODO: Add specific assertions
      console.log('Test executed: ${title}');
    });
  });
`;
        });

        // Add a comprehensive test if we have page context
        if (pageContext?.success && pageContext.elements) {
            automatedCode += `
  test('Comprehensive Page Validation', async ({ page }) => {
    await test.step('Verify page title', async () => {
      const title = await page.title();
      expect(title.length).toBeGreaterThan(0);
    });

    await test.step('Verify navigation exists', async () => {
      const nav = page.getByRole('navigation');
      if (await nav.count() > 0) {
        await expect(nav.first()).toBeVisible();
      }
    });

    await test.step('Verify interactive elements', async () => {
      const buttons = await page.getByRole('button').count();
      const links = await page.getByRole('link').count();
      console.log(\`Found \${buttons} buttons and \${links} links\`);
    });
  });
`;
        }

        automatedCode += `});
`;

        console.log('🔄 Generated mock automated code from manual test cases');
        return {
            content: automatedCode,
            usage: { mock: true, converted: true, fromManual: true }
        };
    }

    /**
     * Generate completion from the LLM
     */
    async generateCompletion(systemPrompt, userMessage) {
        try {
            if (this.provider === 'mock') {
                return this.generateEnhancedMockCompletion(userMessage);
            }

            if (this.provider === 'anthropic') {
                return await this.generateAnthropicCompletion(systemPrompt, userMessage);
            }

            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userMessage }
                ],
                temperature: 0.7,
                max_tokens: 4000
            });

            return {
                content: response.choices[0].message.content,
                usage: response.usage
            };
        } catch (error) {
            console.error('LLM Error:', error);
            if (error.code === 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY' || 
                error.code === 'ECONNREFUSED') {
                console.warn('⚠️  LLM connection failed. Using enhanced mock response.');
                return this.generateEnhancedMockCompletion(userMessage);
            }
            throw new Error(`LLM generation failed: ${error.message}`);
        }
    }

    /**
     * Enhanced mock completion that follows workspace instructions
     */
    generateEnhancedMockCompletion(userMessage) {
        // Parse URL and requirements from message
        const urlMatch = userMessage.match(/\*\*Target URL:\*\*\s*([^\n]+)/) || 
                         userMessage.match(/URL to test:\s*([^\n]+)/);
        const url = urlMatch ? urlMatch[1].trim() : 'https://example.com';
        
        const reqMatch = userMessage.match(/\*\*Test Requirements:\*\*\s*([\s\S]*?)(?:\*\*Page Elements|Generate|$)/) ||
                         userMessage.match(/User Requirement:\s*([\s\S]*?)(?:Please generate|$)/);
        const requirement = reqMatch ? reqMatch[1].trim() : 'test functionality';
        
        // Generate intelligent test based on requirements
        const testCode = this.generateIntelligentTest(url, requirement);
        
        console.log('📝 Generated enhanced test following workspace instructions');
        return {
            content: testCode,
            usage: { mock: true, enhanced: true, followedInstructions: true }
        };
    }

    /**
     * Generate intelligent test based on requirements analysis
     */
    generateIntelligentTest(url, requirement) {
        const testName = this.extractTestName(requirement);
        const actions = this.parseRequirements(requirement);
        
        let testCode = `import { test, expect } from '@playwright/test';

/**
 * Auto-generated Playwright tests
 * Following guidelines from: .github/agents/playwright-agent.md
 * 
 * URL: ${url}
 * Requirements: ${testName}
 * Generated: ${getLocalDateTime()}
 */
test.describe('${testName}', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the target page before each test
    await page.goto('${url}');
    // Wait for the page to be fully loaded
    await page.waitForLoadState('networkidle');
  });

`;
        // Generate tests based on detected requirement types
        if (actions.login) testCode += this.generateLoginTest();
        if (actions.search) testCode += this.generateSearchTest();
        if (actions.form) testCode += this.generateFormTest();
        if (actions.navigation) testCode += this.generateNavigationTest();
        
        // Always include verification test
        testCode += this.generateVerificationTest(requirement);

        testCode += `});
`;
        return testCode;
    }

    extractTestName(requirement) {
        const firstLine = requirement.split('\n')[0];
        return firstLine.replace(/[^a-zA-Z0-9\s]/g, '').substring(0, 60).trim() || 'Test Suite';
    }

    parseRequirements(requirement) {
        const lower = requirement.toLowerCase();
        return {
            login: /login|sign\s*in|auth|credentials|password/.test(lower),
            search: /search|find|query|filter|look\s*for/.test(lower),
            form: /form|input|submit|fill|enter|type/.test(lower),
            navigation: /navigate|click|menu|link|button|go\s*to/.test(lower)
        };
    }

    generateLoginTest() {
        return `
  test('should handle login flow', async ({ page }) => {
    await test.step('Locate and fill login form', async () => {
      // Find username/email field using role-based locators (per instructions)
      const usernameField = page.getByRole('textbox', { name: /email|username|user/i })
        .or(page.getByPlaceholder(/email|username/i));
      
      await expect(usernameField).toBeVisible({ timeout: 10000 });
      await usernameField.fill('testuser@example.com');
    });

    await test.step('Fill password field', async () => {
      const passwordField = page.getByPlaceholder(/password/i)
        .or(page.locator('input[type="password"]'));
      
      await expect(passwordField).toBeVisible();
      await passwordField.fill('TestPassword123!');
    });

    await test.step('Submit login form', async () => {
      const submitButton = page.getByRole('button', { name: /sign in|login|submit/i });
      await expect(submitButton).toBeEnabled();
      await submitButton.click();
    });

    await test.step('Verify login result', async () => {
      await expect(page).toHaveURL(/.+/, { timeout: 15000 });
    });
  });

`;
    }

    generateSearchTest() {
        return `
  test('should perform search functionality', async ({ page }) => {
    const searchTerm = 'test search query';
    
    await test.step('Locate search input', async () => {
      // Use getByRole for accessibility (per instructions)
      const searchInput = page.getByRole('searchbox')
        .or(page.getByRole('textbox', { name: /search/i }))
        .or(page.getByPlaceholder(/search/i));
      
      await expect(searchInput).toBeVisible({ timeout: 10000 });
      await searchInput.fill(searchTerm);
    });

    await test.step('Submit search', async () => {
      const searchButton = page.getByRole('button', { name: /search|find|go/i });
      
      if (await searchButton.isVisible()) {
        await searchButton.click();
      } else {
        await page.keyboard.press('Enter');
      }
    });

    await test.step('Verify search results', async () => {
      await page.waitForLoadState('networkidle');
      await expect(page.locator('body')).toContainText(/.+/);
    });
  });

`;
    }

    generateFormTest() {
        return `
  test('should handle form submission', async ({ page }) => {
    await test.step('Fill form fields', async () => {
      // Use getByRole for better accessibility (per instructions)
      const textInputs = page.getByRole('textbox');
      const inputCount = await textInputs.count();
      
      for (let i = 0; i < Math.min(inputCount, 5); i++) {
        const input = textInputs.nth(i);
        if (await input.isVisible() && await input.isEnabled()) {
          await input.fill(\`Test Value \${i + 1}\`);
        }
      }
    });

    await test.step('Handle dropdowns if present', async () => {
      const selects = page.getByRole('combobox');
      if (await selects.count() > 0) {
        const firstSelect = selects.first();
        if (await firstSelect.isVisible()) {
          await firstSelect.selectOption({ index: 1 }).catch(() => {});
        }
      }
    });

    await test.step('Submit form', async () => {
      const submitButton = page.getByRole('button', { name: /submit|save|send/i });
      if (await submitButton.isVisible()) {
        await submitButton.click();
      }
    });
  });

`;
    }

    generateNavigationTest() {
        return `
  test('should navigate through main sections', async ({ page }) => {
    await test.step('Check navigation elements', async () => {
      const nav = page.getByRole('navigation');
      
      if (await nav.count() > 0) {
        await expect(nav.first()).toBeVisible();
        const navLinks = nav.first().getByRole('link');
        console.log(\`Found \${await navLinks.count()} navigation links\`);
      }
    });

    await test.step('Verify interactive elements', async () => {
      const buttons = await page.getByRole('button').count();
      const links = await page.getByRole('link').count();
      console.log(\`Page has \${buttons} buttons and \${links} links\`);
    });
  });

`;
    }

    generateVerificationTest(requirement) {
        return `
  test('should verify page content and structure', async ({ page }) => {
    await test.step('Verify page loaded correctly', async () => {
      // Use web-first assertions (per instructions)
      await expect(page).toHaveTitle(/.+/);
      await expect(page.locator('body')).toBeVisible();
    });

    await test.step('Check main content area', async () => {
      const main = page.getByRole('main');
      
      if (await main.count() > 0) {
        await expect(main.first()).toBeVisible();
      } else {
        const bodyText = await page.locator('body').textContent();
        expect(bodyText?.length).toBeGreaterThan(0);
      }
    });

    await test.step('Verify accessibility landmarks', async () => {
      // Check for semantic HTML (accessibility best practice)
      const hasHeader = await page.getByRole('banner').count() > 0;
      const hasNav = await page.getByRole('navigation').count() > 0;
      const hasMain = await page.getByRole('main').count() > 0;
      const hasFooter = await page.getByRole('contentinfo').count() > 0;
      
      console.log(\`Landmarks - Header: \${hasHeader}, Nav: \${hasNav}, Main: \${hasMain}, Footer: \${hasFooter}\`);
    });

    await test.step('Count interactive elements', async () => {
      const buttons = await page.getByRole('button').count();
      const links = await page.getByRole('link').count();
      const inputs = await page.getByRole('textbox').count();
      
      console.log(\`Interactive elements - Buttons: \${buttons}, Links: \${links}, Inputs: \${inputs}\`);
    });
  });

`;
    }

    /**
     * Generate completion using Anthropic API
     */
    async generateAnthropicCompletion(systemPrompt, userMessage) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': this.anthropicApiKey,
                'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
                model: this.model,
                max_tokens: 4000,
                system: systemPrompt,
                messages: [
                    { role: 'user', content: userMessage }
                ]
            })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Anthropic API error: ${error}`);
        }

        const data = await response.json();
        return {
            content: data.content[0].text,
            usage: data.usage
        };
    }

    /**
     * Stream completion from the LLM
     */
    async streamCompletion(systemPrompt, userMessage, onChunk) {
        try {
            if (this.provider === 'mock') {
                const result = this.generateEnhancedMockCompletion(userMessage);
                onChunk(result.content);
                return result;
            }

            if (this.provider === 'anthropic') {
                const result = await this.generateAnthropicCompletion(systemPrompt, userMessage);
                onChunk(result.content);
                return result;
            }

            const stream = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userMessage }
                ],
                temperature: 0.7,
                max_tokens: 4000,
                stream: true
            });

            let fullContent = '';
            for await (const chunk of stream) {
                const content = chunk.choices[0]?.delta?.content || '';
                fullContent += content;
                onChunk(content);
            }

            return { content: fullContent };
        } catch (error) {
            console.error('LLM Streaming Error:', error);
            throw new Error(`LLM streaming failed: ${error.message}`);
        }
    }
}

module.exports = LLMService;
