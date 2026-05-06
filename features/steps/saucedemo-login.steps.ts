import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { LoginPage } from '../../pages/login-page';
import { InventoryPage } from '../../pages/inventory-page';

const { Given, When, Then } = createBdd();

let loginPage: LoginPage;
let inventoryPage: InventoryPage;

// --- Background ---

Given('I am on the login page', async ({ page }) => {
    loginPage = new LoginPage(page);
    inventoryPage = new InventoryPage(page);
    await loginPage.goto();
});

// --- When steps ---

When('I enter username {string}', async ({}, username: string) => {
    await loginPage.fillUsername(username);
});

When('I enter password {string}', async ({}, password: string) => {
    await loginPage.fillPassword(password);
});

When('I click the login button', async () => {
    await loginPage.clickLogin();
});

// --- Then steps ---

Then('I should be redirected to the inventory page', async ({ page }) => {
    await expect(page).toHaveURL(/inventory/);
});

Then('I should see the products title', async () => {
    await expect(inventoryPage.title).toBeVisible();
});

Then('I should see error message {string}', async ({}, expectedError: string) => {
    await loginPage.expectErrorMessage(expectedError);
});
