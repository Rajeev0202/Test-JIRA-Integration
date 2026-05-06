import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/swag-labs-page';

const { Given, When, Then } = createBdd();
let loginPage: LoginPage;

Given('the user is on the Saucedemo login page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
});

When('the user enters {string} in the Username field', async ({ page }, username: string) => {
  await loginPage.fillUsername(username);
});

When('the user enters {string} in the Password field', async ({ page }, password: string) => {
  await loginPage.fillPassword(password);
});

When('the user clicks the Login button', async ({ page }) => {
  await loginPage.clickLogin();
});

Then('the user should be redirected to the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/.*\/inventory\.html/);
});

When('the user clicks the first Add to cart button', async ({ page }) => {
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
});

Then('the cart badge should display {string}', async ({ page }, count: string) => {
  await expect(page.locator('.shopping_cart_badge')).toHaveText(count);
});

When('the user clicks the shopping cart link', async ({ page }) => {
  await page.locator('.shopping_cart_link').click();
});

Then('the cart should contain {int} item(s)', async ({ page }, count: number) => {
  await expect(page.locator('.cart_item')).toHaveCount(count);
});

When('the user clicks the {string} button', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click();
});

When('the user enters {string} in the First Name field', async ({ page }, value: string) => {
  await page.getByPlaceholder('First Name').fill(value);
});

When('the user enters {string} in the Last Name field', async ({ page }, value: string) => {
  await page.getByPlaceholder('Last Name').fill(value);
});

When('the user enters {string} in the Zip/Postal Code field', async ({ page }, value: string) => {
  await page.getByPlaceholder('Zip/Postal Code').fill(value);
});

Then('the user should be redirected to the checkout step two page', async ({ page }) => {
  await expect(page).toHaveURL(/.*\/checkout-step-two\.html/);
});

Then('the page should display {string}', async ({ page }, text: string) => {
  await expect(page.getByText(text)).toBeVisible();
});

Then('the URL should contain {string}', async ({ page }, urlPart: string) => {
  await expect(page).toHaveURL(new RegExp(urlPart.replace(/\//g, '\\/')));
});

When('the user clicks the Add to cart button for {string}', async ({ page }, productName: string) => {
  const item = page.locator('.inventory_item').filter({ hasText: productName });
  await item.getByRole('button', { name: 'Add to cart' }).click();
});

Then('the checkout overview should display {int} items', async ({ page }, count: number) => {
  await expect(page.locator('.cart_item')).toHaveCount(count);
});

Then('an error message should display {string}', async ({ page }, message: string) => {
  await expect(page.locator('[data-test="error"]')).toContainText(message);
});

Then('the first product button should display {string}', async ({ page }, buttonText: string) => {
  const buttons = page.locator('.inventory_item').first().getByRole('button');
  await expect(buttons).toHaveText(buttonText);
});

When('the user clicks the first Remove button', async ({ page }) => {
  await page.getByRole('button', { name: 'Remove' }).first().click();
});

Then('the cart badge should not be visible', async ({ page }) => {
  await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
});

When('the user clicks the {string} button on the cart page', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).first().click();
});

When('the user adds {int} items to the cart', async ({ page }, count: number) => {
  const addButtons = page.getByRole('button', { name: 'Add to cart' });
  for (let i = 0; i < count; i++) {
    await addButtons.first().click();
  }
});

When('the user removes the first item from the cart', async ({ page }) => {
  await page.getByRole('button', { name: 'Remove' }).first().click();
});

Then('the page should display product listings', async ({ page }) => {
  await expect(page.locator('.inventory_item')).not.toHaveCount(0);
});

When('the user opens the menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Open Menu' }).click();
});

When('the user clicks the Logout link', async ({ page }) => {
  await page.getByRole('link', { name: 'Logout' }).click();
});

Then('the user should be redirected to the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

When('the user clicks on the first product name', async ({ page }) => {
  await page.locator('.inventory_item_name').first().click();
});

Then('the product name and price should be displayed', async ({ page }) => {
  await expect(page.locator('.inventory_details_name')).toBeVisible();
  await expect(page.locator('.inventory_details_price')).toBeVisible();
});

Then('the Add to cart button should be visible on the detail page', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
});

When('the user clicks the Back to products button', async ({ page }) => {
  await page.getByRole('button', { name: 'Back to products' }).click();
});

Then('the login result should be {string}', async ({ page }, outcome: string) => {
  if (outcome.startsWith('redirect to ')) {
    const path = outcome.replace('redirect to ', '');
    await expect(page).toHaveURL(new RegExp(path.replace(/\//g, '\\/')));
  } else if (outcome.startsWith('error: ')) {
    const errorMessage = outcome.replace('error: ', '');
    await expect(page.locator('[data-test="error"]')).toContainText(errorMessage);
  }
});

When('the user navigates directly to the inventory page', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/inventory.html');
});