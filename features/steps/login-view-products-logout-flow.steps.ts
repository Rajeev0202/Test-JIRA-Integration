import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { SaucedemoPage } from '../../pages/saucedemo-page';

const { Given, When, Then } = createBdd();
let saucedemoPage: SaucedemoPage;

// Background & Navigation

Given('I am on the SauceDemo login page', async ({ page }) => {
  saucedemoPage = new SaucedemoPage(page);
  await saucedemoPage.goto();
});

// Login Steps

When('I enter username {string}', async ({ page }, username: string) => {
  await page.getByPlaceholder('Username').fill(username);
});

When('I enter password {string}', async ({ page }, password: string) => {
  await page.getByPlaceholder('Password').fill(password);
});

When('I click the login button', async ({ page }) => {
  await page.getByRole('button', { name: 'Login' }).click();
});

When('I leave the username field empty', async ({ page }) => {
  await page.getByPlaceholder('Username').clear();
});

When('I leave the password field empty', async ({ page }) => {
  await page.getByPlaceholder('Password').clear();
});

When('I log in with username {string} and password {string}', async ({ page }, username: string, password: string) => {
  await page.getByPlaceholder('Username').fill(username);
  await page.getByPlaceholder('Password').fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page).toHaveURL(/inventory/);
});

When('I navigate directly to the inventory page', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/inventory.html');
});

// Assertion Steps - Authentication

Then('I should be redirected to the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory\.html/);
});

Then('the app logo should display {string}', async ({ page }, text: string) => {
  await expect(page.getByText(text)).toBeVisible();
});

Then('the inventory list should be visible', async ({ page }) => {
  await expect(page.locator('[data-test="inventory-list"]')).toBeVisible();
});

Then('I should remain on the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('I should be redirected to the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('I should see the error message {string}', async ({ page }, message: string) => {
  await expect(page.locator('[data-test="error"]')).toContainText(message);
});

Then('the page URL should contain {string}', async ({ page }, fragment: string) => {
  await expect(page).toHaveURL(new RegExp(fragment.replace(/\//g, '\\/')));
});

// Error Dismiss

When('I click the error message close button', async ({ page }) => {
  await page.locator('[data-test="error-button"]').click();
});

Then('the error message should no longer be visible', async ({ page }) => {
  await expect(page.locator('[data-test="error"]')).not.toBeVisible();
});

// Inventory Steps

Then('the page header should display {string}', async ({ page }, title: string) => {
  await expect(page.locator('[data-test="title"]')).toHaveText(title);
});

Then('the inventory should display exactly {int} product items', async ({ page }, count: number) => {
  await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(count);
});

Then('each product item should have an {string} button', async ({ page }, _buttonName: string) => {
  const items = page.locator('[data-test="inventory-item"]');
  const count = await items.count();
  for (let i = 0; i < count; i++) {
    await expect(items.nth(i).getByRole('button', { name: /Add to cart/ })).toBeVisible();
  }
});

Then('the product {string} should be visible with price {string}', async ({ page }, productName: string, price: string) => {
  const item = page.locator('[data-test="inventory-item"]').filter({ hasText: productName });
  await expect(item).toBeVisible();
  await expect(item.locator('[data-test="inventory-item-price"]')).toHaveText(price);
});

// Sorting Steps

When('I select {string} from the sort dropdown', async ({ page }, sortOption: string) => {
  await page.locator('[data-test="product-sort-container"]').selectOption({ label: sortOption });
});

Then('the first product price should be {string}', async ({ page }, price: string) => {
  await expect(page.locator('[data-test="inventory-item-price"]').first()).toHaveText(price);
});

Then('the last product price should be {string}', async ({ page }, price: string) => {
  await expect(page.locator('[data-test="inventory-item-price"]').last()).toHaveText(price);
});

Then('the first product name should be {string}', async ({ page }, name: string) => {
  await expect(page.locator('[data-test="inventory-item-name"]').first()).toHaveText(name);
});

Then('the last product name should be {string}', async ({ page }, name: string) => {
  await expect(page.locator('[data-test="inventory-item-name"]').last()).toHaveText(name);
});

// Product Detail Navigation

When('I click on the product name {string}', async ({ page }, productName: string) => {
  await page.getByText(productName, { exact: true }).click();
});

When('I click on the product image for {string}', async ({ page }, productName: string) => {
  const item = page.locator('[data-test="inventory-item"]').filter({ hasText: productName });
  await item.locator('img.inventory_item_img').click();
});

Then('I should be on the product detail page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory-item\.html/);
});

Then('the product detail should display the name {string}', async ({ page }, name: string) => {
  await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText(name);
});

Then('the product detail should display the price {string}', async ({ page }, price: string) => {
  await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText(price);
});

Then('a {string} button should be visible', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
});

Then('an {string} button should be visible on the detail page', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
});

When('I click the {string} button', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click();
});

// Cart Steps

When('I click the {string} button for {string}', async ({ page }, buttonText: string, productName: string) => {
  const item = page.locator('[data-test="inventory-item"]').filter({ hasText: productName });
  await item.getByRole('button', { name: buttonText }).click();
});

Then('the button for {string} should display {string}', async ({ page }, productName: string, buttonText: string) => {
  const item = page.locator('[data-test="inventory-item"]').filter({ hasText: productName });
  await expect(item.getByRole('button', { name: buttonText })).toBeVisible();
});

Then('the shopping cart badge should display {string}', async ({ page }, count: string) => {
  await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText(count);
});

Then('the shopping cart badge should not be visible', async ({ page }) => {
  await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
});

// Hamburger Menu & Logout Steps

When('I open the hamburger menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Open Menu' }).click();
});

When('I click the {string} link in the sidebar', async ({ page }, linkName: string) => {
  await page.locator(`[data-test="${linkName.toLowerCase()}-sidebar-link"]`).click();
});

Then('the username field should be empty', async ({ page }) => {
  await expect(page.getByPlaceholder('Username')).toHaveValue('');
});

Then('the password field should be empty', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toHaveValue('');
});

Then('the login button should be visible', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
});

When('I click the browser back button', async ({ page }) => {
  await page.goBack();
});

Then('the sidebar should display the link {string}', async ({ page }, linkText: string) => {
  await expect(page.getByRole('link', { name: linkText })).toBeVisible();
});

Then('a close menu button should be visible', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Close Menu' })).toBeVisible();
});

When('I click the close menu button', async ({ page }) => {
  await page.getByRole('button', { name: 'Close Menu' }).click();
});

Then('the sidebar should be hidden', async ({ page }) => {
  await expect(page.locator('.bm-menu-wrap')).toHaveAttribute('aria-hidden', 'true');
});

Then('I should be on the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory\.html/);
});