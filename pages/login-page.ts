import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Page Object Model for: Unknown
 * URL: https://opensource-demo.orangehrmlive.com/web/index.php/auth/login
 * Auto-generated from MCP page snapshot
 */
export class LoginPage {
    readonly page: Page;


    constructor(page: Page) {
        this.page = page;
    }

    /**
     * Navigate to this page
     */
    async goto() {
        await this.page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/auth/login');
    }

    /**
     * Verify the page is loaded by checking the URL
     */
    async expectToBeOnPage() {
        await expect(this.page).toHaveURL(//web/index\.php/auth/login/);
    }

}
