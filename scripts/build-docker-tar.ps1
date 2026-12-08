<#
.SYNOPSIS
    Builds a pre-built, ready-to-load Docker image tarball (segel-bot-server.tar) + docker-compose.yml
    so an offline Linux VM needs ZERO `docker build` and ZERO cached base images.
.PARAMETER Password
    Teacher dashboard password written to the gitignored dist/vm-docker/.env file.
.PARAMETER Port
    Host port to expose in docker-compose.yml (default: 80).
.PARAMETER ImageTag
    Docker image tag (default: latest).
.PARAMETER BaseImage
    Base image to package the self-contained Linux server binary into (default: ubuntu:20.04).
#>
[CmdletBinding()]
param(
    [string]$Password = 'Segel!2026#Staff',
    [int]$Port = 80,
    [string]$ImageTag = 'latest',
    [string]$BaseImage = 'ubuntu:20.04'
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$LinuxDistDir = Join-Path $RepoRoot 'dist\server-linux'
$TarDockerfile = Join-Path $RepoRoot 'deploy\vm\Dockerfile.tar'
$OutDir = Join-Path $RepoRoot 'dist\vm-docker'
$TarPath = Join-Path $OutDir 'segel-bot-server.tar'

# Ensure the self-contained Linux server binary is up to date
if (-not (Test-Path (Join-Path $LinuxDistDir 'SegelBotServer'))) {
    & (Join-Path $PSScriptRoot 'build-linux-server.ps1')
    if ($LASTEXITCODE -ne 0) { throw "build-linux-server.ps1 failed." }
}

if (Test-Path $OutDir) {
    Remove-Item -Path $OutDir -Recurse -Force
}
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null

# Convert Windows paths to WSL paths when using WSL Docker, or use native Docker if installed on Windows
$useNativeDocker = $null -ne (Get-Command docker -ErrorAction SilentlyContinue)
$imageRef = "segel-bot-server:$ImageTag"

if ($useNativeDocker) {
    Write-Host "Building Docker image $imageRef (linux/amd64) with local Docker..." -ForegroundColor Cyan
    docker build --platform linux/amd64 --provenance=false `
        -f $TarDockerfile `
        --build-arg "BASE_IMAGE=$BaseImage" `
        -t $imageRef `
        $LinuxDistDir
    if ($LASTEXITCODE -ne 0) { throw "docker build failed." }

    Write-Host "Exporting $imageRef to $TarPath..." -ForegroundColor Cyan
    docker save -o $TarPath $imageRef
    if ($LASTEXITCODE -ne 0) { throw "docker save failed." }
}
else {
    $wslDistDir = (wsl wslpath -a ($LinuxDistDir -replace '\\', '/')).Trim()
    $wslDockerfile = (wsl wslpath -a ($TarDockerfile -replace '\\', '/')).Trim()
    $wslTarPath = (wsl wslpath -a ($TarPath -replace '\\', '/')).Trim()

    Write-Host "Building Docker image $imageRef (linux/amd64) via WSL Docker..." -ForegroundColor Cyan
    wsl docker build --platform linux/amd64 --provenance=false `
        -f "$wslDockerfile" `
        --build-arg "BASE_IMAGE=$BaseImage" `
        -t $imageRef `
        "$wslDistDir"
    if ($LASTEXITCODE -ne 0) { throw "wsl docker build failed." }

    Write-Host "Exporting $imageRef to $TarPath..." -ForegroundColor Cyan
    wsl docker save -o "$wslTarPath" $imageRef
    if ($LASTEXITCODE -ne 0) { throw "wsl docker save failed." }
}

$composeContent = @"
services:
  segel-bot:
    image: ${imageRef}
    container_name: segel-bot-server
    restart: unless-stopped
    ports:
      - "${Port}:3847"
    environment:
      PORT: "3847"
      TEACHER_PASSWORD: "`${TEACHER_PASSWORD}"
      ALLOW_LOCALHOST_NO_AUTH: "false"
      ENABLE_DISCOVERY: "false"
      OPEN_BROWSER: "false"
      DATA_DIR: "/app/data"
    volumes:
      - ./data:/app/data
"@

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $OutDir 'docker-compose.yml'), ($composeContent -replace "`r`n", "`n"), $utf8NoBom)

# Single-quote the password in .env so special symbols like '$' are preserved literally by Docker Compose
$escapedPassword = $Password.Replace("'", "'\''")
$envContent = "TEACHER_PASSWORD='$escapedPassword'`n"
[System.IO.File]::WriteAllText((Join-Path $OutDir '.env'), $envContent, $utf8NoBom)

Write-Host ""
Write-Host "Pre-built Docker VM bundle ready at:" -ForegroundColor Green
Write-Host "  $OutDir" -ForegroundColor White
Write-Host ""
Write-Host "On your offline Ubuntu 20.04 VM (ZERO docker build needed):" -ForegroundColor Cyan
Write-Host "  cd vm-docker" -ForegroundColor White
Write-Host "  docker load -i segel-bot-server.tar" -ForegroundColor White
Write-Host "  docker compose up -d" -ForegroundColor White
