import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/swag-labs-page';

test.describe('Shopping Cart & Checkout Workflows', () => {
  let swagLabsPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    swagLabsPage = new LoginPage(page);
    await swagLabsPage.goto();
  });

  const loginAsStandardUser = async (swagLabsPage: LoginPage) => {
    await swagLabsPage.fillUsername('standard_user');
    await swagLabsPage.fillPassword('secret_sauce');
    await swagLabsPage.clickLogin();
  };

  test.describe('TC-001 - Login with different user types', () => {
    test('standard_user logs in successfully', async ({ page }) => {
      await test.step('Given the user is on the Swag Labs login page', async () => {
        await swagLabsPage.expectToBeOnPage();
      });
      await test.step('When the user enters credentials and clicks Login', async () => {
        await swagLabsPage.fillUsername('standard_user');
        await swagLabsPage.fillPassword('secret_sauce');
        await swagLabsPage.clickLogin();
      });
      await test.step('Then the user is redirected to inventory page', async () => {
        await expect(page).toHaveURL(/\/inventory\.html/);
      });
    });

    test('locked_out_user sees error', async ({ page }) => {
      await test.step('When the user logs in as locked_out_user', async () => {
        await swagLabsPage.fillUsername('locked_out_user');
        await swagLabsPage.fillPassword('secret_sauce');
        await swagLabsPage.clickLogin();
      });
      await test.step('Then error is displayed', async () => {
        await expect(page.locator('[data-test="error"]')).toContainText('Sorry, this user has been locked out.');
      });
    });

    test('invalid_user sees error', async ({ page }) => {
      await test.step('When the user logs in with invalid credentials', async () => {
        await swagLabsPage.fillUsername('invalid_user');
        await swagLabsPage.fillPassword('wrong_pass');
        await swagLabsPage.clickLogin();
      });
      await test.step('Then error is displayed', async () => {
        await expect(page.locator('[data-test="error"]')).toContainText('Username and password do not match any user');
      });
    });

    test('empty username shows error', async ({ page }) => {
      await test.step('When the user submits with empty username', async () => {
        await swagLabsPage.fillPassword('secret_sauce');
        await swagLabsPage.clickLogin();
      });
      await test.step('Then error is displayed', async () => {
        await expect(page.locator('[data-test="error"]')).toContainText('Username is required');
      });
    });

    test('empty password shows error', async ({ page }) => {
      await test.step('When the user submits with empty password', async () => {
        await swagLabsPage.fillUsername('standard_user');
        await swagLabsPage.clickLogin();
      });
      await test.step('Then error is displayed', async () => {
        await expect(page.locator('[data-test="error"]')).toContainText('Password is required');
      });
    });
  });

  test('TC-002 - Add product to cart and complete checkout', async ({ page }) => {
    await test.step('Given the user is logged in', async () => {
      await loginAsStandardUser(swagLabsPage);
    });

    await test.step('When the user adds the first product to cart', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('Then the cart badge should display 1', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user navigates to the cart', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart should contain 1 item', async () => {
      await expect(page).toHaveURL(/\/cart\.html/);
      await expect(page.locator('.cart_item')).toHaveCount(1);
    });

    await test.step('When the user clicks Checkout', async () => {
      await page.getByRole('button', { name: 'Checkout' }).click();
    });

    await test.step('Then the user should be on checkout step one', async () => {
      await expect(page).toHaveURL(/\/checkout-step-one\.html/);
    });

    await test.step('When the user fills in checkout info and continues', async () => {
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then the user should be on checkout step two', async () => {
      await expect(page).toHaveURL(/\/checkout-step-two\.html/);
    });

    await test.step('When the user clicks Finish', async () => {
      await page.getByRole('button', { name: 'Finish' }).click();
    });

    await test.step('Then checkout is complete', async () => {
      await expect(page).toHaveURL(/\/checkout-complete\.html/);
      await expect(page.getByText('Thank you for your order!')).toBeVisible();
    });
  });

  test('TC-003 - Add product to cart then remove it', async ({ page }) => {
    await test.step('Given the user is logged in', async () => {
      await loginAsStandardUser(swagLabsPage);
    });

    await test.step('When the user adds a product', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('Then cart badge shows 1 and button changes to Remove', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
    });

    await test.step('When the user clicks Remove', async () => {
      await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
    });

    await test.step('Then cart badge is not visible and button reverts', async () => {
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
      await expect(page.locator('[data-test="add-to-cart-sauce-labs-backpack"]')).toBeVisible();
    });
  });

  test('TC-004 - Remove product from cart page', async ({ page }) => {
    await test.step('Given the user is logged in and has added a product', async () => {
      await loginAsStandardUser(swagLabsPage);
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('When the user navigates to cart and removes the item', async () => {
      await page.locator('.shopping_cart_link').click();
      await expect(page.locator('.cart_item')).toHaveCount(1);
      await page.getByRole('button', { name: 'Remove' }).click();
    });

    await test.step('Then the cart is empty', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(0);
      await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
    });
  });

  test('TC-005 - View product details from inventory', async ({ page }) => {
    await test.step('Given the user is on the inventory page', async () => {
      await loginAsStandardUser(swagLabsPage);
    });

    await test.step('When the user clicks on Sauce Labs Backpack', async () => {
      await page.getByText('Sauce Labs Backpack').first().click();
    });

    await test.step('Then the product detail page is displayed', async () => {
      await expect(page).toHaveURL(/\/inventory-item\.html/);
      await expect(page.getByText('Sauce Labs Backpack')).toBeVisible();
      await expect(page.locator('.inventory_details_desc')).toBeVisible();
      await expect(page.locator('.inventory_details_price')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    });
  });

  test('TC-006 - Add to cart from product detail page', async ({ page }) => {
    await test.step('Given the user is on the inventory page', async () => {
      await loginAsStandardUser(swagLabsPage);
    });

    await test.step('When the user views product details and adds to cart', async () => {
      await page.getByText('Sauce Labs Backpack').first().click();
      await page.getByRole('button', { name: 'Add to cart' }).click();
    });

    await test.step('Then the cart badge shows 1', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
    });

    await test.step('When the user goes back to products', async () => {
      await page.getByRole('button', { name: 'Back to products' }).click();
    });

    await test.step('Then the product shows Remove button', async () => {
      await expect(page).toHaveURL(/\/inventory\.html/);
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
    });
  });

  test('TC-007 - Logout from inventory page', async ({ page }) => {
    await test.step('Given the user is logged in', async () => {
      await loginAsStandardUser(swagLabsPage);
    });

    await test.step('When the user opens menu and clicks Logout', async () => {
      await page.getByRole('button', { name: 'Open Menu' }).click();
      await page.getByRole('link', { name: 'Logout' }).click();
    });

    await test.step('Then the user is on the login page with empty fields', async () => {
      await swagLabsPage.expectToBeOnPage();
      await expect(swagLabsPage.usernameInput).toHaveValue('');
      await expect(swagLabsPage.passwordInput).toHaveValue('');
    });
  });

  test('TC-008 - Add multiple products to cart', async ({ page }) => {
    await test.step('Given the user is on the inventory page', async () => {
      await loginAsStandardUser(swagLabsPage);
    });

    await test.step('When the user adds 3 products', async () => {
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
      await page.locator('[data-test="add-to-cart-sauce-labs-bolt-t-shirt"]').click();
    });

    await test.step('Then the cart badge shows 3', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('3');
    });

    await test.step('When the user navigates to the cart', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart contains 3 items', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(3);
    });
  });

  test('TC-009 - Checkout with empty required fields', async ({ page }) => {
    await test.step('Given the user is on checkout step one with items', async () => {
      await loginAsStandardUser(swagLabsPage);
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('.shopping_cart_link').click();
      await page.getByRole('button', { name: 'Checkout' }).click();
    });

    await test.step('When the user clicks Continue without filling fields', async () => {
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then First Name is required error is shown', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('First Name is required');
    });

    await test.step('When the user fills First Name and clicks Continue', async () => {
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then Last Name is required error is shown', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Last Name is required');
    });

    await test.step('When the user fills Last Name and clicks Continue', async () => {
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then Postal Code is required error is shown', async () => {
      await expect(page.locator('[data-test="error"]')).toContainText('Postal Code is required');
    });
  });

  test('TC-010 - Checkout with empty cart', async ({ page }) => {
    await test.step('Given the user is logged in', async () => {
      await loginAsStandardUser(swagLabsPage);
    });

    await test.step('When the user navigates to cart', async () => {
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('Then the cart is empty', async () => {
      await expect(page.locator('.cart_item')).toHaveCount(0);
    });

    await test.step('When the user completes checkout with no items', async () => {
      await page.getByRole('button', { name: 'Checkout' }).click();
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Finish' }).click();
    });

    await test.step('Then checkout completes successfully', async () => {
      await expect(page).toHaveURL(/\/checkout-complete\.html/);
      await expect(page.getByText('Thank you for your order!')).toBeVisible();
    });
  });

  test('TC-011 - Continue shopping from cart page', async ({ page }) => {
    await test.step('Given the user is logged in and on the cart page', async () => {
      await loginAsStandardUser(swagLabsPage);
      await page.locator('.shopping_cart_link').click();
    });

    await test.step('When the user clicks Continue Shopping', async () => {
      await page.getByRole('button', { name: 'Continue Shopping' }).click();
    });

    await test.step('Then the user is on the inventory page', async () => {
      await expect(page).toHaveURL(/\/inventory\.html/);
      await expect(page.locator('.inventory_item')).toHaveCount(6);
    });
  });

  test('TC-012 - Cancel checkout and return to cart', async ({ page }) => {
    await test.step('Given the user is on checkout step one with items', async () => {
      await loginAsStandardUser(swagLabsPage);
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('.shopping_cart_link').click();
      await page.getByRole('button', { name: 'Checkout' }).click();
    });

    await test.step('When the user clicks Cancel', async () => {
      await page.getByRole('button', { name: 'Cancel' }).click();
    });

    await test.step('Then the user is back on cart page with items', async () => {
      await expect(page).toHaveURL(/\/cart\.html/);
      await expect(page.locator('.cart_item')).toHaveCount(1);
    });
  });

  test('TC-013 - Cart persists after browsing products', async ({ page }) => {
    await test.step('Given the user has added Sauce Labs Backpack to cart', async () => {
      await loginAsStandardUser(swagLabsPage);
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    });

    await test.step('When the user views another product and goes back', async () => {
      await page.getByText('Sauce Labs Bike Light').first().click();
      await page.getByRole('button', { name: 'Back to products' }).click();
    });

    await test.step('Then cart badge still shows 1 and backpack shows Remove', async () => {
      await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
      await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
    });
  });

  test('TC-014 - Verify checkout overview displays correct totals', async ({ page }) => {
    await test.step('Given the user has added Sauce Labs Backpack and is on checkout overview', async () => {
      await loginAsStandardUser(swagLabsPage);
      await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
      await page.locator('.shopping_cart_link').click();
      await page.getByRole('button', { name: 'Checkout' }).click();
      await page.getByPlaceholder('First Name').fill('John');
      await page.getByPlaceholder('Last Name').fill('Doe');
      await page.getByPlaceholder('Zip/Postal Code').fill('12345');
      await page.getByRole('button', { name: 'Continue' }).click();
    });

    await test.step('Then the overview shows correct totals', async () => {
      await expect(page).toHaveURL(/\/checkout-step-two\.html/);
      const itemTotal = page.locator('.summary_subtotal_label');
      await expect(itemTotal).toContainText('$29.99');
      const tax = page.locator('.summary_tax_label');
      await expect(tax).toBeVisible();
      const total = page.locator('.summary_total_label');
      await expect(total).toBeVisible();
      await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible();
    });
  });
});