import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/swag-labs-page';

test.describe('Shopping Cart and Checkout Workflow', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  const loginTestCases = [
    { username: 'standard_user', password: 'secret_sauce', type: 'redirect', expected: '/inventory.html' },
    { username: 'locked_out_user', password: 'secret_sauce', type: 'error', expected: 'Sorry, this user has been locked out' },
    { username: 'problem_user', password: 'secret_sauce', type: 'redirect', expected: '/inventory.html' },
    { username: 'invalid_user', password: 'secret_sauce', type: 'error', expected: 'Username and password do not match' },
    { username: 'standard_user', password: 'wrong_pass', type: 'error', expected: 'Username and password do not match' },
    { username: '', password: 'secret_sauce', type: 'error', expected: 'Username is required' },
    { username: 'standard_user', password: '', type: 'error', expected: 'Password is required' },
  ];

  for (const tc of loginTestCases) {
    test(`TC-001 - Login with "${tc.username}" / "${tc.password}"`, async ({ page }) => {
      await test.step('Given the user is on the Swag Labs login page', async () => {
        await loginPage.expectToBeOnPage();
      });

      await test.step('When the user enters credentials and clicks Login', async () => {
        await loginPage.login(tc.username, tc.password);
      });

      await test.step(`Then the result should be "${tc.expected}"`, async () => {
        if (tc.type === 'redirect') {
          await expect(page).toHaveURL(new RegExp(tc.expected));
        } else {
          await expect(page.locator('[data-test="error"]')).toContainText(tc.expected);
        }
      });
    });
  }

  test('TC-002 - Login, View Products, Add to Cart, and Checkout', async ({ page }) => {
    await test.step('Given the user logs in with valid credentials', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
    });

    await test.step('Then the user should see the inventory page with Products', async () => {
      await expect(page).toHaveURL(/inventory\.html/);
      await expect(page.getByText('Products')).toBeVisible();
    });

    await test.step('When the user adds the first product to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
    });

    await test.step('Then the cart badge should display 1', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user clicks the cart icon', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should contain 1 item', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(1);
    });

    await test.step('When the user clicks Checkout', async () => {
      await page.getByRole('button', { name: 'Checkout' }).click();
    });

    await test.step('Then the user should be on checkout step one', async () => {
      await expect(page).toHaveURL(/checkout-step-one\.html/);
    });

    await test.step('When the user fills checkout info and continues', async () => {
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then the user should be on checkout step two', async () => {
      await expect(page).toHaveURL(/checkout-step-two\.html/);
    });

    await test.step('When the user clicks Finish', async () => {
      await page.getByRole('button', { name: 'Finish' }).click();
    });

    await test.step('Then the order confirmation should be displayed', async () => {
      await expect(page.getByText('Thank you for your order!')).toBeVisible();
      await expect(page).toHaveURL(/checkout-complete\.html/);
    });
  });

  test('TC-003 - Login, Add to Cart, Remove from Cart', async ({ page }) => {
    await test.step('Given the user logs in', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/inventory\.html/);
    });

    await test.step('When the user adds the first product to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
    });

    await test.step('Then the cart badge should display 1 and button should say Remove', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.getByRole('button', { name: 'Remove' }).first()).toBeVisible();
    });

    await test.step('When the user clicks Remove', async () => {
      await page.getByRole('button', { name: 'Remove' }).first().click();
    });

    await test.step('Then the cart badge should not be visible and button should say Add to cart', async () => {
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
      await expect(page.getByRole('button', { name: 'Add to cart' }).first()).toBeVisible();
    });
  });

  test('TC-004 - Remove item from Cart page', async ({ page }) => {
    await test.step('Given the user logs in and adds a product', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should contain 1 item', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(1);
    });

    await test.step('When the user clicks Remove in the cart', async () => {
      await page.getByRole('button', { name: 'Remove' }).click();
    });

    await test.step('Then the cart should be empty', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(0);
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });
  });

  test('TC-005 - Login, View Products, Logout', async ({ page }) => {
    await test.step('Given the user logs in', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/inventory\.html/);
      await expect(page.getByText('Products')).toBeVisible();
    });

    await test.step('When the user opens menu and clicks Logout', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
    });

    await test.step('Then the user should be on the login page with empty fields', async () => {
      await loginPage.expectToBeOnPage();
      await expect(loginPage.usernameInput).toHaveValue('');
      await expect(loginPage.passwordInput).toHaveValue('');
    });
  });

  test('TC-006 - Add multiple products to cart', async ({ page }) => {
    await test.step('Given the user is logged in', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/inventory\.html/);
    });

    await test.step('When the user adds 3 products to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
      await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
      await page.getByRole('button', { name: 'Add to cart' }).nth(0).click();
    });

    await test.step('Then the cart badge should display 3', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('3');
    });

    await test.step('When the user clicks the cart icon', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should contain 3 items', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(3);
    });
  });

  test('TC-007 - Checkout with empty form fields', async ({ page }) => {
    await test.step('Given the user is logged in with an item in cart on checkout page', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
      await page.locator('.shopping_cart_link').click();
      await page.getByRole('button', { name: 'Checkout' }).click();
      await expect(page).toHaveURL(/checkout-step-one\.html/);
    });

    await test.step('When the user clicks Continue without filling fields', async () => {
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then First Name required error should appear', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('First Name is required');
    });

    await test.step('When the user fills First Name and clicks Continue', async () => {
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then Last Name required error should appear', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Last Name is required');
    });

    await test.step('When the user fills Last Name and clicks Continue', async () => {
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then Postal Code required error should appear', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Postal Code is required');
    });
  });

  test('TC-008 - Checkout with empty cart', async ({ page }) => {
    await test.step('Given the user is logged in', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
    });

    await test.step('When the user goes to cart', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should be empty', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(0);
    });

    await test.step('When the user proceeds through checkout', async () => {
      await page.getByRole('button', { name: 'Checkout' }).click();
      await expect(page).toHaveURL(/checkout-step-one\.html/);
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Finish' }).click();
    });

    await test.step('Then the order confirmation should be displayed', async () => {
      await expect(page.getByText('Thank you for your order!')).toBeVisible();
    });
  });

  test('TC-009 - Continue Shopping from cart page', async ({ page }) => {
    await test.step('Given the user is logged in and adds a product', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL(/cart\.html/);
    });

    await test.step('When the user clicks Continue Shopping', async () => {
      await page.getByRole('button', { name: 'Continue Shopping' }).click();
    });

    await test.step('Then the user should be on inventory page with cart badge showing 1', async () => {
      await expect(page).toHaveURL(/inventory\.html/);
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });
  });

  test('TC-010 - View product detail before adding to cart', async ({ page }) => {
    await test.step('Given the user is logged in', async () => {
      await loginPage.login('standard_user', 'secret_sauce');
      await expect(page).toHaveURL(/inventory\.html/);
    });

    await test.step('When the user clicks the first product name', async () => {
      await page.locator('.inventory_item_name').first().click();
    });

    await test.step('Then the product detail page should be displayed', async () => {
      await expect(page).toHaveURL(/inventory-item\.html/);
      await expect(page.locator('.inventory_details_name')).toBeVisible();
      await expect(page.locator('.inventory_details_desc')).toBeVisible();
      await expect(page.locator('.inventory_details_price')).toBeVisible();
    });

    await test.step('When the user clicks Add to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).click();
    });

    await test.step('Then the cart badge should display 1 and button should say Remove', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
    });

    await test.step('When the user clicks Back to products', async () => {
      await page.getByRole('button', { name: 'Back to products' }).click();
    });

    await test.step('Then the user should be on the inventory page', async () => {
      await expect(page).toHaveURL(/inventory\.html/);
    });
  });
});