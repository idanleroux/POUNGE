@echo off
:: PONGUE launcher (Windows)
:: Installs dependencies if needed and starts the game server.

setlocal enabledelayedexpansion

:: Always run from this script's folder so relative paths work.
cd /d "%~dp0"

echo ========================================
echo  PONGUE — A Pong Roguelike (Flask/Python)
echo ========================================
echo.

:: Check for Python.
where python >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python not found on PATH. Install Python 3.10+ from python.org.
    pause
    exit /b 1
)

:: Install/upgrade core dependencies quietly (idempotent).
echo [1/2] Ensuring dependencies are installed (requirements.txt)…
python -m pip install -q -r requirements.txt >nul 2>&1
if errorlevel 1 (
    echo WARNING: pip install had issues; attempting to run anyway…
)

:: Start the game.
echo [2/2] Starting PONGUE on http://localhost:5000
echo    (Set PONGUE_BIND_ALL=1 before running to allow LAN/phone access.)
echo    Press Ctrl+C to stop.
echo.
python run.py

endlocal
