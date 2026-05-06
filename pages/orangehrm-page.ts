import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Page Object Model for the OrangeHRM Login page.
 */
export class LoginPage {
  readonly page: Page;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  readonly forgotPasswordLink: Locator;
  readonly heading: Locator;

  constructor(page: Page) {
    this.page = page;
    this.usernameInput = page.getByPlaceholder('Username');
    this.passwordInput = page.getByPlaceholder('Password');
    this.loginButton = page.getByRole('button', { name: 'Login' });
    this.forgotPasswordLink = page.getByText('Forgot your password?');
    this.heading = page.getByRole('heading', { name: 'Login' });
  }

  /** Navigate to the login page. */
  async goto(): Promise<void> {
    await this.page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/auth/login');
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

  /** Click the forgot password link. */
  async clickForgotPassword(): Promise<void> {
    await this.forgotPasswordLink.click();
  }

  /** Perform a complete login action. */
  async login(username: string, password: string): Promise<void> {
    await this.fillUsername(username);
    await this.fillPassword(password);
    await this.clickLogin();
  }

  /** Assert that the login page is displayed. */
  async expectToBeOnPage(): Promise<void> {
    await expect(this.page).toHaveURL(/auth\/login/);
    await expect(this.page).toHaveTitle('OrangeHRM');
  }

  /** Assert that the login heading is visible. */
  async expectHeadingVisible(): Promise<void> {
    await expect(this.heading).toBeVisible();
  }
}