import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { DemoQAHomePage } from '../../pages/demosite-page';

const { Given, When, Then } = createBdd();
let demoQAHomePage: DemoQAHomePage;

// ────────────────────────────────────────────────────
// Given Steps
// ────────────────────────────────────────────────────

Given('the user is on the DemoQA homepage', async ({ page }) => {
  demoQAHomePage = new DemoQAHomePage(page);
  await demoQAHomePage.goto();
  await demoQAHomePage.expectToBeOnPage();
});

Given('the user is on the login page', async ({ page }) => {
  demoQAHomePage = new DemoQAHomePage(page);
  await page.goto('https://demoqa.com/login');
  await expect(page).toHaveURL(/.*\/login/);
});

Given('the user has no active session', async ({ page }) => {
  demoQAHomePage = new DemoQAHomePage(page);
  await page.context().clearCookies();
});

// ────────────────────────────────────────────────────
// When Steps
// ────────────────────────────────────────────────────

When('the user views the main content area', async ({ page }) => {
  // The main content area is visible after page load; no action needed beyond assertion readiness
  await expect(page.locator('.category-cards')).toBeVisible();
});

When('the user clicks the {string} category card', async ({ page }, cardName: string) => {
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

When('the user clicks the {string} link on the Book Store page', async ({ page }, linkName: string) => {
  await page.getByText(linkName, { exact: true }).click();
});

When('the user enters {string} in the UserName field', async ({ page }, username: string) => {
  await page.getByPlaceholder('UserName').fill(username);
});

When('the user enters {string} in the Password field', async ({ page }, password: string) => {
  await page.getByPlaceholder('Password').fill(password);
});

When('the user clicks the {string} button', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click();
});

When('the user clicks the {string} button without entering credentials', async ({ page }, buttonName: string) => {
  // Ensure fields are empty and click the button
  await expect(page.getByPlaceholder('UserName')).toHaveValue('');
  await expect(page.getByPlaceholder('Password')).toHaveValue('');
  await page.getByRole('button', { name: buttonName || 'Login' }).click();
});

When('the user leaves the Password field empty', async ({ page }) => {
  // Ensure the password field remains empty
  await expect(page.getByPlaceholder('Password')).toHaveValue('');
});

When('the user leaves the UserName field empty', async ({ page }) => {
  // Ensure the username field remains empty
  await expect(page.getByPlaceholder('UserName')).toHaveValue('');
});

When('the user enters a username of {int} characters', async ({ page }, charCount: number) => {
  const longUsername = 'a'.repeat(charCount);
  await page.getByPlaceholder('UserName').fill(longUsername);
});

When('the user presses the Enter key', async ({ page }) => {
  await page.getByPlaceholder('Password').press('Enter');
});

When('the user clicks on the UserName field', async ({ page }) => {
  await page.getByPlaceholder('UserName').click();
});

When('the user presses the Tab key', async ({ page }) => {
  await page.keyboard.press('Tab');
});

When('the user navigates directly to the profile page', async ({ page }) => {
  await page.goto('https://demoqa.com/profile');
});

// ────────────────────────────────────────────────────
// Then Steps
// ────────────────────────────────────────────────────

Then('all six category card headings should be visible', async ({ page }) => {
  await demoQAHomePage.expectAllSectionHeadingsVisible();
});

Then('all six category navigation links should be visible', async ({ page }) => {
  await demoQAHomePage.expectAllNavigationLinksVisible();
});

Then('the URL should contain {string}', async ({ page }, urlSegment: string) => {
  await expect(page).toHaveURL(new RegExp(`.*${urlSegment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
});

Then('the URL should be {string}', async ({ page }, expectedUrl: string) => {
  await expect(page).toHaveURL(expectedUrl);
});

Then('the Selenium Online Training link should be visible', async ({ page }) => {
  await expect(demoQAHomePage.seleniumOnlineTrainingLink).toBeVisible();
});

Then('the DemoQA logo link should be visible', async ({ page }) => {
  await expect(page.locator('a[href="https://demoqa.com"]').first()).toBeVisible();
});

Then('the UserName input field should be visible', async ({ page }) => {
  await expect(page.getByPlaceholder('UserName')).toBeVisible();
});

Then('the Password input field should be visible', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toBeVisible();
});

Then('the {string} button should be visible', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
});

Then('a {string} button should be visible', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
});

Then('an error message {string} should be displayed', async ({ page }, errorMessage: string) => {
  await expect(page.getByText(errorMessage)).toBeVisible();
});

Then('the UserName field should show a validation error', async ({ page }) => {
  await expect(page.getByPlaceholder('UserName')).toHaveClass(/is-invalid/);
});

Then('the Password field should show a validation error', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toHaveClass(/is-invalid/);
});

Then('no JavaScript alert dialog should appear', async ({ page }) => {
  let dialogAppeared = false;
  const dialogHandler = () => { dialogAppeared = true; };
  page.on('dialog', dialogHandler);
  // Wait a short moment to ensure no dialog fires
  await page.waitForTimeout(1000);
  page.off('dialog', dialogHandler);
  expect(dialogAppeared).toBe(false);
});

Then('the user should not see a server error', async ({ page }) => {
  // Verify no 5xx error page is shown
  await expect(page.locator('body')).not.toContainText('500');
  await expect(page.locator('body')).not.toContainText('Internal Server Error');
});

Then('the Password field should have input type {string}', async ({ page }, inputType: string) => {
  await expect(page.getByPlaceholder('Password')).toHaveAttribute('type', inputType);
});

Then('the Password field should still have input type {string}', async ({ page }, inputType: string) => {
  await expect(page.getByPlaceholder('Password')).toHaveAttribute('type', inputType);
});

Then('the {string} button should be visible and enabled', async ({ page }, buttonName: string) => {
  await expect(page.getByRole('button', { name: buttonName })).toBeVisible();
  await expect(page.getByRole('button', { name: buttonName })).toBeEnabled();
});

Then('the UserName field should be focused', async ({ page }) => {
  await expect(page.getByPlaceholder('UserName')).toBeFocused();
});

Then('the Password field should be focused', async ({ page }) => {
  await expect(page.getByPlaceholder('Password')).toBeFocused();
});