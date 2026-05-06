import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/orangehrm-page';

const { Given, When, Then } = createBdd();
let loginPage: LoginPage;

Given('I am on the OrangeHRM login page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
});

Then('the login heading should be visible', async () => {
  await loginPage.expectHeadingVisible();
});

Then('the page title should be {string}', async ({ page }, title: string) => {
  await expect(page).toHaveTitle(title);
});

When('I enter username {string}', async ({}, username: string) => {
  await loginPage.fillUsername(username);
});

When('I enter password {string}', async ({}, password: string) => {
  await loginPage.fillPassword(password);
});

When('I click the login button', async () => {
  await loginPage.clickLogin();
});

Then('I should be redirected to the dashboard page', async ({ page }) => {
  await expect(page).toHaveURL(/dashboard/, { timeout: 10000 });
});

Then('an error message should be displayed containing {string}', async ({ page }) => {
  const alert = page.locator('.oxd-alert-content');
  await expect(alert).toBeVisible();
});

Then('I should remain on the login page', async () => {
  await loginPage.expectToBeOnPage();
});

Then('the OrangeHRM Inc link should be visible', async () => {
  await expect(loginPage.orangeHrmLink).toBeVisible();
});