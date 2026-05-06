import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Page Object Model for the DemoQA homepage.
 * Represents the main landing page with navigation cards to different sections.
 */
export class DemoQAHomePage {
  readonly page: Page;

  /** Navigation link to the Elements section */
  readonly elementsLink: Locator;
  /** Navigation link to the Forms section */
  readonly formsLink: Locator;
  /** Navigation link to the Alerts, Frame & Windows section */
  readonly alertsFrameWindowsLink: Locator;
  /** Navigation link to the Widgets section */
  readonly widgetsLink: Locator;
  /** Navigation link to the Interactions section */
  readonly interactionsLink: Locator;
  /** Navigation link to the Book Store Application section */
  readonly bookStoreApplicationLink: Locator;

  /** Heading for the Elements card */
  readonly elementsHeading: Locator;
  /** Heading for the Forms card */
  readonly formsHeading: Locator;
  /** Heading for the Alerts, Frame & Windows card */
  readonly alertsFrameWindowsHeading: Locator;
  /** Heading for the Widgets card */
  readonly widgetsHeading: Locator;
  /** Heading for the Interactions card */
  readonly interactionsHeading: Locator;
  /** Heading for the Book Store Application card */
  readonly bookStoreApplicationHeading: Locator;

  /** Link to Selenium Online Training */
  readonly seleniumOnlineTrainingLink: Locator;

  constructor(page: Page) {
    this.page = page;

    this.elementsLink = page.getByRole('link', { name: 'Elements' });
    this.formsLink = page.getByRole('link', { name: 'Forms' });
    this.alertsFrameWindowsLink = page.getByRole('link', { name: 'Alerts, Frame & Windows' });
    this.widgetsLink = page.getByRole('link', { name: 'Widgets' });
    this.interactionsLink = page.getByRole('link', { name: 'Interactions' });
    this.bookStoreApplicationLink = page.getByRole('link', { name: 'Book Store Application' });

    this.elementsHeading = page.getByRole('heading', { name: 'Elements', level: 5 });
    this.formsHeading = page.getByRole('heading', { name: 'Forms', level: 5 });
    this.alertsFrameWindowsHeading = page.getByRole('heading', { name: 'Alerts, Frame & Windows', level: 5 });
    this.widgetsHeading = page.getByRole('heading', { name: 'Widgets', level: 5 });
    this.interactionsHeading = page.getByRole('heading', { name: 'Interactions', level: 5 });
    this.bookStoreApplicationHeading = page.getByRole('heading', { name: 'Book Store Application', level: 5 });

    this.seleniumOnlineTrainingLink = page.getByRole('link', { name: 'Selenium Online Training' });
  }

  /**
   * Navigate to the DemoQA homepage.
   */
  async goto(): Promise<void> {
    await this.page.goto('https://demoqa.com/');
  }

  /**
   * Click the Elements navigation card.
   */
  async clickElements(): Promise<void> {
    await this.elementsLink.click();
  }

  /**
   * Click the Forms navigation card.
   */
  async clickForms(): Promise<void> {
    await this.formsLink.click();
  }

  /**
   * Click the Alerts, Frame & Windows navigation card.
   */
  async clickAlertsFrameWindows(): Promise<void> {
    await this.alertsFrameWindowsLink.click();
  }

  /**
   * Click the Widgets navigation card.
   */
  async clickWidgets(): Promise<void> {
    await this.widgetsLink.click();
  }

  /**
   * Click the Interactions navigation card.
   */
  async clickInteractions(): Promise<void> {
    await this.interactionsLink.click();
  }

  /**
   * Click the Book Store Application navigation card.
   */
  async clickBookStoreApplication(): Promise<void> {
    await this.bookStoreApplicationLink.click();
  }

  /**
   * Click the Selenium Online Training banner link.
   */
  async clickSeleniumOnlineTraining(): Promise<void> {
    await this.seleniumOnlineTrainingLink.click();
  }

  /**
   * Assert that the user is on the DemoQA homepage by verifying the URL and page title.
   */
  async expectToBeOnPage(): Promise<void> {
    await expect(this.page).toHaveURL('https://demoqa.com/');
    await expect(this.page).toHaveTitle('demosite', { exact: false });
  }

  /**
   * Assert that a specific section heading is visible on the page.
   * @param headingName - The name of the heading to check visibility for.
   */
  async expectHeadingVisible(headingName: string): Promise<void> {
    await expect(
      this.page.getByRole('heading', { name: headingName, level: 5 })
    ).toBeVisible();
  }

  /**
   * Assert that all six navigation card headings are visible.
   */
  async expectAllCategoriesVisible(): Promise<void> {
    await expect(this.elementsHeading).toBeVisible();
    await expect(this.formsHeading).toBeVisible();
    await expect(this.alertsFrameWindowsHeading).toBeVisible();
    await expect(this.widgetsHeading).toBeVisible();
    await expect(this.interactionsHeading).toBeVisible();
    await expect(this.bookStoreApplicationHeading).toBeVisible();
  }

  /**
   * Assert that all six navigation links are visible.
   */
  async expectAllLinksVisible(): Promise<void> {
    await expect(this.elementsLink).toBeVisible();
    await expect(this.formsLink).toBeVisible();
    await expect(this.alertsFrameWindowsLink).toBeVisible();
    await expect(this.widgetsLink).toBeVisible();
    await expect(this.interactionsLink).toBeVisible();
    await expect(this.bookStoreApplicationLink).toBeVisible();
  }
}