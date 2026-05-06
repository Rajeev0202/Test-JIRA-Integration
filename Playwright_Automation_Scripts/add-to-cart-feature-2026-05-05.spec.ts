import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/swag-labs-page';

test.describe('Add to Cart Feature', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('TC-001 - Add a single product to cart', async ({ page }) => {
    await test.step('Given the user is on the Swag Labs login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user logs in with valid credentials', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(/.*inventory.html/);
    });

    await test.step('When the user clicks Add to cart on the first product', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
    });

    await test.step('Then the cart badge should display 1', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user clicks the shopping cart link', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should contain 1 item', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(1);
    });
  });

  test('TC-002 - Add multiple products to cart', async ({ page }) => {
    await test.step('Given the user is logged in and on the inventory page', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/.*inventory.html/);
    });

    await test.step('When the user adds 3 products to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
      await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
      await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
    });

    await test.step('Then the cart badge should display 3', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('3');
    });

    await test.step('When the user clicks the shopping cart link', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart page should display 3 items', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(3);
    });
  });

  test('TC-003 - Remove product from cart', async ({ page }) => {
    await test.step('Given the user is logged in and on the inventory page', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/.*inventory.html/);
    });

    await test.step('When the user adds the first product to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
    });

    await test.step('Then the cart badge should display 1', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user clicks the Remove button', async () => {
      await page.getByRole('button', { name: 'Remove' }).first().click();
    });

    await test.step('Then the cart badge should not be visible', async () => {
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });
  });

  test('TC-004 - Complete checkout flow', async ({ page }) => {
    await test.step('Given the user is logged in and on the inventory page', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/.*inventory.html/);
    });

    await test.step('When the user adds the first product and goes to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should contain 1 item', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(1);
    });

    await test.step('When the user clicks Checkout', async () => {
      await page.getByRole('button', { name: 'Checkout' }).click();
    });

    await test.step('Then the user should be on checkout step one', async () => {
      await expect(page).toHaveURL(/.*checkout-step-one.html/);
    });

    await test.step('When the user fills in checkout information and continues', async () => {
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then the user should be on checkout step two', async () => {
      await expect(page).toHaveURL(/.*checkout-step-two.html/);
    });

    await test.step('When the user clicks Finish', async () => {
      await page.getByRole('button', { name: 'Finish' }).click();
    });

    await test.step('Then the order confirmation should be displayed', async () => {
      await expect(page.getByText('Thank you for your order!')).toBeVisible();
      await expect(page).toHaveURL(/.*checkout-complete/);
    });
  });

  test('TC-005 - Logout after adding to cart', async ({ page }) => {
    await test.step('Given the user is logged in and on the inventory page', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/.*inventory.html/);
    });

    await test.step('When the user adds a product and logs out', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
    });

    await test.step('Then the user should be redirected to the login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });
  });

  test('TC-006 - Checkout with empty required fields', async ({ page }) => {
    await test.step('Given the user is on checkout step one with items in cart', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
      await page.locator('.shopping_cart_link').click();
      await page.getByRole('button', { name: 'Checkout' }).click();
    });

    await test.step('When the user clicks Continue with empty fields', async () => {
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then an error for First Name should display', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Error: First Name is required');
    });

    await test.step('When the user enters First Name and clicks Continue', async () => {
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then an error for Last Name should display', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Error: Last Name is required');
    });

    await test.step('When the user enters Last Name and clicks Continue', async () => {
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then an error for Postal Code should display', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Error: Postal Code is required');
    });
  });

  const loginTestData = [
    { username: 'standard_user', shouldSucceed: true, error: '' },
    { username: 'locked_out_user', shouldSucceed: false, error: 'Sorry, this user has been locked out' },
    { username: 'problem_user', shouldSucceed: true, error: '' },
    { username: 'performance_glitch_user', shouldSucceed: true, error: '' },
    { username: 'error_user', shouldSucceed: true, error: '' },
    { username: 'visual_user', shouldSucceed: true, error: '' },
  ];

  for (const { username, shouldSucceed, error } of loginTestData) {
    test(`TC-007 - Login with ${username} and add to cart`, async ({ page }) => {
      await test.step(`When the user logs in as ${username}`, async () => {
        await loginPage.login(username, 'secret_sauce');
      });

      await test.step('Then the result should match expected outcome', async () => {
        if (shouldSucceed) {
          await expect(page).toHaveURL(/.*inventory.html/);
        } else {
          await expect(page.locator('[data-test="error"]')).toContainText(error);
        }
      });
    });
  }

  test('TC-008 - Remove product from cart page', async ({ page }) => {
    await test.step('Given the user is logged in with 2 products in cart', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
      await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
    });

    await test.step('When the user navigates to cart and removes one item', async () => {
      await page.locator('.shopping_cart_link').click();
      await page.getByRole('button', { name: 'Remove' }).first().click();
    });

    await test.step('Then the cart should contain 1 item', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(1);
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });
  });

  test('TC-009 - Continue shopping from cart', async ({ page }) => {
    await test.step('Given the user is logged in and on the cart page', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('When the user clicks Continue Shopping', async () => {
      await page.getByRole('button', { name: 'Continue Shopping' }).click();
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(/.*inventory.html/);
    });
  });

  test('TC-010 - Cart persists after navigation', async ({ page }) => {
    await test.step('Given the user is logged in and on the inventory page', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/.*inventory.html/);
    });

    await test.step('When the user adds a product, goes to cart, and continues shopping', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
      await page.locator('.shopping_cart_link').click();
      await page.getByRole('button', { name: 'Continue Shopping' }).click();
    });

    await test.step('Then the cart badge should still display 1 and product shows Remove', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.getByRole('button', { name: 'Remove' }).first()).toBeVisible();
    });
  });

  test('TC-011 - Add all products to cart', async ({ page }) => {
    await test.step('Given the user is logged in and on the inventory page', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/.*inventory.html/);
    });

    await test.step('When the user adds all 6 products to cart', async () => {
      const addButtons = page.getByRole('button', { name: 'Add to cart' });
      const count = await addButtons.count();
      for (let i = 0; i < count; i++) {
        await page.getByRole('button', { name: 'Add to cart' }).first().click();
      }
    });

    await test.step('Then the cart badge should display 6 and all buttons show Remove', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('6');
      await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(6);
    });

    await test.step('When the user clicks the shopping cart link', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart page should display 6 items', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(6);
    });
  });
});