import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Page Object Model for: SauceDemo
 * URL: https://www.saucedemo.com/
 * Auto-generated from MCP page snapshot
 */
export class GenericpagePage {
    readonly page: Page;


    constructor(page: Page) {
        this.page = page;
    }

    /**
     * Navigate to this page
     */
    async goto() {
        await this.page.goto('https://www.saucedemo.com/');
    }

    /**
     * Verify the page is loaded by checking the URL
     */
    async expectToBeOnPage() {
        await expect(this.page).toHaveURL(/saucedemo\.com/);
    }

}
