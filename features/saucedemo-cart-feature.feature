Feature: Shopping Cart and Checkout Workflows
  As a Swag Labs customer
  I want to manage my shopping cart and complete purchases
  So that I can buy products successfully

  Background:
    Given the user is on the Swag Labs login page

  @smoke
  Scenario Outline: TC-001 - Login with different user types
    When the user enters "<username>" in the Username field
    And the user enters "<password>" in the Password field
    And the user clicks the Login button
    Then the result should be "<outcome>"

    Examples:
      | username        | password     | outcome                                             |
      | standard_user   | secret_sauce | redirect to inventory page                          |
      | locked_out_user | secret_sauce | error "Sorry, this user has been locked out."       |
      | invalid_user    | wrong_pass   | error "Username and password do not match any user" |
      |                 | secret_sauce | error "Username is required"                        |
      | standard_user   |              | error "Password is required"                        |

  @smoke
  Scenario: TC-002 - Add product to cart and complete checkout
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks the Add to cart button on the first product
    Then the cart badge should display "1"
    When the user clicks the shopping cart link
    Then the user should be on the cart page
    And the cart should contain 1 item
    When the user clicks the "Checkout" button
    Then the user should be on the checkout step one page
    When the user enters "John" in the First Name field
    And the user enters "Doe" in the Last Name field
    And the user enters "12345" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    Then the user should be on the checkout step two page
    When the user clicks the "Finish" button
    Then the user should be on the checkout complete page
    And the page should display "Thank you for your order!"

  @regression
  Scenario: TC-003 - Add product to cart then remove it
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks the Add to cart button on the first product
    Then the cart badge should display "1"
    And the first product button should show "Remove"
    When the user clicks the Remove button on the first product
    Then the cart badge should not be visible
    And the first product button should show "Add to cart"

  @regression
  Scenario: TC-004 - Remove product from cart page
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks the Add to cart button on the first product
    And the user clicks the shopping cart link
    And the user clicks the "Remove" button
    Then the cart should contain 0 items
    And the cart badge should not be visible

  @regression
  Scenario: TC-005 - View product details from inventory
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks on the product name "Sauce Labs Backpack"
    Then the user should be on the product detail page
    And the page should display the product name "Sauce Labs Backpack"
    And the page should display a product description
    And the page should display a product price
    And an "Add to cart" button should be visible

  @regression
  Scenario: TC-006 - Add to cart from product detail page
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks on the product name "Sauce Labs Backpack"
    And the user clicks the "Add to cart" button
    Then the cart badge should display "1"
    When the user clicks the "Back to products" button
    Then the user should be on the inventory page
    And the first product button should show "Remove"

  @smoke
  Scenario: TC-007 - Logout from inventory page
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks the Open Menu button
    And the user clicks the Logout link
    Then the user should be redirected to the login page
    And the Username field should be empty
    And the Password field should be empty

  @regression
  Scenario: TC-008 - Add multiple products to cart
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks Add to cart for "Sauce Labs Backpack"
    And the user clicks Add to cart for "Sauce Labs Bike Light"
    And the user clicks Add to cart for "Sauce Labs Bolt T-Shirt"
    Then the cart badge should display "3"
    When the user clicks the shopping cart link
    Then the cart should contain 3 items

  @regression
  Scenario: TC-009 - Checkout with empty required fields
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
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
  Scenario: TC-010 - Checkout with empty cart
    Given the user is logged in as "standard_user"
    When the user navigates to the cart page
    Then the cart should contain 0 items
    When the user clicks the "Checkout" button
    And the user enters "John" in the First Name field
    And the user enters "Doe" in the Last Name field
    And the user enters "12345" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    And the user clicks the "Finish" button
    Then the user should be on the checkout complete page

  @regression
  Scenario: TC-011 - Continue shopping from cart page
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks the shopping cart link
    And the user clicks the "Continue Shopping" button
    Then the user should be on the inventory page

  @regression
  Scenario: TC-012 - Cancel checkout and return to cart
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks the Add to cart button on the first product
    And the user clicks the shopping cart link
    And the user clicks the "Checkout" button
    And the user clicks the "Cancel" button
    Then the user should be on the cart page
    And the cart should contain 1 item

  @regression
  Scenario: TC-013 - Cart persists after browsing products
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks Add to cart for "Sauce Labs Backpack"
    And the user clicks on the product name "Sauce Labs Bike Light"
    And the user clicks the "Back to products" button
    Then the cart badge should display "1"

  @regression
  Scenario: TC-014 - Verify checkout overview displays correct totals
    Given the user is logged in as "standard_user"
    And the user is on the inventory page
    When the user clicks Add to cart for "Sauce Labs Backpack"
    And the user clicks the shopping cart link
    And the user clicks the "Checkout" button
    And the user enters "John" in the First Name field
    And the user enters "Doe" in the Last Name field
    And the user enters "12345" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    Then the user should be on the checkout step two page
    And the item total should be displayed
    And a tax amount should be displayed
    And the total should equal item total plus tax
    And a "Finish" button should be visible