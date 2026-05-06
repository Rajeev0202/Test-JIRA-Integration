Feature: Saucedemo Core Functionality
  As a user of the Saucedemo application
  I want to verify page load, navigation, login, and error handling
  So that I can ensure the application works correctly

  Background:
    Given I am on the Saucedemo login page

  @smoke
  Scenario: TC-001 - Verify Page Load and Initial State
    Then the page should load successfully
    And the page title should be visible
    And the login form should be displayed

  @smoke
  Scenario: TC-003 - Successful login with valid credentials
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the Login button
    Then I should be redirected to the inventory page

  @regression
  Scenario: TC-002 - Verify navigation after login
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the Login button
    Then I should be redirected to the inventory page
    When I open the navigation menu
    Then the navigation menu should be visible
    And the logout link should be accessible

  @regression
  Scenario Outline: TC-004 - Login with invalid credentials shows error message
    When I enter username "<username>"
    And I enter password "<password>"
    And I click the Login button
    Then an error message containing "<expected_error>" should be displayed
    And I should remain on the login page

    Examples:
      | username        | password     | expected_error                                                    |
      |                 |              | Epic sadface: Username is required                                |
      | standard_user   |              | Epic sadface: Password is required                                |
      | invalid_user    | wrong_pass   | Epic sadface: Username and password do not match any user in this service |
      | locked_out_user | secret_sauce | Epic sadface: Sorry, this user has been locked out                |