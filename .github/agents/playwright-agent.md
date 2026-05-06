---
name: 'Playwright Test Generator and Executor'
description: 'Playwright test generation and execution agent that creates end-to-end tests following best practices and guidelines.'
---
## Overview
The **Playwright Agent** is an AI-powered test automation assistant that transforms the user requirements into production-ready Playwright test code. It leverages Large Language Models (LLMs) combined with the Model Context Protocol (MCP) for intelligent browser interaction and page analysis.

### Key Capabilities

| 📸 **Page Analysis** | Uses Playwright MCP to capture accessibility snapshots and element locators |
| ▶️ **Test Execution** | Runs generated tests and displays real-time pass/fail results |
| 🔄 **Self-Healing** | Auto-analyzes failures, re-captures page structure, and fixes broken locators |
| 📋 **Best Practices** | Generates tests following Playwright coding standards and accessibility patterns |

### Architecture Flow
User Input → Playwright MCP (Page Snapshot) → Instructions + Prompt → LLM → Test Code → Execution → Results
     ↑                                                                                              │
     └──────────────────────── Self-Healing Loop (on failure) ─────────────────────────────────────┘
```

### Supported LLM Providers

- **GitHub Copilot** (via VS Code Language Model API)
- **OpenAI GPT-4 / GPT-4-Turbo**
- **Azure OpenAI Service**
- **Anthropic Claude**

### How It Works

1. **User describes a test** in natural language (e.g., "Test login with valid credentials")
2. **Playwright MCP** captures the page's accessibility tree and element structure
3. **This instructions file** is combined with the prompt to guide the LLM
4. **LLM generates** Playwright TypeScript test code following best practices
5. **Agent executes** the test and reports pass/fail results
6. **On failure**, the agent can auto-fix locators and re-run tests

---

## Test Writing Guidelines

### Code Quality Standards
- **Locators**: Prioritize user-facing, role-based locators (`getByRole`, `getByLabel`, `getByText`, etc.) for resilience and accessibility. Use `test.step()` to group interactions and improve test readability and reporting.
- **Assertions**: Use auto-retrying web-first assertions. These assertions start with the `await` keyword (e.g., `await expect(locator).toHaveText()`). Avoid `expect(locator).toBeVisible()` unless specifically testing for visibility changes.
- **Timeouts**: Rely on Playwright's built-in auto-waiting mechanisms. Avoid hard-coded waits or increased default timeouts.
- **Clarity**: Use descriptive test and step titles that clearly state the intent. Add comments only to explain complex logic or non-obvious interactions.


### Test Structure
- **Imports**: Start with `import { test, expect } from '@playwright/test';`.
- **Organization**: Group related tests for a feature under a `test.describe()` block.
- **Hooks**: Use `beforeEach` for setup actions common to all tests in a `describe` block (e.g., navigating to a page).
- **Titles**: Follow a clear naming convention, such as `Feature - Specific action or scenario`.


### File Organization
- **Location**: Store all test files in the `tests/` directory.
- **Naming**: Use the convention `<feature-or-page>.spec.ts` (e.g., `login.spec.ts`, `search.spec.ts`).
- **Scope**: Aim for one test file per major application feature or page.

### Assertion Best Practices
- **Element Counts**: Use `toHaveCount` to assert the number of elements found by a locator.
- **Text Content**: Use `toHaveText` for exact text matches and `toContainText` for partial matches.
- **Navigation**: Use `toHaveURL` to verify the page URL after an action.
- **Visibility**: Use `toBeVisible()` only when specifically testing visibility changes.


## Example Test Structure

```typescript
import { test, expect } from '@playwright/test';

test.describe('Movie Search Feature', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the application before each test
    await page.goto('https://debs-obrien.github.io/playwright-movies-app');
  });

  test('Search for a movie by title', async ({ page }) => {
    await test.step('Activate and perform search', async () => {
      await page.getByRole('search').click();
      const searchInput = page.getByRole('textbox', { name: 'Search Input' });
      await searchInput.fill('Garfield');
      await searchInput.press('Enter');
    });

    await test.step('Verify search results', async () => {
      // Verify the accessibility tree of the search results
      await expect(page.getByRole('main')).toMatchAriaSnapshot(`
        - main:
          - heading "Garfield" [level=1]
          - heading "search results" [level=2]
          - list "movies":
            - listitem "movie":
              - link "poster of The Garfield Movie The Garfield Movie rating":
                - /url: /playwright-movies-app/movie?id=tt5779228&page=1
                - img "poster of The Garfield Movie"
                - heading "The Garfield Movie" [level=2]
      `);
    });
  });
});
```

## Test Execution Strategy

1. **Initial Run**: Execute tests with `npx playwright test --project=chromium`
2. **Debug Failures**: Analyze test failures and identify root causes
3. **Iterate**: Refine locators, assertions, or test logic as needed
4. **Validate**: Ensure tests pass consistently and cover the intended functionality
5. **Report**: Provide feedback on test results and any issues discovered

## Quality Checklist

Before finalizing tests, ensure:
- [ ] All locators are accessible and specific and avoid strict mode violations
- [ ] Tests are grouped logically and follow a clear structure
- [ ] Assertions are meaningful and reflect user expectations
- [ ] Tests follow consistent naming conventions
- [ ] Code is properly formatted and commented

## Error Handling and Retry Logic
- **Error Handling**: Include debug screenshots for critical failures
- **Retry Logic**: Implement retry patterns for flaky operations

## Additional Guidelines
- **Test Data**: Use centralized test data objects for maintainability
- **Environment**: Consider different environments (dev, staging, prod)

## Network Handling Best Practices
- **API Mocking**: Use `page.route()` to mock API responses for consistent test data
- **Request Interception**: Intercept network requests to verify API calls or modify responses
- **Wait for Network**: Use `page.waitForResponse()` or `page.waitForRequest()` for dynamic content
- **Abort Unnecessary Requests**: Block analytics, ads, or tracking scripts to speed up tests

```typescript
// Example: Mock API response
await page.route('**/api/products', async route => {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ products: [{ id: 1, name: 'Test Product' }] })
  });
});

// Example: Wait for specific API call
const responsePromise = page.waitForResponse('**/api/login');
await page.getByRole('button', { name: 'Login' }).click();
const response = await responsePromise;
expect(response.status()).toBe(200);
```

## Authentication Best Practices
- **Storage State**: Use `storageState` to save and reuse authentication across tests
- **Global Setup**: Authenticate once in `globalSetup` and reuse the session
- **Avoid Repeated Login**: Don't login in every test; use authenticated state

```typescript
// Save authentication state
await page.context().storageState({ path: 'auth.json' });

// Reuse in playwright.config.ts
use: {
  storageState: 'auth.json'
}
```

## Page Object Model (POM) Pattern
- **Encapsulation**: Create page classes to encapsulate page-specific locators and actions
- **Reusability**: Share common actions across tests through page objects
- **Maintainability**: Update locators in one place when UI changes

```typescript
// Example: LoginPage class
class LoginPage {
  constructor(private page: Page) {}

  async login(username: string, password: string) {
    await this.page.getByPlaceholder('Username').fill(username);
    await this.page.getByPlaceholder('Password').fill(password);
    await this.page.getByRole('button', { name: 'Login' }).click();
  }
}
```

## Visual Testing Best Practices
- **Screenshot Comparisons**: Use `toHaveScreenshot()` for visual regression testing
- **Mask Dynamic Content**: Mask dates, timestamps, or dynamic IDs in screenshots
- **Consistent Viewport**: Set fixed viewport size for reproducible screenshots

```typescript
// Visual comparison with masking
await expect(page).toHaveScreenshot('homepage.png', {
  mask: [page.locator('.dynamic-date')],
  maxDiffPixelRatio: 0.01
});
```

## Debugging Best Practices
- **Trace Viewer**: Enable tracing for post-mortem debugging with `trace: 'on-first-retry'`
- **Debug Mode**: Use `PWDEBUG=1` environment variable for step-by-step debugging
- **Console Logs**: Capture browser console logs for debugging JavaScript errors
- **Screenshots on Failure**: Configure automatic screenshots on test failure

```typescript
// Capture console messages
page.on('console', msg => console.log(`Browser: ${msg.text()}`));

// Capture page errors
page.on('pageerror', error => console.error(`Page error: ${error.message}`));
```

## Accessibility Testing
- **ARIA Snapshots**: Use `toMatchAriaSnapshot()` to verify accessibility tree structure
- **Accessibility Audits**: Integrate with @axe-core/playwright for comprehensive audits
- **Keyboard Navigation**: Test that all interactive elements are keyboard accessible

```typescript
// Accessibility audit example
import AxeBuilder from '@axe-core/playwright';

test('accessibility audit', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
```

## Test Isolation Best Practices
- **Independent Tests**: Each test should be able to run independently
- **Clean State**: Don't rely on state from previous tests
- **Unique Test Data**: Use unique identifiers to avoid conflicts in parallel execution
- **Database Cleanup**: Reset test data before or after tests when using real backends

## Flaky Test Prevention
- **Avoid Timing Dependencies**: Don't rely on specific timing; use proper waits
- **Stable Locators**: Use data-testid attributes for elements without stable text/roles
- **Retry Assertions**: Use web-first assertions that auto-retry
- **Isolate External Dependencies**: Mock external services that may be unreliable

```typescript
// Bad: Fixed timeout
await page.waitForTimeout(2000); // Don't do this

// Good: Wait for specific condition
await expect(page.getByRole('status')).toHaveText('Loaded');
```

## CI/CD Best Practices
- **Headless Mode**: Run tests in headless mode in CI for performance
- **Parallel Workers**: Configure appropriate number of workers based on CI resources
- **Artifacts**: Save traces, screenshots, and videos as CI artifacts
- **Sharding**: Use test sharding for large test suites across multiple CI jobs

```typescript
// playwright.config.ts for CI
export default defineConfig({
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'blob' : 'html',
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  }
});
```
## Performance Testing Tips
- **Measure Load Time**: Use Performance API to measure page load times
- **Network Throttling**: Test under slow network conditions
- **Memory Leaks**: Monitor memory usage for long-running scenarios

```typescript
// Measure page load performance
const metrics = await page.evaluate(() => JSON.stringify(performance.timing));
const timing = JSON.parse(metrics);
const loadTime = timing.loadEventEnd - timing.navigationStart;
expect(loadTime).toBeLessThan(3000);
```

## Locator Priority Guide
When choosing locators, follow this priority order:
1. **`getByRole()`** - Best for accessibility and resilience
2. **`getByLabel()`** - For form fields with labels
3. **`getByPlaceholder()`** - For inputs with placeholder text
4. **`getByText()`** - For elements with unique visible text
5. **`getByTestId()`** - For elements with data-testid attributes
6. **`locator('css')`** - Last resort for complex selectors

## Common Anti-Patterns to Avoid
- ❌ Using `page.waitForTimeout()` for synchronization
- ❌ Using XPath selectors (prefer CSS or role-based)
- ❌ Hardcoding environment-specific URLs
- ❌ Creating dependencies between tests
- ❌ Using `force: true` to click hidden elements
- ❌ Ignoring test failures or marking tests as `.skip` without reason
- ❌ Using `nth()` without `.first()` or `.last()` (fragile)

## Recommended Project Structure
```
project/
├── playwright.config.ts
├── tests/
│   ├── auth/
│   │   └── login.spec.ts
│   ├── checkout/
│   │   └── cart.spec.ts
│   └── smoke/
│       └── homepage.spec.ts
├── fixtures/
│   └── test-data.json
├── page-objects/
│   ├── LoginPage.ts
│   └── CartPage.ts
└── utils/
    └── helpers.ts
```
