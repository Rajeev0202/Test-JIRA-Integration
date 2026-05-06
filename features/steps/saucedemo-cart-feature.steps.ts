import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/swag-labs-page';

const { Given, When, Then } = createBdd();
let loginPage: LoginPage;

Given('the user is on the Swag Labs login page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
});

Given('the user is logged in as {string}', async ({ page }, username: string) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(username, 'secret_sauce');
  await expect(page).toHaveURL(/inventory\.html/);
});

Given('the user is on the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory\.html/);
});

When('the user enters {string} in the Username field', async ({ page }, username: string) => {
  if (username) {
    await page.getByPlaceholder('Username').fill(username);
  }
});

When('the user enters {string} in the Password field', async ({ page }, password: string) => {
  if (password) {
    await page.getByPlaceholder('Password').fill(password);
  }
});

When('the user clicks the Login button', async ({ page }) => {
  await page.getByRole('button', { name: 'Login' }).click();
});

Then('the result should be {string}', async ({ page }, outcome: string) => {
  if (outcome.includes('redirect to inventory page')) {
    await expect(page).toHaveURL(/inventory\.html/);
  } else if (outcome.startsWith('error')) {
    const errorText = outcome.replace(/^error "/, '').replace(/"$/, '');
    await expect(page.locator('[data-test="error"]')).toContainText(errorText);
  }
});

When('the user clicks the Add to cart button on the first product', async ({ page }) => {
  await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
});

When('the user clicks the Remove button on the first product', async ({ page }) => {
  await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
});

When('the user clicks Add to cart for {string}', async ({ page }, productName: string) => {
  const slug = productName.toLowerCase().replace(/ /g, '-');
  await page.locator(`[data-test="add-to-cart-${slug}"]`).click();
});

Then('the cart badge should display {string}', async ({ page }, count: string) => {
  await expect(page.locator('.shopping_cart_badge')).toHaveText(count);
});

Then('the cart badge should not be visible', async ({ page }) => {
  await expect(page.locator('.shopping_cart_badge')).not.toBeVisible();
});

Then('the first product button should show {string}', async ({ page }, buttonText: string) => {
  if (buttonText === 'Remove') {
    await expect(page.locator('[data-test="remove-sauce-labs-backpack"]')).toBeVisible();
  } else {
    await expect(page.locator('[data-test="add-to-cart-sauce-labs-backpack"]')).toBeVisible();
  }
});

When('the user clicks the shopping cart link', async ({ page }) => {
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

When('the user enters {string} in the Zip/Postal Code field', async ({ page }, value: string) => {
  await page.getByPlaceholder('Zip/Postal Code').fill(value);
});

Then('the user should be on the checkout step two page', async ({ page }) => {
  await expect(page).toHaveURL(/checkout-step-two\.html/);
});

Then('the user should be on the checkout complete page', async ({ page }) => {
  await expect(page).toHaveURL(/checkout-complete\.html/);
});

Then('the page should display {string}', async ({ page }, text: string) => {
  await expect(page.getByText(text, { exact: false })).toBeVisible();
});

When('the user clicks on the product name {string}', async ({ page }, productName: string) => {
  await page.getByText(productName, { exact: true }).click();
});

Then('the user should be on the product detail page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory-item\.html/);
});

Then('the page should display the product name {string}', async ({ page }, name: string) => {
  await expect(page.locator('.inventory_details_name')).toHaveText(name);
});

Then('the page should display a product description', async ({ page }) => {
  await expect(page.locator('.inventory_details_desc')).not.toBeEmpty();
});

Then('the page should display a product price', async ({ page }) => {
  await expect(page.locator('.inventory_details_price')).toBeVisible();
});

Then('an {string} button should be visible', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
});

Then('a {string} button should be visible', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
});

When('the user clicks the Open Menu button', async ({ page }) => {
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

Then('the user should be on the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/inventory\.html/);
});

When('the user navigates to the cart page', async ({ page }) => {
  await page.locator('.shopping_cart_link').click();
});

Then('an error message should display {string}', async ({ page }, message: string) => {
  await expect(page.locator('[data-test="error"]')).toContainText(message);
});

Then('the item total should be displayed', async ({ page }) => {
  await expect(page.locator('.summary_subtotal_label')).toBeVisible();
});

Then('a tax amount should be displayed', async ({ page }) => {
  await expect(page.locator('.summary_tax_label')).toBeVisible();
});

Then('the total should equal item total plus tax', async ({ page }) => {
  const subtotalText = await page.locator('.summary_subtotal_label').textContent();
  const taxText = await page.locator('.summary_tax_label').textContent();
  const totalText = await page.locator('.summary_total_label').textContent();

  const subtotal = parseFloat(subtotalText!.replace(/[^0-9.]/g, ''));
  const tax = parseFloat(taxText!.replace(/[^0-9.]/g, ''));
  const total = parseFloat(totalText!.replace(/[^0-9.]/g, ''));

  expect(total).toBeCloseTo(subtotal + tax, 2);
});