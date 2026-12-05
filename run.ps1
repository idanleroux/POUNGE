# PONGUE launcher (PowerShell)
# Installs dependencies if needed and starts the game server.

$ErrorActionPreference = "Continue"
$PSScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $PSScriptRoot

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " PONGUE — A Pong Roguelike (Flask/Python)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check for Python
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: Python not found on PATH. Install Python 3.10+ from python.org." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Install/upgrade core dependencies quietly (idempotent).
Write-Host "[1/2] Ensuring dependencies are installed (requirements.txt)…" -ForegroundColor Yellow
$install = python -m pip install -q -r requirements.txt 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "WARNING: pip install had issues; attempting to run anyway…" -ForegroundColor Yellow
}

# Start the game.
Write-Host "[2/2] Starting PONGUE on http://localhost:5000" -ForegroundColor Green
Write-Host "    (Set PONGUE_BIND_ALL=1 before running to allow LAN/phone access.)" -ForegroundColor Green
Write-Host "    Press Ctrl+C to stop.`n" -ForegroundColor Green

python run.py
