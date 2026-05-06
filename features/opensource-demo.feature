Feature: OrangeHRM Login Page
  As a user I want to log in to OrangeHRM so that I can access the dashboard

  Background:
    Given I am on the OrangeHRM login page

  @smoke
  Scenario: TC-001 - Verify page load and initial state
    Then the login heading should be visible
    And the page title should be "OrangeHRM"

  @smoke
  Scenario: TC-003 - Successful login with valid credentials
    When I enter username "Admin"
    And I enter password "admin123"
    And I click the login button
    Then I should be redirected to the dashboard page

  @regression
  Scenario Outline: TC-004 - Login with invalid credentials
    When I enter username "<username>"
    And I enter password "<password>"
    And I click the login button
    Then an error message should be displayed containing "Invalid credentials"
    And I should remain on the login page

    Examples:
      | username | password  |
      |          |           |
      | Admin    | wrongpass |
      | invalid  | admin123  |

  @regression
  Scenario: TC-002 - Verify OrangeHRM Inc link is present
    Then the OrangeHRM Inc link should be visible