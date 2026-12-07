<#
.SYNOPSIS
    Builds a standalone single-file SegelBotStudent.exe package ready to deploy to classroom PCs.
.PARAMETER ServerUrl
    Optional explicit teacher server URL to pre-configure in config.json (default: "auto" for LAN discovery).
.PARAMETER Runtime
    Target Windows runtime identifier (default: win-x64).
#>
[CmdletBinding()]
param(
    [string]$ServerUrl = 'auto',
    [string]$Runtime = 'win-x64'
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$ProjectFile = Join-Path $RepoRoot 'student-client\SegelBot.Student.csproj'
$OutDir = Join-Path $RepoRoot 'dist\student'

Write-Host "Publishing self-contained SegelBotStudent.exe ($Runtime)..." -ForegroundColor Cyan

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

$config = @{
    serverUrl         = $ServerUrl
    discoveryPort     = 3848
    defaultServerPort = 3847
    playSound         = $true
} | ConvertTo-Json -Depth 3

Set-Content -Path (Join-Path $OutDir 'config.json') -Value $config -Encoding UTF8

Copy-Item (Join-Path $PSScriptRoot 'install-student.ps1') -Destination $OutDir -Force
Copy-Item (Join-Path $PSScriptRoot 'install-all-users.bat') -Destination $OutDir -Force
Copy-Item (Join-Path $PSScriptRoot 'uninstall-student.ps1') -Destination $OutDir -Force

Write-Host ""
Write-Host "Student deployment package ready at:" -ForegroundColor Green
Write-Host "  $OutDir" -ForegroundColor White
Write-Host ""
Write-Host "Copy that folder to student computers and either:" -ForegroundColor Cyan
Write-Host "  - Double-click install-all-users.bat (recommended for shared/multi-account PCs)" -ForegroundColor White
Write-Host "  - Or run: powershell -ExecutionPolicy Bypass -File .\install-student.ps1" -ForegroundColor Gray
