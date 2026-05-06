import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Page Object Model for: SauceDemo Inventory (Products) Page
 * URL: https://www.saucedemo.com/inventory.html
 * Auto-generated from MCP page snapshot
 */
export class InventoryPage {
    readonly page: Page;

    // --- Locators ---
    readonly title: Locator;
    readonly inventoryItems: Locator;
    readonly cartLink: Locator;
    readonly cartBadge: Locator;
    readonly menuButton: Locator;
    readonly logoutLink: Locator;
    readonly sortDropdown: Locator;
    readonly addToCartButtons: Locator;
    readonly removeButtons: Locator;

    constructor(page: Page) {
        this.page = page;
        this.title = page.getByText('Products');
        this.inventoryItems = page.locator('.inventory_item');
        this.cartLink = page.locator('.shopping_cart_link');
        this.cartBadge = page.locator('.shopping_cart_badge');
        this.menuButton = page.getByRole('button', { name: 'Open Menu' });
        this.logoutLink = page.getByRole('link', { name: 'Logout' });
        this.sortDropdown = page.locator('[data-test="product-sort-container"]');
        this.addToCartButtons = page.getByRole('button', { name: 'Add to cart' });
        this.removeButtons = page.getByRole('button', { name: 'Remove' });
    }

    /**
     * Navigate to the inventory page
     */
    async goto() {
        await this.page.goto('https://www.saucedemo.com/inventory.html');
    }

    /**
     * Add the first available product to cart
     */
    async addFirstProductToCart() {
        await this.addToCartButtons.first().click();
    }

    /**
     * Add multiple products to cart
     */
    async addProductsToCart(count: number) {
        const initialCount = await this.addToCartButtons.count();
        const toAdd = Math.min(count, initialCount);
        for (let i = 0; i < toAdd; i++) {
            await this.addToCartButtons.first().click();
        }
    }

    /**
     * Remove the first product from cart
     */
    async removeFirstProduct() {
        await this.removeButtons.first().click();
    }

    /**
     * Remove all products from cart
     */
    async removeAllProducts() {
        while (await this.removeButtons.count() > 0) {
            await this.removeButtons.first().click();
        }
    }

    /**
     * Click the cart link to go to the cart page
     */
    async clickCart() {
        await this.cartLink.click();
    }

    /**
     * Open the sidebar menu
     */
    async openMenu() {
        await this.menuButton.click();
    }

    /**
     * Logout (opens menu first, then clicks logout)
     */
    async logout() {
        await this.openMenu();
        await this.logoutLink.click();
    }

    /**
     * Sort products by the given option value
     */
    async sortBy(option: 'az' | 'za' | 'lohi' | 'hilo') {
        await this.sortDropdown.selectOption(option);
    }

    /**
     * Get the number of items displayed on the page
     */
    async getProductCount(): Promise<number> {
        return this.inventoryItems.count();
    }

    /**
     * Verify user is on the inventory page
     */
    async expectToBeOnPage() {
        await expect(this.page).toHaveURL(/inventory/);
    }

    /**
     * Verify the products title heading is visible
     */
    async expectTitleVisible() {
        await expect(this.title).toBeVisible();
    }

    /**
     * Verify the cart badge shows the expected count
     */
    async expectCartBadge(count: string) {
        await expect(this.cartBadge).toHaveText(count);
    }

    /**
     * Verify the cart badge is not visible (cart is empty)
     */
    async expectCartEmpty() {
        await expect(this.cartBadge).not.toBeVisible();
    }

    /**
     * Verify the expected number of products are displayed
     */
    async expectProductCount(count: number) {
        await expect(this.inventoryItems).toHaveCount(count);
    }
}
