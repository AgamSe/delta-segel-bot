<#
.SYNOPSIS
    Stops the Segel-Bot student agent, removes auto-start boot entries, and deletes installed files.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

Write-Host "Stopping SegelBotStudent process..." -ForegroundColor Cyan
Get-Process -Name 'SegelBotStudent' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 400

$RunPath = 'Software\Microsoft\Windows\CurrentVersion\Run'

# Remove HKCU startup entry
try {
    Remove-ItemProperty -Path "HKCU:\$RunPath" -Name 'SegelBotStudent' -ErrorAction SilentlyContinue
}
catch {}

# Remove HKLM startup entry (if running elevated)
try {
    Remove-ItemProperty -Path "HKLM:\$RunPath" -Name 'SegelBotStudent' -ErrorAction SilentlyContinue
}
catch {}

$DirsToRemove = @(
    (Join-Path $env:LOCALAPPDATA 'SegelBot'),
    (Join-Path $env:ProgramFiles 'SegelBot')
)

foreach ($dir in $DirsToRemove) {
    if (Test-Path $dir) {
        try {
            Remove-Item -Path $dir -Recurse -Force -ErrorAction Stop
            Write-Host "Removed $dir" -ForegroundColor Green
        }
        catch {
            Write-Warning "Could not remove $dir (try running as Administrator if installed with -AllUsers)."
        }
    }
}

Write-Host "Segel-Bot Student has been uninstalled." -ForegroundColor Green
