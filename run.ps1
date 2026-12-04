# One-click launcher for PONGUE (Windows PowerShell)
# Right-click → "Run with PowerShell", or double-click if .ps1 is associated.

$ErrorActionPreference = "Continue"
Push-Location $PSScriptRoot

Write-Host "Starting PONGUE..." -ForegroundColor Cyan
Write-Host ""

# Launch server in the background
$serverStarted = $false
if (Get-Command python -ErrorAction SilentlyContinue) {
    Start-Process python -ArgumentList "-m", "http.server", "8000" -WindowStyle Hidden
    $serverStarted = $true
} elseif (Get-Command python3 -ErrorAction SilentlyContinue) {
    Start-Process python3 -ArgumentList "-m", "http.server", "8000" -WindowStyle Hidden
    $serverStarted = $true
} elseif (Get-Command npx -ErrorAction SilentlyContinue) {
    Start-Process npx -ArgumentList "http-server", "-p", "8000" -WindowStyle Hidden
    $serverStarted = $true
}

if (-not $serverStarted) {
    Write-Host "ERROR: Neither Python nor Node.js http-server is available." -ForegroundColor Red
    Write-Host "Just open index.html directly in your browser instead." -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

Start-Sleep -Seconds 2
Start-Process "http://localhost:8000"

Write-Host ""
Write-Host "PONGUE is running at http://localhost:8000" -ForegroundColor Green
Write-Host "Close the background server window to stop." -ForegroundColor Gray
Read-Host "Press Enter to exit"
