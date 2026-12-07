<#
.SYNOPSIS
    Builds the complete zero-dependency offline USB bundle for both Teacher PC and Student PCs.
    Neither Teacher PC nor Student PCs need Node.js, .NET, or internet access.
.PARAMETER ServerUrl
    Optional explicit Teacher PC URL (e.g. "http://192.168.1.50:3847") or "auto" for LAN discovery.
.PARAMETER Runtime
    Target Windows runtime identifier (default: win-x64).
#>
[CmdletBinding()]
param(
    [string]$ServerUrl = 'auto',
    [string]$Runtime = 'win-x64'
)

$ErrorActionPreference = 'Stop'

& (Join-Path $PSScriptRoot 'build-teacher.ps1') -Runtime $Runtime
if ($LASTEXITCODE -ne 0) { throw "Teacher server build failed." }

& (Join-Path $PSScriptRoot 'build-student.ps1') -ServerUrl $ServerUrl -Runtime $Runtime
if ($LASTEXITCODE -ne 0) { throw "Student client build failed." }

$DistRoot = Resolve-Path (Join-Path $PSScriptRoot '..\dist')
Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  Offline Zero-Dependency Bundle Ready!" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  Teacher PC : $DistRoot\teacher  (double-click SegelBotServer.exe)"
Write-Host "  Student PC : $DistRoot\student  (double-click install-all-users.bat)"
Write-Host "============================================================" -ForegroundColor Green
