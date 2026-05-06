import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Page Object Model for: SauceDemo Cart Page
 * URL: https://www.saucedemo.com/cart.html
 * Auto-generated from MCP page snapshot
 */
export class CartPage {
    readonly page: Page;

    // --- Locators ---
    readonly title: Locator;
    readonly cartItems: Locator;
    readonly checkoutButton: Locator;
    readonly continueShoppingButton: Locator;
    readonly removeButtons: Locator;

    constructor(page: Page) {
        this.page = page;
        this.title = page.getByText('Your Cart');
        this.cartItems = page.locator('.cart_item');
        this.checkoutButton = page.getByRole('button', { name: 'Checkout' });
        this.continueShoppingButton = page.getByRole('button', { name: 'Continue Shopping' });
        this.removeButtons = page.getByRole('button', { name: 'Remove' });
    }

    /**
     * Navigate to the cart page
     */
    async goto() {
        await this.page.goto('https://www.saucedemo.com/cart.html');
    }

    /**
     * Click the Checkout button
     */
    async clickCheckout() {
        await this.checkoutButton.click();
    }

    /**
     * Click Continue Shopping to go back to inventory
     */
    async clickContinueShopping() {
        await this.continueShoppingButton.click();
    }

    /**
     * Remove the first item from the cart
     */
    async removeFirstItem() {
        await this.removeButtons.first().click();
    }

    /**
     * Remove all items from the cart
     */
    async removeAllItems() {
        while (await this.removeButtons.count() > 0) {
            await this.removeButtons.first().click();
        }
    }

    /**
     * Get the number of items in the cart
     */
    async getItemCount(): Promise<number> {
        return this.cartItems.count();
    }

    /**
     * Verify user is on the cart page
     */
    async expectToBeOnPage() {
        await expect(this.page).toHaveURL(/cart/);
    }

    /**
     * Verify the cart title is visible
     */
    async expectTitleVisible() {
        await expect(this.title).toBeVisible();
    }

    /**
     * Verify the expected number of items in the cart
     */
    async expectItemCount(count: number) {
        await expect(this.cartItems).toHaveCount(count);
    }
}
