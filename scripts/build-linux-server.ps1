<#
.SYNOPSIS
    Builds a self-contained single-file Linux x64 SegelBotServer binary and offline VM deployment kit.
    No internet or Docker Hub pulls needed on the offline VM!
.PARAMETER Runtime
    Target Linux runtime identifier (default: linux-x64). Use linux-musl-x64 for Alpine images.
#>
[CmdletBinding()]
param(
    [string]$Runtime = 'linux-x64'
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$ProjectFile = Join-Path $RepoRoot 'teacher-server\SegelBot.Server.csproj'
$VmDeployDir = Join-Path $RepoRoot 'deploy\vm'
$OutDir = Join-Path $RepoRoot 'dist\server-linux'

Write-Host "Publishing self-contained Linux SegelBotServer ($Runtime)..." -ForegroundColor Cyan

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
    -p:InvariantGlobalization=true `
    -p:DebugType=None `
    -p:DebugSymbols=false `
    -o $OutDir

if ($LASTEXITCODE -ne 0) {
    throw "dotnet publish ($Runtime) failed with exit code $LASTEXITCODE"
}

Copy-Item (Join-Path $VmDeployDir 'Dockerfile.offline') -Destination $OutDir -Force
Copy-Item (Join-Path $VmDeployDir 'docker-compose.offline.yml') -Destination $OutDir -Force
Copy-Item (Join-Path $VmDeployDir 'segel-bot.service') -Destination $OutDir -Force

Write-Host ""
Write-Host "Offline Linux VM / Docker package ready at:" -ForegroundColor Green
Write-Host "  $OutDir" -ForegroundColor White
Write-Host ""
Write-Host "On your offline Linux VM:" -ForegroundColor Cyan
Write-Host "  Option A (Docker with any local base image):" -ForegroundColor White
Write-Host "    docker build -f Dockerfile.offline --build-arg BASE_IMAGE=<local-image> -t segel-bot-server:offline ." -ForegroundColor Gray
Write-Host "    docker compose -f docker-compose.offline.yml up -d" -ForegroundColor Gray
Write-Host "  Option B (Direct on Linux VM, port 80, no Docker pull at all):" -ForegroundColor White
Write-Host "    See segel-bot.service inside $OutDir" -ForegroundColor Gray
