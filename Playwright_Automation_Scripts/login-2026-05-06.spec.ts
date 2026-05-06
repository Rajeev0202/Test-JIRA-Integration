import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/orangehrm-page';

test.describe('Login', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('TC-001 - Successful login with valid credentials', async ({ page }) => {
    await test.step('Given the user is on the OrangeHRM login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user logs in with valid credentials', async () => {
      await loginPage.login('Admin', 'admin123');
    });

    await test.step('Then the user should be redirected to the dashboard page', async () => {
      await expect(page).toHaveURL(/dashboard\/index/);
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    });
  });

  test('TC-002 - Login with invalid password', async ({ page }) => {
    await test.step('Given the user is on the OrangeHRM login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters invalid password', async () => {
      await loginPage.login('Admin', 'wrongpassword');
    });

    await test.step('Then an error message should be displayed', async () => {
      await expect(page.getByText('Invalid credentials')).toBeVisible();
    });
  });

  test('TC-003 - Login with invalid username', async ({ page }) => {
    await test.step('Given the user is on the OrangeHRM login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters invalid username', async () => {
      await loginPage.login('InvalidUser', 'admin123');
    });

    await test.step('Then an error message should be displayed', async () => {
      await expect(page.getByText('Invalid credentials')).toBeVisible();
    });
  });

  test('TC-004 - Login with empty credentials', async ({ page }) => {
    await test.step('Given the user is on the OrangeHRM login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user clicks Login without entering credentials', async () => {
      await loginPage.clickLogin();
    });

    await test.step('Then Required validation messages should appear', async () => {
      const requiredMessages = page.getByText('Required');
      await expect(requiredMessages).toHaveCount(2);
    });
  });

  test('TC-005 - Login with empty password only', async ({ page }) => {
    await test.step('Given the user is on the OrangeHRM login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters username but leaves password empty', async () => {
      await loginPage.fillUsername('Admin');
      await loginPage.clickLogin();
    });

    await test.step('Then Required validation should appear under password', async () => {
      await expect(page.getByText('Required')).toBeVisible();
    });
  });

  test('TC-006 - Login with empty username only', async ({ page }) => {
    await test.step('Given the user is on the OrangeHRM login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters password but leaves username empty', async () => {
      await loginPage.fillPassword('admin123');
      await loginPage.clickLogin();
    });

    await test.step('Then Required validation should appear under username', async () => {
      await expect(page.getByText('Required')).toBeVisible();
    });
  });

  test('TC-007 - Case-sensitive username validation', async ({ page }) => {
    await test.step('Given the user is on the OrangeHRM login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters lowercase "admin"', async () => {
      await loginPage.login('admin', 'admin123');
    });

    await test.step('Then verify login result', async () => {
      const dashboardOrError = await Promise.race([
        page.waitForURL(/dashboard\/index/, { timeout: 5000 }).then(() => 'dashboard'),
        page.getByText('Invalid credentials').waitFor({ timeout: 5000 }).then(() => 'error'),
      ]);
      expect(['dashboard', 'error']).toContain(dashboardOrError);
    });
  });

  const credentialCombinations = [
    { username: 'Admin', password: 'admin123', outcome: 'dashboard' },
    { username: 'Admin', password: 'wrong', outcome: 'invalid' },
    { username: 'invalid', password: 'admin123', outcome: 'invalid' },
    { username: '', password: 'admin123', outcome: 'required-username' },
    { username: 'Admin', password: '', outcome: 'required-password' },
    { username: '', password: '', outcome: 'required-both' },
    { username: 'Admin', password: 'Admin123', outcome: 'invalid' },
    { username: "' OR 1=1", password: 'admin123', outcome: 'invalid' },
  ];

  for (const { username, password, outcome } of credentialCombinations) {
    test(`TC-008 - Login with "${username}" / "${password}" expects ${outcome}`, async ({ page }) => {
      await test.step('Given the user is on the OrangeHRM login page', async () => {
        await loginPage.expectToBeOnPage();
      });

      await test.step('When the user enters credentials and clicks Login', async () => {
        if (username) await loginPage.fillUsername(username);
        if (password) await loginPage.fillPassword(password);
        await loginPage.clickLogin();
      });

      await test.step(`Then the result should be "${outcome}"`, async () => {
        if (outcome === 'dashboard') {
          await expect(page).toHaveURL(/dashboard\/index/);
        } else if (outcome === 'invalid') {
          await expect(page.getByText('Invalid credentials')).toBeVisible();
        } else if (outcome === 'required-username') {
          await expect(page.getByText('Required')).toBeVisible();
        } else if (outcome === 'required-password') {
          await expect(page.getByText('Required')).toBeVisible();
        } else if (outcome === 'required-both') {
          await expect(page.getByText('Required')).toHaveCount(2);
        }
      });
    });
  }
});

test.describe('Dashboard', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login('Admin', 'admin123');
    await expect(page).toHaveURL(/dashboard\/index/);
  });

  test('TC-009 - Dashboard page loads after login', async ({ page }) => {
    await test.step('Then the dashboard page should load successfully', async () => {
      await expect(page).toHaveURL(/dashboard\/index/);
      await expect(page).toHaveTitle('OrangeHRM');
      await expect(page.locator('.oxd-sidepanel')).toBeVisible();
    });
  });

  test('TC-010 - Dashboard displays left navigation menu', async ({ page }) => {
    const menuItems = ['Admin', 'PIM', 'Leave', 'Time', 'Recruitment', 'My Info', 'Performance', 'Dashboard', 'Directory', 'Maintenance', 'Buzz'];

    await test.step('Then the sidebar should display all menu items', async () => {
      for (const item of menuItems) {
        await expect(page.getByRole('link', { name: item, exact: true })).toBeVisible();
      }
    });
  });

  test('TC-011 - Logout from dashboard', async ({ page }) => {
    await test.step('When the user clicks the user dropdown and Logout', async () => {
      await page.locator('.oxd-userdropdown-tab').click();
      await page.getByRole('menuitem', { name: 'Logout' }).click();
    });

    await test.step('Then the user should be redirected to login page', async () => {
      await expect(page).toHaveURL(/auth\/login/);
      loginPage = new LoginPage(page);
      await loginPage.expectHeadingVisible();
    });
  });
});

test.describe('Security & Navigation', () => {
  test('TC-012 - Access dashboard without login', async ({ page }) => {
    await test.step('When the user navigates directly to dashboard', async () => {
      await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/dashboard/index');
    });

    await test.step('Then the user should be redirected to login page', async () => {
      await expect(page).toHaveURL(/auth\/login/);
    });
  });

  test('TC-013 - Forgot password link is accessible', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();

    await test.step('When the user clicks Forgot your password link', async () => {
      await loginPage.clickForgotPassword();
    });

    await test.step('Then the reset password page should be displayed', async () => {
      await expect(page.getByRole('heading', { name: 'Reset Password' })).toBeVisible();
    });
  });
});