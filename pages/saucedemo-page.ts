import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Page Object Model for: Unknown
 * URL: HTTPS://SAUCEDEMO.COM
 * Auto-generated from MCP page snapshot
 */
export class SaucedemoPage {
    readonly page: Page;


    constructor(page: Page) {
        this.page = page;
    }

    /**
     * Navigate to this page
     */
    async goto() {
        await this.page.goto('HTTPS://SAUCEDEMO.COM');
    }

    /**
     * Verify the page is loaded by checking the URL
     */
    async expectToBeOnPage() {
        await expect(this.page).toHaveURL('HTTPS://SAUCEDEMO.COM');
    }

}
