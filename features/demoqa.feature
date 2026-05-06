Feature: DemoQA Homepage Navigation and Book Store Login
  As a user of the DemoQA website
  I want to navigate through the homepage and use the Book Store login
  So that I can access the various tools and manage my account

  Background:
    Given I am on the DemoQA homepage

  @smoke
  Scenario: TC-001 - Verify all six category cards are displayed on the homepage
    Then the page should display 6 category cards
    And the "Elements" card heading should be visible
    And the "Forms" card heading should be visible
    And the "Alerts, Frame & Windows" card heading should be visible
    And the "Widgets" card heading should be visible
    And the "Interactions" card heading should be visible
    And the "Book Store Application" card heading should be visible

  @smoke
  Scenario: TC-002 - Navigate to Elements section from homepage
    When I click the "Elements" category card
    Then the URL should contain "/elements"

  @smoke
  Scenario: TC-003 - Navigate to Book Store Application from homepage
    When I click the "Book Store Application" category card
    Then the URL should contain "/books"

  @regression
  Scenario: TC-004 - Verify the ToolsQA training banner link is present
    Then the Selenium Online Training link should be visible
    And the DemoQA logo link should be visible

  @smoke
  Scenario: TC-005 - Navigate to the Login page from Book Store
    When I click the "Book Store Application" category card
    Then the URL should contain "/books"
    When I click the "Login" button
    Then I should be on the login page
    And the "UserName" input field should be visible
    And the "Password" input field should be visible
    And the "Login" button should be visible

  @smoke
  Scenario: TC-006 - Successful login with valid credentials
    Given I am on the login page
    And the login form is fully loaded
    When I enter "testuser2025" in the username field
    And I enter "Test@12345" in the password field
    And I click the "Login" button
    Then I should be redirected to the profile page
    And the "Log out" button should be visible

  @regression
  Scenario Outline: TC-007-009 - Login with invalid credentials - <description>
    Given I am on the login page
    When I enter "<username>" in the username field
    And I enter "<password>" in the password field
    And I click the "Login" button
    Then I should remain on the login page
    And the error message "Invalid username or password!" should be displayed

    Examples:
      | description                              | username         | password     |
      | invalid username and valid password       | nonexistent_user | Test@12345   |
      | valid username and invalid password       | testuser2025     | WrongPassword! |
      | both invalid username and invalid password | fakeuser_xyz     | fakePass!99  |

  @regression
  Scenario: TC-010 - Login with empty username and empty password
    Given I am on the login page
    And the username field is empty
    And the password field is empty
    When I click the "Login" button
    Then I should remain on the login page
    And the username field should be highlighted with a validation error
    And the password field should be highlighted with a validation error

  @regression
  Scenario: TC-011 - Login with valid username but empty password
    Given I am on the login page
    When I enter "testuser2025" in the username field
    And I leave the password field empty
    And I click the "Login" button
    Then I should remain on the login page
    And the password field should be highlighted with a validation error

  @regression
  Scenario: TC-012 - Login with empty username but valid password
    Given I am on the login page
    When I leave the username field empty
    And I enter "Test@12345" in the password field
    And I click the "Login" button
    Then I should remain on the login page
    And the username field should be highlighted with a validation error

  @regression
  Scenario Outline: TC-013 - Data-driven login with <description>
    Given I am on the login page
    When I enter "<username>" in the username field
    And I enter "<password>" in the password field
    And I click the "Login" button
    Then the URL should contain "<expectedUrlSegment>"
    And the error message "<expectedError>" should be displayed

    Examples:
      | description                        | username       | password    | expectedUrlSegment | expectedError                    |
      | invalid username with valid password | nonexistent    | Test@12345  | /login             | Invalid username or password! |
      | valid username with wrong password   | testuser2025   | WrongPass!  | /login             | Invalid username or password! |
      | admin credentials                    | admin          | admin       | /login             | Invalid username or password! |
      | SQL injection attempt                | ' OR '1'='1    | ' OR '1'='1 | /login             | Invalid username or password! |

  @security
  Scenario: TC-014 - Login with SQL injection attempt in username
    Given I am on the login page
    When I enter "' OR '1'='1' --" in the username field
    And I enter "' OR '1'='1' --" in the password field
    And I click the "Login" button
    Then I should remain on the login page
    And the error message "Invalid username or password!" should be displayed

  @security
  Scenario: TC-015 - Login with XSS script injection in username
    Given I am on the login page
    When I enter "<script>alert('XSS')</script>" in the username field
    And I enter "Test@12345" in the password field
    And I click the "Login" button
    Then no JavaScript alert dialog should appear
    And I should remain on the login page
    And the error message "Invalid username or password!" should be displayed

  @security
  Scenario: TC-025 - Verify user cannot access profile page without authentication
    Given I am on the login page
    And I have no active session
    When I navigate directly to the profile page
    Then I should be redirected to the login page

  @regression
  Scenario: TC-016 - Login with extremely long username input
    Given I am on the login page
    When I enter a 500-character string in the username field
    And I enter "Test@12345" in the password field
    And I click the "Login" button
    Then I should remain on the login page
    And the error message "Invalid username or password!" should be displayed

  @regression
  Scenario: TC-017 - Login with special characters in username
    Given I am on the login page
    When I enter "user@#$%^&*()" in the username field
    And I enter "Test@12345" in the password field
    And I click the "Login" button
    Then I should remain on the login page
    And the error message "Invalid username or password!" should be displayed

  @regression
  Scenario: TC-018 - Login with leading and trailing whitespace in credentials
    Given I am on the login page
    When I enter "  testuser2025  " in the username field
    And I enter "  Test@12345  " in the password field
    And I click the "Login" button
    Then the user should remain on the login page or be redirected to profile
    And the application should not show a server error

  @regression
  Scenario: TC-019 - Verify password field masks input characters
    Given I am on the login page
    Then the password field should have input type "password"
    When I enter "Test@12345" in the password field
    Then the password field should have input type "password"

  @regression
  Scenario: TC-020 - Verify login form labels and placeholder text
    Given I am on the login page
    Then the "UserName" input field should be visible
    And the "Password" input field should be visible
    And the "Login" button should be visible and enabled
    And the "New User" button should be visible

  @regression
  Scenario: TC-021 - Submit login form by pressing Enter key
    Given I am on the login page
    When I enter "testuser2025" in the username field
    And I enter "Test@12345" in the password field
    And I press the Enter key on the password field
    Then I should be redirected to the profile page

  @regression
  Scenario: TC-022 - Tab navigation through login form fields
    Given I am on the login page
    When I click on the username field
    Then the username field should be focused
    When I press the Tab key
    Then the password field should be focused
    When I press the Tab key
    Then the "Login" button should be focused

  @regression
  Scenario: TC-023 - Navigate to registration page via New User button
    Given I am on the login page
    When I click the "New User" button
    Then I should be redirected to the registration page
    And the registration form should display required fields

  @smoke
  Scenario: TC-024 - Verify logout functionality after successful login
    Given I am on the login page
    When I enter "testuser2025" in the username field
    And I enter "Test@12345" in the password field
    And I click the "Login" button
    Then I should be redirected to the profile page
    When I click the "Log out" button
    Then I should be redirected to the login page
    And the username field should be empty
    And the password field should be empty