import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/swag-labs-page';

const { Given, When, Then } = createBdd();
let loginPage: LoginPage;

// ============================================
// Given Steps
// ============================================

Given('I am on the SauceDemo login page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
});

Given('the login form is visible with Username and Password fields', async ({ page }) => {
  await loginPage.expectUsernameInputVisible();
  await loginPage.expectPasswordInputVisible();
  await loginPage.expectToBeOnPage();
});

// ============================================
// When Steps - Login
// ============================================

When('I enter username {string}', async ({ page }, username: string) => {
  await loginPage.fillUsername(username);
});

When('I enter password {string}', async ({ page }, password: string) => {
  await loginPage.fillPassword(password);
});

When('I click the login button', async ({ page }) => {
  await loginPage.clickLogin();
});

When('I leave the username field empty', async ({ page }) => {
  await loginPage.fillUsername('');
});

When('I leave the password field empty', async ({ page }) => {
  await loginPage.fillPassword('');
});

When('I log in as {string} with password {string}', async ({ page }, username: string, password: string) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(username, password);
});

When('I click the error message close button', async ({ page }) => {
  await page.locator('.error-button').click();
});

When('I navigate directly to {string}', async ({ page }, url: string) => {
  await page.goto(url);
});

// ============================================
// When Steps - Inventory
// ============================================

When('I select {string} from the product sort dropdown', async ({ page }, sortOption: string) => {
  await page.locator('[data-test="product-sort-container"]').selectOption({ label: sortOption });
});

When('I click on the product name {string}', async ({ page }, productName: string) => {
  await page.locator('.inventory_item_name').filter({ hasText: productName }).click();
});

// ============================================
// When Steps - Cart
// ============================================

When('I click the add to cart button for {string}', async ({ page }, productName: string) => {
  const slug = productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  await page.locator(`[data-test="add-to-cart-${slug}"]`).click();
});

When('I click the remove button for {string}', async ({ page }, productName: string) => {
  const slug = productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  await page.locator(`[data-test="remove-${slug}"]`).click();
});

When('I click the remove button for {string} on the cart page', async ({ page }, productName: string) => {
  const slug = productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  await page.locator(`[data-test="remove-${slug}"]`).click();
});

When('I click the add to cart button for each of the 6 products', async ({ page }) => {
  const addButtons = page.getByRole('button', { name: 'Add to cart' });
  const count = await addButtons.count();
  for (let i = 0; i < count; i++) {
    await page.getByRole('button', { name: 'Add to cart' }).first().click();
  }
});

When('I click the shopping cart icon', async ({ page }) => {
  await page.locator('.shopping_cart_link').click();
});

When('I click the add to cart button on the product detail page', async ({ page }) => {
  await page.getByRole('button', { name: 'Add to cart' }).click();
});

When('I click the back to products button', async ({ page }) => {
  await page.getByRole('button', { name: 'Back to products' }).click();
});

When('I click the continue shopping button', async ({ page }) => {
  await page.getByRole('button', { name: 'Continue Shopping' }).click();
});

// ============================================
// When Steps - Sidebar / Logout
// ============================================

When('I click the hamburger menu button', async ({ page }) => {
  await page.getByRole('button', { name: 'Open Menu' }).click();
});

When('I click the logout link', async ({ page }) => {
  await page.getByRole('link', { name: 'Logout' }).click();
});

When('I click the close menu button', async ({ page }) => {
  await page.getByRole('button', { name: 'Close Menu' }).click();
});

When('I click the reset app state link', async ({ page }) => {
  await page.getByRole('link', { name: 'Reset App State' }).click();
});

// ============================================
// Then Steps - Login
// ============================================

Then('I should be redirected to the inventory page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/inventory.html');
});

Then('the page title should display {string}', async ({ page }, title: string) => {
  await expect(page).toHaveTitle(title);
});

Then('the products list should be visible', async ({ page }) => {
  await expect(page.locator('.inventory_list')).toBeVisible();
});

Then('I should remain on the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('an error message should be displayed containing {string}', async ({ page }, errorText: string) => {
  loginPage = loginPage || new LoginPage(page);
  await loginPage.expectErrorMessage(errorText);
});

Then('the error message should no longer be visible', async ({ page }) => {
  await expect(page.locator('[data-test="error"]')).not.toBeVisible();
});

Then('the URL should be {string}', async ({ page }, url: string) => {
  await expect(page).toHaveURL(url);
});

Then('the URL should contain {string}', async ({ page }, urlPart: string) => {
  await expect(page).toHaveURL(new RegExp(urlPart.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

Then('I should be redirected to the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
  await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
});

Then('the login button should be visible', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
});

Then('the username field should be empty', async ({ page }) => {
  await expect(page.getByPlaceholder('Username')).toHaveValue('');
});

Then('the password field should be empty', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toHaveValue('');
});

// ============================================
// Then Steps - Inventory
// ============================================

Then('the page header should display {string}', async ({ page }, headerText: string) => {
  await expect(page.locator('.title')).toHaveText(headerText);
});

Then('the inventory list should contain {int} product items', async ({ page }, count: number) => {
  await expect(page.locator('.inventory_item')).toHaveCount(count);
});

Then('each product item should display a name, description, price, and add to cart button', async ({ page }) => {
  const items = page.locator('.inventory_item');
  const count = await items.count();
  for (let i = 0; i < count; i++) {
    const item = items.nth(i);
    await expect(item.locator('.inventory_item_name')).toBeVisible();
    await expect(item.locator('.inventory_item_desc')).toBeVisible();
    await expect(item.locator('.inventory_item_price')).toBeVisible();
    await expect(item.getByRole('button')).toBeVisible();
  }
});

Then('the sort dropdown should have {string} selected by default', async ({ page }, optionText: string) => {
  await expect(page.locator('[data-test="product-sort-container"]')).toHaveValue('az');
});

Then('the first product in the list should be {string}', async ({ page }, productName: string) => {
  await expect(page.locator('.inventory_item_name').first()).toHaveText(productName);
});

Then('the last product in the list should be {string}', async ({ page }, productName: string) => {
  await expect(page.locator('.inventory_item_name').last()).toHaveText(productName);
});

Then('the first product price should be {string}', async ({ page }, price: string) => {
  await expect(page.locator('.inventory_item_price').first()).toHaveText(price);
});

Then('the last product price should be {string}', async ({ page }, price: string) => {
  await expect(page.locator('.inventory_item_price').last()).toHaveText(price);
});

Then('the product detail page should display the name {string}', async ({ page }, name: string) => {
  await expect(page.locator('.inventory_details_name')).toHaveText(name);
});

Then('the product detail page should display the price {string}', async ({ page }, price: string) => {
  await expect(page.locator('.inventory_details_price')).toHaveText(price);
});

Then('the product detail page should display an add to cart button', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
});

Then('a back to products button should be visible', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Back to products' })).toBeVisible();
});

// ============================================
// Then Steps - Cart
// ============================================

Then('the shopping cart badge should display {string}', async ({ page }, count: string) => {
  await expect(page.locator('.shopping_cart_badge')).toHaveText(count);
});

Then('the shopping cart badge should not be displayed', async ({ page }) => {
  await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
});

Then('the shopping cart badge is not displayed', async ({ page }) => {
  await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
});

Then('the button for {string} should change to {string}', async ({ page }, productName: string, buttonText: string) => {
  const slug = productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  if (buttonText === 'Remove') {
    await expect(page.locator(`[data-test="remove-${slug}"]`)).toBeVisible();
  } else {
    await expect(page.locator(`[data-test="add-to-cart-${slug}"]`)).toBeVisible();
  }
});

Then('the cart should contain {int} items', async ({ page }, count: number) => {
  await expect(page.locator('.cart_item')).toHaveCount(count);
});

Then('the cart should display {string} with price {string}', async ({ page }, productName: string, price: string) => {
  const cartItem = page.locator('.cart_item').filter({ hasText: productName });
  await expect(cartItem).toBeVisible();
  await expect(cartItem.locator('.inventory_item_price')).toHaveText(price);
});

Then('{string} should no longer be displayed in the cart', async ({ page }, productName: string) => {
  await expect(page.locator('.cart_item').filter({ hasText: productName })).not.toBeVisible();
});

Then('the continue shopping button should be visible', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Continue Shopping' })).toBeVisible();
});

Then('the checkout button should be visible', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Checkout' })).toBeVisible();
});

// ============================================
// Then Steps - Sidebar
// ============================================

Then('the sidebar navigation menu should be visible', async ({ page }) => {
  await expect(page.locator('.bm-menu-wrap')).toBeVisible();
});

Then('the sidebar navigation menu should be hidden', async ({ page }) => {
  await expect(page.locator('.bm-menu-wrap')).not.toBeVisible();
});

Then('the sidebar should display {string} link', async ({ page }, linkText: string) => {
  await expect(page.getByRole('link', { name: linkText })).toBeVisible();
});