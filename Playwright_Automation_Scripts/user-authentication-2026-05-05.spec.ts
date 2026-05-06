import { test, expect } from '@playwright/test';
import { GenericpagePage } from '../pages/genericpage-page';

const BASE_URL = 'https://www.saucedemo.com';

async function login(page: any, username: string, password: string) {
  await page.goto(BASE_URL);
  if (username) await page.getByPlaceholder('Username').fill(username);
  if (password) await page.getByPlaceholder('Password').fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

async function loginAsStandardUser(page: any) {
  await login(page, 'standard_user', 'secret_sauce');
}

async function logout(page: any) {
  await page.getByRole('button', { name: 'Open Menu' }).click();
  await page.locator('[data-test="logout-sidebar-link"]').click();
}

test.describe('User Authentication', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
  });

  test('TC-001 - Successful login with valid credentials', async ({ page }) => {
    await test.step('Given the user is on the SauceDemo login page', async () => {
      await page.goto(BASE_URL);
    });

    await test.step('When the user enters credentials and clicks Login', async () => {
      await page.getByPlaceholder('Username').fill('standard_user');
      await page.getByPlaceholder('Password').fill('secret_sauce');
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should be redirected to the inventory page', async () => {
      await expect(page).toHaveURL(/\/inventory\.html/);
      await expect(page.getByText('Products')).toBeVisible();
    });
  });

  const loginErrors = [
    { username: 'locked_out_user', password: 'secret_sauce', error: 'Epic sadface: Sorry, this user has been locked out.' },
    { username: '', password: 'secret_sauce', error: 'Epic sadface: Username is required' },
    { username: 'standard_user', password: '', error: 'Epic sadface: Password is required' },
    { username: '', password: '', error: 'Epic sadface: Username is required' },
    { username: 'invalid_user', password: 'wrong_pass', error: 'Epic sadface: Username and password do not match any user in this service' },
  ];

  for (const { username, password, error } of loginErrors) {
    test(`TC-002 - Login error: "${username || '(empty)'}" / "${password || '(empty)'}"`, async ({ page }) => {
      await test.step('Given the user is on the login page', async () => {
        await page.goto(BASE_URL);
      });

      await test.step('When the user enters credentials and clicks Login', async () => {
        if (username) await page.getByPlaceholder('Username').fill(username);
        if (password) await page.getByPlaceholder('Password').fill(password);
        await page.getByRole('button', { name: 'Login' }).click();
      });

      await test.step('Then the error message should be displayed', async () => {
        await expect(page.locator('[data-test="error"]')).toHaveText(error);
      });
    });
  }

  test('TC-003 - Login with performance_glitch_user', async ({ page }) => {
    await test.step('Given the user is on the login page', async () => {
      await page.goto(BASE_URL);
    });

    await test.step('When the user logs in as performance_glitch_user', async () => {
      await page.getByPlaceholder('Username').fill('performance_glitch_user');
      await page.getByPlaceholder('Password').fill('secret_sauce');
      await page.getByRole('button', { name: 'Login' }).click();
    });

    await test.step('Then the user should be on the inventory page', async () => {
      await expect(page).toHaveURL(/\/inventory\.html/);
      await expect(page.getByText('Products')).toBeVisible();
    });
  });
});

test.describe('View Products', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
    await loginAsStandardUser(page);
  });

  test('TC-004 - View all products on inventory page', async ({ page }) => {
    await test.step('Then the inventory should display 6 products with required info', async () => {
      await expect(page.getByText('Products')).toBeVisible();
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(6);
    });
  });

  test('TC-005 - View individual product details', async ({ page }) => {
    await test.step('When the user clicks on Sauce Labs Backpack', async () => {
      await page.getByText('Sauce Labs Backpack').first().click();
    });

    await test.step('Then the product detail page should display correctly', async () => {
      await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText('Sauce Labs Backpack');
      await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText('$29.99');
      await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Back to products' })).toBeVisible();
    });
  });

  test('TC-006 - Sort products by price low to high', async ({ page }) => {
    await test.step('When the user sorts by price low to high', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('lohi');
    });

    await test.step('Then products should be sorted correctly', async () => {
      const prices = page.locator('[data-test="inventory-item-price"]');
      await expect(prices.first()).toHaveText('$7.99');
      await expect(prices.last()).toHaveText('$49.99');
    });
  });

  test('TC-007 - Sort products by price high to low', async ({ page }) => {
    await test.step('When the user sorts by price high to low', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('hilo');
    });

    await test.step('Then products should be sorted correctly', async () => {
      const prices = page.locator('[data-test="inventory-item-price"]');
      await expect(prices.first()).toHaveText('$49.99');
      await expect(prices.last()).toHaveText('$7.99');
    });
  });

  test('TC-008 - Sort products by name A to Z and Z to A', async ({ page }) => {
    await test.step('When the user sorts by name Z to A', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('za');
    });

    await test.step('Then the first product should be Test.allTheThings()', async () => {
      const names = page.locator('[data-test="inventory-item-name"]');
      await expect(names.first()).toContainText('Test.allTheThings()');
    });

    await test.step('When the user sorts by name A to Z', async () => {
      await page.locator('[data-test="product-sort-container"]').selectOption('az');
    });

    await test.step('Then the first product should be Sauce Labs Backpack', async () => {
      const names = page.locator('[data-test="inventory-item-name"]');
      await expect(names.first()).toHaveText('Sauce Labs Backpack');
    });
  });
});

test.describe('Add to Cart', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
    await loginAsStandardUser(page);
  });

  test('TC-009 - Add a single product to cart from inventory page', async ({ page }) => {
    await test.step('When the user adds Sauce Labs Backpack to cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('Then the button should change to Remove and badge should show 1', async () => {
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });
  });

  test('TC-010 - Add multiple products to cart', async ({ page }) => {
    await test.step('When the user adds three products to cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bolt-t-shirt"]').click();
    });

    await test.step('Then the cart badge should display 3', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('3');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
      await expect(page.locator('[data-test="remove-sauce-labs-bike-light"]')).toBeVisible();
      await expect(page.locator('[data-test="remove-sauce-labs-bolt-t-shirt"]')).toBeVisible();
    });
  });

  test('TC-011 - Add product to cart from product detail page', async ({ page }) => {
    await test.step('When the user navigates to Sauce Labs Fleece Jacket detail', async () => {
      await page.getByText('Sauce Labs Fleece Jacket').first().click();
    });

    await test.step('And clicks Add to cart', async () => {
      await page.getByRole('button', { name: 'Add to cart' }).click();
    });

    await test.step('Then the button should change and badge should show 1', async () => {
      await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });
  });

  test('TC-012 - Remove product from cart via inventory page', async ({ page }) => {
    await test.step('Given the user has added Sauce Labs Backpack to cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('When the user clicks Remove', async () => {
      await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
    });

    await test.step('Then the button should revert and badge should not be visible', async () => {
      await expect(page.locator('[data-test="add-to-cart-sauce-labs-backpack"]')).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });
  });

  test('TC-013 - Add all six products to cart', async ({ page }) => {
    await test.step('When the user adds all 6 products', async () => {
      const addButtons = page.locator('[data-test^="add-to-cart-"]');
      const count = await addButtons.count();
      for (let i = 0; i < count; i++) {
        await addButtons.nth(0).click();
      }
    });

    await test.step('Then the cart badge should display 6', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('6');
      await expect(page.locator('[data-test^="remove-"]')).toHaveCount(6);
    });
  });

  test('TC-014 - Verify cart contents after adding products', async ({ page }) => {
    await test.step('Given the user adds two products', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
    });

    await test.step('When the user clicks the cart icon', async () => {
      await page.locator('[data-test="shopping-cart-link"]').click();
    });

    await test.step('Then the cart should display the correct items', async () => {
      await expect(page).toHaveURL(/\/cart\.html/);
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(2);
      await expect(page.getByText('Sauce Labs Backpack')).toBeVisible();
      await expect(page.getByText('Sauce Labs Bike Light')).toBeVisible();
      await expect(page.getByText('$29.99')).toBeVisible();
      await expect(page.getByText('$9.99')).toBeVisible();
    });
  });

  test('TC-015 - Remove product from cart page', async ({ page }) => {
    await test.step('Given the user has two products in cart and is on cart page', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
      await page.locator('[data-test="shopping-cart-link"]').click();
    });

    await test.step('When the user removes Sauce Labs Backpack', async () => {
      await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
    });

    await test.step('Then only one item should remain', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(1);
      await expect(page.getByText('Sauce Labs Backpack')).not.toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });
  });

  test('TC-016 - Continue shopping from cart page', async ({ page }) => {
    await test.step('Given the user is on the cart page', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="shopping-cart-link"]').click();
    });

    await test.step('When the user clicks Continue Shopping', async () => {
      await page.getByRole('button', { name: 'Continue Shopping' }).click();
    });

    await test.step('Then the user should be on the inventory page', async () => {
      await expect(page).toHaveURL(/\/inventory\.html/);
    });
  });
});

test.describe('Checkout', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
    await loginAsStandardUser(page);
  });

  test('TC-017 - Complete checkout with valid information', async ({ page }) => {
    await test.step('Given the user has a product in cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="shopping-cart-link"]').click();
    });

    await test.step('When the user clicks Checkout', async () => {
      await page.getByRole('button', { name: 'Checkout' }).click();
      await expect(page).toHaveURL(/\/checkout-step-one\.html/);
    });

    await test.step('And fills in checkout information', async () => {
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then the checkout overview should display correctly', async () => {
      await expect(page).toHaveURL(/\/checkout-step-two\.html/);
      await expect(page.getByText('Sauce Labs Backpack')).toBeVisible();
    });

    await test.step('When the user clicks Finish', async () => {
      await page.getByRole('button', { name: 'Finish' }).click();
    });

    await test.step('Then the order should be complete', async () => {
      await expect(page).toHaveURL(/\/checkout-complete\.html/);
      await expect(page.getByText('Thank you for your order!')).toBeVisible();
    });
  });

  const checkoutErrors = [
    { firstName: '', lastName: 'Doe', postalCode: '12345', error: 'Error: First Name is required' },
    { firstName: 'John', lastName: '', postalCode: '12345', error: 'Error: Last Name is required' },
    { firstName: 'John', lastName: 'Doe', postalCode: '', error: 'Error: Postal Code is required' },
  ];

  for (const { firstName, lastName, postalCode, error } of checkoutErrors) {
    test(`TC-018 - Checkout error: ${error}`, async ({ page }) => {
      await test.step('Given the user is on checkout step one', async () => {
        await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
        await page.locator('[data-test="shopping-cart-link"]').click();
        await page.getByRole('button', { name: 'Checkout' }).click();
      });

      await test.step('When the user submits with missing fields', async () => {
        if (firstName) await page.getByPlaceholder('First Name').fill(firstName);
        if (lastName) await page.getByPlaceholder('Last Name').fill(lastName);
        if (postalCode) await page.getByPlaceholder('Zip/Postal Code').fill(postalCode);
        await page.getByRole('button', { name: 'Continue' }).click();
      });

      await test.step('Then the error message should be displayed', async () => {
        await expect(page.locator('[data-test="error"]')).toHaveText(error);
      });
    });
  }

  test('TC-019 - Cancel checkout and return to cart', async ({ page }) => {
    await test.step('Given the user is on checkout step one', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="shopping-cart-link"]').click();
      await page.getByRole('button', { name: 'Checkout' }).click();
    });

    await test.step('When the user clicks Cancel', async () => {
      await page.getByRole('button', { name: 'Cancel' }).click();
    });

    await test.step('Then the user should be back on the cart page', async () => {
      await expect(page).toHaveURL(/\/cart\.html/);
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(1);
    });
  });

  test('TC-020 - Verify checkout overview pricing', async ({ page }) => {
    await test.step('Given the user is on checkout step two with Sauce Labs Backpack', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="shopping-cart-link"]').click();
      await page.getByRole('button', { name: 'Checkout' }).click();
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then the pricing should be correct', async () => {
      await expect(page.locator('[data-test="subtotal-label"]')).toContainText('$29.99');
      await expect(page.locator('[data-test="tax-label"]')).toBeVisible();
      await expect(page.locator('[data-test="total-label"]')).toBeVisible();
    });
  });

  test('TC-021 - Return to products after checkout complete', async ({ page }) => {
    await test.step('Given the user has completed checkout', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="shopping-cart-link"]').click();
      await page.getByRole('button', { name: 'Checkout' }).click();
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Finish' }).click();
    });

    await test.step('When the user clicks Back Home', async () => {
      await page.getByRole('button', { name: 'Back Home' }).click();
    });

    await test.step('Then the user should be on inventory with empty cart', async () => {
      await expect(page).toHaveURL(/\/inventory\.html/);
      await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
    });
  });
});

test.describe('Logout', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
    await loginAsStandardUser(page);
  });

  test('TC-022 - Successful logout from the application', async ({ page }) => {
    await test.step('When the user logs out', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.locator('[data-test="logout-sidebar-link"]').click();
    });

    await test.step('Then the user should be on the login page', async () => {
      await expect(page).toHaveURL('https://www.saucedemo.com/');
      await expect(page.getByPlaceholder('Username')).toHaveValue('');
      await expect(page.getByPlaceholder('Password')).toHaveValue('');
    });
  });

  test('TC-023 - Verify cart persists after logout and re-login', async ({ page }) => {
    await test.step('Given the user has added a product to cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('When the user logs out and logs back in', async () => {
      await logout(page);
      await loginAsStandardUser(page);
    });

    await test.step('Then the cart should retain the previously added items', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toBeVisible();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });
  });
});

test.describe('End-to-End Flow', () => {
  let genericpagePage: GenericpagePage;

  test.beforeEach(async ({ page }) => {
    genericpagePage = new GenericpagePage(page);
  });

  test('TC-024 - Complete flow: Login → View → Add to Cart → Checkout → Logout', async ({ page }) => {
    await test.step('Given the user logs in', async () => {
      await page.goto(BASE_URL);
      await page.getByPlaceholder('Username').fill('standard_user');
      await page.getByPlaceholder('Password').fill('secret_sauce');
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL(/\/inventory\.html/);
    });

    await test.step('Then 6 products should be displayed', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(6);
    });

    await test.step('When the user adds two products to cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('2');
    });

    await test.step('And navigates to cart', async () => {
      await page.locator('[data-test="shopping-cart-link"]').click();
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(2);
    });

    await test.step('And completes checkout', async () => {
      await page.getByRole('button', { name: 'Checkout' }).click();
      await page.getByPlaceholder('First Name').fill('Jane');
      await page.getByPlaceholder('Last Name').fill('Smith');
      await page.getByPlaceholder('Zip/Postal Code').fill('90210');
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(2);
    });

    await test.step('And finishes the order', async () => {
      await page.getByRole('button', { name: 'Finish' }).click();
      await expect(page.getByText('Thank you for your order!')).toBeVisible();
    });

    await test.step('And returns home and logs out', async () => {
      await page.getByRole('button', { name: 'Back Home' }).click();
      await logout(page);
      await expect(page).toHaveURL('https://www.saucedemo.com/');
    });
  });

  test('TC-025 - Cart persistence across pages', async ({ page }) => {
    await test.step('Given the user is logged in with an item in cart', async () => {
      await loginAsStandardUser(page);
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('When the user navigates to a product detail page', async () => {
      await page.getByText('Sauce Labs Bike Light').first().click();
    });

    await test.step('Then the cart badge should still show 1', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
    });

    await test.step('When the user navigates back to inventory', async () => {
      await page.getByRole('button', { name: 'Back to products' }).click();
    });

    await test.step('Then the cart badge should show 1 and Remove button visible', async () => {
      await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
    });
  });

  test('TC-026 - Checkout with empty cart', async ({ page }) => {
    await test.step('Given the user is logged in with empty cart', async () => {
      await loginAsStandardUser(page);
    });

    await test.step('When the user goes to cart', async () => {
      await page.locator('[data-test="shopping-cart-link"]').click();
    });

    await test.step('Then the cart should be empty with Checkout visible', async () => {
      await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Checkout' })).toBeVisible();
    });

    await test.step('When the user clicks Checkout', async () => {
      await page.getByRole('button', { name: 'Checkout' }).click();
    });

    await test.step('Then the user should be on checkout step one', async () => {
      await expect(page).toHaveURL(/\/checkout-step-one\.html/);
    });
  });
});