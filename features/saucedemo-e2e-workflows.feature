Feature: Swag Labs E2E Workflows
  As a user of Swag Labs
  I want to browse products, manage my cart, and complete purchases
  So that I can shop online successfully

  Background:
    Given the user is on the Swag Labs login page

  @smoke
  Scenario: Complete purchase flow
    When the user logs in with username "standard_user" and password "secret_sauce"
    Then the URL should contain "/inventory.html"
    And the page should display the heading "Products"
    When the user adds the first product to the cart
    Then the shopping cart badge should display "1"
    When the user clicks the shopping cart link
    Then the URL should contain "/cart.html"
    And the cart should display 1 item
    When the user clicks the "Checkout" button
    Then the URL should contain "/checkout-step-one.html"
    When the user enters checkout information "John" "Doe" "12345"
    And the user clicks the "Continue" button
    Then the URL should contain "/checkout-step-two.html"
    When the user clicks the "Finish" button
    Then the URL should contain "/checkout-complete.html"
    And the page should display "Thank you for your order!"

  @regression
  Scenario: Remove item from cart
    When the user logs in with username "standard_user" and password "secret_sauce"
    And the user adds the first product to the cart
    Then the shopping cart badge should display "1"
    When the user clicks the shopping cart link
    Then the cart should display 1 item
    When the user clicks the "Remove" button
    Then the cart should display 0 items
    And the shopping cart badge should not be visible

  @smoke
  Scenario: Logout from application
    When the user logs in with username "standard_user" and password "secret_sauce"
    Then the URL should contain "/inventory.html"
    And the page should display the heading "Products"
    When the user opens the menu and clicks "Logout"
    Then the URL should be "https://www.saucedemo.com/"
    And the Login button should be visible

  @regression
  Scenario Outline: Login with different user types
    When the user logs in with username "<username>" and password "secret_sauce"
    Then the login result should be "<outcome>"

    Examples:
      | username        | outcome                                                      |
      | standard_user   | redirect to /inventory.html                                  |
      | locked_out_user | Epic sadface: Sorry, this user has been locked out.          |
      | problem_user    | redirect to /inventory.html                                  |