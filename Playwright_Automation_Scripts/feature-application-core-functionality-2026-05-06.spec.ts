import { test, expect } from '@playwright/test';

test.describe('Feature: Application Core Functionality', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('https://www.saucedemo.com');
  });

  test('Scenario: TC-001 - Verify Page Load and Initial State', async ({ page }) => {
    await test.step('Given the user opens the browser with a clean session', async () => {
      await page.context().clearCookies();
    });

    await test.step('When the user navigates to the application URL', async () => {
      await page.goto('https://www.saucedemo.com');
    });

    await test.step('Then the page title should contain the expected text', async () => {
      await expect(page).toHaveTitle(/Swag Labs/);
    });

    await test.step('And the main heading should be visible', async () => {
      await expect(page.getByText('Swag Labs')).toBeVisible();
    });
  });

  test('Scenario: TC-003 - Verify Form Interactions (Positive)', async ({ page }) => {
    await test.step('Given the user is on the login page', async () => {
      await expect(page).toHaveURL(/saucedemo\.com/);
    });

    await test.step('When the user enters "standard_user" in the username field', async () => {
      await page.getByPlaceholder('Username').fill('standard_user');
    });

    await test.step('And the user enters "secret_sauce" in the password field', async () => {
      await page.getByPlaceholder('Password').fill('secret_sauce');
    });

    await test.step('And the user clicks the Login button', async () => {
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(/\/inventory/);
    });
  });

  const negativeTestCases = [
    { username: '', password: '', expectedError: 'Epic sadface: Username is required' },
    { username: 'standard_user', password: '', expectedError: 'Epic sadface: Password is required' },
    { username: 'invalid_user', password: 'wrong_pass', expectedError: 'Epic sadface: Username and password do not match' },
    { username: 'locked_out_user', password: 'secret_sauce', expectedError: 'Epic sadface: Sorry, this user has been locked out' },
  ];

  for (const { username, password, expectedError } of negativeTestCases) {
    test(`Scenario: TC-004 - Login with "${username || '(empty)'}" and "${password || '(empty)'}"`, async ({ page }) => {
      await test.step('Given the user is on the login page', async () => {
        await expect(page).toHaveURL(/saucedemo\.com/);
      });

      await test.step(`When the user enters "${username}" in the username field`, async () => {
        if (username) await page.getByPlaceholder('Username').fill(username);
      });

      await test.step(`And the user enters "${password}" in the password field`, async () => {
        if (password) await page.getByPlaceholder('Password').fill(password);
      });

      await test.step('And the user clicks the Login button', async () => {
        await page.getByRole('button', { name: 'Login' }).click();
      });

      await test.step(`Then an error message should contain "${expectedError}"`, async () => {
        await expect(page.locator('[data-test="error"]')).toContainText(expectedError);
      });

      await test.step('And the user should remain on the login page', async () => {
        await expect(page).toHaveURL(/saucedemo\.com\/?$/);
      });
    });
  }
});