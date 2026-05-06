import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/orangehrm-page';

test.describe('OrangeHRM Login Page', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('TC-001 - Verify Page Load and Initial State', async ({ page }) => {
    await test.step('Then the page should load with correct title and heading', async () => {
      await loginPage.expectToBeOnPage();
      await loginPage.expectHeadingVisible();
    });
  });

  test('TC-002 - Verify Navigation Elements', async ({ page }) => {
    await test.step('Then the OrangeHRM link should be visible', async () => {
      await expect(loginPage.orangeHrmLink).toBeVisible();
    });

    await test.step('And form elements should be accessible', async () => {
      await expect(loginPage.usernameInput).toBeVisible();
      await expect(loginPage.passwordInput).toBeVisible();
      await expect(loginPage.loginButton).toBeVisible();
    });
  });

  test('TC-003 - Verify Form Interactions (Positive)', async ({ page }) => {
    await test.step('When the user logs in with valid credentials', async () => {
      await loginPage.login('Admin', 'admin123');
    });

    await test.step('Then the user should be redirected to the dashboard', async () => {
      await expect(page).toHaveURL(/dashboard/, { timeout: 10000 });
    });
  });

  test('TC-004a - Error when both fields empty', async ({ page }) => {
    await test.step('When the user clicks Login without entering credentials', async () => {
      await loginPage.clickLogin();
    });

    await test.step('Then a required field error should be displayed', async () => {
      await expect(page.getByText('Required').first()).toBeVisible();
    });
  });

    await test.step('Then a required field error should be displayed', async () => {
      await expect(page.getByText('Required')).toBeVisible();
    });
  });

  test('TC-004b - Error when password is empty', async ({ page }) => {
    await test.step('When the user enters username only', async () => {
      await loginPage.fillUsername('Admin');
      await loginPage.clickLogin();
    });

    await test.step('Then a required field error should be displayed', async () => {
      await expect(page.getByText('Required')).toBeVisible();
    });
  });

  test('TC-004c - Error with invalid credentials', async ({ page }) => {
    await test.step('When the user enters invalid credentials', async () => {
      await loginPage.login('invalid_user', 'wrong_pass');
    });

    await test.step('Then an invalid credentials error should be displayed', async () => {
      await expect(page.getByText('Invalid credentials')).toBeVisible({ timeout: 10000 });
      await loginPage.expectToBeOnPage();
    });
  });
});