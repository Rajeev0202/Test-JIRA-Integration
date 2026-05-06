import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { GenericpagePage } from '../../pages/genericpage-page';

const { Given, When, Then } = createBdd();
let genericpagePage: GenericpagePage;

// Helper function to convert product name to data-test attribute slug
function toProductSlug(productName: string): string {
  return productName.toLowerCase().replace(/\s+/g, '-');
}

// ============================================
// GIVEN STEPS
// ============================================

Given('I am on the SauceDemo login page', async ({ page }) => {
  genericpagePage = new GenericpagePage(page);
  await page.goto('https://www.saucedemo.com/');
});

Given('I am logged in as {string} on the inventory page', async ({ page }, username: string) => {
  genericpagePage = new GenericpagePage(page);
  await page.goto('https://www.saucedemo.com/');
  await page.getByPlaceholder('Username').fill(username);
  await page.getByPlaceholder('Password').fill('secret_sauce');
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page).toHaveURL(/inventory/);
});

Given('the shopping cart is empty', async ({ page }) => {
  await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
});

Given('I have added {string} to the cart', async ({ page }, productName: string) => {
  const slug = toProductSlug(productName);
  await page.locator(`[data-test="add-to-cart-${slug}"]`).click();
  await expect(page.locator(`[data-test="remove-${slug}"]`)).toBeVisible();
});

// ============================================
// WHEN STEPS
// ============================================

When('I enter username {string}', async ({ page }, username: string) => {
  await page.getByPlaceholder('Username').fill(username);
});

When('I enter password {string}', async ({ page }, password: string) => {
  await page.getByPlaceholder('Password').fill(password);
});

When('I click the Login button', async ({ page }) => {
  await page.getByRole('button', { name: 'Login' }).click();
});

When('I click the error message close button', async ({ page }) => {
  await page.locator('[data-test="error-button"]').click();
});

When('I click the {string} button for {string}', async ({ page }, action: string, productName: string) => {
  const slug = toProductSlug(productName);
  if (action === 'Add to cart') {
    await page.locator(`[data-test="add-to-cart-${slug}"]`).click();
  } else if (action === 'Remove') {
    await page.locator(`[data-test="remove-${slug}"]`).click();
  }
});

When('I click the {string} button for each product on the inventory page', async ({ page }, _action: string) => {
  const addButtons = page.locator('[data-test^="add-to-cart-"]');
  const count = await addButtons.count();
  for (let i = 0; i < count; i++) {
    await addButtons.nth(0).click();
  }
});

When('I click the shopping cart icon', async ({ page }) => {
  await page.locator('.shopping_cart_link').click();
});

When('I click on the product name {string} to view details', async ({ page }, productName: string) => {
  await page.locator('[data-test="inventory-item-name"]', { hasText: productName }).click();
});

When('I click the {string} button on the product detail page', async ({ page }, action: string) => {
  if (action === 'Add to cart') {
    await page.locator('[data-test^="add-to-cart"]').click();
  } else if (action === 'Remove') {
    await page.locator('[data-test^="remove"]').click();
  }
});

When('I click the back to products button', async ({ page }) => {
  await page.locator('[data-test="back-to-products"]').click();
});

When('I click the {string} button for {string} on the cart page', async ({ page }, _action: string, productName: string) => {
  const slug = toProductSlug(productName);
  await page.locator(`[data-test="remove-${slug}"]`).click();
});

When('I click the {string} button', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click();
});

When('I click the "Continue Shopping" button', async ({ page }) => {
  await page.locator('[data-test="continue-shopping"]').click();
});

// ============================================
// THEN STEPS
// ============================================

Then('I should be redirected to the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory\.html/);
});

Then('the page should display the {string} heading', async ({ page }, heading: string) => {
  await expect(page.getByText(heading, { exact: true })).toBeVisible();
});

Then('I should remain on the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('an error message should be displayed containing {string}', async ({ page }, errorMessage: string) => {
  await expect(page.locator('[data-test="error"]')).toContainText(errorMessage);
});

Then('I should not be redirected to the inventory page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('the page should show {string}', async ({ page }, expectedElement: string) => {
  if (expectedElement === 'Products heading') {
    await expect(page).toHaveURL(/inventory/);
    await expect(page.getByText('Products', { exact: true })).toBeVisible();
  } else if (expectedElement.startsWith('Epic sadface:')) {
    await expect(page.locator('[data-test="error"]')).toContainText(expectedElement);
  }
});

Then('the error message should no longer be visible', async ({ page }) => {
  await expect(page.locator('[data-test="error"]')).not.toBeVisible();
});

Then('the button for {string} should show {string}', async ({ page }, productName: string, buttonText: string) => {
  const slug = toProductSlug(productName);
  if (buttonText === 'Remove') {
    await expect(page.locator(`[data-test="remove-${slug}"]`)).toBeVisible();
  } else if (buttonText === 'Add to cart') {
    await expect(page.locator(`[data-test="add-to-cart-${slug}"]`)).toBeVisible();
  }
});

Then('the shopping cart badge should display {string}', async ({ page }, count: string) => {
  await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText(count);
});

Then('the shopping cart badge should not be visible', async ({ page }) => {
  await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
});

Then('all product buttons should show {string}', async ({ page }, _buttonText: string) => {
  const removeButtons = page.locator('[data-test^="remove-"]');
  await expect(removeButtons).toHaveCount(6);
});

Then('I should be on the cart page', async ({ page }) => {
  await expect(page).toHaveURL(/cart\.html/);
});

Then('the cart should display {string} as a cart item', async ({ page }, productName: string) => {
  await expect(page.locator('[data-test="inventory-item-name"]').filter({ hasText: productName })).toBeVisible();
});

Then('the cart item quantity should display {string}', async ({ page }, quantity: string) => {
  await expect(page.locator('[data-test="item-quantity"]')).toHaveText(quantity);
});

Then('the cart item price should display {string}', async ({ page }, price: string) => {
  await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText(price);
});

Then('I should be on the product detail page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory-item\.html/);
});

Then('the product name should display {string}', async ({ page }, productName: string) => {
  await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText(productName);
});

Then('the product price should display {string}', async ({ page }, price: string) => {
  await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText(price);
});

Then('the detail page button should show {string}', async ({ page }, buttonText: string) => {
  if (buttonText === 'Remove') {
    await expect(page.locator('[data-test^="remove"]')).toBeVisible();
  } else if (buttonText === 'Add to cart') {
    await expect(page.locator('[data-test^="add-to-cart"]')).toBeVisible();
  }
});

Then('{string} should no longer be listed as a cart item', async ({ page }, productName: string) => {
  await expect(page.locator('[data-test="inventory-item-name"]').filter({ hasText: productName })).not.toBeVisible();
});

Then('the cart should display no items', async ({ page }) => {
  await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(0);
});

Then('the cart should have {int} item(s) listed', async ({ page }, count: number) => {
  await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(count);
});