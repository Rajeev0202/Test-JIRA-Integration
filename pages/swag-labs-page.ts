import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Page Object Model for the Swag Labs login page.
 */
export class LoginPage {
  readonly page: Page;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  readonly acceptedUsernamesHeading: Locator;
  readonly passwordHeading: Locator;

  constructor(page: Page) {
    this.page = page;
    this.usernameInput = page.getByPlaceholder('Username');
    this.passwordInput = page.getByPlaceholder('Password');
    this.loginButton = page.getByRole('button', { name: 'Login' });
    this.acceptedUsernamesHeading = page.getByRole('heading', { name: 'Accepted usernames are:', level: 4 });
    this.passwordHeading = page.getByRole('heading', { name: 'Password for all users:', level: 4 });
  }

  /** Navigate to the login page. */
  async goto(): Promise<void> {
    await this.page.goto('https://www.saucedemo.com/');
  }

  /** Fill the username field. */
  async fillUsername(username: string): Promise<void> {
    await this.usernameInput.fill(username);
  }

  /** Fill the password field. */
  async fillPassword(password: string): Promise<void> {
    await this.passwordInput.fill(password);
  }

  /** Click the login button. */
  async clickLogin(): Promise<void> {
    await this.loginButton.click();
  }

  /** Perform a complete login with the given credentials. */
  async login(username: string, password: string): Promise<void> {
    await this.fillUsername(username);
    await this.fillPassword(password);
    await this.clickLogin();
  }

  /** Assert that the login page is displayed. */
  async expectToBeOnPage(): Promise<void> {
    await expect(this.page).toHaveURL('https://www.saucedemo.com/');
    await expect(this.page).toHaveTitle('Swag Labs');
  }

  /** Assert that the accepted usernames heading is visible. */
  async expectAcceptedUsernamesHeadingVisible(): Promise<void> {
    await expect(this.acceptedUsernamesHeading).toBeVisible();
  }

  /** Assert that the password heading is visible. */
  async expectPasswordHeadingVisible(): Promise<void> {
    await expect(this.passwordHeading).toBeVisible();
  }
}