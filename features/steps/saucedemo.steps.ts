import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { SaucedemoPage } from '../../pages/saucedemo-page';

const { Given, When, Then } = createBdd();
let saucedemoPage: SaucedemoPage;

Given('I am on the Saucedemo login page', async ({ page }) => {
  saucedemoPage = new SaucedemoPage(page);
  await saucedemoPage.goto();
});

Then('the page should load successfully', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('the page title should be visible', async ({ page }) => {
  await expect(page).toHaveTitle(/Swag Labs/);
});

Then('the login form should be displayed', async ({ page }) => {
  await expect(page.getByPlaceholder('Username')).toBeVisible();
  await expect(page.getByPlaceholder('Password')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
});

When('I enter username {string}', async ({ page }, username: string) => {
  await page.getByPlaceholder('Username').fill(username);
});

When('I enter password {string}', async ({ page }, password: string) => {
  await page.getByPlaceholder('Password').fill(password);
});

When('I click the Login button', async ({ page }) => {
  await page.getByRole('button', { name: 'Login' }).click();
});

Then('I should be redirected to the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory/);
});

When('I open the navigation menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Open Menu' }).click();
});

Then('the navigation menu should be visible', async ({ page }) => {
  await expect(page.getByRole('navigation')).toBeVisible();
});

Then('the logout link should be accessible', async ({ page }) => {
  await expect(page.getByRole('link', { name: 'Logout' })).toBeVisible();
});

Then('an error message containing {string} should be displayed', async ({ page }, expectedError: string) => {
  await expect(page.getByText(expectedError)).toBeVisible();
});

Then('I should remain on the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});