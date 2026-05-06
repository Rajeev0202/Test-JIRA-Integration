Feature: Add to Cart
  As a Swag Labs customer
  I want to add products to my shopping cart and complete checkout
  So that I can purchase items successfully

  Background:
    Given the user is on the Swag Labs login page

  @smoke
  Scenario: TC-001 - Add a single product to cart
    When the user enters "standard_user" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    When the user clicks the Add to cart button on the first product
    Then the cart badge should display "1"
    When the user clicks the shopping cart link
    Then the cart should contain 1 item

  @regression
  Scenario: TC-002 - Add multiple products to cart
    Given the user is logged in and on the inventory page
    When the user clicks Add to cart on the first 3 products
    Then the cart badge should display "3"
    When the user clicks the shopping cart link
    Then the cart should contain 3 items

  @regression
  Scenario: TC-003 - Remove product from cart
    Given the user is logged in and on the inventory page
    When the user clicks the Add to cart button on the first product
    Then the cart badge should display "1"
    When the user clicks the Remove button on the first product
    Then the cart badge should not be visible

  @smoke
  Scenario: TC-004 - Complete checkout flow
    Given the user is logged in and on the inventory page
    When the user clicks the Add to cart button on the first product
    And the user clicks the shopping cart link
    Then the cart should contain 1 item
    When the user clicks the "Checkout" button
    And the user enters "John" in the First Name field
    And the user enters "Doe" in the Last Name field
    And the user enters "12345" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    And the user clicks the "Finish" button
    Then the page should display "Thank you for your order!"
    And the URL should contain "checkout-complete"

  @smoke
  Scenario: TC-005 - Logout after adding to cart
    Given the user is logged in and on the inventory page
    When the user clicks the Add to cart button on the first product
    And the user opens the menu and clicks Logout
    Then the user should be redirected to the login page

  @regression
  Scenario: TC-006 - Checkout with empty required fields
    Given the user is logged in and on the inventory page
    When the user clicks the Add to cart button on the first product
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

  @regression
  Scenario Outline: TC-007 - Login with different user types
    When the user enters "<username>" in the Username field
    And the user enters "secret_sauce" in the Password field
    And the user clicks the Login button
    Then the login result should be "<outcome>"

    Examples:
      | username                | outcome                                       |
      | standard_user           | redirect to inventory page                     |
      | locked_out_user         | error: Sorry, this user has been locked out.   |
      | problem_user            | redirect to inventory page                     |
      | performance_glitch_user | redirect to inventory page                     |

  @regression
  Scenario: TC-008 - Remove product from cart page
    Given the user is logged in and on the inventory page
    When the user clicks Add to cart on the first 2 products
    And the user clicks the shopping cart link
    Then the cart should contain 2 items
    When the user clicks the Remove button on the first cart item
    Then the cart should contain 1 item
    And the cart badge should display "1"

  @regression
  Scenario: TC-009 - Continue shopping from cart
    Given the user is logged in and on the inventory page
    When the user clicks the shopping cart link
    And the user clicks the "Continue Shopping" button
    Then the user should be redirected to the inventory page

  @regression
  Scenario: TC-010 - Cart persists after navigation
    Given the user is logged in and on the inventory page
    When the user clicks the Add to cart button on the first product
    And the user clicks the shopping cart link
    And the user clicks the "Continue Shopping" button
    Then the cart badge should display "1"
    And the first product button should display "Remove"

  @regression
  Scenario: TC-011 - Add all products to cart
    Given the user is logged in and on the inventory page
    When the user clicks Add to cart on all 6 products
    Then the cart badge should display "6"
    And all product buttons should display "Remove"
    When the user clicks the shopping cart link
    Then the cart should contain 6 items