import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/swag-labs-page';

test.describe('Swag Labs E2E Workflows', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('TC-001 - Complete purchase flow', async ({ page }) => {
    await test.step('Given the user logs in with valid credentials', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/.*inventory\.html/);
    });

    await test.step('Then the inventory page displays Products heading', async () => {
      await expect(page.getByText('Products')).toBeVisible();
    });

    await test.step('When the user adds the first product to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user navigates to the cart', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL(/.*cart\.html/);
      await expect(page.locator('.cart_item')).toHaveCount(1);
    });

    await test.step('When the user proceeds to checkout', async () => {
      await page.getByRole('button', { name: 'Checkout' }).click();
      await expect(page).toHaveURL(/.*checkout-step-one\.html/);
    });

    await test.step('When the user fills checkout information', async () => {
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page).toHaveURL(/.*checkout-step-two\.html/);
    });

    await test.step('When the user finishes the order', async () => {
      await page.getByRole('button', { name: 'Finish' }).click();
      await expect(page).toHaveURL(/.*checkout-complete\.html/);
      await expect(page.getByText('Thank you for your order', { exact: false })).toBeVisible();
    });
  });

  test('TC-002 - Add item to cart then remove it', async ({ page }) => {
    await test.step('Given the user logs in', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/.*inventory\.html/);
    });

    await test.step('When the user adds the first product to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user navigates to cart and removes the item', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page.locator('.cart_item')).toHaveCount(1);
      await page.getByRole('button', { name: 'Remove' }).first().click();
      await expect(page.locator('.cart_item')).toHaveCount(0);
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });
  });

  test('TC-003 - Login and logout', async ({ page }) => {
    await test.step('Given the user logs in', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/.*inventory\.html/);
      await expect(page.getByText('Products')).toBeVisible();
    });

    await test.step('When the user logs out', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(loginPage.loginButton).toBeVisible();
    });
  });

  test.describe('TC-004 - Multi-user login validation', () => {
    test('Login with standard_user succeeds', async ({ page }) => {
      await test.step('When the user logs in with standard_user', async () => {
        await loginPage.login('standard_user', 'secret_sauce');
        await expect(page).toHaveURL(/.*inventory\.html/);
      });
    });

    test('Login with locked_out_user shows error', async ({ page }) => {
      await test.step('When the user logs in with locked_out_user', async () => {
        await loginPage.login('locked_out_user', 'secret_sauce');
        await expect(page.locator('[data-test="error"]')).toContainText('Sorry, this user has been locked out.');
      });
    });

    test('Login with problem_user succeeds', async ({ page }) => {
      await test.step('When the user logs in with problem_user', async () => {
        await loginPage.login('problem_user', 'secret_sauce');
        await expect(page).toHaveURL(/.*inventory\.html/);
      });
    });
  });
});