@echo off
:: Auto-elevate with UAC so Segel-Bot installs for ALL Windows accounts on this PC
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting Administrator permission to install Segel-Bot for all users...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-student.ps1" -AllUsers
echo.
pause
