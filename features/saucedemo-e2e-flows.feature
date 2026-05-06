Feature: Saucedemo E2E Flows
  As a user of Saucedemo
  I want to browse products, manage my cart, and complete purchases
  So that I can shop online successfully

  Background:
    Given the user is on the Saucedemo login page

  @smoke @e2e
  Scenario: TC-001 - Complete purchase flow with single item
    When the user enters "standard_user" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    When the user clicks the first Add to cart button
    Then the cart badge should display "1"
    When the user clicks the shopping cart link
    Then the cart should contain 1 item
    When the user clicks the "Checkout" button
    And the user enters "John" in the First Name field
    And the user enters "Doe" in the Last Name field
    And the user enters "12345" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    Then the user should be redirected to the checkout step two page
    When the user clicks the "Finish" button
    Then the page should display "Thank you for your order!"
    And the URL should contain "/checkout-complete.html"

  @e2e
  Scenario: TC-002 - Complete purchase flow with multiple items
    When the user enters "standard_user" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    When the user clicks the Add to cart button for "Sauce Labs Backpack"
    And the user clicks the Add to cart button for "Sauce Labs Bike Light"
    Then the cart badge should display "2"
    When the user clicks the shopping cart link
    Then the cart should contain 2 items
    When the user clicks the "Checkout" button
    And the user enters "Jane" in the First Name field
    And the user enters "Smith" in the Last Name field
    And the user enters "99999" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    Then the checkout overview should display 2 items
    When the user clicks the "Finish" button
    Then the page should display "Thank you for your order!"

  @negative
  Scenario: TC-003 - Checkout with empty form fields
    When the user enters "standard_user" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    When the user clicks the first Add to cart button
    And the user clicks the shopping cart link
    And the user clicks the "Checkout" button
    And the user clicks the "Continue" button
    Then an error message should display "Error: First Name is required"
    When the user enters "John" in the First Name field
    And the user clicks the "Continue" button
    Then an error message should display "Error: Last Name is required"
    When the user enters "Doe" in the Last Name field
    And the user clicks the "Continue" button
    Then an error message should display "Error: Postal Code is required"

  @functional
  Scenario: TC-004 - Remove item from cart via inventory page
    When the user enters "standard_user" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    When the user clicks the first Add to cart button
    Then the cart badge should display "1"
    And the first product button should display "Remove"
    When the user clicks the first Remove button
    Then the cart badge should not be visible
    And the first product button should display "Add to cart"

  @functional
  Scenario: TC-005 - Remove item from cart page
    When the user enters "standard_user" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    When the user clicks the first Add to cart button
    And the user clicks the shopping cart link
    Then the cart should contain 1 item
    When the user clicks the "Remove" button on the cart page
    Then the cart should contain 0 items
    And the cart badge should not be visible

  @functional
  Scenario: TC-006 - Add multiple items and remove one
    When the user enters "standard_user" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    When the user adds 3 items to the cart
    Then the cart badge should display "3"
    When the user clicks the shopping cart link
    And the user removes the first item from the cart
    Then the cart should contain 2 items
    And the cart badge should display "2"

  @smoke @functional
  Scenario: TC-007 - Successful logout from inventory page
    When the user enters "standard_user" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    And the page should display product listings
    When the user opens the menu
    And the user clicks the Logout link
    Then the user should be redirected to the login page

  @functional
  Scenario: TC-008 - View product details before logout
    When the user enters "standard_user" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    When the user clicks on the first product name
    Then the product name and price should be displayed
    And the Add to cart button should be visible on the detail page
    When the user clicks the Back to products button
    Then the user should be redirected to the inventory page
    When the user opens the menu
    And the user clicks the Logout link
    Then the user should be redirected to the login page

  @smoke
  Scenario Outline: TC-009 - Login with different credentials
    When the user enters "<username>" in the Username field
    And the user enters "<password>" in the Password field
    And the user clicks the Login button
    Then the login result should be "<outcome>"

    Examples:
      | username        | password     | outcome                                                            |
      | standard_user   | secret_sauce | redirect to /inventory.html                                        |
      | locked_out_user | secret_sauce | error: Epic sadface: Sorry, this user has been locked out.         |
      | problem_user    | secret_sauce | redirect to /inventory.html                                        |
      | invalid_user    | secret_sauce | error: Epic sadface: Username and password do not match any user in this service. |
      | standard_user   | wrong_pass   | error: Epic sadface: Username and password do not match any user in this service. |
      |                 |              | error: Epic sadface: Username is required                          |
      |                 | secret_sauce | error: Epic sadface: Username is required                          |
      | standard_user   |              | error: Epic sadface: Password is required                          |

  @security
  Scenario: TC-010 - Cannot access inventory without login
    When the user navigates directly to the inventory page
    Then an error message should display "Epic sadface: You can only access '/inventory.html' when you are logged in."
    And the user should be redirected to the login page