import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const testDir = defineBddConfig({
    features: './features/*.feature',
    steps: './features/steps/*.steps.ts',
});

export default defineConfig({
    testDir,
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: 1,
    reporter: [
        ['list'],
        ['html', { open: 'never', outputFolder: 'Playwright Test Report/bdd-latest' }],
    ],
    timeout: 60000,
    expect: {
        timeout: 10000,
    },
    use: {
        headless: !!process.env.CI,
        viewport: { width: 1280, height: 720 },
        screenshot: 'only-on-failure',
        trace: 'on-first-retry',
        navigationTimeout: 45000,
        actionTimeout: 15000,
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
});
