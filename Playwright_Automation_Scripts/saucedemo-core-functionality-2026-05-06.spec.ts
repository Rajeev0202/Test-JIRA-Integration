import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/swag-labs-page';

test.describe('Saucedemo Core Functionality', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('TC-001 - Verify Page Load and Initial State', async ({ page }) => {
    await test.step('Then the page should load with correct title and headings', async () => {
      await loginPage.expectToBeOnPage();
      await loginPage.expectAcceptedUsernamesHeadingVisible();
      await loginPage.expectPasswordHeadingVisible();
      await expect(loginPage.usernameInput).toBeVisible();
      await expect(loginPage.passwordInput).toBeVisible();
      await expect(loginPage.loginButton).toBeVisible();
    });
  });

  test('TC-002 - Verify Navigation Elements', async ({ page }) => {
    await test.step('Given the user is on the main page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('Then login form elements should be accessible', async () => {
      await expect(loginPage.usernameInput).toBeVisible();
      await expect(loginPage.passwordInput).toBeVisible();
      await expect(loginPage.loginButton).toBeVisible();
    });
  });

  test('TC-003 - Verify Form Interactions (Positive)', async ({ page }) => {
    await test.step('When the user logs in with valid credentials', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(/.*\/inventory\.html/);
    });
  });

  const negativeTestCases = [
    { username: '', password: '', expectedError: 'Epic sadface: Username is required' },
    { username: 'standard_user', password: '', expectedError: 'Epic sadface: Password is required' },
    { username: 'invalid_user', password: 'wrong_pass', expectedError: 'Epic sadface: Username and password do not match any user in this service' },
    { username: 'locked_out_user', password: 'secret_sauce', expectedError: 'Epic sadface: Sorry, this user has been locked out.' },
  ];

  for (const { username, password, expectedError } of negativeTestCases) {
    test(`TC-004 - Error handling: "${username || '(empty)'}" / "${password || '(empty)'}"`, async ({ page }) => {
      await test.step('When the user submits the login form', async () => {
        if (username) await loginPage.fillUsername(username);
        if (password) await loginPage.fillPassword(password);
        await loginPage.clickLogin();
      });

      await test.step('Then an error message should be displayed', async () => {
        const errorMessage = page.locator('[data-test="error"]');
        await expect(errorMessage).toContainText(expectedError);
        await loginPage.expectToBeOnPage();
      });
    });
  }
});