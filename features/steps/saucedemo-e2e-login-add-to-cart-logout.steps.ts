import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/saucedemo-page';

const { Given, When, Then } = createBdd();

let loginPage: LoginPage;

// ─── GIVEN STEPS ───

Given('I am on the SauceDemo login page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
});

Given('the user is logged in as {string} with password {string}', async ({ page }, username: string, password: string) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(username, password);
  await expect(page).toHaveURL(/inventory/);
});

// ─── WHEN STEPS ───

When('I enter username {string}', async ({ page }) => {
  // loginPage already instantiated
}, async ({ page }, username: string) => {
  await loginPage.fillUsername(username);
});

When('I enter username {string}', async ({ page }, username: string) => {
  if (!loginPage) {
    loginPage = new LoginPage(page);
  }
  await loginPage.fillUsername(username);
});

When('I enter password {string}', async ({ page }, password: string) => {
  await loginPage.fillPassword(password);
});

When('I click the login button', async ({ page }) => {
  await loginPage.clickLogin();
});

When('I click the add to cart button for {string}', async ({ page }, productName: string) => {
  const dataTestId = productName.toLowerCase().replace(/ /g, '-');
  await page.locator(`[data-test="add-to-cart-${dataTestId}"]`).click();
});

When('I click the remove button for {string}', async ({ page }, productName: string) => {
  const dataTestId = productName.toLowerCase().replace(/ /g, '-');
  await page.locator(`[data-test="remove-${dataTestId}"]`).click();
});

When('I click the shopping cart link', async ({ page }) => {
  await page.locator('.shopping_cart_link').click();
});

When('I click the {string} button', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click();
});

When('I open the sidebar menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Open Menu' }).click();
  await expect(page.getByRole('link', { name: 'Logout' })).toBeVisible();
});

When('I click the logout link', async ({ page }) => {
  await page.getByRole('link', { name: 'Logout' }).click();
});

When('I close the sidebar menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Close Menu' }).click();
});

When('I navigate back using the browser back button', async ({ page }) => {
  await page.goBack();
});

When('I navigate directly to {string}', async ({ page }, url: string) => {
  loginPage = new LoginPage(page);
  await page.goto(url);
});

When('I click on the {string} product name', async ({ page }, productName: string) => {
  await page.getByText(productName, { exact: true }).first().click();
});

When('I click the add to cart button on the product detail page', async ({ page }) => {
  await page.locator('[data-test="add-to-cart"]').click();
});

// ─── THEN STEPS ───

Then('I should be redirected to the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory\.html/);
});

Then('the page should display the heading {string}', async ({ page }, headingText: string) => {
  await expect(page.locator('.title')).toHaveText(headingText);
});

Then('I should remain on the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('I should be redirected to the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('an error message should be displayed containing {string}', async ({ page }, errorMessage: string) => {
  const errorContainer = page.locator('[data-test="error"]');
  await expect(errorContainer).toBeVisible();
  await expect(errorContainer).toContainText(errorMessage, { ignoreCase: true });
});

Then('the page URL should be {string}', async ({ page }, expectedUrl: string) => {
  await expect(page).toHaveURL(expectedUrl);
});

Then('the cart badge should display {string}', async ({ page }, count: string) => {
  await expect(page.locator('.shopping_cart_badge')).toHaveText(count);
});

Then('the cart badge should not be visible', async ({ page }) => {
  await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
});

Then('the {string} button should show {string}', async ({ page }, productName: string, buttonText: string) => {
  const dataTestId = productName.toLowerCase().replace(/ /g, '-');
  if (buttonText === 'Remove') {
    await expect(page.locator(`[data-test="remove-${dataTestId}"]`)).toBeVisible();
  } else if (buttonText === 'Add to cart') {
    await expect(page.locator(`[data-test="add-to-cart-${dataTestId}"]`)).toBeVisible();
  }
});

Then('I should be on the cart page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/cart.html');
});

Then('the cart should contain {int} item(s)', async ({ page }, count: number) => {
  await expect(page.locator('.cart_item')).toHaveCount(count);
});

Then('the cart should display {string} as an item name', async ({ page }, itemName: string) => {
  await expect(page.locator('.inventory_item_name').getByText(itemName, { exact: true })).toBeVisible();
});

Then('the item quantity should display {string}', async ({ page }, quantity: string) => {
  await expect(page.locator('.cart_quantity').first()).toHaveText(quantity);
});

Then('the item price should display {string}', async ({ page }, price: string) => {
  await expect(page.locator('.inventory_item_price').first()).toHaveText(price);
});

Then('the username field should be visible', async ({ page }) => {
  await expect(page.getByPlaceholder('Username')).toBeVisible();
});

Then('the password field should be visible', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toBeVisible();
});

Then('the login button should be visible', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
});

Then('the URL should contain {string}', async ({ page }, urlPart: string) => {
  await expect(page).toHaveURL(new RegExp(urlPart.replace(/\./g, '\\.')));
});

Then('the cart should contain {int} items', async ({ page }, count: number) => {
  await expect(page.locator('.cart_item')).toHaveCount(count);
});