import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/saucedemo-page';

// Test data
const TEST_USERS = {
  standard: { username: 'standard_user', password: 'secret_sauce' },
  lockedOut: { username: 'locked_out_user', password: 'secret_sauce' },
  problem: { username: 'problem_user', password: 'secret_sauce' },
  performanceGlitch: { username: 'performance_glitch_user', password: 'secret_sauce' },
  invalid: { username: 'invalid_user', password: 'secret_sauce' },
  wrongPassword: { username: 'standard_user', password: 'wrong_password' },
};

/**
 * Helper: Login and navigate to inventory page
 */
async function loginAsStandardUser(loginPage: LoginPage): Promise<void> {
  await loginPage.login(TEST_USERS.standard.username, TEST_USERS.standard.password);
  await expect(loginPage.page).toHaveURL(/inventory/);
}

/**
 * Helper: Perform logout (open menu, click logout)
 */
async function performLogout(page: import('@playwright/test').Page): Promise<void> {
  await page.getByRole('button', { name: 'Open Menu' }).click();
  await expect(page.getByRole('link', { name: 'Logout' })).toBeVisible();
  await page.getByRole('link', { name: 'Logout' }).click();
}

test.describe('Feature: User Login', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('TC-001 - Successful login with standard user credentials', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
      await expect(loginPage.usernameInput).toBeVisible();
      await expect(loginPage.passwordInput).toBeVisible();
      await loginPage.expectLoginButtonVisible();
    });

    await test.step('When the user enters valid credentials and clicks Login', async () => {
      await loginPage.login(TEST_USERS.standard.username, TEST_USERS.standard.password);
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/inventory.html');
      await expect(page.locator('.title')).toHaveText('Products');
    });
  });

  test('TC-002 - Login rejected for locked-out user', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters locked_out_user credentials and clicks Login', async () => {
      await loginPage.login(TEST_USERS.lockedOut.username, TEST_USERS.lockedOut.password);
    });

    await test.step('Then the user should remain on the login page with a locked-out error', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await loginPage.expectErrorMessage('Sorry, this user has been locked out');
    });
  });

  test('TC-003 - Login fails with empty username and password', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user leaves both fields empty and clicks Login', async () => {
      await loginPage.clickLogin();
    });

    await test.step('Then an error message should indicate username is required', async () => {
      await loginPage.expectErrorMessage('Username is required');
    });
  });

  test('TC-004 - Login fails with valid username and empty password', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters a username but leaves password empty and clicks Login', async () => {
      await loginPage.fillUsername(TEST_USERS.standard.username);
      await loginPage.clickLogin();
    });

    await test.step('Then an error message should indicate password is required', async () => {
      await loginPage.expectErrorMessage('Password is required');
    });
  });

  test('TC-005 - Login fails with invalid username and valid password', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters invalid username with valid password and clicks Login', async () => {
      await loginPage.login(TEST_USERS.invalid.username, TEST_USERS.invalid.password);
    });

    await test.step('Then an error message should indicate credentials do not match', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await loginPage.expectErrorMessage('Username and password do not match');
    });
  });

  test('TC-006 - Login fails with valid username and incorrect password', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user enters valid username with wrong password and clicks Login', async () => {
      await loginPage.login(TEST_USERS.wrongPassword.username, TEST_USERS.wrongPassword.password);
    });

    await test.step('Then an error message should indicate credentials do not match', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await loginPage.expectErrorMessage('Username and password do not match');
    });
  });

  test.describe('TC-007 - Login with multiple user types (Data-Driven)', () => {
    const loginTestData = [
      {
        username: 'standard_user',
        password: 'secret_sauce',
        expectedUrl: 'https://www.saucedemo.com/inventory.html',
        shouldSucceed: true,
        description: 'standard_user - successful login',
      },
      {
        username: 'locked_out_user',
        password: 'secret_sauce',
        expectedUrl: 'https://www.saucedemo.com/',
        shouldSucceed: false,
        errorText: 'Sorry, this user has been locked out',
        description: 'locked_out_user - locked out error',
      },
      {
        username: 'problem_user',
        password: 'secret_sauce',
        expectedUrl: 'https://www.saucedemo.com/inventory.html',
        shouldSucceed: true,
        description: 'problem_user - successful login',
      },
      {
        username: 'performance_glitch_user',
        password: 'secret_sauce',
        expectedUrl: 'https://www.saucedemo.com/inventory.html',
        shouldSucceed: true,
        description: 'performance_glitch_user - successful login (delayed)',
      },
      {
        username: 'invalid_user',
        password: 'secret_sauce',
        expectedUrl: 'https://www.saucedemo.com/',
        shouldSucceed: false,
        errorText: 'Username and password do not match',
        description: 'invalid_user - credentials mismatch error',
      },
      {
        username: 'standard_user',
        password: 'wrong_pass',
        expectedUrl: 'https://www.saucedemo.com/',
        shouldSucceed: false,
        errorText: 'Username and password do not match',
        description: 'standard_user with wrong password - credentials mismatch error',
      },
      {
        username: '',
        password: '',
        expectedUrl: 'https://www.saucedemo.com/',
        shouldSucceed: false,
        errorText: 'Username is required',
        description: 'empty credentials - username required error',
      },
      {
        username: 'standard_user',
        password: '',
        expectedUrl: 'https://www.saucedemo.com/',
        shouldSucceed: false,
        errorText: 'Password is required',
        description: 'empty password - password required error',
      },
    ];

    for (const data of loginTestData) {
      test(`Login: ${data.description}`, async ({ page }) => {
        await test.step('Given the user is on the SauceDemo login page', async () => {
          await loginPage.expectToBeOnPage();
        });

        await test.step(`When the user enters "${data.username}" / "${data.password}" and clicks Login`, async () => {
          if (data.username) {
            await loginPage.fillUsername(data.username);
          }
          if (data.password) {
            await loginPage.fillPassword(data.password);
          }
          await loginPage.clickLogin();
        });

        await test.step(`Then the result should match expected outcome`, async () => {
          await expect(page).toHaveURL(data.expectedUrl);
          if (!data.shouldSucceed && data.errorText) {
            await loginPage.expectErrorMessage(data.errorText);
          }
        });
      });
    }
  });
});

test.describe('Feature: Add Items to Cart', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginAsStandardUser(loginPage);
  });

  test('TC-008 - Add a single product to the cart from inventory page', async ({ page }) => {
    await test.step('Given the user is on the inventory page and the cart is empty', async () => {
      await expect(page).toHaveURL(/inventory/);
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });

    await test.step('When the user clicks Add to cart for Sauce Labs Backpack', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('Then the button should change to Remove and cart badge should display 1', async () => {
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });
  });

  test('TC-009 - Add multiple products to the cart', async ({ page }) => {
    await test.step('Given the user is on the inventory page and the cart is empty', async () => {
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });

    await test.step('When the user adds Sauce Labs Backpack, Bike Light, and Bolt T-Shirt to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bolt-t-shirt"]').click();
    });

    await test.step('Then the cart badge should display 3 and all buttons should show Remove', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('3');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
      await expect(page.locator('[data-test="remove-sauce-labs-bike-light"]')).toBeVisible();
      await expect(page.locator('[data-test="remove-sauce-labs-bolt-t-shirt"]')).toBeVisible();
    });
  });

  test('TC-010 - Remove a product from the cart on inventory page', async ({ page }) => {
    await test.step('Given the user has added Sauce Labs Backpack to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user clicks the Remove button for Sauce Labs Backpack', async () => {
      await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
    });

    await test.step('Then the button should change back to Add to cart and cart badge should not be visible', async () => {
      await expect(page.locator('[data-test="add-to-cart-sauce-labs-backpack"]')).toBeVisible();
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });
  });

  test('TC-011 - Verify added product appears in cart page', async ({ page }) => {
    await test.step('Given the user is on the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('When the user adds Sauce Labs Backpack and navigates to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart page should show the product with correct details', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/cart.html');
      await expect(page.locator('.cart_item')).toHaveCount(1);
      await expect(page.locator('.inventory_item_name')).toHaveText('Sauce Labs Backpack');
      await expect(page.locator('.cart_quantity')).toHaveText('1');
      await expect(page.locator('.inventory_item_price')).toHaveText('$29.99');
    });
  });

  test('TC-012 - Remove a product from the cart page', async ({ page }) => {
    await test.step('Given the user has added Sauce Labs Backpack and is on the cart page', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL('https://www.saucedemo.com/cart.html');
    });

    await test.step('When the user clicks the Remove button for Sauce Labs Backpack', async () => {
      await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
    });

    await test.step('Then the cart should be empty and the badge should not be visible', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(0);
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });
  });

  test('TC-013 - Continue shopping from cart page returns to inventory', async ({ page }) => {
    await test.step('Given the user is on the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL('https://www.saucedemo.com/cart.html');
    });

    await test.step('When the user clicks the Continue Shopping button', async () => {
      await page.locator('[data-test="continue-shopping"]').click();
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/inventory.html');
    });
  });

  test('TC-014 - Cart badge persists after navigating between pages', async ({ page }) => {
    await test.step('Given the user adds Sauce Labs Backpack to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user navigates to the cart page and back to inventory', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL('https://www.saucedemo.com/cart.html');
      await page.locator('[data-test="continue-shopping"]').click();
      await expect(page).toHaveURL('https://www.saucedemo.com/inventory.html');
    });

    await test.step('Then the cart badge should still display 1 and button should show Remove', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
    });
  });

  test('TC-015 - Add product to cart from product detail page', async ({ page }) => {
    await test.step('Given the user is on the inventory page with an empty cart', async () => {
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });

    await test.step('When the user clicks on the Sauce Labs Backpack product name', async () => {
      await page.locator('[data-test="item-4-title-link"]').click();
    });

    await test.step('Then the user should be on the product detail page', async () => {
      await expect(page).toHaveURL(/inventory-item/);
    });

    await test.step('When the user clicks Add to cart on the product detail page', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
    });

    await test.step('Then the button should change to Remove and cart badge should display 1', async () => {
      await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });
  });
});

test.describe('Feature: User Logout', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginAsStandardUser(loginPage);
  });

  test('TC-016 - Successful logout from inventory page', async ({ page }) => {
    await test.step('Given the user is logged in and on the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('When the user opens the menu and clicks Logout', async () => {
      await performLogout(page);
    });

    await test.step('Then the user should be redirected to the login page with login elements visible', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(loginPage.usernameInput).toBeVisible();
      await expect(loginPage.passwordInput).toBeVisible();
      await loginPage.expectLoginButtonVisible();
    });
  });

  test('TC-017 - Logout clears session and prevents back-navigation to inventory', async ({ page }) => {
    await test.step('Given the user is logged in and on the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('When the user logs out', async () => {
      await performLogout(page);
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('And the user navigates back using the browser back button', async () => {
      await page.goBack();
    });

    await test.step('Then the user should NOT be able to access the inventory page and see an error', async () => {
      await loginPage.expectErrorMessage("You can only access '/inventory.html' when you are logged in");
    });
  });

  test('TC-018 - Logout from cart page', async ({ page }) => {
    await test.step('Given the user is on the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL('https://www.saucedemo.com/cart.html');
    });

    await test.step('When the user opens the menu and clicks Logout', async () => {
      await performLogout(page);
    });

    await test.step('Then the user should be redirected to the login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await loginPage.expectLoginButtonVisible();
    });
  });

  test('TC-019 - Cart state persists after logout and re-login', async ({ page }) => {
    await test.step('Given the user adds Sauce Labs Backpack to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user logs out', async () => {
      await performLogout(page);
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('And the user logs in again as standard_user', async () => {
      await loginPage.login(TEST_USERS.standard.username, TEST_USERS.standard.password);
    });

    await test.step('Then the cart should persist with the previously added item', async () => {
      await expect(page).toHaveURL(/inventory/);
      // SauceDemo persists cart state for the same user across sessions
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
    });
  });

  test('TC-020 - Close sidebar menu without logging out', async ({ page }) => {
    await test.step('Given the user is on the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('When the user opens the menu', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await expect(page.getByRole('link', { name: 'Logout' })).toBeVisible();
    });

    await test.step('And the user clicks the Close Menu button', async () => {
      await page.getByRole('button', { name: 'Close Menu' }).click();
    });

    await test.step('Then the sidebar should close and the user should remain on the inventory page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/inventory.html');
    });
  });
});

test.describe('Feature: Full E2E User Journey', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
  });

  test('TC-021 - Complete end-to-end user journey: Login → Add to Cart → Logout', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await loginPage.goto();
      await loginPage.expectToBeOnPage();
    });

    await test.step('When the user logs in with standard_user credentials', async () => {
      await loginPage.login(TEST_USERS.standard.username, TEST_USERS.standard.password);
    });

    await test.step('Then the user should be on the inventory page with Products heading', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/inventory.html');
      await expect(page.locator('.title')).toHaveText('Products');
    });

    await test.step('When the user adds Sauce Labs Backpack to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('Then the cart badge should display 1 and button should show Remove', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
    });

    await test.step('When the user adds Sauce Labs Bike Light to the cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
    });

    await test.step('Then the cart badge should display 2', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('2');
    });

    await test.step('When the user navigates to the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should contain 2 items with the correct product names', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/cart.html');
      await expect(page.locator('.cart_item')).toHaveCount(2);
      await expect(page.locator('.inventory_item_name').nth(0)).toContainText('Sauce Labs Backpack');
      await expect(page.locator('.inventory_item_name').nth(1)).toContainText('Sauce Labs Bike Light');
    });

    await test.step('When the user opens the menu and clicks Logout', async () => {
      await performLogout(page);
    });

    await test.step('Then the user should be redirected to the login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(loginPage.usernameInput).toBeVisible();
      await loginPage.expectLoginButtonVisible();
    });
  });
});

test.describe('Feature: Security - Unauthenticated Access', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
  });

  test('TC-022 - Unauthenticated user cannot access inventory page directly', async ({ page }) => {
    await test.step('Given the user has no active session', async () => {
      // Fresh browser context, no prior login
    });

    await test.step('When the user navigates directly to the inventory page', async () => {
      await page.goto('https://www.saucedemo.com/inventory.html');
    });

    await test.step('Then the user should be redirected to the login page with an error', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await loginPage.expectErrorMessage("You can only access '/inventory.html' when you are logged in");
    });
  });

  test('TC-023 - Unauthenticated user cannot access cart page directly', async ({ page }) => {
    await test.step('Given the user has no active session', async () => {
      // Fresh browser context, no prior login
    });

    await test.step('When the user navigates directly to the cart page', async () => {
      await page.goto('https://www.saucedemo.com/cart.html');
    });

    await test.step('Then the user should be redirected to the login page with an error', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await loginPage.expectErrorMessage("You can only access '/cart.html' when you are logged in");
    });
  });
});