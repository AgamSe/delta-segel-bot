<#
.SYNOPSIS
    Installs the Segel-Bot student popup agent and registers it to start automatically when Windows boots.
.PARAMETER ServerUrl
    Teacher server URL (e.g. "http://192.168.1.50:3847") or "auto" for automatic LAN discovery (default: "auto").
.PARAMETER AllUsers
    Install to Program Files and register in HKLM\...\Run so it launches for ALL users on shared classroom PCs.
    Requires running PowerShell as Administrator.
#>
[CmdletBinding()]
param(
    [string]$ServerUrl = '',
    [switch]$AllUsers
)

$ErrorActionPreference = 'Stop'

# Locate SegelBotStudent.exe either alongside this script (dist package) or in repo dist/student
$ExeCandidates = @(
    (Join-Path $PSScriptRoot 'SegelBotStudent.exe'),
    (Join-Path (Resolve-Path (Join-Path $PSScriptRoot '..') -ErrorAction SilentlyContinue) 'dist\student\SegelBotStudent.exe')
)
$SourceExe = $ExeCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if (-not $SourceExe) {
    throw "SegelBotStudent.exe not found. Run scripts\build-student.ps1 first."
}

# Preserve pre-configured config.json next to the script unless -ServerUrl was explicitly supplied
$BundledConfigPath = Join-Path (Split-Path $SourceExe -Parent) 'config.json'
if ([string]::IsNullOrWhiteSpace($ServerUrl)) {
    if (Test-Path $BundledConfigPath) {
        try {
            $bundled = Get-Content $BundledConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($bundled.serverUrl) { $ServerUrl = [string]$bundled.serverUrl }
        }
        catch {}
    }
    if ([string]::IsNullOrWhiteSpace($ServerUrl)) {
        $ServerUrl = 'auto'
    }
}

if ($AllUsers) {
    $principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw "The -AllUsers flag requires running PowerShell as Administrator."
    }
    $InstallDir = Join-Path $env:ProgramFiles 'SegelBot'
    $RegPath = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run'
}
else {
    $InstallDir = Join-Path $env:LOCALAPPDATA 'SegelBot'
    $RegPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
}

Write-Host "Stopping any existing SegelBotStudent process..." -ForegroundColor Cyan
$running = Get-Process -Name 'SegelBotStudent' -ErrorAction SilentlyContinue
if ($running) {
    $running | Stop-Process -Force
    Start-Sleep -Milliseconds 400
}

New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null

$TargetExe = Join-Path $InstallDir 'SegelBotStudent.exe'
Copy-Item -Path $SourceExe -Destination $TargetExe -Force

$config = @{
    serverUrl         = $ServerUrl
    discoveryPort     = 3848
    defaultServerPort = 3847
    playSound         = $true
} | ConvertTo-Json -Depth 3

Set-Content -Path (Join-Path $InstallDir 'config.json') -Value $config -Encoding UTF8

Write-Host "Registering Segel-Bot to start automatically at boot ($RegPath)..." -ForegroundColor Cyan
if (-not (Test-Path $RegPath)) {
    New-Item -Path $RegPath -Force | Out-Null
}
Set-ItemProperty -Path $RegPath -Name 'SegelBotStudent' -Value "`"$TargetExe`"" -Type String

Write-Host "Starting Segel-Bot student agent in the background..." -ForegroundColor Green
Start-Process -FilePath $TargetExe -WorkingDirectory $InstallDir

Write-Host ""
Write-Host "Segel-Bot Student installed successfully!" -ForegroundColor Green
Write-Host "  Installed to : $InstallDir"
Write-Host "  Server URL   : $ServerUrl"
Write-Host "  Auto-start   : Enabled ($(if ($AllUsers) { 'All Users (HKLM)' } else { 'Current User (HKCU)' }))"
