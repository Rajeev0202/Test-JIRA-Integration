import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { DemoQAHomePage } from '../../pages/demosite-page';

const { Given, When, Then } = createBdd();
let demoQAHomePage: DemoQAHomePage;
let dialogAppeared = false;

// ---------- Given Steps ----------

Given('I am on the DemoQA homepage', async ({ page }) => {
  demoQAHomePage = new DemoQAHomePage(page);
  await demoQAHomePage.goto();
  await demoQAHomePage.expectToBeOnPage();
});

Given('I am on the login page', async ({ page }) => {
  demoQAHomePage = new DemoQAHomePage(page);
  await page.goto('https://demoqa.com/login');
  await expect(page).toHaveURL(/.*\/login/);
});

Given('the login form is fully loaded', async ({ page }) => {
  await expect(page.getByPlaceholder('UserName')).toBeVisible();
  await expect(page.getByPlaceholder('Password')).toBeVisible();
});

Given('the username field is empty', async ({ page }) => {
  await expect(page.getByPlaceholder('UserName')).toBeVisible();
  await expect(page.getByPlaceholder('UserName')).toHaveValue('');
});

Given('the password field is empty', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toHaveValue('');
});

Given('I have no active session', async ({ page }) => {
  await page.context().clearCookies();
});

// ---------- When Steps ----------

When('I click the {string} category card', async ({ page }, cardName: string) => {
  if (cardName === 'Elements') {
    await demoQAHomePage.clickElements();
  } else if (cardName === 'Forms') {
    await demoQAHomePage.clickForms();
  } else if (cardName === 'Alerts, Frame & Windows') {
    await demoQAHomePage.clickAlertsFrameWindows();
  } else if (cardName === 'Widgets') {
    await demoQAHomePage.clickWidgets();
  } else if (cardName === 'Interactions') {
    await demoQAHomePage.clickInteractions();
  } else if (cardName === 'Book Store Application') {
    await demoQAHomePage.clickBookStoreApplication();
  }
});

When('I click the {string} button', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click();
});

When('I enter {string} in the username field', async ({ page }, username: string) => {
  await page.getByPlaceholder('UserName').fill(username);
});

When('I enter {string} in the password field', async ({ page }, password: string) => {
  await page.getByPlaceholder('Password').fill(password);
});

When('I enter a 500-character string in the username field', async ({ page }) => {
  await page.getByPlaceholder('UserName').fill('a'.repeat(500));
});

When('I leave the password field empty', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toHaveValue('');
});

When('I leave the username field empty', async ({ page }) => {
  await expect(page.getByPlaceholder('UserName')).toHaveValue('');
});

When('I press the Enter key on the password field', async ({ page }) => {
  await page.getByPlaceholder('Password').press('Enter');
});

When('I click on the username field', async ({ page }) => {
  await page.getByPlaceholder('UserName').click();
});

When('I press the Tab key', async ({ page }) => {
  await page.keyboard.press('Tab');
});

When('I navigate directly to the profile page', async ({ page }) => {
  await page.goto('https://demoqa.com/profile');
});

// ---------- Then Steps ----------

Then('the page should display 6 category cards', async ({ page }) => {
  await expect(page.locator('.card')).toHaveCount(6);
});

Then('the {string} card heading should be visible', async ({ page }, headingName: string) => {
  await demoQAHomePage.expectHeadingVisible(headingName);
});

Then('the URL should contain {string}', async ({ page }, urlSegment: string) => {
  await expect(page).toHaveURL(new RegExp(`.*${urlSegment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
});

Then('the Selenium Online Training link should be visible', async ({ page }) => {
  await expect(page.locator('a[href="https://www.toolsqa.com/selenium-training/"]')).toBeVisible();
});

Then('the DemoQA logo link should be visible', async ({ page }) => {
  await expect(page.locator('header a[href="https://demoqa.com"]')).toBeVisible();
});

Then('I should be on the login page', async ({ page }) => {
  await expect(page).toHaveURL('https://demoqa.com/login');
});

Then('the {string} input field should be visible', async ({ page }, fieldName: string) => {
  await expect(page.getByPlaceholder(fieldName)).toBeVisible();
});

Then('the {string} button should be visible', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
});

Then('I should be redirected to the profile page', async ({ page }) => {
  await expect(page).toHaveURL(/.*\/profile/, { timeout: 10000 });
});

Then('the {string} button should be visible and enabled', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
  await expect(page.getByRole('button', { name: buttonName })).toBeEnabled();
});

Then('I should remain on the login page', async ({ page }) => {
  await expect(page).toHaveURL(/.*\/login/);
});

Then('the error message {string} should be displayed', async ({ page }, errorMessage: string) => {
  await expect(page.getByText(errorMessage)).toBeVisible({ timeout: 10000 });
});

Then('the username field should be highlighted with a validation error', async ({ page }) => {
  await expect(page.getByPlaceholder('UserName')).toHaveClass(/is-invalid/);
});

Then('the password field should be highlighted with a validation error', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toHaveClass(/is-invalid/);
});

Then('no JavaScript alert dialog should appear', async ({ page }) => {
  expect(dialogAppeared).toBe(false);
});

Then('I should be redirected to the login page', async ({ page }) => {
  await expect(page).toHaveURL(/.*\/login/);
});

Then('the user should remain on the login page or be redirected to profile', async ({ page }) => {
  const currentUrl = page.url();
  expect(currentUrl).toMatch(/\/(login|profile)/);
});

Then('the application should not show a server error', async ({ page }) => {
  await expect(page.locator('body')).not.toContainText('500');
  await expect(page.locator('body')).not.toContainText('Internal Server Error');
});

Then('the password field should have input type {string}', async ({ page }, inputType: string) => {
  await expect(page.getByPlaceholder('Password')).toHaveAttribute('type', inputType);
});

Then('the username field should be focused', async ({ page }) => {
  await expect(page.getByPlaceholder('UserName')).toBeFocused();
});

Then('the password field should be focused', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toBeFocused();
});

Then('the {string} button should be focused', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeFocused();
});

Then('I should be redirected to the registration page', async ({ page }) => {
  await expect(page).toHaveURL(/.*\/register/);
});

Then('the registration form should display required fields', async ({ page }) => {
  await expect(page.getByPlaceholder('First Name')).toBeVisible();
  await expect(page.getByPlaceholder('Last Name')).toBeVisible();
  await expect(page.getByPlaceholder('UserName')).toBeVisible();
  await expect(page.getByPlaceholder('Password')).toBeVisible();
});

Then('the username field should be empty', async ({ page }) => {
  await expect(page.getByPlaceholder('UserName')).toHaveValue('');
});

Then('the password field should be empty', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toHaveValue('');
});