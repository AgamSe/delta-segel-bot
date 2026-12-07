<#
.SYNOPSIS
    Starts the Segel-Bot teacher server and opens the dashboard in the default browser.
.PARAMETER Port
    HTTP/WebSocket port for the teacher server (default: 3847).
.PARAMETER SetupFirewall
    Adds Windows Firewall rules for TCP 3847 and UDP 3848 (requires Administrator).
#>
[CmdletBinding()]
param(
    [int]$Port = 3847,
    [int]$DiscoveryPort = 3848,
    [switch]$SetupFirewall,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$ServerDir = Join-Path $RepoRoot 'server'

if ($SetupFirewall) {
    Write-Host "Configuring Windows Firewall rules for Segel-Bot (TCP $Port, UDP $DiscoveryPort)..." -ForegroundColor Cyan
    if (-not (Get-NetFirewallRule -DisplayName 'Segel-Bot Teacher HTTP/WS' -ErrorAction SilentlyContinue)) {
        New-NetFirewallRule -DisplayName 'Segel-Bot Teacher HTTP/WS' -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow | Out-Null
    }
    if (-not (Get-NetFirewallRule -DisplayName 'Segel-Bot LAN Discovery' -ErrorAction SilentlyContinue)) {
        New-NetFirewallRule -DisplayName 'Segel-Bot LAN Discovery' -Direction Inbound -Protocol UDP -LocalPort $DiscoveryPort -Action Allow | Out-Null
    }
    Write-Host "Firewall rules configured." -ForegroundColor Green
}

Push-Location $ServerDir
try {
    if (-not (Test-Path (Join-Path $ServerDir 'node_modules'))) {
        Write-Host "Installing server dependencies..." -ForegroundColor Cyan
        npm install
        if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
    }

    Write-Host "Building teacher server..." -ForegroundColor Cyan
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "npm run build failed." }

    $env:PORT = "$Port"
    $env:DISCOVERY_PORT = "$DiscoveryPort"

    if (-not $NoBrowser) {
        Start-Job -ScriptBlock {
            param($p)
            Start-Sleep -Seconds 2
            Start-Process "http://localhost:$p"
        } -ArgumentList $Port | Out-Null
    }

    Write-Host "Starting Segel-Bot teacher server on port $Port..." -ForegroundColor Green
    node dist/index.js
}
finally {
    Pop-Location
}
