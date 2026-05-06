import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/login-page';

test.describe('OrangeHRM Login & Dashboard', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('TC-001 - Successful login with valid credentials', async ({ page }) => {
    await test.step('Given the user is on the OrangeHRM login page', async () => {
      await expect(page.getByPlaceholder('Username')).toBeVisible();
    });

    await test.step('When the user enters valid credentials and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill('Admin');
      await page.getByPlaceholder('Password').fill('admin123');
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should be redirected to the dashboard', async () => {
      await expect(page).toHaveURL(/\/dashboard\/index/);
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    });
  });

  test('TC-002 - Login with invalid username', async ({ page }) => {
    await test.step('When the user enters invalid username and valid password', async () => {
      await page.getByPlaceholder('Username').fill('InvalidUser');
      await page.getByPlaceholder('Password').fill('admin123');
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then Invalid credentials error should be displayed', async () => {
      await expect(page.getByText('Invalid credentials')).toBeVisible();
      await loginPage.expectToBeOnPage();
    });
  });

  test('TC-003 - Login with invalid password', async ({ page }) => {
    await test.step('When the user enters valid username and invalid password', async () => {
      await page.getByPlaceholder('Username').fill('Admin');
      await page.getByPlaceholder('Password').fill('wrongpassword');
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then Invalid credentials error should be displayed', async () => {
      await expect(page.getByText('Invalid credentials')).toBeVisible();
      await loginPage.expectToBeOnPage();
    });
  });

  test('TC-004 - Login with empty credentials', async ({ page }) => {
    await test.step('When the user clicks Login with empty fields', async () => {
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then Required validation messages should appear on both fields', async () => {
      await expect(page.getByText('Required')).toHaveCount(2);
    });
  });

  test('TC-005 - Login with empty username only', async ({ page }) => {
    await test.step('When the user enters only password and clicks Login', async () => {
      await page.getByPlaceholder('Password').fill('admin123');
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then Required validation should appear only under Username', async () => {
      await expect(page.getByText('Required')).toHaveCount(1);
    });
  });

  test('TC-006 - Login with empty password only', async ({ page }) => {
    await test.step('When the user enters only username and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill('Admin');
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then Required validation should appear only under Password', async () => {
      await expect(page.getByText('Required')).toHaveCount(1);
    });
  });

  const credentialCombinations = [
    { username: 'admin', password: 'admin123', outcome: 'invalid' },
    { username: 'ADMIN', password: 'admin123', outcome: 'invalid' },
    { username: 'Admin', password: 'Admin123', outcome: 'invalid' },
    { username: 'Admin', password: 'ADMIN123', outcome: 'invalid' },
    { username: "' OR 1=1", password: "' OR 1=1", outcome: 'invalid' },
  ];

  for (const { username, password, outcome } of credentialCombinations) {
    test(`TC-007 - Login with username="${username}" password="${password}" expects ${outcome}`, async ({ page }) => {
      await test.step('When the user enters credentials and clicks Login', async () => {
        await page.getByPlaceholder('Username').fill(username);
        await page.getByPlaceholder('Password').fill(password);
        await page.getByRole('button', { name: 'Login' }).click();
      });

      await test.step('Then Invalid credentials error should be displayed', async () => {
        await expect(page.getByText('Invalid credentials')).toBeVisible();
      });
    });
  }

  test('TC-008 - Login page UI elements validation', async ({ page }) => {
    await test.step('Then all UI elements should be visible', async () => {
      await expect(page.getByPlaceholder('Username')).toBeVisible();
      await expect(page.getByPlaceholder('Password')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Login' })).toBeEnabled();
      await expect(page.getByText('Forgot your password?')).toBeVisible();
      await expect(page).toHaveTitle(/OrangeHRM/);
    });
  });

  test('TC-009 - Password field masking', async ({ page }) => {
    await test.step('When the user enters password', async () => {
      await page.getByPlaceholder('Password').fill('admin123');
    });

    await test.step('Then the password field should have type password', async () => {
      await expect(page.getByPlaceholder('Password')).toHaveAttribute('type', 'password');
    });
  });

  test('TC-010 - Forgot password link navigation', async ({ page }) => {
    await test.step('When the user clicks Forgot your password link', async () => {
      await page.getByText('Forgot your password?').click();
    });

    await test.step('Then the user should be on the reset password page', async () => {
      await expect(page).toHaveURL(/requestPasswordResetCode/);
      await expect(page.getByRole('heading', { name: 'Reset Password' })).toBeVisible();
    });
  });

  test('TC-011 - Dashboard page elements validation after login', async ({ page }) => {
    await test.step('Given the user logs in', async () => {
      await page.getByPlaceholder('Username').fill('Admin');
      await page.getByPlaceholder('Password').fill('admin123');
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL(/\/dashboard\/index/);
    });

    await test.step('Then dashboard elements should be visible', async () => {
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
      await expect(page.getByRole('navigation')).toBeVisible();
      await expect(page.getByText('Time at Work')).toBeVisible();
    });
  });

  test('TC-012 - Dashboard sidebar navigation links', async ({ page }) => {
    await test.step('Given the user logs in', async () => {
      await page.getByPlaceholder('Username').fill('Admin');
      await page.getByPlaceholder('Password').fill('admin123');
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL(/\/dashboard\/index/);
    });

    await test.step('Then sidebar should contain expected menu items', async () => {
      const menuItems = ['Admin', 'PIM', 'Leave', 'Time', 'Recruitment', 'My Info', 'Performance', 'Dashboard', 'Directory', 'Maintenance', 'Buzz'];
      for (const item of menuItems) {
        await expect(page.getByRole('link', { name: item, exact: true })).toBeVisible();
      }
    });

    await test.step('When the user clicks PIM', async () => {
      await page.getByRole('link', { name: 'PIM', exact: true }).click();
      await expect(page).toHaveURL(/\/pim\/viewEmployeeList/);
    });
  });

  test('TC-013 - Logout from dashboard', async ({ page }) => {
    await test.step('Given the user logs in', async () => {
      await page.getByPlaceholder('Username').fill('Admin');
      await page.getByPlaceholder('Password').fill('admin123');
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL(/\/dashboard\/index/);
    });

    await test.step('When the user logs out', async () => {
      await page.locator('.oxd-userdropdown-tab').click();
      await page.getByRole('menuitem', { name: 'Logout' }).click();
    });

    await test.step('Then the user should be on the login page', async () => {
      await expect(page).toHaveURL(/\/auth\/login/);
      await expect(page.getByPlaceholder('Username')).toBeVisible();
    });
  });

  test('TC-014 - Dashboard access without authentication', async ({ page }) => {
    await test.step('When the user navigates directly to dashboard URL', async () => {
      await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/dashboard/index');
    });

    await test.step('Then the user should be redirected to the login page', async () => {
      await expect(page).toHaveURL(/\/auth\/login/);
    });
  });

  test('TC-015 - Dashboard search functionality in sidebar', async ({ page }) => {
    await test.step('Given the user logs in', async () => {
      await page.getByPlaceholder('Username').fill('Admin');
      await page.getByPlaceholder('Password').fill('admin123');
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL(/\/dashboard\/index/);
    });

    await test.step('When the user searches for Leave in sidebar', async () => {
      await page.getByPlaceholder('Search').fill('Leave');
    });

    await test.step('Then the Leave menu item should be visible', async () => {
      await expect(page.getByRole('link', { name: 'Leave', exact: true })).toBeVisible();
    });
  });
});