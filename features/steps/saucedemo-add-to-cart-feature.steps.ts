import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { GenericpagePage } from '../../pages/genericpage-page';

const { Given, When, Then } = createBdd();
let genericpagePage: GenericpagePage;

Given('the user is on the SauceDemo login page', async ({ page }) => {
  genericpagePage = new GenericpagePage(page);
  await page.goto('https://www.saucedemo.com');
});

Given('the user is logged in as {string} with password {string}', async ({ page }, username: string, password: string) => {
  genericpagePage = new GenericpagePage(page);
  await page.goto('https://www.saucedemo.com');
  await page.getByPlaceholder('Username').fill(username);
  await page.getByPlaceholder('Password').fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page.getByText('Products')).toBeVisible();
});

When('the user enters {string} in the username field', async ({ page }, username: string) => {
  await page.getByPlaceholder('Username').fill(username);
});

When('the user enters {string} in the password field', async ({ page }, password: string) => {
  await page.getByPlaceholder('Password').fill(password);
});

When('the user clicks the Login button', async ({ page }) => {
  await page.getByRole('button', { name: 'Login' }).click();
});

Then('the user should be redirected to the inventory page', async ({ page }) => {
  await expect(page).toHaveURL(/.*inventory\.html/);
});

Then('the page should display the {string} heading', async ({ page }, heading: string) => {
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
});

Then('the error message should display {string}', async ({ page }, errorMessage: string) => {
  await expect(page.locator('[data-test="error"]')).toHaveText(errorMessage);
});

Then('the inventory list should display {int} product items', async ({ page }, count: number) => {
  await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(count);
});

When('the user clicks on the {string} product name', async ({ page }, productName: string) => {
  await page.getByText(productName, { exact: true }).first().click();
});

Then('the page should display {string} as the product title', async ({ page }, title: string) => {
  await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText(title);
});

Then('the page should display {string} as the price', async ({ page }, price: string) => {
  await expect(page.locator('[data-test="inventory-item-price"]').first()).toHaveText(price);
});

Then('the page should display an {string} button', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
});

When('the user selects {string} from the sort dropdown', async ({ page }, option: string) => {
  await page.locator('[data-test="product-sort-container"]').selectOption({ label: option });
});

Then('the first product should display {string} as the price', async ({ page }, price: string) => {
  await expect(page.locator('[data-test="inventory-item-price"]').first()).toHaveText(price);
});

Then('the last product should display {string} as the price', async ({ page }, price: string) => {
  await expect(page.locator('[data-test="inventory-item-price"]').last()).toHaveText(price);
});

When('the user clicks the {string} button for {string}', async ({ page }, buttonText: string, productName: string) => {
  const kebabName = productName.toLowerCase().replace(/\s+/g, '-');
  if (buttonText === 'Add to cart') {
    await page.locator(`[data-test="add-to-cart-${kebabName}"]`).click();
  } else if (buttonText === 'Remove') {
    await page.locator(`[data-test="remove-${kebabName}"]`).click();
  }
});

Then('the button for {string} should change to {string}', async ({ page }, productName: string, buttonText: string) => {
  const kebabName = productName.toLowerCase().replace(/\s+/g, '-');
  if (buttonText === 'Remove') {
    await expect(page.locator(`[data-test="remove-${kebabName}"]`)).toBeVisible();
  } else {
    await expect(page.locator(`[data-test="add-to-cart-${kebabName}"]`)).toBeVisible();
  }
});

Then('the shopping cart badge should display {string}', async ({ page }, count: string) => {
  await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText(count);
});

Then('the shopping cart badge should not be visible', async ({ page }) => {
  await expect(page.locator('[data-test="shopping-cart-badge"]')).not.toBeVisible();
});

Given('the user has added {string} to the cart', async ({ page }, productName: string) => {
  const kebabName = productName.toLowerCase().replace(/\s+/g, '-');
  await page.locator(`[data-test="add-to-cart-${kebabName}"]`).click();
});

When('the user clicks the shopping cart icon', async ({ page }) => {
  await page.locator('[data-test="shopping-cart-link"]').click();
});

Then('the user should be redirected to the cart page', async ({ page }) => {
  await expect(page).toHaveURL(/.*cart\.html/);
});

Then('the cart should display {int} items', async ({ page }, count: number) => {
  await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(count);
});

Then('the cart should display {int} item', async ({ page }, count: number) => {
  await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(count);
});

Then('the cart should contain {string} with price {string}', async ({ page }, productName: string, price: string) => {
  const item = page.locator('[data-test="inventory-item"]').filter({ hasText: productName });
  await expect(item).toBeVisible();
  await expect(item.locator('[data-test="inventory-item-price"]')).toHaveText(price);
});

Given('the user is on the cart page', async ({ page }) => {
  await page.locator('[data-test="shopping-cart-link"]').click();
  await expect(page).toHaveURL(/.*cart\.html/);
});

When('the user clicks the {string} button for {string} on the cart page', async ({ page }, _buttonText: string, productName: string) => {
  const kebabName = productName.toLowerCase().replace(/\s+/g, '-');
  await page.locator(`[data-test="remove-${kebabName}"]`).click();
});

When('the user clicks the {string} button', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click();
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

When('the user clicks the {string} sidebar link', async ({ page }, linkName: string) => {
  await page.locator(`[data-test="${linkName.toLowerCase()}-sidebar-link"]`).click();
});

Then('the user should be on the checkout step two page', async ({ page }) => {
  await expect(page).toHaveURL(/.*checkout-step-two\.html/);
});

Then('the page should display {string} in the order summary', async ({ page }, productName: string) => {
  await expect(page.locator('[data-test="inventory-item"]').filter({ hasText: productName })).toBeVisible();
});

Then('the page should display {string}', async ({ page }, text: string) => {
  await expect(page.getByText(text, { exact: false })).toBeVisible();
});

Given('the user is on the checkout step one page', async ({ page }) => {
  await page.locator('[data-test="shopping-cart-link"]').click();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await expect(page).toHaveURL(/.*checkout-step-one\.html/);
});

Then('the page should display checkout error {string}', async ({ page }, errorMessage: string) => {
  await expect(page.locator('[data-test="error"]')).toHaveText(errorMessage);
});

Given('the user has completed a checkout successfully', async ({ page }) => {
  const kebabName = 'sauce-labs-backpack';
  await page.locator(`[data-test="add-to-cart-${kebabName}"]`).click();
  await page.locator('[data-test="shopping-cart-link"]').click();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await page.getByPlaceholder('First Name').fill('John');
  await page.getByPlaceholder('Last Name').fill('Doe');
  await page.getByPlaceholder('Zip/Postal Code').fill('12345');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/.*checkout-complete\.html/);
});

When('the user clicks the hamburger menu button', async ({ page }) => {
  await page.getByRole('button', { name: 'Open Menu' }).click();
});

Then('the user should be redirected to the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://www.saucedemo.com/');
});