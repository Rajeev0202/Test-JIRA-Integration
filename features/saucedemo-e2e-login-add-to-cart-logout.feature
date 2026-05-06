@smoke @regression
Feature: SauceDemo E2E - Login, Add to Cart, and Logout
  As a SauceDemo customer
  I want to log in, manage my shopping cart, and log out
  So that I can browse products, add items to my cart, and securely end my session

  Background:
    Given I am on the SauceDemo login page

  # ─── LOGIN SCENARIOS ───

  @smoke @login
  Scenario: TC-001 - Successful login with standard user credentials
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page
    And the page should display the heading "Products"

  @regression @login
  Scenario: TC-002 - Login rejected for locked-out user
    When I enter username "locked_out_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Sorry, this user has been locked out."

  @regression @login
  Scenario: TC-003 - Login fails with empty username and password
    When I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Username is required"

  @regression @login
  Scenario: TC-004 - Login fails with valid username and empty password
    When I enter username "standard_user"
    And I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Password is required"

  @regression @login
  Scenario: TC-005 - Login fails with invalid username and valid password
    When I enter username "invalid_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Username and password do not match any user in this service"

  @regression @login
  Scenario: TC-006 - Login fails with valid username and incorrect password
    When I enter username "standard_user"
    And I enter password "wrong_password"
    And I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Username and password do not match any user in this service"

  @regression @login
  Scenario Outline: TC-007 - Login with various credential combinations
    When I enter username "<username>"
    And I enter password "<password>"
    And I click the login button
    Then the page URL should be "<expected_url>"

    Examples:
      | username                | password     | expected_url                                 |
      | standard_user           | secret_sauce | https://www.saucedemo.com/inventory.html     |
      | problem_user            | secret_sauce | https://www.saucedemo.com/inventory.html     |
      | performance_glitch_user | secret_sauce | https://www.saucedemo.com/inventory.html     |

  # ─── ADD TO CART SCENARIOS ───

  @smoke @cart
  Scenario: TC-008 - Add a single product to the cart from inventory page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When I click the add to cart button for "Sauce Labs Backpack"
    Then the cart badge should display "1"
    And the "Sauce Labs Backpack" button should show "Remove"

  @regression @cart
  Scenario: TC-009 - Add multiple products to the cart
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When I click the add to cart button for "Sauce Labs Backpack"
    And I click the add to cart button for "Sauce Labs Bike Light"
    And I click the add to cart button for "Sauce Labs Bolt T-Shirt"
    Then the cart badge should display "3"

  @regression @cart
  Scenario: TC-010 - Remove a product from the cart on inventory page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And the cart badge should display "1"
    When I click the remove button for "Sauce Labs Backpack"
    Then the cart badge should not be visible

  @smoke @cart
  Scenario: TC-011 - Verify added product appears in cart page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When I click the add to cart button for "Sauce Labs Backpack"
    And I click the shopping cart link
    Then I should be on the cart page
    And the cart should contain 1 item
    And the cart should display "Sauce Labs Backpack" as an item name
    And the item quantity should display "1"
    And the item price should display "$29.99"

  @regression @cart
  Scenario: TC-012 - Remove a product from the cart page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And I click the shopping cart link
    When I click the remove button for "Sauce Labs Backpack"
    Then the cart should contain 0 items
    And the cart badge should not be visible

  @regression @cart
  Scenario: TC-013 - Continue shopping from cart page returns to inventory
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And I click the shopping cart link
    When I click the "Continue Shopping" button
    Then I should be redirected to the inventory page

  @regression @cart
  Scenario: TC-014 - Cart badge persists after navigating between pages
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When I click the add to cart button for "Sauce Labs Backpack"
    And I click the shopping cart link
    And I click the "Continue Shopping" button
    Then the cart badge should display "1"
    And the "Sauce Labs Backpack" button should show "Remove"

  @regression @cart
  Scenario: TC-015 - Add product to cart from product detail page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When I click on the "Sauce Labs Backpack" product name
    Then the URL should contain "inventory-item.html"
    When I click the add to cart button on the product detail page
    Then the cart badge should display "1"

  # ─── LOGOUT SCENARIOS ───

  @smoke @logout
  Scenario: TC-016 - Successful logout from inventory page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When I open the sidebar menu
    And I click the logout link
    Then I should be redirected to the login page
    And the username field should be visible
    And the password field should be visible
    And the login button should be visible

  @regression @logout @security
  Scenario: TC-017 - Logout clears session and prevents back-navigation to inventory
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When I open the sidebar menu
    And I click the logout link
    And I navigate back using the browser back button
    Then an error message should be displayed containing "You can only access '/inventory.html' when you are logged in."

  @regression @logout
  Scenario: TC-018 - Logout from cart page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And I click the shopping cart link
    When I open the sidebar menu
    And I click the logout link
    Then I should be redirected to the login page
    And the login button should be visible

  @regression @logout
  Scenario: TC-019 - Logout clears cart state for next session
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And the cart badge should display "1"
    When I open the sidebar menu
    And I click the logout link
    And I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page
    And the cart badge should not be visible
    And the "Sauce Labs Backpack" button should show "Add to cart"

  @regression @logout
  Scenario: TC-020 - Close sidebar menu without logging out
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When I open the sidebar menu
    And I close the sidebar menu
    Then I should be redirected to the inventory page

  # ─── FULL E2E JOURNEY ───

  @smoke @e2e
  Scenario: TC-021 - Complete end-to-end user journey
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page
    And the page should display the heading "Products"
    When I click the add to cart button for "Sauce Labs Backpack"
    Then the cart badge should display "1"
    When I click the add to cart button for "Sauce Labs Bike Light"
    Then the cart badge should display "2"
    When I click the shopping cart link
    Then I should be on the cart page
    And the cart should contain 2 items
    And the cart should display "Sauce Labs Backpack" as an item name
    And the cart should display "Sauce Labs Bike Light" as an item name
    When I open the sidebar menu
    And I click the logout link
    Then I should be redirected to the login page
    And the username field should be visible
    And the login button should be visible

  # ─── SECURITY SCENARIOS ───

  @regression @security
  Scenario: TC-022 - Unauthenticated user cannot access inventory page directly
    When I navigate directly to "https://www.saucedemo.com/inventory.html"
    Then I should be redirected to the login page
    And an error message should be displayed containing "You can only access '/inventory.html' when you are logged in."

  @regression @security
  Scenario: TC-023 - Unauthenticated user cannot access cart page directly
    When I navigate directly to "https://www.saucedemo.com/cart.html"
    Then I should be redirected to the login page
    And an error message should be displayed containing "You can only access '/cart.html' when you are logged in."