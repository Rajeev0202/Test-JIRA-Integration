Feature: SauceDemo Shopping Flow
  As a user of SauceDemo
  I want to browse products, add them to cart, and checkout
  So that I can complete my purchase

  Background:
    Given the user is on the SauceDemo login page

  @smoke
  Scenario: TC-001 - Successful login with valid credentials
    When the user enters "standard_user" in the username field
    And the user enters "secret_sauce" in the password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    And the page should display the "Products" heading

  @regression
  Scenario Outline: TC-002 - Login with various credential combinations
    When the user enters "<username>" in the username field
    And the user enters "<password>" in the password field
    And the user clicks the Login button
    Then the error message should display "<error_message>"

    Examples:
      | username        | password     | error_message                                                             |
      | locked_out_user | secret_sauce | Epic sadface: Sorry, this user has been locked out.                       |
      |                 | secret_sauce | Epic sadface: Username is required                                        |
      | standard_user   |              | Epic sadface: Password is required                                        |
      |                 |              | Epic sadface: Username is required                                        |
      | invalid_user    | wrong_pass   | Epic sadface: Username and password do not match any user in this service |

  @smoke
  Scenario: TC-004 - View all products on inventory page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    Then the page should display the "Products" heading
    And the inventory list should display 6 product items

  @regression
  Scenario: TC-005 - View individual product details
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When the user clicks on the "Sauce Labs Backpack" product name
    Then the page should display "Sauce Labs Backpack" as the product title
    And the page should display "$29.99" as the price
    And the page should display an "Add to cart" button

  @regression
  Scenario: TC-006 - Sort products by price low to high
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When the user selects "Price (low to high)" from the sort dropdown
    Then the first product should display "$7.99" as the price
    And the last product should display "$49.99" as the price

  @regression
  Scenario: TC-007 - Sort products by price high to low
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When the user selects "Price (high to low)" from the sort dropdown
    Then the first product should display "$49.99" as the price
    And the last product should display "$7.99" as the price

  @smoke
  Scenario: TC-009 - Add a single product to cart from inventory page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When the user clicks the "Add to cart" button for "Sauce Labs Backpack"
    Then the button for "Sauce Labs Backpack" should change to "Remove"
    And the shopping cart badge should display "1"

  @smoke
  Scenario: TC-010 - Add multiple products to cart
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When the user clicks the "Add to cart" button for "Sauce Labs Backpack"
    And the user clicks the "Add to cart" button for "Sauce Labs Bike Light"
    And the user clicks the "Add to cart" button for "Sauce Labs Bolt T-Shirt"
    Then the shopping cart badge should display "3"

  @smoke
  Scenario: TC-012 - Remove product from cart via inventory page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And the user has added "Sauce Labs Backpack" to the cart
    When the user clicks the "Remove" button for "Sauce Labs Backpack"
    Then the button for "Sauce Labs Backpack" should change to "Add to cart"
    And the shopping cart badge should not be visible

  @smoke
  Scenario: TC-014 - Verify cart contents after adding products
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And the user has added "Sauce Labs Backpack" to the cart
    And the user has added "Sauce Labs Bike Light" to the cart
    When the user clicks the shopping cart icon
    Then the user should be redirected to the cart page
    And the cart should display 2 items
    And the cart should contain "Sauce Labs Backpack" with price "$29.99"
    And the cart should contain "Sauce Labs Bike Light" with price "$9.99"

  @regression
  Scenario: TC-015 - Remove product from cart page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And the user has added "Sauce Labs Backpack" to the cart
    And the user has added "Sauce Labs Bike Light" to the cart
    And the user is on the cart page
    When the user clicks the "Remove" button for "Sauce Labs Backpack" on the cart page
    Then the cart should display 1 item
    And the shopping cart badge should display "1"

  @regression
  Scenario: TC-016 - Continue shopping from cart page
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And the user has added "Sauce Labs Backpack" to the cart
    And the user is on the cart page
    When the user clicks the "Continue Shopping" button
    Then the user should be redirected to the inventory page

  @smoke
  Scenario: TC-017 - Complete checkout with valid information
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And the user has added "Sauce Labs Backpack" to the cart
    And the user is on the cart page
    When the user clicks the "Checkout" button
    And the user enters "John" in the First Name field
    And the user enters "Doe" in the Last Name field
    And the user enters "12345" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    Then the user should be on the checkout step two page
    And the page should display "Sauce Labs Backpack" in the order summary
    When the user clicks the "Finish" button
    Then the page should display "Thank you for your order!"

  @regression
  Scenario Outline: TC-018 - Checkout with missing required fields
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And the user has added "Sauce Labs Backpack" to the cart
    And the user is on the checkout step one page
    When the user enters "<firstName>" in the First Name field
    And the user enters "<lastName>" in the Last Name field
    And the user enters "<postalCode>" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    Then the page should display checkout error "<error_message>"

    Examples:
      | firstName | lastName | postalCode | error_message                  |
      |           | Doe      | 12345      | Error: First Name is required  |
      | John      |          | 12345      | Error: Last Name is required   |
      | John      | Doe      |            | Error: Postal Code is required |

  @regression
  Scenario: TC-021 - Return to products after checkout complete
    Given the user is logged in as "standard_user" with password "secret_sauce"
    And the user has completed a checkout successfully
    When the user clicks the "Back Home" button
    Then the user should be redirected to the inventory page
    And the shopping cart badge should not be visible

  @smoke
  Scenario: TC-022 - Successful logout from the application
    Given the user is logged in as "standard_user" with password "secret_sauce"
    When the user clicks the hamburger menu button
    And the user clicks the "Logout" sidebar link
    Then the user should be redirected to the login page

  @smoke
  Scenario: TC-024 - Complete flow: Login, Add to Cart, Checkout, Logout
    When the user enters "standard_user" in the username field
    And the user enters "secret_sauce" in the password field
    And the user clicks the Login button
    Then the user should be redirected to the inventory page
    When the user clicks the "Add to cart" button for "Sauce Labs Backpack"
    And the user clicks the "Add to cart" button for "Sauce Labs Bike Light"
    Then the shopping cart badge should display "2"
    When the user clicks the shopping cart icon
    Then the cart should display 2 items
    When the user clicks the "Checkout" button
    And the user enters "Jane" in the First Name field
    And the user enters "Smith" in the Last Name field
    And the user enters "90210" in the Zip/Postal Code field
    And the user clicks the "Continue" button
    And the user clicks the "Finish" button
    Then the page should display "Thank you for your order!"
    When the user clicks the "Back Home" button
    And the user clicks the hamburger menu button
    And the user clicks the "Logout" sidebar link
    Then the user should be redirected to the login page