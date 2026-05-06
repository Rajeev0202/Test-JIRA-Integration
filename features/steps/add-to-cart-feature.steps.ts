import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/swag-labs-page';

const { Given, When, Then } = createBdd();
let loginPage: LoginPage;

Given('the user is on the Swag Labs login page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
});

Given('the user is logged in and on the inventory page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login('standard_user', 'secret_sauce');
  await expect(page).toHaveURL(/.*inventory\.html/);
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
  await expect(page).toHaveURL(/.*inventory\.html/);
});

When('the user clicks the Add to cart button on the first product', async ({ page }) => {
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

When('the user clicks Add to cart on the first {int} products', async ({ page }, count: number) => {
  for (let i = 0; i < count; i++) {
    await page.getByRole('button', { name: 'Add to cart' }).first().click();
  }
});

When('the user clicks the Remove button on the first product', async ({ page }) => {
  await page.getByRole('button', { name: 'Remove' }).first().click();
});

Then('the cart badge should not be visible', async ({ page }) => {
  await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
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

Then('the page should display {string}', async ({ page }, text: string) => {
  await expect(page.getByText(text)).toBeVisible();
});

Then('the URL should contain {string}', async ({ page }, urlPart: string) => {
  await expect(page).toHaveURL(new RegExp(urlPart));
});

When('the user opens the menu and clicks Logout', async ({ page }) => {
  await page.getByRole('button', { name: 'Open Menu' }).click();
  await page.getByRole('link', { name: 'Logout' }).click();
});

Then('the user should be redirected to the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('an error message should display {string}', async ({ page }, message: string) => {
  await expect(page.locator('[data-test="error"]')).toContainText(message);
});

Then('the login result should be {string}', async ({ page }, outcome: string) => {
  if (outcome.startsWith('error:')) {
    const errorText = outcome.replace('error: ', '');
    await expect(page.locator('[data-test="error"]')).toContainText(errorText);
  } else {
    await expect(page).toHaveURL(/.*inventory\.html/);
  }
});

When('the user clicks the Remove button on the first cart item', async ({ page }) => {
  await page.getByRole('button', { name: 'Remove' }).first().click();
});

Then('the first product button should display {string}', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName }).first()).toBeVisible();
});

When('the user clicks Add to cart on all 6 products', async ({ page }) => {
  const addButtons = page.getByRole('button', { name: 'Add to cart' });
  const count = await addButtons.count();
  for (let i = 0; i < count; i++) {
    await page.getByRole('button', { name: 'Add to cart' }).first().click();
  }
});

Then('all product buttons should display {string}', async ({ page }, buttonName: string) => {
  const removeButtons = page.getByRole('button', { name: buttonName });
  await expect(removeButtons).toHaveCount(6);
});