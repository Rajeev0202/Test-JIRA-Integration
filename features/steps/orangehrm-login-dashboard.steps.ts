import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/login-page';

const { Given, When, Then } = createBdd();
let loginPage: LoginPage;

Given('the user is on the OrangeHRM login page', async ({ page }) => {
  loginPage = new LoginPage(page);
  await loginPage.goto();
});

When('the user enters {string} in the Username field', async ({ page }, username: string) => {
  await page.getByPlaceholder('Username').fill(username);
});

When('the user enters {string} in the Password field', async ({ page }, password: string) => {
  await page.getByPlaceholder('Password').fill(password);
});

When('the user leaves the Username field empty', async ({ page }) => {
  await page.getByPlaceholder('Username').clear();
});

When('the user leaves the Password field empty', async ({ page }) => {
  await page.getByPlaceholder('Password').clear();
});

When('the user clicks the Login button', async ({ page }) => {
  await page.getByRole('button', { name: 'Login' }).click();
});

When('the user clicks the {string} link', async ({ page }, linkText: string) => {
  await page.getByText(linkText).click();
});

When('the user clicks the {string} menu item in the sidebar', async ({ page }, menuItem: string) => {
  await page.getByRole('link', { name: menuItem }).click();
});

When('the user clicks the user dropdown in the top-right corner', async ({ page }) => {
  await page.locator('.oxd-userdropdown-tab').click();
});

When('the user clicks the {string} option', async ({ page }, option: string) => {
  await page.getByRole('menuitem', { name: option }).click();
});

When('the user navigates directly to the dashboard URL', async ({ page }) => {
  await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/dashboard/index');
});

When('the user enters {string} in the sidebar search input', async ({ page }, searchText: string) => {
  await page.getByPlaceholder('Search').fill(searchText);
});

Then('the user should be redirected to the dashboard page', async ({ page }) => {
  await expect(page).toHaveURL(/\/web\/index\.php\/dashboard\/index/);
});

Then('the page should display {string} as the heading', async ({ page }, heading: string) => {
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
});

Then('the page should display {string} error message', async ({ page }, message: string) => {
  await expect(page.getByText(message)).toBeVisible();
});

Then('the user should remain on the login page', async ({ page }) => {
  await expect(page).toHaveURL(/\/auth\/login/);
});

Then('the page should display {string} validation message under the Username field', async ({ page }, message: string) => {
  const usernameGroup = page.locator('.oxd-input-group').filter({ has: page.getByPlaceholder('Username') });
  await expect(usernameGroup.getByText(message)).toBeVisible();
});

Then('the page should display {string} validation message under the Password field', async ({ page }, message: string) => {
  const passwordGroup = page.locator('.oxd-input-group').filter({ has: page.getByPlaceholder('Password') });
  await expect(passwordGroup.getByText(message)).toBeVisible();
});

Then('no validation message should appear under the Password field', async ({ page }) => {
  const passwordGroup = page.locator('.oxd-input-group').filter({ has: page.getByPlaceholder('Password') });
  await expect(passwordGroup.getByText('Required')).not.toBeVisible();
});

Then('no validation message should appear under the Username field', async ({ page }) => {
  const usernameGroup = page.locator('.oxd-input-group').filter({ has: page.getByPlaceholder('Username') });
  await expect(usernameGroup.getByText('Required')).not.toBeVisible();
});

Then('the result should be {string}', async ({ page }, outcome: string) => {
  if (outcome === 'redirect to dashboard') {
    await expect(page).toHaveURL(/\/dashboard\/index/);
  } else if (outcome === 'Invalid credentials error') {
    await expect(page.getByText('Invalid credentials')).toBeVisible();
  }
});

Then('the page should display the OrangeHRM logo', async ({ page }) => {
  await expect(page.getByRole('img', { name: 'company-branding' })).toBeVisible();
});

Then('the Username input field should be visible with placeholder {string}', async ({ page }, placeholder: string) => {
  await expect(page.getByPlaceholder(placeholder)).toBeVisible();
});

Then('the Password input field should be visible with placeholder {string}', async ({ page }, placeholder: string) => {
  await expect(page.getByPlaceholder(placeholder)).toBeVisible();
});

Then('the Login button should be visible and enabled', async ({ page }) => {
  const loginButton = page.getByRole('button', { name: 'Login' });
  await expect(loginButton).toBeVisible();
  await expect(loginButton).toBeEnabled();
});

Then('the {string} link should be visible', async ({ page }, linkText: string) => {
  await expect(page.getByText(linkText)).toBeVisible();
});

Then('the page title should contain {string}', async ({ page }, title: string) => {
  await expect(page).toHaveTitle(new RegExp(title));
});

Then('the Password field should have input type {string}', async ({ page }, type: string) => {
  await expect(page.getByPlaceholder('Password')).toHaveAttribute('type', type);
});

Then('the URL should contain {string}', async ({ page }, urlPart: string) => {
  await expect(page).toHaveURL(new RegExp(urlPart.replace(/\//g, '\\/')));
});

Then('the page should display {string} heading', async ({ page }, heading: string) => {
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
});

Then('the sidebar navigation menu should be visible', async ({ page }) => {
  await expect(page.getByRole('navigation')).toBeVisible();
});

Then('the {string} widget should be visible', async ({ page }, widgetName: string) => {
  await expect(page.getByText(widgetName)).toBeVisible();
});

Then('the {string} menu item should be visible in the sidebar', async ({ page }, menuItem: string) => {
  await expect(page.getByRole('link', { name: menuItem })).toBeVisible();
});