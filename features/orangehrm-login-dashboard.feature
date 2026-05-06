Feature: OrangeHRM Login and Dashboard
  As a user of OrangeHRM
  I want to log in and access the dashboard
  So that I can manage HR operations

  Background:
    Given the user is on the OrangeHRM login page

  @smoke @high
  Scenario: TC-001 - Successful login with valid credentials
    When the user enters "Admin" in the Username field
    And the user enters "admin123" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the dashboard page
    And the page should display "Dashboard" as the heading

  @regression @high
  Scenario: TC-002 - Login with invalid username
    When the user enters "InvalidUser" in the Username field
    And the user enters "admin123" in the Password field
    And the user clicks the Login button
    Then the page should display "Invalid credentials" error message
    And the user should remain on the login page

  @regression @high
  Scenario: TC-003 - Login with invalid password
    When the user enters "Admin" in the Username field
    And the user enters "wrongpassword" in the Password field
    And the user clicks the Login button
    Then the page should display "Invalid credentials" error message
    And the user should remain on the login page

  @regression @high
  Scenario: TC-004 - Login with empty credentials
    When the user leaves the Username field empty
    And the user leaves the Password field empty
    And the user clicks the Login button
    Then the page should display "Required" validation message under the Username field
    And the page should display "Required" validation message under the Password field

  @regression @medium
  Scenario: TC-005 - Login with empty username only
    When the user leaves the Username field empty
    And the user enters "admin123" in the Password field
    And the user clicks the Login button
    Then the page should display "Required" validation message under the Username field
    But no validation message should appear under the Password field

  @regression @medium
  Scenario: TC-006 - Login with empty password only
    When the user enters "Admin" in the Username field
    And the user leaves the Password field empty
    And the user clicks the Login button
    Then the page should display "Required" validation message under the Password field
    But no validation message should appear under the Username field

  @regression @high
  Scenario Outline: TC-007 - Login with credential combination "<username>" / "<password>"
    When the user enters "<username>" in the Username field
    And the user enters "<password>" in the Password field
    And the user clicks the Login button
    Then the result should be "<outcome>"

    Examples:
      | username   | password  | outcome                         |
      | Admin      | admin123  | redirect to dashboard           |
      | admin      | admin123  | Invalid credentials error       |
      | ADMIN      | admin123  | Invalid credentials error       |
      | Admin      | Admin123  | Invalid credentials error       |
      | Admin      | ADMIN123  | Invalid credentials error       |
      | ' OR 1=1   | ' OR 1=1  | Invalid credentials error       |

  @regression @medium
  Scenario: TC-008 - Login page UI elements validation
    Then the page should display the OrangeHRM logo
    And the Username input field should be visible with placeholder "Username"
    And the Password input field should be visible with placeholder "Password"
    And the Login button should be visible and enabled
    And the "Forgot your password?" link should be visible
    And the page title should contain "OrangeHRM"

  @regression @medium
  Scenario: TC-009 - Password field masking
    When the user enters "admin123" in the Password field
    Then the Password field should have input type "password"

  @regression @medium
  Scenario: TC-010 - Forgot password link navigation
    When the user clicks the "Forgot your password?" link
    Then the URL should contain "/requestPasswordResetCode"
    And the page should display "Reset Password" heading

  @smoke @high
  Scenario: TC-011 - Dashboard page elements validation after login
    When the user enters "Admin" in the Username field
    And the user enters "admin123" in the Password field
    And the user clicks the Login button
    Then the user should be redirected to the dashboard page
    And the sidebar navigation menu should be visible
    And the "Time at Work" widget should be visible

  @regression @high
  Scenario: TC-012 - Dashboard sidebar navigation to PIM
    When the user enters "Admin" in the Username field
    And the user enters "admin123" in the Password field
    And the user clicks the Login button
    And the user clicks the "PIM" menu item in the sidebar
    Then the URL should contain "/pim/viewEmployeeList"

  @regression @high
  Scenario: TC-013 - Logout from dashboard
    When the user enters "Admin" in the Username field
    And the user enters "admin123" in the Password field
    And the user clicks the Login button
    And the user clicks the user dropdown in the top-right corner
    And the user clicks the "Logout" option
    Then the user should remain on the login page

  @security @high
  Scenario: TC-014 - Dashboard access without authentication
    When the user navigates directly to the dashboard URL
    Then the user should remain on the login page

  @regression @medium
  Scenario: TC-015 - Dashboard search functionality in sidebar
    When the user enters "Admin" in the Username field
    And the user enters "admin123" in the Password field
    And the user clicks the Login button
    And the user enters "Leave" in the sidebar search input
    Then the "Leave" menu item should be visible in the sidebar