import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/swag-labs-page';

const { Given, When, Then } = createBdd();
let loginPage: LoginPage;

Given('the user is on the Swag Labs login page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
});

When('the user enters {string} in the Username field', async ({ page }, username: string) => {
  await loginPage.fillUsername(username);
});

When('the user enters {string} in the Password field', async ({ page }, password: string) => {
  await loginPage.fillPassword(password);
});

When('the user clicks the Login button', async ({ page }) => {
  await loginPage.clickLogin();
});

When('the user logs in with {string} and {string}', async ({ page }, username: string, password: string) => {
  await loginPage.login(username, password);
});

Then('the result should be {string}', async ({ page }, outcome: string) => {
  if (outcome.startsWith('redirect to inventory page')) {
    await expect(page).toHaveURL(/inventory/);
  } else if (outcome.startsWith('error')) {
    const errorMsg = outcome.replace(/^error "/, '').replace(/"$/, '');
    await expect(page.locator('[data-test="error"]')).toContainText(errorMsg);
  }
});

Then('the user should be on the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory\.html/);
});

When('the user clicks the Add to cart button on the first product', async ({ page }) => {
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
});

Then('the cart badge should display {string}', async ({ page }, count: string) => {
  await expect(page.locator('.shopping_cart_badge')).toHaveText(count);
});

Then('the first product button should display {string}', async ({ page }, text: string) => {
  if (text === 'Remove') {
    await expect(page.locator('.inventory_item').first().getByRole('button', { name: 'Remove' })).toBeVisible();
  } else {
    await expect(page.locator('.inventory_item').first().getByRole('button', { name: 'Add to cart' })).toBeVisible();
  }
});

When('the user clicks Add to cart on the first {int} products', async ({ page }, count: number) => {
  for (let i = 0; i < count; i++) {
    await page.getByRole('button', { name: 'Add to cart' }).first().click();
  }
});

Then('{int} products should show Remove buttons', async ({ page }, count: number) => {
  await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(count);
});

When('the user clicks the cart icon', async ({ page }) => {
  await page.locator('.shopping_cart_link').click();
});

Then('the user should be on the cart page', async ({ page }) => {
  await expect(page).toHaveURL(/cart\.html/);
});

Then('the cart should contain {int} item(s)', async ({ page }, count: number) => {
  await expect(page.locator('.cart_item')).toHaveCount(count);
});

When('the user clicks the {string} button', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click();
});

Then('the user should be on the checkout step one page', async ({ page }) => {
  await expect(page).toHaveURL(/checkout-step-one\.html/);
});

When('the user enters {string} in the First Name field', async ({ page }, value: string) => {
  await page.getByPlaceholder('First Name').fill(value);
});

When('the user enters {string} in the Last Name field', async ({ page }, value: string) => {
  await page.getByPlaceholder('Last Name').fill(value);
});

When('the user enters {string} in the Zip\/Postal Code field', async ({ page }, value: string) => {
  await page.getByPlaceholder('Zip/Postal Code').fill(value);
});

Then('the user should be on the checkout step two page', async ({ page }) => {
  await expect(page).toHaveURL(/checkout-step-two\.html/);
});

Then('a total price should be visible', async ({ page }) => {
  await expect(page.locator('.summary_total_label')).toBeVisible();
});

Then('the user should see {string}', async ({ page }, text: string) => {
  await expect(page.locator('.complete-header')).toHaveText(text);
});

Then('the user should be on the checkout complete page', async ({ page }) => {
  await expect(page).toHaveURL(/checkout-complete\.html/);
});

When('the user clicks the Remove button on the first product', async ({ page }) => {
  await page.getByRole('button', { name: 'Remove' }).first().click();
});

Then('the cart badge should not be visible', async ({ page }) => {
  await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
});

When('the user clicks the {string} button on the cart page', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click();
});

Then('the cart should be empty', async ({ page }) => {
  await expect(page.locator('.cart_item')).toHaveCount(0);
});

When('the user opens the menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Open Menu' }).click();
});

When('the user clicks the Logout link', async ({ page }) => {
  await page.getByRole('link', { name: 'Logout' }).click();
});

Then('the user should be redirected to the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});

Then('the Username field should be empty', async ({ page }) => {
  await expect(page.getByPlaceholder('Username')).toHaveValue('');
});

Then('the Password field should be empty', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toHaveValue('');
});

Then('an error message {string} should be displayed', async ({ page }, message: string) => {
  await expect(page.locator('[data-test="error"]')).toContainText(message);
});

Then('no product details should be shown in the summary', async ({ page }) => {
  await expect(page.locator('.cart_item')).toHaveCount(0);
});

When('the user clicks on the first product name', async ({ page }) => {
  await page.locator('.inventory_item_name').first().click();
});

Then('the user should be on the product detail page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory-item\.html/);
});

Then('the product name, description, and price should be visible', async ({ page }) => {
  await expect(page.locator('.inventory_details_name')).toBeVisible();
  await expect(page.locator('.inventory_details_desc')).toBeVisible();
  await expect(page.locator('.inventory_details_price')).toBeVisible();
});

When('the user clicks the Add to cart button on the product detail page', async ({ page }) => {
  await page.getByRole('button', { name: 'Add to cart' }).click();
});

Then('the product detail button should display {string}', async ({ page }, text: string) => {
  await expect(page.getByRole('button', { name: text })).toBeVisible();
});

When('the user clicks the Back to products button', async ({ page }) => {
  await page.getByRole('button', { name: 'Back to products' }).click();
});

When('the user clicks Add to cart on all {int} products', async ({ page }, count: number) => {
  for (let i = 0; i < count; i++) {
    await page.getByRole('button', { name: 'Add to cart' }).first().click();
  }
});

When('the user removes all products by clicking Remove on each', async ({ page }) => {
  const removeButtons = page.getByRole('button', { name: 'Remove' });
  const count = await removeButtons.count();
  for (let i = 0; i < count; i++) {
    await page.getByRole('button', { name: 'Remove' }).first().click();
  }
});

Then('all products should display Add to cart buttons', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Add to cart' })).toHaveCount(6);
});