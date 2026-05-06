Feature: Shopping Cart and Checkout Workflow
  As a Swag Labs customer
  I want to browse products, manage my cart, and complete checkout
  So that I can purchase items successfully

  Background:
    Given the user is on the Swag Labs login page

  @smoke
  Scenario Outline: TC-001 - Login with different credentials
    When the user enters "<username>" in the Username field
    And the user enters "<password>" in the Password field
    And the user clicks the Login button
    Then the result should be "<outcome>"

    Examples:
      | username                | password     | outcome                                        |
      | standard_user           | secret_sauce | redirect to inventory page                     |
      | locked_out_user         | secret_sauce | error "Sorry, this user has been locked out."   |
      | problem_user            | secret_sauce | redirect to inventory page                     |
      | performance_glitch_user | secret_sauce | redirect to inventory page                     |
      | invalid_user            | secret_sauce | error "Username and password do not match"      |
      | standard_user           | wrong_pass   | error "Username and password do not match"      |
      |                         | secret_sauce | error "Username is required"                    |
      | standard_user           |              | error "Password is required"                    |

  @smoke
  Scenario: TC-002 - Add product to cart from inventory page
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks the Add to cart button on the first product
    Then the cart badge should display "1"
    And the first product button should display "Remove"

  @regression
  Scenario: TC-003 - Add multiple products to cart
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks Add to cart on the first 3 products
    Then the cart badge should display "3"
    And 3 products should show Remove buttons

  @smoke
  Scenario: TC-004 - Full checkout flow
    When the user logs in with "standard_user" and "secret_sauce"
    Then the user should be on the inventory page
    When the user clicks the Add to cart button on the first product
    And the user clicks the cart icon
    Then the user should be on the cart page
    And the cart should contain 1 item
    When the user clicks the "Checkout" button
    Then the user should be on the checkout step one page
    When the user enters "John" in the First Name field
    And the user enters "Doe" in the Last Name field
    And the user enters "12345" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    Then the user should be on the checkout step two page
    And a total price should be visible
    When the user clicks the "Finish" button
    Then the user should see "Thank you for your order!"
    And the user should be on the checkout complete page

  @smoke
  Scenario: TC-005 - Remove product from inventory page
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks the Add to cart button on the first product
    Then the cart badge should display "1"
    When the user clicks the Remove button on the first product
    Then the cart badge should not be visible
    And the first product button should display "Add to cart"

  @regression
  Scenario: TC-006 - Remove product from cart page
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks the Add to cart button on the first product
    And the user clicks the cart icon
    Then the cart should contain 1 item
    When the user clicks the "Remove" button on the cart page
    Then the cart should be empty
    And the cart badge should not be visible

  @smoke
  Scenario: TC-007 - Logout flow
    When the user logs in with "standard_user" and "secret_sauce"
    And the user opens the menu
    And the user clicks the Logout link
    Then the user should be redirected to the login page
    And the Username field should be empty
    And the Password field should be empty

  @regression
  Scenario: TC-008 - Checkout with empty form fields
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks the Add to cart button on the first product
    And the user clicks the cart icon
    And the user clicks the "Checkout" button
    And the user clicks the "Continue" button
    Then an error message "First Name is required" should be displayed
    When the user enters "John" in the First Name field
    And the user clicks the "Continue" button
    Then an error message "Last Name is required" should be displayed
    When the user enters "Doe" in the Last Name field
    And the user clicks the "Continue" button
    Then an error message "Postal Code is required" should be displayed

  @regression
  Scenario: TC-009 - Checkout with empty cart
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks the cart icon
    Then the cart should be empty
    When the user clicks the "Checkout" button
    And the user enters "John" in the First Name field
    And the user enters "Doe" in the Last Name field
    And the user enters "12345" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    Then no product details should be shown in the summary
    When the user clicks the "Finish" button
    Then the user should see "Thank you for your order!"

  @regression
  Scenario: TC-010 - Continue Shopping from cart page
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks the cart icon
    And the user clicks the "Continue Shopping" button
    Then the user should be on the inventory page

  @regression
  Scenario: TC-011 - View product details before adding to cart
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks on the first product name
    Then the user should be on the product detail page
    And the product name, description, and price should be visible
    When the user clicks the Add to cart button on the product detail page
    Then the cart badge should display "1"
    And the product detail button should display "Remove"
    When the user clicks the Back to products button
    Then the user should be on the inventory page

  @regression
  Scenario: TC-012 - Cart persists after logout and re-login
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks the Add to cart button on the first product
    And the user opens the menu
    And the user clicks the Logout link
    And the user logs in with "standard_user" and "secret_sauce"
    Then the cart badge should display "1"

  @regression
  Scenario: TC-013 - Add all products and remove all
    When the user logs in with "standard_user" and "secret_sauce"
    And the user clicks Add to cart on all 6 products
    Then the cart badge should display "6"
    When the user removes all products by clicking Remove on each
    Then the cart badge should not be visible
    And all products should display Add to cart buttons