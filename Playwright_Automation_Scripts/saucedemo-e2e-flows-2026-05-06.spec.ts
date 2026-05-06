import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/swag-labs-page';

test.describe('Saucedemo E2E Flows', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test.describe('Login → View Products → Add to Cart → Checkout', () => {
    test('TC-001 - Complete purchase flow with single item', async ({ page }) => {
      await test.step('Given the user logs in with valid credentials', async () => {
        await loginPage.login('standard_user', 'secret_sauce');
        await expect(page).toHaveURL(/\/inventory\.html/);
      });

      await test.step('When the user adds the first item to cart', async () => {
        await page.getByRole('button', { name: 'Add to cart' }).first().click();
        await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      });

      await test.step('When the user navigates to cart', async () => {
        await page.locator('.shopping_cart_link').click();
        await expect(page.locator('.cart_item')).toHaveCount(1);
      });

      await test.step('When the user completes checkout', async () => {
        await page.getByRole('button', { name: 'Checkout' }).click();
        await page.getByPlaceholder('First Name').fill('John');
        await page.getByPlaceholder('Last Name').fill('Doe');
        await page.getByPlaceholder('Zip/Postal Code').fill('12345');
        await page.getByRole('button', { name: 'Continue' }).click();
      });

      await test.step('When the user finishes the order', async () => {
        await page.getByRole('button', { name: 'Finish' }).click();
        await expect(page.getByText('Thank you for your order!')).toBeVisible();
        await expect(page).toHaveURL(/\/checkout-complete\.html/);
      });
    });

    test('TC-002 - Complete purchase flow with multiple items', async ({ page }) => {
      await test.step('Given the user logs in', async () => {
        await loginPage.login('standard_user', 'secret_sauce');
        await expect(page).toHaveURL(/\/inventory\.html/);
      });

      await test.step('When the user adds two items to cart', async () => {
        await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
        await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
        await expect(page.locator('.shopping_cart_badge')).toHaveText('2');
      });

      await test.step('When the user navigates to cart and checks out', async () => {
        await page.locator('.shopping_cart_link').click();
        await expect(page.locator('.cart_item')).toHaveCount(2);
        await page.getByRole('button', { name: 'Checkout' }).click();
        await page.getByPlaceholder('First Name').fill('Jane');
        await page.getByPlaceholder('Last Name').fill('Smith');
        await page.getByPlaceholder('Zip/Postal Code').fill('99999');
        await page.getByRole('button', { name: 'Continue' }).click();
      });

      await test.step('Then the checkout overview should display 2 items', async () => {
        await expect(page.locator('.cart_item')).toHaveCount(2);
        await expect(page.locator('.summary_total_label')).toBeVisible();
      });

      await test.step('When the user finishes the order', async () => {
        await page.getByRole('button', { name: 'Finish' }).click();
        await expect(page.getByText('Thank you for your order!')).toBeVisible();
      });
    });

    test('TC-003 - Checkout with empty form fields', async ({ page }) => {
      await test.step('Given the user is logged in with item in cart on checkout page', async () => {
        await loginPage.login('standard_user', 'secret_sauce');
        await page.getByRole('button', { name: 'Add to cart' }).first().click();
        await page.locator('.shopping_cart_link').click();
        await page.getByRole('button', { name: 'Checkout' }).click();
      });

      await test.step('When the user clicks Continue without filling fields', async () => {
        await page.getByRole('button', { name: 'Continue' }).click();
        await expect(page.locator('[data-test="error"]')).toContainText('First Name is required');
      });

      await test.step('When the user fills only First Name', async () => {
        await page.getByPlaceholder('First Name').fill('John');
        await page.getByRole('button', { name: 'Continue' }).click();
        await expect(page.locator('[data-test="error"]')).toContainText('Last Name is required');
      });

      await test.step('When the user fills First and Last Name only', async () => {
        await page.getByPlaceholder('Last Name').fill('Doe');
        await page.getByRole('button', { name: 'Continue' }).click();
        await expect(page.locator('[data-test="error"]')).toContainText('Postal Code is required');
      });
    });
  });

  test.describe('Login → Add to Cart → Remove from Cart', () => {
    test('TC-004 - Remove item from cart via inventory page', async ({ page }) => {
      await test.step('Given the user logs in', async () => {
        await loginPage.login('standard_user', 'secret_sauce');
        await expect(page).toHaveURL(/\/inventory\.html/);
      });

      await test.step('When the user adds an item', async () => {
        await page.getByRole('button', { name: 'Add to cart' }).first().click();
        await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
        await expect(page.getByRole('button', { name: 'Remove' }).first()).toBeVisible();
      });

      await test.step('When the user removes the item', async () => {
        await page.getByRole('button', { name: 'Remove' }).first().click();
        await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
        await expect(page.getByRole('button', { name: 'Add to cart' }).first()).toBeVisible();
      });
    });

    test('TC-005 - Remove item from cart page', async ({ page }) => {
      await test.step('Given the user is logged in with item in cart', async () => {
        await loginPage.login('standard_user', 'secret_sauce');
        await page.getByRole('button', { name: 'Add to cart' }).first().click();
        await page.locator('.shopping_cart_link').click();
        await expect(page.locator('.cart_item')).toHaveCount(1);
      });

      await test.step('When the user removes the item from cart page', async () => {
        await page.getByRole('button', { name: 'Remove' }).click();
        await expect(page.locator('.cart_item')).toHaveCount(0);
        await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
      });
    });

    test('TC-006 - Add multiple items and remove one', async ({ page }) => {
      await test.step('Given the user is logged in and adds 3 items', async () => {
        await loginPage.login('standard_user', 'secret_sauce');
        await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
        await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
        await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
        await expect(page.locator('.shopping_cart_badge')).toHaveText('3');
      });

      await test.step('When the user removes one item from cart page', async () => {
        await page.locator('.shopping_cart_link').click();
        await page.getByRole('button', { name: 'Remove' }).first().click();
        await expect(page.locator('.cart_item')).toHaveCount(2);
        await expect(page.locator('.shopping_cart_badge')).toHaveText('2');
      });
    });
  });

  test.describe('Login → View Products → Logout', () => {
    test('TC-007 - Successful logout from inventory page', async ({ page }) => {
      await test.step('Given the user logs in', async () => {
        await loginPage.login('standard_user', 'secret_sauce');
        await expect(page).toHaveURL(/\/inventory\.html/);
        await expect(page.locator('.inventory_item')).not.toHaveCount(0);
      });

      await test.step('When the user logs out', async () => {
        await page.getByRole('button', { name: 'Open Menu' }).click();
        await page.getByRole('link', { name: 'Logout' }).click();
        await expect(page).toHaveURL('https://www.saucedemo.com/');
      });
    });

    test('TC-008 - View product details before logout', async ({ page }) => {
      await test.step('Given the user logs in', async () => {
        await loginPage.login('standard_user', 'secret_sauce');
      });

      await test.step('When the user clicks the first product', async () => {
        await page.locator('.inventory_item_name').first().click();
        await expect(page.locator('.inventory_details_name')).toBeVisible();
        await expect(page.locator('.inventory_details_desc')).toBeVisible();
        await expect(page.locator('.inventory_details_price')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
      });

      await test.step('When the user goes back to products', async () => {
        await page.getByRole('button', { name: 'Back to products' }).click();
        await expect(page).toHaveURL(/\/inventory\.html/);
      });

      await test.step('When the user logs out', async () => {
        await page.getByRole('button', { name: 'Open Menu' }).click();
        await page.getByRole('link', { name: 'Logout' }).click();
        await loginPage.expectToBeOnPage();
      });
    });
  });

  test.describe('Login Validation', () => {
    const loginTestCases = [
      { username: 'standard_user', password: 'secret_sauce', outcome: 'redirect', url: /\/inventory\.html/ },
      { username: 'locked_out_user', password: 'secret_sauce', outcome: 'error', error: 'Epic sadface: Sorry, this user has been locked out.' },
      { username: 'problem_user', password: 'secret_sauce', outcome: 'redirect', url: /\/inventory\.html/ },
      { username: 'invalid_user', password: 'secret_sauce', outcome: 'error', error: 'Epic sadface: Username and password do not match any user in this service' },
      { username: 'standard_user', password: 'wrong_pass', outcome: 'error', error: 'Epic sadface: Username and password do not match any user in this service' },
      { username: '', password: '', outcome: 'error', error: 'Epic sadface: Username is required' },
      { username: '', password: 'secret_sauce', outcome: 'error', error: 'Epic sadface: Username is required' },
      { username: 'standard_user', password: '', outcome: 'error', error: 'Epic sadface: Password is required' },
    ];

    for (const tc of loginTestCases) {
      test(`TC-009 - Login with "${tc.username}" / "${tc.password}"`, async ({ page }) => {
        await test.step('When the user attempts to login', async () => {
          await loginPage.login(tc.username, tc.password);
        });

        await test.step(`Then the result should be ${tc.outcome}`, async () => {
          if (tc.outcome === 'redirect') {
            await expect(page).toHaveURL(tc.url!);
          } else {
            await expect(page.locator('[data-test="error"]')).toContainText(tc.error!);
          }
        });
      });
    }

    test('TC-010 - Cannot access inventory without login', async ({ page }) => {
      await test.step('When the user navigates directly to inventory', async () => {
        await page.goto('https://www.saucedemo.com/inventory.html');
      });

      await test.step('Then an error should be displayed', async () => {
        await expect(page.locator('[data-test="error"]')).toContainText("Epic sadface: You can only access '/inventory.html' when you are logged in.");
        await expect(page).toHaveURL('https://www.saucedemo.com/');
      });
    });
  });
});