@echo off
:: Auto-elevate with UAC if not already running as Administrator
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting Administrator permission to open Windows Firewall ports...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo Configuring Windows Firewall rules for Segel-Bot Teacher Server...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "if (-not (Get-NetFirewallRule -DisplayName 'Segel-Bot Teacher HTTP/WS' -ErrorAction SilentlyContinue)) { New-NetFirewallRule -DisplayName 'Segel-Bot Teacher HTTP/WS' -Direction Inbound -Protocol TCP -LocalPort 3847 -Action Allow | Out-Null };" ^
  "if (-not (Get-NetFirewallRule -DisplayName 'Segel-Bot LAN Discovery' -ErrorAction SilentlyContinue)) { New-NetFirewallRule -DisplayName 'Segel-Bot LAN Discovery' -Direction Inbound -Protocol UDP -LocalPort 3848 -Action Allow | Out-Null };" ^
  "Write-Host 'Firewall rules configured successfully (TCP 3847, UDP 3848).' -ForegroundColor Green"

echo.
pause
