@echo off
cd /d "%~dp0"
echo Starting PONGUE...
echo.

:: Launch server in a new background window
start "" cmd /c "python -m http.server 8000" >nul 2>&1 || start "" cmd /c "python3 -m http.server 8000" >nul 2>&1 || start "" cmd /c "npx http-server -p 8000" >nul 2>&1

timeout /t 2 >nul
start "" http://localhost:8000
echo.
echo PONGUE is running at http://localhost:8000
echo (A server window opened in the background; close it to stop.)
pause
