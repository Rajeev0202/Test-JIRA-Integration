import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './Playwright_Automation_Scripts',
  outputDir: './Execution_Test_Results/playwright-artifacts',
  /* Skip global teardown in CI — auto-opening a browser report doesn't work in headless CI */
  ...(!isCI && { globalTeardown: './global-teardown.ts' }),
  fullyParallel: isCI, // Parallel in CI for speed; sequential locally to avoid network timeouts
  forbidOnly: isCI,
  retries: isCI ? 2 : 0, // Retry flaky tests in CI; no retries locally
  workers: isCI ? 2 : 1, // More workers in CI; single worker locally
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'Playwright Test Report/latest' }],
    ...(!isCI ? [['./reporters/html-link-reporter.ts'] as const] : []),
    ...(isCI  ? [['junit', { outputFile: 'Execution_Test_Results/junit-results.xml' }] as [string, object]] : []),
  ],
  timeout: isCI ? 90000 : 60000, // Extra time in CI (slower runners)
  expect: {
    timeout: isCI ? 15000 : 10000,
  },
  use: {
    baseURL: 'http://localhost:3000',
    trace: isCI ? 'on-first-retry' : 'on-first-retry',
    headless: isCI ? true : false, // Headless in CI, headed locally
    viewport: { width: 1280, height: 720 },
    screenshot: 'only-on-failure',
    navigationTimeout: isCI ? 60000 : 45000,
    actionTimeout: isCI ? 20000 : 15000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    /* Uncomment to run in Firefox and WebKit in CI
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    */
  ],
});
