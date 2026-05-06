# Playwright Test Runner with Auto Browser Open
# This script runs tests and automatically opens results in browser

param(
    [Parameter(Position=0)]
    [string]$TestFile = ""
)

$workspaceDir = Split-Path -Parent $MyInvocation.MyCommand.Path

if ($TestFile) {
    # Run specific test file
    npx playwright test "$TestFile" --reporter=list --reporter=html --reporter="./reporters/html-link-reporter.ts"
} else {
    # Run all tests
    npx playwright test --reporter=list --reporter=html --reporter="./reporters/html-link-reporter.ts"
}

# Open HTML report after test execution
Write-Host "`nOpening Playwright HTML Report..." -ForegroundColor Cyan
npx playwright show-report
