Feature: DemoQA Homepage Navigation and Book Store Login
  As a user of the DemoQA website
  I want to navigate through category cards and log in to the Book Store
  So that I can access different sections and manage my account

  @smoke
  Scenario: TC-001 - Verify all six category cards are displayed on the homepage
    Given the user is on the DemoQA homepage
    When the user views the main content area
    Then all six category card headings should be visible
    And all six category navigation links should be visible

  @smoke
  Scenario: TC-002 - Navigate to Elements section from homepage
    Given the user is on the DemoQA homepage
    When the user clicks the "Elements" category card
    Then the URL should contain "/elements"

  @smoke
  Scenario: TC-003 - Navigate to Book Store Application from homepage
    Given the user is on the DemoQA homepage
    When the user clicks the "Book Store Application" category card
    Then the URL should contain "/books"

  @regression
  Scenario: TC-004 - Verify the ToolsQA training banner link is present
    Given the user is on the DemoQA homepage
    Then the Selenium Online Training link should be visible
    And the DemoQA logo link should be visible

  @smoke
  Scenario: TC-005 - Navigate to the Login page from Book Store
    Given the user is on the DemoQA homepage
    When the user clicks the "Book Store Application" category card
    And the user clicks the "Login" link on the Book Store page
    Then the URL should be "https://demoqa.com/login"
    And the UserName input field should be visible
    And the Password input field should be visible
    And the "Login" button should be visible

  @smoke
  Scenario: TC-006 - Successful login with valid credentials
    Given the user is on the login page
    When the user enters "testuser2025" in the UserName field
    And the user enters "Test@12345" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/profile"
    And a "Log out" button should be visible

  @regression
  Scenario: TC-007 - Login with invalid username and valid password
    Given the user is on the login page
    When the user enters "nonexistent_user" in the UserName field
    And the user enters "Test@12345" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And an error message "Invalid username or password!" should be displayed

  @regression
  Scenario: TC-008 - Login with valid username and invalid password
    Given the user is on the login page
    When the user enters "testuser2025" in the UserName field
    And the user enters "WrongPassword!" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And an error message "Invalid username or password!" should be displayed

  @regression
  Scenario: TC-009 - Login with both invalid username and invalid password
    Given the user is on the login page
    When the user enters "fakeuser_xyz" in the UserName field
    And the user enters "fakePass!99" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And an error message "Invalid username or password!" should be displayed

  @regression
  Scenario: TC-010 - Login with empty username and empty password
    Given the user is on the login page
    When the user clicks the "Login" button without entering credentials
    Then the URL should contain "/login"
    And the UserName field should show a validation error
    And the Password field should show a validation error

  @regression
  Scenario: TC-011 - Login with valid username but empty password
    Given the user is on the login page
    When the user enters "testuser2025" in the UserName field
    And the user leaves the Password field empty
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And the Password field should show a validation error

  @regression
  Scenario: TC-012 - Login with empty username but valid password
    Given the user is on the login page
    When the user leaves the UserName field empty
    And the user enters "Test@12345" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And the UserName field should show a validation error

  @regression
  Scenario Outline: TC-013 - Login with invalid credential combinations
    Given the user is on the login page
    When the user enters "<username>" in the UserName field
    And the user enters "<password>" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And an error message "Invalid username or password!" should be displayed

    Examples:
      | username         | password     |
      | nonexistent      | Test@12345   |
      | testuser2025     | WrongPass!   |
      | admin            | admin        |
      | ' OR '1'='1     | ' OR '1'='1  |

  @security
  Scenario: TC-014 - Login with SQL injection attempt in username
    Given the user is on the login page
    When the user enters "' OR '1'='1' --" in the UserName field
    And the user enters "' OR '1'='1' --" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And an error message "Invalid username or password!" should be displayed

  @security
  Scenario: TC-015 - Login with XSS script injection in username
    Given the user is on the login page
    When the user enters "<script>alert('XSS')</script>" in the UserName field
    And the user enters "Test@12345" in the Password field
    And the user clicks the "Login" button
    Then no JavaScript alert dialog should appear
    And the URL should contain "/login"
    And an error message "Invalid username or password!" should be displayed

  @regression
  Scenario: TC-016 - Login with extremely long username input
    Given the user is on the login page
    When the user enters a username of 500 characters
    And the user enters "Test@12345" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And an error message "Invalid username or password!" should be displayed

  @regression
  Scenario: TC-017 - Login with special characters in username
    Given the user is on the login page
    When the user enters "user@#$%^&*()" in the UserName field
    And the user enters "Test@12345" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And an error message "Invalid username or password!" should be displayed

  @regression
  Scenario: TC-018 - Login with leading and trailing whitespace in credentials
    Given the user is on the login page
    When the user enters "  testuser2025  " in the UserName field
    And the user enters "  Test@12345  " in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/login"
    And the user should not see a server error

  @smoke
  Scenario: TC-019 - Verify password field masks input characters
    Given the user is on the login page
    Then the Password field should have input type "password"
    When the user enters "Test@12345" in the Password field
    Then the Password field should still have input type "password"

  @regression
  Scenario: TC-020 - Verify login form labels and placeholder text
    Given the user is on the login page
    Then the UserName input field should be visible
    And the Password input field should be visible
    And the "Login" button should be visible and enabled
    And the "New User" button should be visible

  @regression
  Scenario: TC-021 - Submit login form by pressing Enter key
    Given the user is on the login page
    When the user enters "testuser2025" in the UserName field
    And the user enters "Test@12345" in the Password field
    And the user presses the Enter key
    Then the URL should contain "/profile"

  @regression
  Scenario: TC-022 - Tab navigation through login form fields
    Given the user is on the login page
    When the user clicks on the UserName field
    Then the UserName field should be focused
    When the user presses the Tab key
    Then the Password field should be focused

  @regression
  Scenario: TC-023 - Navigate to registration page via New User button
    Given the user is on the login page
    When the user clicks the "New User" button
    Then the URL should contain "/register"

  @smoke
  Scenario: TC-024 - Verify logout functionality after successful login
    Given the user is on the login page
    When the user enters "testuser2025" in the UserName field
    And the user enters "Test@12345" in the Password field
    And the user clicks the "Login" button
    Then the URL should contain "/profile"
    When the user clicks the "Log out" button
    Then the URL should contain "/login"
    And the UserName input field should be visible
    And the Password input field should be visible

  @security
  Scenario: TC-025 - Verify user cannot access profile page without authentication
    Given the user has no active session
    When the user navigates directly to the profile page
    Then the URL should contain "/login"