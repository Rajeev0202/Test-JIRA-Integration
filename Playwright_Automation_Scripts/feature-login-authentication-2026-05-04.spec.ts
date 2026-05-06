import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/swag-labs-page';

// Test data
const TEST_DATA = {
  standardUser: 'standard_user',
  lockedOutUser: 'locked_out_user',
  problemUser: 'problem_user',
  performanceGlitchUser: 'performance_glitch_user',
  errorUser: 'error_user',
  visualUser: 'visual_user',
  validPassword: 'secret_sauce',
  invalidUser: 'invalid_user',
  invalidPassword: 'wrong_password',
  inventoryUrl: 'https://www.saucedemo.com/inventory.html',
  cartUrl: 'https://www.saucedemo.com/cart.html',
  baseUrl: 'https://www.saucedemo.com/',
};

/**
 * Helper: login as standard_user and land on inventory
 */
async function loginAsStandardUser(loginPage: LoginPage) {
  await loginPage.goto();
  await loginPage.login(TEST_DATA.standardUser, TEST_DATA.validPassword);
  await expect(loginPage.page).toHaveURL(TEST_DATA.inventoryUrl);
}

// ===========================
// Feature: Login Authentication
// ===========================
test.describe('Feature: Login Authentication', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('TC-001 - Successful login with standard user credentials', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
      await loginPage.expectUsernameInputVisible();
      await loginPage.expectPasswordInputVisible();
    });

    await test.step('When the user enters valid credentials and clicks Login', async () => {
      await loginPage.fillUsername(TEST_DATA.standardUser);
      await loginPage.fillPassword(TEST_DATA.validPassword);
      await loginPage.clickLogin();
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(TEST_DATA.inventoryUrl);
      await expect(page).toHaveTitle('Swag Labs');
      await expect(page.locator('.inventory_list')).toBeVisible();
    });
  });

  test('TC-002 - Login rejected for locked out user', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters locked_out_user credentials and clicks Login', async () => {
      await loginPage.login(TEST_DATA.lockedOutUser, TEST_DATA.validPassword);
    });

    await test.step('Then the user should remain on the login page with an error message', async () => {
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
      await loginPage.expectErrorMessage('Epic sadface: Sorry, this user has been locked out.');
      await expect(page.locator('.error_icon')).toHaveCount(2);
    });
  });

  test('TC-003 - Login rejected with empty username', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user leaves the Username field empty and enters a password', async () => {
      await loginPage.fillPassword(TEST_DATA.validPassword);
      await loginPage.clickLogin();
    });

    await test.step('Then an error message about required username should be displayed', async () => {
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
      await loginPage.expectErrorMessage('Epic sadface: Username is required');
    });
  });

  test('TC-004 - Login rejected with empty password', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters a username but leaves Password empty', async () => {
      await loginPage.fillUsername(TEST_DATA.standardUser);
      await loginPage.clickLogin();
    });

    await test.step('Then an error message about required password should be displayed', async () => {
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
      await loginPage.expectErrorMessage('Epic sadface: Password is required');
    });
  });

  test('TC-005 - Login rejected with both fields empty', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user clicks Login without entering any credentials', async () => {
      await loginPage.clickLogin();
    });

    await test.step('Then an error message about required username should be displayed', async () => {
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
      await loginPage.expectErrorMessage('Epic sadface: Username is required');
    });
  });

  test('TC-006 - Login rejected with invalid credentials', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters invalid credentials and clicks Login', async () => {
      await loginPage.login(TEST_DATA.invalidUser, TEST_DATA.invalidPassword);
    });

    await test.step('Then an error message about credentials mismatch should be displayed', async () => {
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
      await loginPage.expectErrorMessage(
        'Epic sadface: Username and password do not match any user in this service'
      );
    });
  });

  const userTypeTests = [
    { username: 'standard_user', password: 'secret_sauce', expectedUrl: 'https://www.saucedemo.com/inventory.html', shouldSucceed: true },
    { username: 'locked_out_user', password: 'secret_sauce', expectedUrl: 'https://www.saucedemo.com/', shouldSucceed: false },
    { username: 'problem_user', password: 'secret_sauce', expectedUrl: 'https://www.saucedemo.com/inventory.html', shouldSucceed: true },
    { username: 'performance_glitch_user', password: 'secret_sauce', expectedUrl: 'https://www.saucedemo.com/inventory.html', shouldSucceed: true },
    { username: 'error_user', password: 'secret_sauce', expectedUrl: 'https://www.saucedemo.com/inventory.html', shouldSucceed: true },
    { username: 'visual_user', password: 'secret_sauce', expectedUrl: 'https://www.saucedemo.com/inventory.html', shouldSucceed: true },
    { username: 'standard_user', password: 'wrong_pass', expectedUrl: 'https://www.saucedemo.com/', shouldSucceed: false },
  ];

  for (const { username, password, expectedUrl, shouldSucceed } of userTypeTests) {
    test(`TC-007 - Login with user "${username}" and password "${password}"`, async ({ page }) => {
      await test.step(`When the user enters "${username}" and "${password}" and clicks Login`, async () => {
        await loginPage.login(username, password);
      });

      await test.step(`Then the URL should be "${expectedUrl}"`, async () => {
        await expect(page).toHaveURL(expectedUrl);
        if (shouldSucceed) {
          await expect(page.locator('.inventory_list')).toBeVisible();
        } else {
          await expect(loginPage.errorMessage).toBeVisible();
        }
      });
    });
  }

  test('TC-008 - Error message can be dismissed on login page', async ({ page }) => {
    await test.step('When the user clicks Login without entering credentials', async () => {
      await loginPage.clickLogin();
    });

    await test.step('Then an error message should be displayed', async () => {
      await loginPage.expectErrorMessage('Epic sadface: Username is required');
    });

    await test.step('When the user clicks the error message close button', async () => {
      await page.locator('.error-button').click();
    });

    await test.step('Then the error message should no longer be visible', async () => {
      await loginPage.expectNoErrorMessage();
    });
  });
});

// ===========================
// Feature: View Products (Inventory Page)
// ===========================
test.describe('Feature: View Products', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginAsStandardUser(loginPage);
  });

  test('TC-009 - Inventory page displays all products after login', async ({ page }) => {
    await test.step('Then the page header should display "Swag Labs" and "Products"', async () => {
      await expect(page).toHaveTitle('Swag Labs');
      await expect(page.locator('.title')).toHaveText('Products');
    });

    await test.step('And the inventory list should contain 6 product items', async () => {
      await expect(page.locator('.inventory_item')).toHaveCount(6);
    });

    await test.step('And each product should display name, description, price, add to cart button, and image', async () => {
      const items = page.locator('.inventory_item');
      const count = await items.count();
      for (let i = 0; i < count; i++) {
        const item = items.nth(i);
        await expect(item.locator('.inventory_item_name')).toBeVisible();
        await expect(item.locator('.inventory_item_desc')).toBeVisible();
        await expect(item.locator('.inventory_item_price')).toBeVisible();
        await expect(item.getByRole('button', { name: /Add to cart/ })).toBeVisible();
        await expect(item.locator('img')).toBeVisible();
      }
    });
  });

  test('TC-010 - Products can be sorted by name A to Z (default)', async ({ page }) => {
    await test.step('Then the sort dropdown should have "Name (A to Z)" selected by default', async () => {
      await expect(page.locator('[data-test="product-sort-container"]')).toHaveValue('az');
    });

    await test.step('And the first product should be "Sauce Labs Backpack" and the last "Test.allTheThings() T-Shirt (Red)"', async () => {
      const productNames = page.locator('.inventory_item_name');
      await expect(productNames.first()).toHaveText('Sauce Labs Backpack');
      await expect(productNames.last()).toHaveText('Test.allTheThings() T-Shirt (Red)');
    });
  });

  test('TC-011 - Products can be sorted by name Z to A', async ({ page }) => {
    await test.step('When the user selects "Name (Z to A)" from the sort dropdown', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('za');
    });

    await test.step('Then the first product should be "Test.allTheThings() T-Shirt (Red)" and the last "Sauce Labs Backpack"', async () => {
      const productNames = page.locator('.inventory_item_name');
      await expect(productNames.first()).toHaveText('Test.allTheThings() T-Shirt (Red)');
      await expect(productNames.last()).toHaveText('Sauce Labs Backpack');
    });
  });

  test('TC-012 - Products can be sorted by price low to high', async ({ page }) => {
    await test.step('When the user selects "Price (low to high)" from the sort dropdown', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('lohi');
    });

    await test.step('Then the products should be in ascending price order', async () => {
      const prices = page.locator('.inventory_item_price');
      await expect(prices.first()).toHaveText('$7.99');
      await expect(prices.last()).toHaveText('$49.99');

      const allPrices = await prices.allTextContents();
      const numericPrices = allPrices.map(p => parseFloat(p.replace('$', '')));
      for (let i = 1; i < numericPrices.length; i++) {
        expect(numericPrices[i]).toBeGreaterThanOrEqual(numericPrices[i - 1]);
      }
    });
  });

  test('TC-013 - Products can be sorted by price high to low', async ({ page }) => {
    await test.step('When the user selects "Price (high to low)" from the sort dropdown', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('hilo');
    });

    await test.step('Then the products should be in descending price order', async () => {
      const prices = page.locator('.inventory_item_price');
      await expect(prices.first()).toHaveText('$49.99');
      await expect(prices.last()).toHaveText('$7.99');

      const allPrices = await prices.allTextContents();
      const numericPrices = allPrices.map(p => parseFloat(p.replace('$', '')));
      for (let i = 1; i < numericPrices.length; i++) {
        expect(numericPrices[i]).toBeLessThanOrEqual(numericPrices[i - 1]);
      }
    });
  });

  test('TC-014 - User can navigate to a product detail page', async ({ page }) => {
    await test.step('When the user clicks on the product name "Sauce Labs Backpack"', async () => {
      await page.locator('.inventory_item_name').filter({ hasText: 'Sauce Labs Backpack' }).click();
    });

    await test.step('Then the user should be on the product detail page', async () => {
      await expect(page).toHaveURL(/inventory-item\.html/);
      await expect(page.locator('.inventory_details_name')).toHaveText('Sauce Labs Backpack');
      await expect(page.locator('.inventory_details_price')).toHaveText('$29.99');
      await expect(page.locator('.inventory_details_desc')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Back to products' })).toBeVisible();
    });
  });
});

// ===========================
// Feature: Add to Cart
// ===========================
test.describe('Feature: Add to Cart', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginAsStandardUser(loginPage);
  });

  test('TC-015 - Add a single product to cart from inventory page', async ({ page }) => {
    await test.step('Given the shopping cart badge is not displayed', async () => {
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });

    await test.step('When the user clicks "Add to cart" for "Sauce Labs Backpack"', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('Then the button should change to "Remove" and cart badge should display "1"', async () => {
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });
  });

  test('TC-016 - Add multiple products to cart from inventory page', async ({ page }) => {
    await test.step('Given the shopping cart badge is not displayed', async () => {
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });

    await test.step('When the user adds three products to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bolt-t-shirt"]').click();
    });

    await test.step('Then all three buttons should show "Remove" and cart badge should display "3"', async () => {
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
      await expect(page.locator('[data-test="remove-sauce-labs-bike-light"]')).toBeVisible();
      await expect(page.locator('[data-test="remove-sauce-labs-bolt-t-shirt"]')).toBeVisible();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('3');
    });
  });

  test('TC-017 - Remove a product from cart via inventory page', async ({ page }) => {
    await test.step('Given the user has added "Sauce Labs Backpack" to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user clicks the "Remove" button for "Sauce Labs Backpack"', async () => {
      await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
    });

    await test.step('Then the button should change back to "Add to cart" and cart badge should disappear', async () => {
      await expect(page.locator('[data-test="add-to-cart-sauce-labs-backpack"]')).toBeVisible();
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });
  });

  test('TC-018 - Add a product to cart from the product detail page', async ({ page }) => {
    await test.step('When the user clicks on "Sauce Labs Fleece Jacket"', async () => {
      await page.locator('.inventory_item_name').filter({ hasText: 'Sauce Labs Fleece Jacket' }).click();
    });

    await test.step('And the user clicks "Add to cart" on the product detail page', async () => {
      await expect(page).toHaveURL(/inventory-item\.html/);
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
    });

    await test.step('Then the button should change to "Remove" and cart badge should display "1"', async () => {
      await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user clicks "Back to products"', async () => {
      await page.getByRole('button', { name: 'Back to products' }).click();
    });

    await test.step('Then the inventory page should show "Remove" for "Sauce Labs Fleece Jacket" and badge "1"', async () => {
      await expect(page).toHaveURL(TEST_DATA.inventoryUrl);
      await expect(page.locator('[data-test="remove-sauce-labs-fleece-jacket"]')).toBeVisible();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });
  });

  test('TC-019 - Verify cart page displays added products correctly', async ({ page }) => {
    await test.step('Given the user has added "Sauce Labs Backpack" and "Sauce Labs Bike Light" to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('2');
    });

    await test.step('When the user clicks the shopping cart icon', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart page should display the correct items', async () => {
      await expect(page).toHaveURL(TEST_DATA.cartUrl);
      await expect(page.locator('.cart_item')).toHaveCount(2);

      // Verify Sauce Labs Backpack
      const backpackItem = page.locator('.cart_item').filter({ hasText: 'Sauce Labs Backpack' });
      await expect(backpackItem.locator('.inventory_item_price')).toHaveText('$29.99');
      await expect(backpackItem.locator('.cart_quantity')).toHaveText('1');

      // Verify Sauce Labs Bike Light
      const bikeLightItem = page.locator('.cart_item').filter({ hasText: 'Sauce Labs Bike Light' });
      await expect(bikeLightItem.locator('.inventory_item_price')).toHaveText('$9.99');
      await expect(bikeLightItem.locator('.cart_quantity')).toHaveText('1');

      await expect(page.getByRole('button', { name: 'Continue Shopping' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Checkout' })).toBeVisible();
    });
  });

  test('TC-020 - Remove a product from the cart page', async ({ page }) => {
    await test.step('Given the user has added "Sauce Labs Backpack" and is on the cart page', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL(TEST_DATA.cartUrl);
      await expect(page.locator('.cart_item').filter({ hasText: 'Sauce Labs Backpack' })).toBeVisible();
    });

    await test.step('When the user clicks "Remove" for "Sauce Labs Backpack"', async () => {
      await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
    });

    await test.step('Then the product should be removed and cart badge should disappear', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(0);
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });
  });

  test('TC-021 - Add all six products to cart', async ({ page }) => {
    await test.step('When the user clicks "Add to cart" for each of the 6 products', async () => {
      const addButtons = page.getByRole('button', { name: 'Add to cart' });
      // Click all 6 add to cart buttons
      while ((await addButtons.count()) > 0) {
        await addButtons.first().click();
      }
    });

    await test.step('Then all 6 buttons should show "Remove" and cart badge should display "6"', async () => {
      await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(6);
      await expect(page.getByRole('button', { name: 'Add to cart' })).toHaveCount(0);
      await expect(page.locator('.shopping_cart_badge')).toHaveText('6');
    });

    await test.step('When the user clicks the shopping cart icon', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should display 6 items', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(6);
    });
  });

  test('TC-022 - Cart state persists after navigating away and back', async ({ page }) => {
    await test.step('Given the user has added "Sauce Labs Backpack" to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user navigates to a product detail page and back', async () => {
      await page.locator('.inventory_item_name').filter({ hasText: 'Sauce Labs Bike Light' }).click();
      await expect(page).toHaveURL(/inventory-item\.html/);
      await page.getByRole('button', { name: 'Back to products' }).click();
    });

    await test.step('Then the cart badge should still display "1" and Backpack should show "Remove"', async () => {
      await expect(page).toHaveURL(TEST_DATA.inventoryUrl);
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
    });

    await test.step('When the user clicks the shopping cart icon', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should contain "Sauce Labs Backpack"', async () => {
      await expect(page.locator('.cart_item').filter({ hasText: 'Sauce Labs Backpack' })).toBeVisible();
    });
  });
});

// ===========================
// Feature: Logout
// ===========================
test.describe('Feature: Logout', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginAsStandardUser(loginPage);
  });

  test('TC-023 - Successful logout from inventory page', async ({ page }) => {
    await test.step('When the user clicks the hamburger menu and then Logout', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
    });

    await test.step('Then the user should be redirected to the login page', async () => {
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
      await expect(loginPage.usernameInput).toHaveValue('');
      await expect(loginPage.passwordInput).toHaveValue('');
      await expect(loginPage.loginButton).toBeVisible();
    });
  });

  test('TC-024 - Logout clears session and prevents back-navigation', async ({ page }) => {
    await test.step('Given the user has added "Sauce Labs Backpack" to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user logs out', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
    });

    await test.step('When the user navigates directly to the inventory page', async () => {
      await page.goto(TEST_DATA.inventoryUrl);
    });

    await test.step('Then the user should be redirected back to login with an error message', async () => {
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
      await loginPage.expectErrorMessage(
        "Epic sadface: You can only access '/inventory.html' when you are logged in."
      );
    });
  });

  test('TC-025 - Logout from cart page', async ({ page }) => {
    await test.step('Given the user has added a product and is on the cart page', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL(TEST_DATA.cartUrl);
    });

    await test.step('When the user logs out from the cart page', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
    });

    await test.step('Then the user should be redirected to the login page', async () => {
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
      await expect(loginPage.loginButton).toBeVisible();
    });
  });

  test('TC-026 - Sidebar menu can be opened and closed', async ({ page }) => {
    await test.step('When the user clicks the hamburger menu button', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
    });

    await test.step('Then the sidebar should be visible with all expected links', async () => {
      await expect(page.getByRole('link', { name: 'All Items' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'About' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Logout' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Reset App State' })).toBeVisible();
    });

    await test.step('When the user clicks the close menu button', async () => {
      await page.getByRole('button', { name: 'Close Menu' }).click();
    });

    await test.step('Then the sidebar should be hidden', async () => {
      await expect(page.locator('.bm-menu-wrap')).toHaveAttribute('aria-hidden', 'true');
    });
  });
});

// ===========================
// Feature: Complete End-to-End User Journey
// ===========================
test.describe('Feature: Complete End-to-End User Journey', () => {
  let loginPage: LoginPage;

  test('TC-027 - Full happy path: Login → View Products → Add to Cart → Verify Cart → Logout', async ({ page }) => {
    loginPage = new LoginPage(page);

    await test.step('Step 1: Login', async () => {
      await loginPage.goto();
      await loginPage.login(TEST_DATA.standardUser, TEST_DATA.validPassword);
      await expect(page).toHaveURL(TEST_DATA.inventoryUrl);
      await expect(page.locator('.inventory_item')).toHaveCount(6);
    });

    await test.step('Step 2: View Products', async () => {
      const items = page.locator('.inventory_item');
      const count = await items.count();
      for (let i = 0; i < count; i++) {
        const item = items.nth(i);
        await expect(item.locator('.inventory_item_name')).toBeVisible();
        await expect(item.locator('.inventory_item_desc')).toBeVisible();
        await expect(item.locator('.inventory_item_price')).toBeVisible();
        await expect(item.locator('img')).toBeVisible();
      }
      const backpackItem = page.locator('.inventory_item').filter({ hasText: 'Sauce Labs Backpack' });
      await expect(backpackItem.locator('.inventory_item_price')).toHaveText('$29.99');
    });

    await test.step('Step 3: Add to Cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();

      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('2');
    });

    await test.step('Step 4: Verify Cart', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL(TEST_DATA.cartUrl);
      await expect(page.locator('.cart_item')).toHaveCount(2);

      const backpackCartItem = page.locator('.cart_item').filter({ hasText: 'Sauce Labs Backpack' });
      await expect(backpackCartItem.locator('.inventory_item_price')).toHaveText('$29.99');

      const bikeLightCartItem = page.locator('.cart_item').filter({ hasText: 'Sauce Labs Bike Light' });
      await expect(bikeLightCartItem.locator('.inventory_item_price')).toHaveText('$9.99');
    });

    await test.step('Step 5: Return to Products', async () => {
      await page.getByRole('button', { name: 'Continue Shopping' }).click();
      await expect(page).toHaveURL(TEST_DATA.inventoryUrl);
      await expect(page.locator('.shopping_cart_badge')).toHaveText('2');
    });

    await test.step('Step 6: Logout', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
      await expect(page).toHaveURL(TEST_DATA.baseUrl);
      await expect(loginPage.loginButton).toBeVisible();
    });
  });

  const protectedPages = [
    { url: 'https://www.saucedemo.com/inventory.html', path: '/inventory.html' },
    { url: 'https://www.saucedemo.com/cart.html', path: '/cart.html' },
    { url: 'https://www.saucedemo.com/checkout-step-one.html', path: '/checkout-step-one.html' },
    { url: 'https://www.saucedemo.com/checkout-step-two.html', path: '/checkout-step-two.html' },
  ];

  for (const { url, path } of protectedPages) {
    test(`TC-028 - Unauthorized access to "${path}" should redirect to login`, async ({ page }) => {
      loginPage = new LoginPage(page);

      await test.step(`When the user navigates directly to "${url}" without logging in`, async () => {
        await page.goto(url);
      });

      await test.step('Then the user should be redirected to login with an error message', async () => {
        await expect(page).toHaveURL(TEST_DATA.baseUrl);
        await loginPage.expectErrorMessage(
          `Epic sadface: You can only access '${path}' when you are logged in.`
        );
      });
    });
  }

  test('TC-029 - Reset App State clears the cart', async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginAsStandardUser(loginPage);

    await test.step('Given the user has added two products to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('2');
    });

    await test.step('When the user clicks "Reset App State" via the sidebar menu', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Reset App State' }).click();
      await page.getByRole('button', { name: 'Close Menu' }).click();
    });

    await test.step('Then the shopping cart badge should not be displayed', async () => {
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });

    await test.step('When the user navigates to the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should contain 0 items', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(0);
    });
  });

  test('TC-030 - Continue Shopping button returns user to inventory from cart', async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginAsStandardUser(loginPage);

    await test.step('Given the user is on the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL(TEST_DATA.cartUrl);
    });

    await test.step('When the user clicks the "Continue Shopping" button', async () => {
      await page.getByRole('button', { name: 'Continue Shopping' }).click();
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(TEST_DATA.inventoryUrl);
      await expect(page.locator('.inventory_list')).toBeVisible();
    });
  });
});