@login @smoke
Feature: SauceDemo Login
  As a user of SauceDemo
  I want to log in with my credentials
  So that I can access the product inventory

  Background:
    Given I am on the login page

  @smoke
  Scenario: Successful login with valid credentials
    When I enter username "standard_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should be redirected to the inventory page
    And I should see the products title

  @negative
  Scenario: Login with invalid credentials
    When I enter username "invalid_user"
    And I enter password "wrong_password"
    And I click the login button
    Then I should see error message "Epic sadface: Username and password do not match any user in this service"

  @negative
  Scenario: Login with empty username
    When I enter password "secret_sauce"
    And I click the login button
    Then I should see error message "Epic sadface: Username is required"

  @negative
  Scenario: Login with empty password
    When I enter username "standard_user"
    And I click the login button
    Then I should see error message "Epic sadface: Password is required"

  @locked
  Scenario: Login with locked out user
    When I enter username "locked_out_user"
    And I enter password "secret_sauce"
    And I click the login button
    Then I should see error message "Epic sadface: Sorry, this user has been locked out"
