# update-installed.ps1
# Compiles the extension and copies the compiled output to the installed
# VS Code extension folder so changes take effect after a window reload.
#
# Usage (from the playwright-agent-extension folder):
#   .\update-installed.ps1
#
# Or from anywhere:
#   pwsh -File "<path>\update-installed.ps1"

$ErrorActionPreference = 'Stop'

$ExtSrcDir = $PSScriptRoot
$InstalledDir = Join-Path $env:USERPROFILE '.vscode\extensions\playwright-agent.playwright-agent-1.0.0'

Write-Host "Source folder:    $ExtSrcDir" -ForegroundColor Cyan
Write-Host "Installed folder: $InstalledDir" -ForegroundColor Cyan

if (-not (Test-Path $InstalledDir)) {
    Write-Error "Installed extension folder not found: $InstalledDir"
    exit 1
}

# 1) Compile the TypeScript sources
Write-Host "`n[1/2] Compiling..." -ForegroundColor Yellow
Push-Location $ExtSrcDir
try {
    npm run compile
    if ($LASTEXITCODE -ne 0) {
        throw "Compilation failed (exit code $LASTEXITCODE)"
    }
} finally {
    Pop-Location
}

# 2) Copy the compiled out/ folder to the installed extension
Write-Host "`n[2/2] Copying compiled files to installed extension..." -ForegroundColor Yellow
$srcOut = Join-Path $ExtSrcDir 'out'
$dstOut = Join-Path $InstalledDir 'out'

if (-not (Test-Path $dstOut)) {
    New-Item -ItemType Directory -Path $dstOut | Out-Null
}

Copy-Item -Path (Join-Path $srcOut '*') -Destination $dstOut -Recurse -Force

Write-Host "`nDone." -ForegroundColor Green
Write-Host "Reload the VS Code window to apply changes:" -ForegroundColor Green
Write-Host "  Ctrl+Shift+P -> Developer: Reload Window" -ForegroundColor Green
