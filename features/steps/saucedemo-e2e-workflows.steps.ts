import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/swag-labs-page';

const { Given, When, Then } = createBdd();
let loginPage: LoginPage;

Given('the user is on the Swag Labs login page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
});

When('the user logs in with username {string} and password {string}', async ({ page }, username: string, password: string) => {
  await loginPage.login(username, password);
});

Then('the URL should contain {string}', async ({ page }, path: string) => {
  await expect(page).toHaveURL(new RegExp(path.replace(/\./g, '\\.')));
});

Then('the page should display the heading {string}', async ({ page }, heading: string) => {
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
});

When('the user adds the first product to the cart', async ({ page }) => {
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
});

Then('the shopping cart badge should display {string}', async ({ page }, count: string) => {
  await expect(page.locator('.shopping_cart_badge')).toHaveText(count);
});

When('the user clicks the shopping cart link', async ({ page }) => {
  await page.locator('.shopping_cart_link').click();
});

Then('the cart should display {int} item(s)', async ({ page }, count: number) => {
  await expect(page.locator('.cart_item')).toHaveCount(count);
});

When('the user clicks the {string} button', async ({ page }, name: string) => {
  await page.getByRole('button', { name }).click();
});

When('the user enters checkout information {string} {string} {string}', async ({ page }, firstName: string, lastName: string, postalCode: string) => {
  await page.getByPlaceholder('First Name').fill(firstName);
  await page.getByPlaceholder('Last Name').fill(lastName);
  await page.getByPlaceholder('Zip/Postal Code').fill(postalCode);
});

Then('the page should display {string}', async ({ page }, text: string) => {
  await expect(page.getByText(text, { exact: false })).toBeVisible();
});

When('the user clicks the {string} button', async ({ page }, name: string) => {
  await page.getByRole('button', { name }).click();
});

Then('the shopping cart badge should not be visible', async ({ page }) => {
  await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
});

When('the user opens the menu and clicks {string}', async ({ page }, linkName: string) => {
  await page.getByRole('button', { name: 'Open Menu' }).click();
  await page.getByRole('link', { name: linkName }).click();
});

Then('the URL should be {string}', async ({ page }, url: string) => {
  await expect(page).toHaveURL(url);
});

Then('the Login button should be visible', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
});

Then('the login result should be {string}', async ({ page }, outcome: string) => {
  if (outcome.startsWith('redirect to ')) {
    const path = outcome.replace('redirect to ', '');
    await expect(page).toHaveURL(new RegExp(path.replace(/\./g, '\\.')));
  } else {
    await expect(page.locator('[data-test="error"]')).toContainText(outcome);
  }
});