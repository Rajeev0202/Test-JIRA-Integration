@smoke @regression
Feature: SauceDemo Login, Add to Cart and Remove from Cart
  As a user of the SauceDemo e-commerce application
  I want to be able to login, add products to my cart, and remove products from my cart
  So that I can manage my shopping experience effectively

  Background:
    Given I am on the SauceDemo login page

  # ============================================
  # Feature: User Authentication (Login)
  # ============================================

  @smoke
  Scenario: TC-001 - Successful login with valid standard user credentials
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the Login button
    Then I should be redirected to the inventory page
    And the page should display the "Products" heading

  @regression
  Scenario: TC-002 - Login fails for locked-out user
    When I enter username "locked_out_user"
    And I enter password "secret_sauce"
    And I click the Login button
    Then I should remain on the login page
    And an error message should be displayed containing "Epic sadface: Sorry, this user has been locked out."

  @regression
  Scenario: TC-003 - Login fails with empty username and password
    When I click the Login button
    Then an error message should be displayed containing "Epic sadface: Username is required"
    And I should not be redirected to the inventory page

  @regression
  Scenario: TC-004 - Login fails with valid username and empty password
    When I enter username "standard_user"
    And I click the Login button
    Then an error message should be displayed containing "Epic sadface: Password is required"
    And I should not be redirected to the inventory page

  @regression
  Scenario: TC-005 - Login fails with invalid username and invalid password
    When I enter username "invalid_user"
    And I enter password "wrong_password"
    And I click the Login button
    Then an error message should be displayed containing "Epic sadface: Username and password do not match any user in this service"
    And I should not be redirected to the inventory page

  @regression
  Scenario Outline: TC-006 - Login with different user credentials
    When I enter username "<username>"
    And I enter password "<password>"
    And I click the Login button
    Then the page should show "<expected_element>"

    Examples:
      | username                | password     | expected_element                                                            |
      | standard_user           | secret_sauce | Products heading                                                            |
      | locked_out_user         | secret_sauce | Epic sadface: Sorry, this user has been locked out.                         |
      | problem_user            | secret_sauce | Products heading                                                            |
      | performance_glitch_user | secret_sauce | Products heading                                                            |
      | invalid_user            | wrong_pass   | Epic sadface: Username and password do not match any user in this service   |
      | standard_user           | wrong_pass   | Epic sadface: Username and password do not match any user in this service   |

  @regression
  Scenario: TC-007 - Error message can be dismissed by clicking close button
    When I click the Login button
    Then an error message should be displayed containing "Epic sadface: Username is required"
    When I click the error message close button
    Then the error message should no longer be visible

  # ============================================
  # Feature: Add Products to Cart
  # ============================================

  @smoke
  Scenario: TC-008 - Add a single product to the cart from inventory page
    Given I am logged in as "standard_user" on the inventory page
    And the shopping cart is empty
    When I click the "Add to cart" button for "Sauce Labs Backpack"
    Then the button for "Sauce Labs Backpack" should show "Remove"
    And the shopping cart badge should display "1"

  @regression
  Scenario: TC-009 - Add multiple products to the cart
    Given I am logged in as "standard_user" on the inventory page
    And the shopping cart is empty
    When I click the "Add to cart" button for "Sauce Labs Backpack"
    And I click the "Add to cart" button for "Sauce Labs Bike Light"
    And I click the "Add to cart" button for "Sauce Labs Bolt T-Shirt"
    Then the shopping cart badge should display "3"
    And the button for "Sauce Labs Backpack" should show "Remove"
    And the button for "Sauce Labs Bike Light" should show "Remove"
    And the button for "Sauce Labs Bolt T-Shirt" should show "Remove"

  @regression
  Scenario: TC-010 - Add all six products to the cart
    Given I am logged in as "standard_user" on the inventory page
    And the shopping cart is empty
    When I click the "Add to cart" button for each product on the inventory page
    Then the shopping cart badge should display "6"
    And all product buttons should show "Remove"

  @smoke
  Scenario: TC-011 - Verify added product appears in the cart page
    Given I am logged in as "standard_user" on the inventory page
    When I click the "Add to cart" button for "Sauce Labs Backpack"
    And I click the shopping cart icon
    Then I should be on the cart page
    And the cart should display "Sauce Labs Backpack" as a cart item
    And the cart item quantity should display "1"
    And the cart item price should display "$29.99"

  @regression
  Scenario: TC-012 - Add a product to the cart from the product detail page
    Given I am logged in as "standard_user" on the inventory page
    When I click on the product name "Sauce Labs Backpack" to view details
    Then I should be on the product detail page
    And the product name should display "Sauce Labs Backpack"
    And the product price should display "$29.99"
    When I click the "Add to cart" button on the product detail page
    Then the detail page button should show "Remove"
    And the shopping cart badge should display "1"

  @regression
  Scenario: TC-013 - Cart badge count persists after navigating between pages
    Given I am logged in as "standard_user" on the inventory page
    When I click the "Add to cart" button for "Sauce Labs Backpack"
    And I click the "Add to cart" button for "Sauce Labs Bike Light"
    Then the shopping cart badge should display "2"
    When I click on the product name "Sauce Labs Fleece Jacket" to view details
    Then the shopping cart badge should display "2"
    When I click the back to products button
    Then the shopping cart badge should display "2"
    And the button for "Sauce Labs Backpack" should show "Remove"
    And the button for "Sauce Labs Bike Light" should show "Remove"

  # ============================================
  # Feature: Remove Products from Cart
  # ============================================

  @smoke
  Scenario: TC-014 - Remove a single product from the cart via the inventory page
    Given I am logged in as "standard_user" on the inventory page
    And I have added "Sauce Labs Backpack" to the cart
    And the shopping cart badge should display "1"
    When I click the "Remove" button for "Sauce Labs Backpack"
    Then the button for "Sauce Labs Backpack" should show "Add to cart"
    And the shopping cart badge should not be visible

  @smoke
  Scenario: TC-015 - Remove a product from the cart page
    Given I am logged in as "standard_user" on the inventory page
    And I have added "Sauce Labs Backpack" to the cart
    When I click the shopping cart icon
    Then I should be on the cart page
    And the cart should display "Sauce Labs Backpack" as a cart item
    When I click the "Remove" button for "Sauce Labs Backpack" on the cart page
    Then "Sauce Labs Backpack" should no longer be listed as a cart item
    And the shopping cart badge should not be visible
    And the cart should display no items

  @regression
  Scenario: TC-016 - Remove one product when multiple products are in the cart
    Given I am logged in as "standard_user" on the inventory page
    And I have added "Sauce Labs Backpack" to the cart
    And I have added "Sauce Labs Bike Light" to the cart
    And the shopping cart badge should display "2"
    When I click the "Remove" button for "Sauce Labs Backpack"
    Then the shopping cart badge should display "1"
    And the button for "Sauce Labs Backpack" should show "Add to cart"
    And the button for "Sauce Labs Bike Light" should show "Remove"
    When I click the shopping cart icon
    Then the cart should display "Sauce Labs Bike Light" as a cart item
    And the cart should have 1 item listed

  @regression
  Scenario: TC-017 - Remove all products from the cart page one by one
    Given I am logged in as "standard_user" on the inventory page
    And I have added "Sauce Labs Backpack" to the cart
    And I have added "Sauce Labs Bike Light" to the cart
    And I have added "Sauce Labs Bolt T-Shirt" to the cart
    And the shopping cart badge should display "3"
    When I click the shopping cart icon
    Then the cart should have 3 items listed
    When I click the "Remove" button for "Sauce Labs Backpack" on the cart page
    Then the cart should have 2 items listed
    And the shopping cart badge should display "2"
    When I click the "Remove" button for "Sauce Labs Bike Light" on the cart page
    Then the cart should have 1 item listed
    And the shopping cart badge should display "1"
    When I click the "Remove" button for "Sauce Labs Bolt T-Shirt" on the cart page
    Then the cart should display no items
    And the shopping cart badge should not be visible

  @regression
  Scenario: TC-018 - Remove a product from the product detail page
    Given I am logged in as "standard_user" on the inventory page
    And I have added "Sauce Labs Backpack" to the cart
    And the shopping cart badge should display "1"
    When I click on the product name "Sauce Labs Backpack" to view details
    Then the detail page button should show "Remove"
    When I click the "Remove" button on the product detail page
    Then the detail page button should show "Add to cart"
    And the shopping cart badge should not be visible
    When I click the back to products button
    Then the button for "Sauce Labs Backpack" should show "Add to cart"

  @regression
  Scenario: TC-019 - Continue shopping after removing a product from cart page
    Given I am logged in as "standard_user" on the inventory page
    And I have added "Sauce Labs Backpack" to the cart
    When I click the shopping cart icon
    Then I should be on the cart page
    When I click the "Remove" button for "Sauce Labs Backpack" on the cart page
    Then the cart should display no items
    When I click the "Continue Shopping" button
    Then I should be redirected to the inventory page
    And the button for "Sauce Labs Backpack" should show "Add to cart"
    And the shopping cart badge should not be visible

  # ============================================
  # Feature: End-to-End Flow
  # ============================================

  @smoke @e2e
  Scenario: TC-020 - Complete flow: Login, add product, verify cart, remove product, verify empty cart
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the Login button
    Then I should be redirected to the inventory page
    And the page should display the "Products" heading
    When I click the "Add to cart" button for "Sauce Labs Backpack"
    Then the button for "Sauce Labs Backpack" should show "Remove"
    And the shopping cart badge should display "1"
    When I click the shopping cart icon
    Then I should be on the cart page
    And the cart should display "Sauce Labs Backpack" as a cart item
    And the cart item quantity should display "1"
    And the cart item price should display "$29.99"
    When I click the "Remove" button for "Sauce Labs Backpack" on the cart page
    Then "Sauce Labs Backpack" should no longer be listed as a cart item
    And the cart should display no items
    And the shopping cart badge should not be visible
    When I click the "Continue Shopping" button
    Then I should be redirected to the inventory page
    And the button for "Sauce Labs Backpack" should show "Add to cart"

  @e2e
  Scenario: TC-021 - Complete flow with multiple products: Add two, remove one, verify remaining
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the Login button
    Then I should be redirected to the inventory page
    When I click the "Add to cart" button for "Sauce Labs Backpack"
    And I click the "Add to cart" button for "Sauce Labs Onesie"
    Then the shopping cart badge should display "2"
    When I click the shopping cart icon
    Then the cart should have 2 items listed
    And the cart should display "Sauce Labs Backpack" as a cart item
    And the cart should display "Sauce Labs Onesie" as a cart item
    When I click the "Remove" button for "Sauce Labs Backpack" on the cart page
    Then the cart should have 1 item listed
    And the cart should display "Sauce Labs Onesie" as a cart item
    And "Sauce Labs Backpack" should no longer be listed as a cart item
    And the shopping cart badge should display "1"

  @regression
  Scenario: TC-022 - Add product, remove from inventory page without visiting cart
    Given I am logged in as "standard_user" on the inventory page
    And the shopping cart is empty
    When I click the "Add to cart" button for "Sauce Labs Fleece Jacket"
    Then the shopping cart badge should display "1"
    And the button for "Sauce Labs Fleece Jacket" should show "Remove"
    When I click the "Remove" button for "Sauce Labs Fleece Jacket"
    Then the shopping cart badge should not be visible
    And the button for "Sauce Labs Fleece Jacket" should show "Add to cart"