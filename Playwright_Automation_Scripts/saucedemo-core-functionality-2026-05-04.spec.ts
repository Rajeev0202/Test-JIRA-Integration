import { test, expect } from '@playwright/test';
import { SaucedemoPage } from '../pages/saucedemo-page';

test.describe('Saucedemo Core Functionality', () => {
  let saucedemoPage: SaucedemoPage;

  test.beforeEach(async ({ page }) => {
    saucedemoPage = new SaucedemoPage(page);
    await saucedemoPage.goto();
  });

  test('TC-001 - Verify Page Load and Initial State', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    const requestFailures: string[] = [];
    page.on('requestfailed', (request) => {
      requestFailures.push(`${request.url()} - ${request.failure()?.errorText}`);
    });

    await test.step('Given the user navigates to the saucedemo page', async () => {
      await page.goto('https://www.saucedemo.com/', { timeout: 60000 });
    });

    await test.step('Then the page should load without JavaScript errors', async () => {
      expect(consoleErrors).toEqual([]);
    });

    await test.step('And the page title should contain the expected text', async () => {
      await expect(page).toHaveTitle(/Swag Labs/);
    });

    await test.step('And the main heading should be visible', async () => {
      await expect(page.getByText('Swag Labs')).toBeVisible();
    });

    await test.step('And there should be no network request failures', async () => {
      const filteredFailures = requestFailures.filter(
        (f) => !f.includes('backtrace.io')
      );
      expect(filteredFailures).toEqual([]);
    });
  });

  test('TC-002 - Verify Navigation Elements', async ({ page }) => {
    await test.step('Given the user logs in to access the main page', async () => {
      await page.getByPlaceholder('Username').fill('standard_user');
      await page.getByPlaceholder('Password').fill('secret_sauce');
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('When the user locates the navigation menu', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
    });

    await test.step('Then all navigation links should have accessible names', async () => {
      await expect(page.getByRole('link', { name: 'All Items' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'About' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Logout' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Reset App State' })).toBeVisible();
    });

    await test.step('When the user clicks the About navigation link', async () => {
      await page.getByRole('link', { name: 'About' }).click();
    });

    await test.step('Then the URL should change to the expected path', async () => {
      await expect(page).toHaveURL(/saucelabs\.com/, { timeout: 30000 });
    });

    await test.step('When the user navigates back', async () => {
      await page.goBack({ timeout: 60000 });
    });

    await test.step('Then the user should return to the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
    });
  });

  test('TC-003 - Verify Form Interactions (Positive)', async ({ page }) => {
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
      await expect(page).toHaveURL(/inventory/);
    });
  });

  test.describe('TC-004 - Verify Error Handling (Negative Tests)', () => {
    const errorTestCases = [
      {
        name: 'empty username and password',
        username: '',
        password: '',
        expectedError: 'Epic sadface: Username is required',
      },
      {
        name: 'empty password',
        username: 'standard_user',
        password: '',
        expectedError: 'Epic sadface: Password is required',
      },
      {
        name: 'invalid credentials',
        username: 'invalid_user',
        password: 'wrong_pass',
        expectedError: 'Epic sadface: Username and password do not match any user in this service',
      },
      {
        name: 'locked out user',
        username: 'locked_out_user',
        password: 'secret_sauce',
        expectedError: 'Epic sadface: Sorry, this user has been locked out',
      },
    ];

    for (const { name, username, password, expectedError } of errorTestCases) {
      test(`Login with ${name} shows error`, async ({ page }) => {
        await test.step('Given the user is on the login page', async () => {
          await expect(page).toHaveURL(/saucedemo\.com/);
        });

        await test.step(`When the user enters "${username}" in the username field`, async () => {
          if (username) {
            await page.getByPlaceholder('Username').fill(username);
          }
        });

        await test.step(`And the user enters "${password}" in the password field`, async () => {
          if (password) {
            await page.getByPlaceholder('Password').fill(password);
          }
        });

        await test.step('And the user clicks the Login button', async () => {
          await page.getByRole('button', { name: 'Login' }).click();
        });

        await test.step('Then an error message should be displayed', async () => {
          await expect(page.getByText(expectedError)).toBeVisible();
        });

        await test.step('And the user should remain on the login page', async () => {
          await expect(page).toHaveURL(/saucedemo\.com/);
        });
      });
    }
  });
});