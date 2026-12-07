<#
.SYNOPSIS
    Builds a zero-dependency standalone single-file SegelBotServer.exe for the Teacher PC.
    No Node.js, no .NET runtime, and no internet required on the Teacher PC.
.PARAMETER Runtime
    Target Windows runtime identifier (default: win-x64).
#>
[CmdletBinding()]
param(
    [string]$Runtime = 'win-x64'
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$ProjectFile = Join-Path $RepoRoot 'teacher-server\SegelBot.Server.csproj'
$OutDir = Join-Path $RepoRoot 'dist\teacher'

Write-Host "Publishing zero-dependency standalone SegelBotServer.exe ($Runtime)..." -ForegroundColor Cyan

if (Test-Path $OutDir) {
    Remove-Item -Path $OutDir -Recurse -Force
}
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null

dotnet publish $ProjectFile `
    -c Release `
    -r $Runtime `
    --self-contained true `
    -p:PublishSingleFile=true `
    -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:EnableCompressionInSingleFile=true `
    -p:DebugType=None `
    -p:DebugSymbols=false `
    -o $OutDir

if ($LASTEXITCODE -ne 0) {
    throw "dotnet publish failed with exit code $LASTEXITCODE"
}

Copy-Item (Join-Path $PSScriptRoot 'setup-firewall.bat') -Destination $OutDir -Force

Write-Host ""
Write-Host "Standalone Teacher Server package ready at:" -ForegroundColor Green
Write-Host "  $OutDir" -ForegroundColor White
Write-Host ""
Write-Host "Copy that folder to the Teacher PC (no Node.js or internet needed):" -ForegroundColor Cyan
Write-Host "  1. Double-click setup-firewall.bat once (opens TCP 3847 & UDP 3848)" -ForegroundColor White
Write-Host "  2. Double-click SegelBotServer.exe to start and open the dashboard" -ForegroundColor White
