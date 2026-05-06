Feature: SauceDemo End-to-End User Journey
  As a user of the SauceDemo application
  I want to log in, browse products, manage my cart, and log out
  So that I can complete my shopping experience successfully

  Background:
    Given I am on the SauceDemo login page

  # ============================================
  # Feature: Login Authentication
  # ============================================

  @smoke @login
  Scenario: TC-001 - Successful login with standard user credentials
    Given the login form is visible with Username and Password fields
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page
    And the page title should display "Swag Labs"
    And the products list should be visible

  @login @negative
  Scenario: TC-002 - Login rejected for locked out user
    When I enter username "locked_out_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Epic sadface: Sorry, this user has been locked out."

  @login @negative @validation
  Scenario: TC-003 - Login rejected with empty username
    When I leave the username field empty
    And I enter password "secret_sauce"
    And I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Epic sadface: Username is required"

  @login @negative @validation
  Scenario: TC-004 - Login rejected with empty password
    When I enter username "standard_user"
    And I leave the password field empty
    And I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Epic sadface: Password is required"

  @login @negative @boundary
  Scenario: TC-005 - Login rejected with both fields empty
    When I leave the username field empty
    And I leave the password field empty
    And I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Epic sadface: Username is required"

  @login @negative
  Scenario: TC-006 - Login rejected with invalid credentials
    When I enter username "invalid_user"
    And I enter password "wrong_password"
    And I click the login button
    Then I should remain on the login page
    And an error message should be displayed containing "Epic sadface: Username and password do not match any user in this service"

  @login @data-driven
  Scenario Outline: TC-007 - Login with different user credentials
    When I enter username "<username>"
    And I enter password "<password>"
    And I click the login button
    Then the URL should be "<expected_url>"

    Examples:
      | username                | password     | expected_url                                 |
      | standard_user           | secret_sauce | https://www.saucedemo.com/inventory.html     |
      | locked_out_user         | secret_sauce | https://www.saucedemo.com/                   |
      | problem_user            | secret_sauce | https://www.saucedemo.com/inventory.html     |
      | performance_glitch_user | secret_sauce | https://www.saucedemo.com/inventory.html     |
      | error_user              | secret_sauce | https://www.saucedemo.com/inventory.html     |
      | visual_user             | secret_sauce | https://www.saucedemo.com/inventory.html     |
      | standard_user           | wrong_pass   | https://www.saucedemo.com/                   |

  @login @ui
  Scenario: TC-008 - Error message can be dismissed on login page
    When I click the login button
    Then an error message should be displayed containing "Epic sadface: Username is required"
    When I click the error message close button
    Then the error message should no longer be visible

  # ============================================
  # Feature: View Products (Inventory Page)
  # ============================================

  @inventory @regression
  Scenario: TC-009 - Inventory page displays all products after login
    When I log in as "standard_user" with password "secret_sauce"
    Then I should be redirected to the inventory page
    And the page header should display "Products"
    And the inventory list should contain 6 product items
    And each product item should display a name, description, price, and add to cart button

  @inventory @sorting
  Scenario: TC-010 - Products are sorted by name A to Z by default
    When I log in as "standard_user" with password "secret_sauce"
    Then the sort dropdown should have "Name (A to Z)" selected by default
    And the first product in the list should be "Sauce Labs Backpack"
    And the last product in the list should be "Test.allTheThings() T-Shirt (Red)"

  @inventory @sorting
  Scenario: TC-011 - Products can be sorted by name Z to A
    When I log in as "standard_user" with password "secret_sauce"
    And I select "Name (Z to A)" from the product sort dropdown
    Then the first product in the list should be "Test.allTheThings() T-Shirt (Red)"
    And the last product in the list should be "Sauce Labs Backpack"

  @inventory @sorting
  Scenario: TC-012 - Products can be sorted by price low to high
    When I log in as "standard_user" with password "secret_sauce"
    And I select "Price (low to high)" from the product sort dropdown
    Then the first product price should be "$7.99"
    And the last product price should be "$49.99"

  @inventory @sorting
  Scenario: TC-013 - Products can be sorted by price high to low
    When I log in as "standard_user" with password "secret_sauce"
    And I select "Price (high to low)" from the product sort dropdown
    Then the first product price should be "$49.99"
    And the last product price should be "$7.99"

  @inventory @regression
  Scenario: TC-014 - User can navigate to a product detail page
    When I log in as "standard_user" with password "secret_sauce"
    And I click on the product name "Sauce Labs Backpack"
    Then the URL should contain "inventory-item.html"
    And the product detail page should display the name "Sauce Labs Backpack"
    And the product detail page should display the price "$29.99"
    And the product detail page should display an add to cart button
    And a back to products button should be visible

  # ============================================
  # Feature: Add to Cart
  # ============================================

  @cart @smoke
  Scenario: TC-015 - Add a single product to cart from inventory page
    When I log in as "standard_user" with password "secret_sauce"
    And the shopping cart badge is not displayed
    And I click the add to cart button for "Sauce Labs Backpack"
    Then the button for "Sauce Labs Backpack" should change to "Remove"
    And the shopping cart badge should display "1"

  @cart @regression
  Scenario: TC-016 - Add multiple products to cart from inventory page
    When I log in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And I click the add to cart button for "Sauce Labs Bike Light"
    And I click the add to cart button for "Sauce Labs Bolt T-Shirt"
    Then the shopping cart badge should display "3"

  @cart @regression
  Scenario: TC-017 - Remove a product from cart via inventory page
    When I log in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And the shopping cart badge should display "1"
    And I click the remove button for "Sauce Labs Backpack"
    Then the button for "Sauce Labs Backpack" should change to "Add to cart"
    And the shopping cart badge should not be displayed

  @cart @regression
  Scenario: TC-018 - Add a product to cart from the product detail page
    When I log in as "standard_user" with password "secret_sauce"
    And I click on the product name "Sauce Labs Fleece Jacket"
    And I click the add to cart button on the product detail page
    Then the shopping cart badge should display "1"
    When I click the back to products button
    Then I should be redirected to the inventory page
    And the shopping cart badge should display "1"

  @cart @smoke
  Scenario: TC-019 - Verify cart page displays added products correctly
    When I log in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And I click the add to cart button for "Sauce Labs Bike Light"
    And I click the shopping cart icon
    Then the URL should be "https://www.saucedemo.com/cart.html"
    And the cart should contain 2 items
    And the cart should display "Sauce Labs Backpack" with price "$29.99"
    And the cart should display "Sauce Labs Bike Light" with price "$9.99"
    And the continue shopping button should be visible
    And the checkout button should be visible

  @cart @regression
  Scenario: TC-020 - Remove a product from the cart page
    When I log in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And I click the shopping cart icon
    And I click the remove button for "Sauce Labs Backpack" on the cart page
    Then "Sauce Labs Backpack" should no longer be displayed in the cart
    And the shopping cart badge should not be displayed
    And the cart should contain 0 items

  @cart @boundary
  Scenario: TC-021 - Add all six products to cart
    When I log in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for each of the 6 products
    Then the shopping cart badge should display "6"
    When I click the shopping cart icon
    Then the cart should contain 6 items

  @cart @regression
  Scenario: TC-022 - Cart state persists after navigating away and back
    When I log in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And the shopping cart badge should display "1"
    And I click on the product name "Sauce Labs Bike Light"
    And I click the back to products button
    Then the shopping cart badge should display "1"
    When I click the shopping cart icon
    Then the cart should display "Sauce Labs Backpack" with price "$29.99"

  # ============================================
  # Feature: Logout
  # ============================================

  @logout @smoke
  Scenario: TC-023 - Successful logout from inventory page
    When I log in as "standard_user" with password "secret_sauce"
    And I click the hamburger menu button
    And I click the logout link
    Then I should be redirected to the login page
    And the username field should be empty
    And the password field should be empty
    And the login button should be visible

  @logout @security
  Scenario: TC-024 - Logout clears session and prevents back-navigation
    When I log in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And I click the hamburger menu button
    And I click the logout link
    Then I should be redirected to the login page
    When I navigate directly to "https://www.saucedemo.com/inventory.html"
    Then I should be redirected to the login page
    And an error message should be displayed containing "Epic sadface: You can only access '/inventory.html' when you are logged in."

  @logout @regression
  Scenario: TC-025 - Logout from cart page
    When I log in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And I click the shopping cart icon
    And I click the hamburger menu button
    And I click the logout link
    Then I should be redirected to the login page
    And the login button should be visible

  @sidebar @ui
  Scenario: TC-026 - Sidebar menu can be opened and closed
    When I log in as "standard_user" with password "secret_sauce"
    And I click the hamburger menu button
    Then the sidebar navigation menu should be visible
    And the sidebar should display "All Items" link
    And the sidebar should display "About" link
    And the sidebar should display "Logout" link
    And the sidebar should display "Reset App State" link
    When I click the close menu button
    Then the sidebar navigation menu should be hidden

  # ============================================
  # Feature: Complete End-to-End Journey
  # ============================================

  @e2e @smoke @critical
  Scenario: TC-027 - Full happy path login to logout
    Given the login form is visible with Username and Password fields
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page
    And the inventory list should contain 6 product items
    When I click the add to cart button for "Sauce Labs Backpack"
    Then the shopping cart badge should display "1"
    When I click the add to cart button for "Sauce Labs Bike Light"
    Then the shopping cart badge should display "2"
    When I click the shopping cart icon
    Then the URL should be "https://www.saucedemo.com/cart.html"
    And the cart should contain 2 items
    And the cart should display "Sauce Labs Backpack" with price "$29.99"
    And the cart should display "Sauce Labs Bike Light" with price "$9.99"
    When I click the continue shopping button
    Then I should be redirected to the inventory page
    And the shopping cart badge should display "2"
    When I click the hamburger menu button
    And I click the logout link
    Then I should be redirected to the login page
    And the login button should be visible

  @security @negative
  Scenario Outline: TC-028 - Unauthorized access to protected pages
    When I navigate directly to "<protected_url>"
    Then I should be redirected to the login page
    And an error message should be displayed containing "Epic sadface: You can only access '<path>' when you are logged in."

    Examples:
      | protected_url                                    | path                    |
      | https://www.saucedemo.com/inventory.html         | /inventory.html         |
      | https://www.saucedemo.com/cart.html               | /cart.html              |
      | https://www.saucedemo.com/checkout-step-one.html  | /checkout-step-one.html |
      | https://www.saucedemo.com/checkout-step-two.html  | /checkout-step-two.html |

  @regression
  Scenario: TC-029 - Reset App State clears the cart
    When I log in as "standard_user" with password "secret_sauce"
    And I click the add to cart button for "Sauce Labs Backpack"
    And I click the add to cart button for "Sauce Labs Bike Light"
    And the shopping cart badge should display "2"
    And I click the hamburger menu button
    And I click the reset app state link
    And I click the close menu button
    Then the shopping cart badge should not be displayed
    When I click the shopping cart icon
    Then the cart should contain 0 items

  @regression @navigation
  Scenario: TC-030 - Continue Shopping button returns user to inventory from cart
    When I log in as "standard_user" with password "secret_sauce"
    And I click the shopping cart icon
    And I click the continue shopping button
    Then I should be redirected to the inventory page
    And the products list should be visible