Feature: SauceDemo Login, View Products, and Logout
  As a user of the SauceDemo application
  I want to log in, browse products, and log out
  So that I can securely access and view the product inventory

  Background:
    Given I am on the SauceDemo login page

  # Authentication

  @smoke @authentication
  Scenario: TC-001 - Successful login with valid credentials
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page
    And the app logo should display "Swag Labs"
    And the inventory list should be visible

  @authentication @negative
  Scenario: TC-002 - Login rejected for locked-out user
    When I enter username "locked_out_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should remain on the login page
    And I should see the error message "Epic sadface: Sorry, this user has been locked out."

  @authentication @negative @boundary
  Scenario: TC-003 - Login rejected with empty username
    When I leave the username field empty
    And I enter password "secret_sauce"
    And I click the login button
    Then I should remain on the login page
    And I should see the error message "Epic sadface: Username is required"

  @authentication @negative @boundary
  Scenario: TC-004 - Login rejected with empty password
    When I enter username "standard_user"
    And I leave the password field empty
    And I click the login button
    Then I should remain on the login page
    And I should see the error message "Epic sadface: Password is required"

  @authentication @negative @boundary
  Scenario: TC-005 - Login rejected with both fields empty
    When I leave the username field empty
    And I leave the password field empty
    And I click the login button
    Then I should remain on the login page
    And I should see the error message "Epic sadface: Username is required"

  @authentication @negative
  Scenario: TC-006 - Login rejected with invalid credentials
    When I enter username "invalid_user"
    And I enter password "wrong_password"
    And I click the login button
    Then I should remain on the login page
    And I should see the error message "Epic sadface: Username and password do not match any user in this service"

  @authentication @ui
  Scenario: TC-007 - Error message can be dismissed
    When I click the login button
    Then I should see the error message "Epic sadface: Username is required"
    When I click the error message close button
    Then the error message should no longer be visible

  @authentication @data-driven
  Scenario Outline: TC-008 - Login with multiple user types
    When I enter username "<username>"
    And I enter password "<password>"
    And I click the login button
    Then the page URL should contain "<expected_url_fragment>"

    Examples:
      | username                | password     | expected_url_fragment |
      | standard_user           | secret_sauce | inventory.html        |
      | locked_out_user         | secret_sauce | saucedemo.com/        |
      | problem_user            | secret_sauce | inventory.html        |
      | performance_glitch_user | secret_sauce | inventory.html        |
      | error_user              | secret_sauce | inventory.html        |
      | visual_user             | secret_sauce | inventory.html        |

  # View Products (Inventory Page)

  @smoke @inventory
  Scenario: TC-009 - Inventory page displays all products after login
    When I log in with username "standard_user" and password "secret_sauce"
    Then the page header should display "Products"
    And the inventory should display exactly 6 product items
    And each product item should have an "Add to cart" button

  @inventory
  Scenario Outline: TC-010 - Product details are correctly displayed
    When I log in with username "standard_user" and password "secret_sauce"
    Then the product "<product_name>" should be visible with price "<price>"

    Examples:
      | product_name                         | price  |
      | Sauce Labs Backpack                  | $29.99 |
      | Sauce Labs Bike Light                | $9.99  |
      | Sauce Labs Bolt T-Shirt              | $15.99 |
      | Sauce Labs Fleece Jacket             | $49.99 |
      | Sauce Labs Onesie                    | $7.99  |
      | Test.allTheThings() T-Shirt (Red)    | $15.99 |

  @inventory @sorting
  Scenario: TC-011 - Sort products by price low to high
    When I log in with username "standard_user" and password "secret_sauce"
    And I select "Price (low to high)" from the sort dropdown
    Then the first product price should be "$7.99"
    And the last product price should be "$49.99"

  @inventory @sorting
  Scenario: TC-012 - Sort products by price high to low
    When I log in with username "standard_user" and password "secret_sauce"
    And I select "Price (high to low)" from the sort dropdown
    Then the first product price should be "$49.99"
    And the last product price should be "$7.99"

  @inventory @sorting
  Scenario: TC-013 - Sort products by name A to Z
    When I log in with username "standard_user" and password "secret_sauce"
    And I select "Name (A to Z)" from the sort dropdown
    Then the first product name should be "Sauce Labs Backpack"
    And the last product name should be "Test.allTheThings() T-Shirt (Red)"

  @inventory @sorting
  Scenario: TC-014 - Sort products by name Z to A
    When I log in with username "standard_user" and password "secret_sauce"
    And I select "Name (Z to A)" from the sort dropdown
    Then the first product name should be "Test.allTheThings() T-Shirt (Red)"
    And the last product name should be "Sauce Labs Backpack"

  @inventory @navigation
  Scenario: TC-015 - Navigate to product detail page by clicking product name
    When I log in with username "standard_user" and password "secret_sauce"
    And I click on the product name "Sauce Labs Backpack"
    Then I should be on the product detail page
    And the product detail should display the name "Sauce Labs Backpack"
    And the product detail should display the price "$29.99"
    And a "Back to products" button should be visible
    And an "Add to cart" button should be visible on the detail page

  @inventory @navigation
  Scenario: TC-016 - Navigate back from product detail to inventory
    When I log in with username "standard_user" and password "secret_sauce"
    And I click on the product name "Sauce Labs Backpack"
    And I click the "Back to products" button
    Then I should be redirected to the inventory page
    And the inventory should display exactly 6 product items

  @inventory @navigation
  Scenario: TC-017 - Navigate to product detail page by clicking product image
    When I log in with username "standard_user" and password "secret_sauce"
    And I click on the product image for "Sauce Labs Backpack"
    Then I should be on the product detail page
    And the product detail should display the name "Sauce Labs Backpack"

  @inventory @cart
  Scenario: TC-018 - Add a product to cart from inventory page
    When I log in with username "standard_user" and password "secret_sauce"
    And I click the "Add to cart" button for "Sauce Labs Backpack"
    Then the button for "Sauce Labs Backpack" should display "Remove"
    And the shopping cart badge should display "1"

  @inventory @cart
  Scenario: TC-019 - Remove a product from cart on inventory page
    When I log in with username "standard_user" and password "secret_sauce"
    And I click the "Add to cart" button for "Sauce Labs Backpack"
    And the shopping cart badge should display "1"
    And I click the "Remove" button for "Sauce Labs Backpack"
    Then the button for "Sauce Labs Backpack" should display "Add to cart"
    And the shopping cart badge should not be visible

  @inventory @security @negative
  Scenario: TC-020 - Inventory page is not accessible without login
    When I navigate directly to the inventory page
    Then I should remain on the login page
    And I should see the error message "Epic sadface: You can only access '/inventory.html' when you are logged in."

  # Logout

  @smoke @logout
  Scenario: TC-021 - Successful logout via hamburger menu
    When I log in with username "standard_user" and password "secret_sauce"
    And I open the hamburger menu
    And I click the "Logout" link in the sidebar
    Then I should be redirected to the login page
    And the username field should be empty
    And the password field should be empty
    And the login button should be visible

  @logout @security
  Scenario: TC-022 - Session is invalidated after logout
    When I log in with username "standard_user" and password "secret_sauce"
    And I open the hamburger menu
    And I click the "Logout" link in the sidebar
    And I navigate directly to the inventory page
    Then I should remain on the login page
    And I should see the error message "Epic sadface: You can only access '/inventory.html' when you are logged in."

  @logout @security
  Scenario: TC-023 - Browser back button does not bypass logout
    When I log in with username "standard_user" and password "secret_sauce"
    And I open the hamburger menu
    And I click the "Logout" link in the sidebar
    And I click the browser back button
    Then I should remain on the login page

  @logout @ui
  Scenario: TC-024 - Hamburger menu displays all navigation options
    When I log in with username "standard_user" and password "secret_sauce"
    And I open the hamburger menu
    Then the sidebar should display the link "All Items"
    And the sidebar should display the link "About"
    And the sidebar should display the link "Logout"
    And the sidebar should display the link "Reset App State"
    And a close menu button should be visible

  @logout @ui
  Scenario: TC-025 - Close hamburger menu without logging out
    When I log in with username "standard_user" and password "secret_sauce"
    And I open the hamburger menu
    And I click the close menu button
    Then the sidebar should be hidden
    And I should be on the inventory page
    And the inventory should display exactly 6 product items

  # End-to-End Complete Flow

  @smoke @e2e
  Scenario: TC-026 - Complete flow: Login, View Products, and Logout
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page
    And the page header should display "Products"
    And the inventory should display exactly 6 product items
    When I click on the product name "Sauce Labs Backpack"
    Then the product detail should display the name "Sauce Labs Backpack"
    And the product detail should display the price "$29.99"
    When I click the "Back to products" button
    Then I should be redirected to the inventory page
    When I open the hamburger menu
    And I click the "Logout" link in the sidebar
    Then I should be redirected to the login page
    And the login button should be visible
    And the username field should be empty

  @e2e @performance
  Scenario: TC-027 - Login with performance glitch user and verify products load
    When I enter username "performance_glitch_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page
    And the inventory should display exactly 6 product items
    When I open the hamburger menu
    And I click the "Logout" link in the sidebar
    Then I should be redirected to the login page

  @inventory @cart
  Scenario: TC-028 - Cart badge persists across page navigation
    When I log in with username "standard_user" and password "secret_sauce"
    And I click the "Add to cart" button for "Sauce Labs Backpack"
    Then the shopping cart badge should display "1"
    When I click on the product name "Sauce Labs Bike Light"
    Then the shopping cart badge should display "1"
    When I click the "Back to products" button
    Then the shopping cart badge should display "1"