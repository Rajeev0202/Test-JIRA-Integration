import { test, expect } from '@playwright/test';
import { SaucedemoPage } from '../pages/saucedemo-page';

// Test data
const TEST_DATA = {
  validUser: { username: 'standard_user', password: 'secret_sauce' },
  lockedUser: { username: 'locked_out_user', password: 'secret_sauce' },
  invalidUser: { username: 'invalid_user', password: 'wrong_password' },
  performanceUser: { username: 'performance_glitch_user', password: 'secret_sauce' },
  problemUser: { username: 'problem_user', password: 'secret_sauce' },
  errorUser: { username: 'error_user', password: 'secret_sauce' },
  visualUser: { username: 'visual_user', password: 'secret_sauce' },
  products: [
    { name: 'Sauce Labs Backpack', price: '$29.99' },
    { name: 'Sauce Labs Bike Light', price: '$9.99' },
    { name: 'Sauce Labs Bolt T-Shirt', price: '$15.99' },
    { name: 'Sauce Labs Fleece Jacket', price: '$49.99' },
    { name: 'Sauce Labs Onesie', price: '$7.99' },
    { name: 'Test.allTheThings() T-Shirt (Red)', price: '$15.99' },
  ],
};

/**
 * Helper: login with given credentials
 */
async function login(page: import('@playwright/test').Page, username: string, password: string) {
  await page.getByPlaceholder('Username').fill(username);
  await page.getByPlaceholder('Password').fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

// ─────────────────────────────────────────────────────────────────────────────
// Feature: Authentication
// ─────────────────────────────────────────────────────────────────────────────
test.describe('Authentication', () => {
  let saucedemoPage: SaucedemoPage;

  test.beforeEach(async ({ page }) => {
    saucedemoPage = new SaucedemoPage(page);
    await saucedemoPage.goto();
  });

  test('TC-001 - Successful login with valid credentials', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await saucedemoPage.expectToBeOnPage();
    });

    await test.step('When the user enters valid credentials and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.validUser.username);
      await page.getByPlaceholder('Password').fill(TEST_DATA.validUser.password);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('And the page should display the app logo and inventory list', async () => {
      await expect(page.getByText('Swag Labs')).toBeVisible();
      await expect(page.locator('[data-test="inventory-list"]')).toBeVisible();
    });
  });

  test('TC-002 - Login rejected for locked-out user', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await saucedemoPage.expectToBeOnPage();
    });

    await test.step('When the user enters locked_out_user credentials and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.lockedUser.username);
      await page.getByPlaceholder('Password').fill(TEST_DATA.lockedUser.password);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should remain on the login page with a locked-out error', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.locator('[data-test="error"]')).toContainText(
        'Epic sadface: Sorry, this user has been locked out.'
      );
    });

    await test.step('And the input fields should have error indicators', async () => {
      await expect(page.locator('.error_icon').first()).toBeVisible();
    });
  });

  test('TC-003 - Login rejected with empty username', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await saucedemoPage.expectToBeOnPage();
    });

    await test.step('When the user leaves username empty and enters a password', async () => {
      await page.getByPlaceholder('Password').fill(TEST_DATA.validUser.password);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then an error message should indicate username is required', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.locator('[data-test="error"]')).toContainText(
        'Epic sadface: Username is required'
      );
    });
  });

  test('TC-004 - Login rejected with empty password', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await saucedemoPage.expectToBeOnPage();
    });

    await test.step('When the user enters a username but leaves password empty', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.validUser.username);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then an error message should indicate password is required', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.locator('[data-test="error"]')).toContainText(
        'Epic sadface: Password is required'
      );
    });
  });

  test('TC-005 - Login rejected with both fields empty', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await saucedemoPage.expectToBeOnPage();
    });

    await test.step('When the user clicks Login without entering any credentials', async () => {
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then an error message should indicate username is required', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.locator('[data-test="error"]')).toContainText(
        'Epic sadface: Username is required'
      );
    });
  });

  test('TC-006 - Login rejected with invalid credentials', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await saucedemoPage.expectToBeOnPage();
    });

    await test.step('When the user enters invalid credentials and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.invalidUser.username);
      await page.getByPlaceholder('Password').fill(TEST_DATA.invalidUser.password);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then an error message should indicate credentials do not match', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.locator('[data-test="error"]')).toContainText(
        'Epic sadface: Username and password do not match any user in this service'
      );
    });
  });

  test('TC-007 - Error message can be dismissed', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await saucedemoPage.expectToBeOnPage();
    });

    await test.step('When the user clicks Login without entering any credentials', async () => {
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then an error message should be displayed', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText(
        'Epic sadface: Username is required'
      );
    });

    await test.step('When the user clicks the error message close button', async () => {
      await page.locator('[data-test="error-button"]').click();
    });

    await test.step('Then the error message should no longer be visible', async () => {
      await expect(page.locator('[data-test="error"]')).not.toBeVisible();
    });
  });

  const userLoginScenarios = [
    { username: 'standard_user', password: 'secret_sauce', shouldSucceed: true },
    { username: 'locked_out_user', password: 'secret_sauce', shouldSucceed: false },
    { username: 'problem_user', password: 'secret_sauce', shouldSucceed: true },
    { username: 'performance_glitch_user', password: 'secret_sauce', shouldSucceed: true },
    { username: 'error_user', password: 'secret_sauce', shouldSucceed: true },
    { username: 'visual_user', password: 'secret_sauce', shouldSucceed: true },
  ];

  for (const scenario of userLoginScenarios) {
    test(`TC-008 - Login with user type: ${scenario.username}`, async ({ page }) => {
      await test.step('Given the user is on the SauceDemo login page', async () => {
        await saucedemoPage.expectToBeOnPage();
      });

      await test.step(`When the user enters "${scenario.username}" credentials and clicks Login`, async () => {
        await page.getByPlaceholder('Username').fill(scenario.username);
        await page.getByPlaceholder('Password').fill(scenario.password);
        await page.getByRole('button', { name: 'Login' }).click();
      });

      if (scenario.shouldSucceed) {
        await test.step('Then the user should be redirected to the inventory page', async () => {
          await expect(page).toHaveURL(/inventory/);
        });
      } else {
        await test.step('Then the user should remain on the login page with an error', async () => {
          await expect(page).toHaveURL('https://www.saucedemo.com/');
          await expect(page.locator('[data-test="error"]')).toBeVisible();
        });
      }
    });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Feature: View Products (Inventory Page)
// ─────────────────────────────────────────────────────────────────────────────
test.describe('View Products (Inventory Page)', () => {
  let saucedemoPage: SaucedemoPage;

  test.beforeEach(async ({ page }) => {
    saucedemoPage = new SaucedemoPage(page);
    await saucedemoPage.goto();
    await login(page, TEST_DATA.validUser.username, TEST_DATA.validUser.password);
    await expect(page).toHaveURL(/inventory/);
  });

  test('TC-009 - Inventory page displays all products after login', async ({ page }) => {
    await test.step('Then the page title should display "Products"', async () => {
      await expect(page.locator('[data-test="title"]')).toHaveText('Products');
    });

    await test.step('And the inventory should display exactly 6 product items', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(6);
    });

    await test.step('And each product item should have a name, price, image, and Add to cart button', async () => {
      const items = page.locator('[data-test="inventory-item"]');
      const count = await items.count();
      for (let i = 0; i < count; i++) {
        const item = items.nth(i);
        await expect(item.locator('[data-test="inventory-item-name"]')).toBeVisible();
        await expect(item.locator('[data-test="inventory-item-price"]')).toBeVisible();
        await expect(item.locator('img.inventory_item_img')).toBeVisible();
        await expect(item.getByRole('button', { name: 'Add to cart' })).toBeVisible();
      }
    });
  });

  test('TC-010 - Product details are correctly displayed', async ({ page }) => {
    for (const product of TEST_DATA.products) {
      await test.step(`Then the product "${product.name}" should be visible with price "${product.price}"`, async () => {
        await expect(page.getByText(product.name)).toBeVisible();
        // Verify the price exists in the context of the product item
        const productItem = page.locator('[data-test="inventory-item"]', {
          has: page.getByText(product.name, { exact: true }),
        });
        await expect(productItem.locator('[data-test="inventory-item-price"]')).toHaveText(product.price);
      });
    }
  });

  test('TC-011 - Sort products by price (low to high)', async ({ page }) => {
    await test.step('When the user selects "Price (low to high)" from the sort dropdown', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('lohi');
    });

    await test.step('Then the first product should have price "$7.99"', async () => {
      await expect(page.locator('[data-test="inventory-item-price"]').first()).toHaveText('$7.99');
    });

    await test.step('And the last product should have price "$49.99"', async () => {
      await expect(page.locator('[data-test="inventory-item-price"]').last()).toHaveText('$49.99');
    });

    await test.step('And products should be in ascending price order', async () => {
      const priceElements = page.locator('[data-test="inventory-item-price"]');
      const priceTexts = await priceElements.allTextContents();
      const prices = priceTexts.map((p) => parseFloat(p.replace('$', '')));
      for (let i = 1; i < prices.length; i++) {
        expect(prices[i]).toBeGreaterThanOrEqual(prices[i - 1]);
      }
    });
  });

  test('TC-012 - Sort products by price (high to low)', async ({ page }) => {
    await test.step('When the user selects "Price (high to low)" from the sort dropdown', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('hilo');
    });

    await test.step('Then the first product should have price "$49.99"', async () => {
      await expect(page.locator('[data-test="inventory-item-price"]').first()).toHaveText('$49.99');
    });

    await test.step('And the last product should have price "$7.99"', async () => {
      await expect(page.locator('[data-test="inventory-item-price"]').last()).toHaveText('$7.99');
    });

    await test.step('And products should be in descending price order', async () => {
      const priceElements = page.locator('[data-test="inventory-item-price"]');
      const priceTexts = await priceElements.allTextContents();
      const prices = priceTexts.map((p) => parseFloat(p.replace('$', '')));
      for (let i = 1; i < prices.length; i++) {
        expect(prices[i]).toBeLessThanOrEqual(prices[i - 1]);
      }
    });
  });

  test('TC-013 - Sort products by name (A to Z)', async ({ page }) => {
    await test.step('When the user selects "Name (A to Z)" from the sort dropdown', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('az');
    });

    await test.step('Then the first product should be "Sauce Labs Backpack"', async () => {
      await expect(page.locator('[data-test="inventory-item-name"]').first()).toHaveText('Sauce Labs Backpack');
    });

    await test.step('And the last product should be "Test.allTheThings() T-Shirt (Red)"', async () => {
      await expect(page.locator('[data-test="inventory-item-name"]').last()).toHaveText(
        'Test.allTheThings() T-Shirt (Red)'
      );
    });

    await test.step('And products should be in alphabetical A-Z order', async () => {
      const nameElements = page.locator('[data-test="inventory-item-name"]');
      const names = await nameElements.allTextContents();
      const sorted = [...names].sort((a, b) => a.localeCompare(b));
      expect(names).toEqual(sorted);
    });
  });

  test('TC-014 - Sort products by name (Z to A)', async ({ page }) => {
    await test.step('When the user selects "Name (Z to A)" from the sort dropdown', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('za');
    });

    await test.step('Then the first product should be "Test.allTheThings() T-Shirt (Red)"', async () => {
      await expect(page.locator('[data-test="inventory-item-name"]').first()).toHaveText(
        'Test.allTheThings() T-Shirt (Red)'
      );
    });

    await test.step('And the last product should be "Sauce Labs Backpack"', async () => {
      await expect(page.locator('[data-test="inventory-item-name"]').last()).toHaveText('Sauce Labs Backpack');
    });

    await test.step('And products should be in alphabetical Z-A order', async () => {
      const nameElements = page.locator('[data-test="inventory-item-name"]');
      const names = await nameElements.allTextContents();
      const sorted = [...names].sort((a, b) => b.localeCompare(a));
      expect(names).toEqual(sorted);
    });
  });

  test('TC-015 - Navigate to product detail page by clicking product name', async ({ page }) => {
    await test.step('When the user clicks on the product name "Sauce Labs Backpack"', async () => {
      await page.getByText('Sauce Labs Backpack').click();
    });

    await test.step('Then the user should be on the product detail page', async () => {
      await expect(page).toHaveURL(/inventory-item\.html/);
    });

    await test.step('And the product detail should display correct name and price', async () => {
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Backpack');
      await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText('$29.99');
    });

    await test.step('And a product description should be visible', async () => {
      await expect(page.locator('[data-test="inventory-item-desc"]')).toBeVisible();
    });

    await test.step('And "Back to products" and "Add to cart" buttons should be visible', async () => {
      await expect(page.locator('[data-test="back-to-products"]')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    });
  });

  test('TC-016 - Navigate back from product detail to inventory', async ({ page }) => {
    await test.step('Given the user has clicked on "Sauce Labs Backpack"', async () => {
      await page.getByText('Sauce Labs Backpack').click();
      await expect(page).toHaveURL(/inventory-item\.html/);
    });

    await test.step('When the user clicks the "Back to products" button', async () => {
      await page.locator('[data-test="back-to-products"]').click();
    });

    await test.step('Then the user should be back on the inventory page with all 6 products', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/inventory.html');
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(6);
    });
  });

  test('TC-017 - Navigate to product detail page by clicking product image', async ({ page }) => {
    await test.step('When the user clicks on the product image for "Sauce Labs Backpack"', async () => {
      await page.locator('[data-test="item-4-img-link"]').click();
    });

    await test.step('Then the user should be on the product detail page', async () => {
      await expect(page).toHaveURL(/inventory-item\.html/);
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Backpack');
    });
  });

  test('TC-018 - Add a product to cart from inventory page', async ({ page }) => {
    await test.step('Given the shopping cart badge is not visible (cart is empty)', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });

    await test.step('When the user clicks "Add to cart" for "Sauce Labs Backpack"', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('Then the button text should change to "Remove"', async () => {
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
    });

    await test.step('And the shopping cart badge should display "1"', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });
  });

  test('TC-019 - Remove a product from cart on inventory page', async ({ page }) => {
    await test.step('Given the user has added "Sauce Labs Backpack" to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('When the user clicks the "Remove" button for "Sauce Labs Backpack"', async () => {
      await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
    });

    await test.step('Then the button text should change back to "Add to cart"', async () => {
      await expect(page.locator('[data-test="add-to-cart-sauce-labs-backpack"]')).toBeVisible();
    });

    await test.step('And the shopping cart badge should no longer be visible', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });
  });

  test('TC-020 - Inventory page is not accessible without login', async ({ page }) => {
    // Use a fresh context to ensure no auth state
    await test.step('Given the user is not logged in', async () => {
      await page.context().clearCookies();
    });

    await test.step('When the user navigates directly to the inventory page', async () => {
      await page.goto('https://www.saucedemo.com/inventory.html');
    });

    await test.step('Then the user should be redirected to the login page with an error', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.locator('[data-test="error"]')).toContainText(
        "Epic sadface: You can only access '/inventory.html' when you are logged in."
      );
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Feature: Logout
// ─────────────────────────────────────────────────────────────────────────────
test.describe('Logout', () => {
  let saucedemoPage: SaucedemoPage;

  test.beforeEach(async ({ page }) => {
    saucedemoPage = new SaucedemoPage(page);
    await saucedemoPage.goto();
    await login(page, TEST_DATA.validUser.username, TEST_DATA.validUser.password);
    await expect(page).toHaveURL(/inventory/);
  });

  test('TC-021 - Successful logout via hamburger menu', async ({ page }) => {
    await test.step('When the user clicks the hamburger menu button', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
    });

    await test.step('And the user clicks the "Logout" link in the sidebar', async () => {
      await page.getByRole('link', { name: 'Logout' }).click();
    });

    await test.step('Then the user should be redirected to the login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('And the login form should be empty and ready', async () => {
      await expect(page.getByPlaceholder('Username')).toHaveValue('');
      await expect(page.getByPlaceholder('Password')).toHaveValue('');
      await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
    });
  });

  test('TC-022 - Session is invalidated after logout', async ({ page }) => {
    await test.step('Given the user has successfully logged out', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('When the user navigates directly to the inventory page', async () => {
      await page.goto('https://www.saucedemo.com/inventory.html');
    });

    await test.step('Then the user should be redirected to the login page with an error', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.locator('[data-test="error"]')).toContainText(
        "Epic sadface: You can only access '/inventory.html' when you are logged in."
      );
    });
  });

  test('TC-023 - Browser back button does not bypass logout', async ({ page }) => {
    await test.step('Given the user has viewed the inventory page and logged out', async () => {
      // Ensure we are on inventory
      await expect(page).toHaveURL(/inventory/);
      // Logout
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('When the user clicks the browser back button', async () => {
      await page.goBack();
    });

    await test.step('Then the user should not be able to view inventory content', async () => {
      // The user should either be on the login page or see an error
      // SauceDemo may show the cached page, so we check for the error on reload
      await page.reload();
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.locator('[data-test="error"]')).toContainText(
        "Epic sadface: You can only access '/inventory.html' when you are logged in."
      );
    });
  });

  test('TC-024 - Hamburger menu displays all navigation options', async ({ page }) => {
    await test.step('When the user clicks the hamburger menu button', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
    });

    await test.step('Then the sidebar should display all navigation links', async () => {
      await expect(page.locator('[data-test="inventory-sidebar-link"]')).toBeVisible();
      await expect(page.locator('[data-test="about-sidebar-link"]')).toBeVisible();
      await expect(page.locator('[data-test="logout-sidebar-link"]')).toBeVisible();
      await expect(page.locator('[data-test="reset-sidebar-link"]')).toBeVisible();
    });

    await test.step('And a close menu button should be visible', async () => {
      await expect(page.getByRole('button', { name: 'Close Menu' })).toBeVisible();
    });
  });

  test('TC-025 - Close hamburger menu without logging out', async ({ page }) => {
    await test.step('When the user opens the hamburger menu', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
    });

    await test.step('And the sidebar navigation menu becomes visible', async () => {
      await expect(page.locator('[data-test="logout-sidebar-link"]')).toBeVisible();
    });

    await test.step('And the user clicks the close menu button', async () => {
      await page.getByRole('button', { name: 'Close Menu' }).click();
    });

    await test.step('Then the user should remain on the inventory page with items visible', async () => {
      await expect(page).toHaveURL(/inventory/);
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(6);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Feature: End-to-End Complete Flow
// ─────────────────────────────────────────────────────────────────────────────
test.describe('End-to-End Complete Flow', () => {
  let saucedemoPage: SaucedemoPage;

  test.beforeEach(async ({ page }) => {
    saucedemoPage = new SaucedemoPage(page);
  });

  test('TC-026 - Complete flow: Login → View Products → Logout', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await saucedemoPage.goto();
      await saucedemoPage.expectToBeOnPage();
    });

    await test.step('Step 1: Login with valid credentials', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.validUser.username);
      await page.getByPlaceholder('Password').fill(TEST_DATA.validUser.password);
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL('https://www.saucedemo.com/inventory.html');
      await expect(page.locator('[data-test="title"]')).toHaveText('Products');
    });

    await test.step('Step 2: View Products - verify 6 items with details', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(6);

      const items = page.locator('[data-test="inventory-item"]');
      const count = await items.count();
      for (let i = 0; i < count; i++) {
        const item = items.nth(i);
        await expect(item.locator('[data-test="inventory-item-name"]')).toBeVisible();
        await expect(item.locator('[data-test="inventory-item-price"]')).toBeVisible();
        await expect(item.locator('img.inventory_item_img')).toBeVisible();
        await expect(item.getByRole('button', { name: 'Add to cart' })).toBeVisible();
      }
    });

    await test.step('Step 3: Interact with a product - view details and go back', async () => {
      await page.getByText('Sauce Labs Backpack').click();
      await expect(page).toHaveURL(/inventory-item\.html/);
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Backpack');
      await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText('$29.99');
      await page.locator('[data-test="back-to-products"]').click();
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('Step 4: Logout via hamburger menu', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
      await expect(page.getByPlaceholder('Username')).toHaveValue('');
    });
  });

  test('TC-027 - Login with performance_glitch_user and verify products load', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await saucedemoPage.goto();
      await saucedemoPage.expectToBeOnPage();
    });

    await test.step('When the user logs in as performance_glitch_user', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.performanceUser.username);
      await page.getByPlaceholder('Password').fill(TEST_DATA.performanceUser.password);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should eventually be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('And exactly 6 products should be displayed with names and prices', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(6);

      const names = page.locator('[data-test="inventory-item-name"]');
      const prices = page.locator('[data-test="inventory-item-price"]');
      await expect(names).toHaveCount(6);
      await expect(prices).toHaveCount(6);
    });

    await test.step('When the user logs out', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });
  });

  test('TC-028 - Cart badge persists across page navigation', async ({ page }) => {
    await test.step('Given the user has logged in and is on the inventory page', async () => {
      await saucedemoPage.goto();
      await login(page, TEST_DATA.validUser.username, TEST_DATA.validUser.password);
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('When the user adds "Sauce Labs Backpack" to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('And navigates to "Sauce Labs Bike Light" product detail page', async () => {
      await page.getByText('Sauce Labs Bike Light').click();
      await expect(page).toHaveURL(/inventory-item\.html/);
    });

    await test.step('Then the cart badge should still display "1" on the product detail page', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('When the user clicks "Back to products"', async () => {
      await page.locator('[data-test="back-to-products"]').click();
    });

    await test.step('Then the cart badge should still display "1" on the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });
  });
});