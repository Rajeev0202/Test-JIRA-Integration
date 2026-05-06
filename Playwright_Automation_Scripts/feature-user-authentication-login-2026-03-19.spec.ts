import { test, expect } from '@playwright/test';
import { GenericpagePage } from '../pages/genericpage-page';

// Centralized test data
const TEST_DATA = {
  credentials: {
    standardUser: 'standard_user',
    lockedOutUser: 'locked_out_user',
    problemUser: 'problem_user',
    performanceGlitchUser: 'performance_glitch_user',
    validPassword: 'secret_sauce',
    invalidUser: 'invalid_user',
    invalidPassword: 'wrong_password',
  },
  products: {
    backpack: {
      name: 'Sauce Labs Backpack',
      price: '$29.99',
      addToCartSelector: '[data-test="add-to-cart-sauce-labs-backpack"]',
      removeSelector: '[data-test="remove-sauce-labs-backpack"]',
    },
    bikeLight: {
      name: 'Sauce Labs Bike Light',
      price: '$9.99',
      addToCartSelector: '[data-test="add-to-cart-sauce-labs-bike-light"]',
      removeSelector: '[data-test="remove-sauce-labs-bike-light"]',
    },
    boltTShirt: {
      name: 'Sauce Labs Bolt T-Shirt',
      price: '$15.99',
      addToCartSelector: '[data-test="add-to-cart-sauce-labs-bolt-t-shirt"]',
      removeSelector: '[data-test="remove-sauce-labs-bolt-t-shirt"]',
    },
    fleeceJacket: {
      name: 'Sauce Labs Fleece Jacket',
      price: '$49.99',
      addToCartSelector: '[data-test="add-to-cart-sauce-labs-fleece-jacket"]',
      removeSelector: '[data-test="remove-sauce-labs-fleece-jacket"]',
    },
    onesie: {
      name: 'Sauce Labs Onesie',
      price: '$7.99',
      addToCartSelector: '[data-test="add-to-cart-sauce-labs-onesie"]',
      removeSelector: '[data-test="remove-sauce-labs-onesie"]',
    },
  },
  errors: {
    usernameRequired: 'Epic sadface: Username is required',
    passwordRequired: 'Epic sadface: Password is required',
    credentialsMismatch: 'Epic sadface: Username and password do not match any user in this service',
    lockedOut: 'Epic sadface: Sorry, this user has been locked out.',
  },
};

/** Helper to login */
async function login(page: import('@playwright/test').Page, username: string, password: string) {
  await page.getByPlaceholder('Username').fill(username);
  await page.getByPlaceholder('Password').fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

/** Helper to login as standard user and land on inventory */
async function loginAsStandardUser(page: import('@playwright/test').Page) {
  await login(page, TEST_DATA.credentials.standardUser, TEST_DATA.credentials.validPassword);
  await expect(page).toHaveURL(/inventory/);
}

test.describe('Feature: User Authentication (Login)', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
    await page.goto('https://www.saucedemo.com/');
  });

  test('TC-001 - Successful login with valid standard user credentials', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('When the user enters valid credentials and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.credentials.standardUser);
      await page.getByPlaceholder('Password').fill(TEST_DATA.credentials.validPassword);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should be redirected to the inventory page with Products heading', async () => {
      await expect(page).toHaveURL(/inventory\.html/);
      await expect(page.getByText('Products')).toHaveText('Products');
    });
  });

  test('TC-002 - Login fails for locked-out user', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('When the user enters locked_out_user credentials and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.credentials.lockedOutUser);
      await page.getByPlaceholder('Password').fill(TEST_DATA.credentials.validPassword);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should remain on the login page with a locked out error', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.locator('[data-test="error"]')).toContainText('locked out');
    });
  });

  test('TC-003 - Login fails with empty username and password', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('When the user clicks Login without entering any credentials', async () => {
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then an error message should display "Username is required"', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Username is required');
    });
  });

  test('TC-004 - Login fails with valid username and empty password', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('When the user enters a valid username but leaves password empty and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.credentials.standardUser);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then an error message should display "Password is required"', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Password is required');
    });
  });

  test('TC-005 - Login fails with invalid username and invalid password', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('When the user enters invalid credentials and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.credentials.invalidUser);
      await page.getByPlaceholder('Password').fill(TEST_DATA.credentials.invalidPassword);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then an error message should display "do not match"', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('do not match');
    });
  });

  const loginTestCases = [
    {
      username: 'standard_user',
      password: 'secret_sauce',
      expectSuccess: true,
      expectedElement: 'Products',
      description: 'standard_user with valid password',
    },
    {
      username: 'locked_out_user',
      password: 'secret_sauce',
      expectSuccess: false,
      expectedElement: TEST_DATA.errors.lockedOut,
      description: 'locked_out_user with valid password',
    },
    {
      username: 'problem_user',
      password: 'secret_sauce',
      expectSuccess: true,
      expectedElement: 'Products',
      description: 'problem_user with valid password',
    },
    {
      username: 'performance_glitch_user',
      password: 'secret_sauce',
      expectSuccess: true,
      expectedElement: 'Products',
      description: 'performance_glitch_user with valid password',
    },
    {
      username: 'invalid_user',
      password: 'wrong_pass',
      expectSuccess: false,
      expectedElement: TEST_DATA.errors.credentialsMismatch,
      description: 'invalid_user with wrong password',
    },
    {
      username: 'standard_user',
      password: 'wrong_pass',
      expectSuccess: false,
      expectedElement: TEST_DATA.errors.credentialsMismatch,
      description: 'standard_user with wrong password',
    },
    {
      username: '',
      password: 'secret_sauce',
      expectSuccess: false,
      expectedElement: TEST_DATA.errors.usernameRequired,
      description: 'empty username with valid password',
    },
    {
      username: 'standard_user',
      password: '',
      expectSuccess: false,
      expectedElement: TEST_DATA.errors.passwordRequired,
      description: 'standard_user with empty password',
    },
  ];

  for (const tc of loginTestCases) {
    test(`TC-006 - Data-driven login: ${tc.description}`, async ({ page }) => {
      await test.step('Given the user is on the SauceDemo login page', async () => {
        await expect(page).toHaveURL('https://www.saucedemo.com/');
      });

      await test.step(`When the user enters "${tc.username}" / "${tc.password}" and clicks Login`, async () => {
        if (tc.username) {
          await page.getByPlaceholder('Username').fill(tc.username);
        }
        if (tc.password) {
          await page.getByPlaceholder('Password').fill(tc.password);
        }
        await page.getByRole('button', { name: 'Login' }).click();
      });

      await test.step(`Then the result should show "${tc.expectedElement}"`, async () => {
        if (tc.expectSuccess) {
          await expect(page).toHaveURL(/inventory/);
          await expect(page.getByText('Products')).toHaveText('Products');
        } else {
          await expect(page.locator('[data-test="error"]')).toContainText(tc.expectedElement);
        }
      });
    });
  }

  test('TC-007 - Error message can be dismissed by clicking close button', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('When the user clicks Login without entering any credentials', async () => {
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then an error message should be displayed', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Username is required');
    });

    await test.step('When the user clicks the error message close button', async () => {
      await page.locator('[data-test="error-button"]').click();
    });

    await test.step('Then the error message should no longer be visible', async () => {
      await expect(page.locator('[data-test="error"]')).toBeHidden();
    });
  });
});

test.describe('Feature: Add Products to Cart', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
    await page.goto('https://www.saucedemo.com/');
    await loginAsStandardUser(page);
  });

  test('TC-008 - Add a single product to the cart from inventory page', async ({ page }) => {
    await test.step('Given the user is on the inventory page with an empty cart', async () => {
      await expect(page).toHaveURL(/inventory/);
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });

    await test.step('When the user clicks "Add to cart" for Sauce Labs Backpack', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
    });

    await test.step('Then the button should change to "Remove" and cart badge should display "1"', async () => {
      await expect(page.locator(TEST_DATA.products.backpack.removeSelector)).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });
  });

  test('TC-009 - Add multiple products to the cart', async ({ page }) => {
    await test.step('Given the user is on the inventory page with an empty cart', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });

    await test.step('When the user adds Backpack, Bike Light, and Bolt T-Shirt to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
      await page.locator(TEST_DATA.products.bikeLight.addToCartSelector).click();
      await page.locator(TEST_DATA.products.boltTShirt.addToCartSelector).click();
    });

    await test.step('Then the cart badge should display "3" and all buttons should show "Remove"', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('3');
      await expect(page.locator(TEST_DATA.products.backpack.removeSelector)).toBeVisible();
      await expect(page.locator(TEST_DATA.products.bikeLight.removeSelector)).toBeVisible();
      await expect(page.locator(TEST_DATA.products.boltTShirt.removeSelector)).toBeVisible();
    });
  });

  test('TC-010 - Add all six products to the cart', async ({ page }) => {
    await test.step('Given the user is on the inventory page with an empty cart', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });

    await test.step('When the user clicks "Add to cart" for each of the 6 products', async () => {
      const addToCartButtons = page.getByRole('button', { name: 'Add to cart' });
      const count = await addToCartButtons.count();
      for (let i = 0; i < count; i++) {
        await page.getByRole('button', { name: 'Add to cart' }).first().click();
      }
    });

    await test.step('Then the cart badge should display "6" and all buttons should show "Remove"', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('6');
      await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(6);
    });
  });

  test('TC-011 - Verify added product appears in the cart page', async ({ page }) => {
    await test.step('Given the user is on the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('When the user adds Sauce Labs Backpack and navigates to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart page should display the product with correct details', async () => {
      await expect(page).toHaveURL(/cart\.html/);
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Backpack');
      await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText('$29.99');
      await expect(page.locator('[data-test="item-quantity"]')).toHaveText('1');
    });
  });

  test('TC-012 - Add a product to the cart from the product detail page', async ({ page }) => {
    await test.step('Given the user is on the inventory page', async () => {
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('When the user clicks on the product name "Sauce Labs Backpack" to view details', async () => {
      await page.getByText('Sauce Labs Backpack').click();
    });

    await test.step('Then the product detail page should be displayed', async () => {
      await expect(page).toHaveURL(/inventory-item\.html/);
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Backpack');
      await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText('$29.99');
    });

    await test.step('When the user clicks "Add to cart" on the product detail page', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).first().click();
    });

    await test.step('Then the button should change to "Remove" and cart badge should display "1"', async () => {
      await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });
  });

  test('TC-013 - Cart badge count persists after navigating between pages', async ({ page }) => {
    await test.step('Given the user adds two products to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
      await page.locator(TEST_DATA.products.bikeLight.addToCartSelector).click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('2');
    });

    await test.step('When the user navigates to a product detail page', async () => {
      await page.getByText('Sauce Labs Fleece Jacket').click();
    });

    await test.step('Then the cart badge should still display "2"', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('2');
    });

    await test.step('When the user clicks "Back to products"', async () => {
      await page.locator('[data-test="back-to-products"]').click();
    });

    await test.step('Then the cart badge should still display "2" and buttons should retain state', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('2');
      await expect(page.locator(TEST_DATA.products.backpack.removeSelector)).toBeVisible();
      await expect(page.locator(TEST_DATA.products.bikeLight.removeSelector)).toBeVisible();
    });
  });
});

test.describe('Feature: Remove Products from Cart', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
    await page.goto('https://www.saucedemo.com/');
    await loginAsStandardUser(page);
  });

  test('TC-014 - Remove a single product from the cart via the inventory page', async ({ page }) => {
    await test.step('Given "Sauce Labs Backpack" has been added to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('When the user clicks the "Remove" button for Sauce Labs Backpack', async () => {
      await page.locator(TEST_DATA.products.backpack.removeSelector).click();
    });

    await test.step('Then the button should change back to "Add to cart" and cart badge should not be visible', async () => {
      await expect(page.locator(TEST_DATA.products.backpack.addToCartSelector)).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });
  });

  test('TC-015 - Remove a product from the cart page', async ({ page }) => {
    await test.step('Given "Sauce Labs Backpack" has been added to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('When the user navigates to the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL(/cart\.html/);
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Backpack');
    });

    await test.step('When the user clicks "Remove" for Sauce Labs Backpack on the cart page', async () => {
      await page.locator(TEST_DATA.products.backpack.removeSelector).click();
    });

    await test.step('Then the product should be removed and cart should be empty', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(0);
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });
  });

  test('TC-016 - Remove one product when multiple products are in the cart', async ({ page }) => {
    await test.step('Given Backpack and Bike Light have been added to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
      await page.locator(TEST_DATA.products.bikeLight.addToCartSelector).click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('2');
    });

    await test.step('When the user removes Sauce Labs Backpack from the inventory page', async () => {
      await page.locator(TEST_DATA.products.backpack.removeSelector).click();
    });

    await test.step('Then the cart badge should display "1" and button states should update', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
      await expect(page.locator(TEST_DATA.products.backpack.addToCartSelector)).toBeVisible();
      await expect(page.locator(TEST_DATA.products.bikeLight.removeSelector)).toBeVisible();
    });

    await test.step('When the user navigates to the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then only Sauce Labs Bike Light should be in the cart', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(1);
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Bike Light');
    });
  });

  test('TC-017 - Remove all products from the cart page one by one', async ({ page }) => {
    await test.step('Given three products have been added to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
      await page.locator(TEST_DATA.products.bikeLight.addToCartSelector).click();
      await page.locator(TEST_DATA.products.boltTShirt.addToCartSelector).click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('3');
    });

    await test.step('When the user navigates to the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(3);
    });

    await test.step('When the user removes Sauce Labs Backpack', async () => {
      await page.locator(TEST_DATA.products.backpack.removeSelector).click();
    });

    await test.step('Then the cart should display 2 items', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(2);
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('2');
    });

    await test.step('When the user removes Sauce Labs Bike Light', async () => {
      await page.locator(TEST_DATA.products.bikeLight.removeSelector).click();
    });

    await test.step('Then the cart should display 1 item', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(1);
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('When the user removes Sauce Labs Bolt T-Shirt', async () => {
      await page.locator(TEST_DATA.products.boltTShirt.removeSelector).click();
    });

    await test.step('Then the cart should be empty and badge should not be visible', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(0);
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });
  });

  test('TC-018 - Remove a product from the product detail page', async ({ page }) => {
    await test.step('Given "Sauce Labs Backpack" has been added to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('When the user clicks on "Sauce Labs Backpack" to view details', async () => {
      await page.getByText('Sauce Labs Backpack').click();
    });

    await test.step('Then the product detail page should show the "Remove" button', async () => {
      await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
    });

    await test.step('When the user clicks "Remove" on the product detail page', async () => {
      await page.getByRole('button', { name: 'Remove' }).first().click();
    });

    await test.step('Then the button should change to "Add to cart" and badge should not be visible', async () => {
      await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });

    await test.step('When the user clicks "Back to products"', async () => {
      await page.locator('[data-test="back-to-products"]').click();
    });

    await test.step('Then the Backpack button on inventory page should show "Add to cart"', async () => {
      await expect(page.locator(TEST_DATA.products.backpack.addToCartSelector)).toBeVisible();
    });
  });

  test('TC-019 - Continue shopping after removing a product from cart page', async ({ page }) => {
    await test.step('Given "Sauce Labs Backpack" has been added to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
    });

    await test.step('When the user navigates to the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page).toHaveURL(/cart\.html/);
    });

    await test.step('When the user removes Sauce Labs Backpack from the cart page', async () => {
      await page.locator(TEST_DATA.products.backpack.removeSelector).click();
    });

    await test.step('Then the cart should be empty', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(0);
    });

    await test.step('When the user clicks "Continue Shopping"', async () => {
      await page.locator('[data-test="continue-shopping"]').click();
    });

    await test.step('Then the user should be on the inventory page with empty cart', async () => {
      await expect(page).toHaveURL(/inventory\.html/);
      await expect(page.locator(TEST_DATA.products.backpack.addToCartSelector)).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });
  });
});

test.describe('Feature: End-to-End Flow (Login → Add to Cart → Remove from Cart)', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
  });

  test('TC-020 - Complete flow: Login, add product, verify cart, remove product, verify empty cart', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await page.goto('https://www.saucedemo.com/');
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });

    await test.step('When the user logs in with valid standard_user credentials', async () => {
      await page.getByPlaceholder('Username').fill(TEST_DATA.credentials.standardUser);
      await page.getByPlaceholder('Password').fill(TEST_DATA.credentials.validPassword);
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(/inventory\.html/);
      await expect(page.getByText('Products')).toHaveText('Products');
    });

    await test.step('When the user adds Sauce Labs Backpack to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
    });

    await test.step('Then the button should change to "Remove" and cart badge should display "1"', async () => {
      await expect(page.locator(TEST_DATA.products.backpack.removeSelector)).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('When the user navigates to the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should display Sauce Labs Backpack with correct details', async () => {
      await expect(page).toHaveURL(/cart\.html/);
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Backpack');
      await expect(page.locator('[data-test="item-quantity"]')).toHaveText('1');
      await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText('$29.99');
    });

    await test.step('When the user removes Sauce Labs Backpack from the cart page', async () => {
      await page.locator(TEST_DATA.products.backpack.removeSelector).click();
    });

    await test.step('Then the cart should be empty and badge should not be visible', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(0);
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });

    await test.step('When the user clicks "Continue Shopping"', async () => {
      await page.locator('[data-test="continue-shopping"]').click();
    });

    await test.step('Then the user should be on inventory page with "Add to cart" button for Backpack', async () => {
      await expect(page).toHaveURL(/inventory\.html/);
      await expect(page.locator(TEST_DATA.products.backpack.addToCartSelector)).toBeVisible();
    });
  });

  test('TC-021 - Complete flow with multiple products: Add two, remove one, verify remaining', async ({ page }) => {
    await test.step('Given the user logs in as standard_user', async () => {
      await page.goto('https://www.saucedemo.com/');
      await page.getByPlaceholder('Username').fill(TEST_DATA.credentials.standardUser);
      await page.getByPlaceholder('Password').fill(TEST_DATA.credentials.validPassword);
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL(/inventory/);
    });

    await test.step('When the user adds Backpack and Onesie to the cart', async () => {
      await page.locator(TEST_DATA.products.backpack.addToCartSelector).click();
      await page.locator(TEST_DATA.products.onesie.addToCartSelector).click();
    });

    await test.step('Then the cart badge should display "2"', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('2');
    });

    await test.step('When the user navigates to the cart page', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should display 2 items including both products', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(2);
    });

    await test.step('When the user removes Sauce Labs Backpack from the cart page', async () => {
      await page.locator(TEST_DATA.products.backpack.removeSelector).click();
    });

    await test.step('Then only Sauce Labs Onesie should remain in the cart', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(1);
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Onesie');
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });
  });

  test('TC-022 - Add product, remove from inventory page (without visiting cart)', async ({ page }) => {
    await test.step('Given the user is logged in on the inventory page with an empty cart', async () => {
      await page.goto('https://www.saucedemo.com/');
      await loginAsStandardUser(page);
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });

    await test.step('When the user adds Sauce Labs Fleece Jacket to the cart', async () => {
      await page.locator(TEST_DATA.products.fleeceJacket.addToCartSelector).click();
    });

    await test.step('Then the cart badge should display "1" and button should show "Remove"', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
      await expect(page.locator(TEST_DATA.products.fleeceJacket.removeSelector)).toBeVisible();
    });

    await test.step('When the user clicks "Remove" for Sauce Labs Fleece Jacket', async () => {
      await page.locator(TEST_DATA.products.fleeceJacket.removeSelector).click();
    });

    await test.step('Then the cart badge should not be visible and button should show "Add to cart"', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
      await expect(page.locator(TEST_DATA.products.fleeceJacket.addToCartSelector)).toBeVisible();
    });
  });
});