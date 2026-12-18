# Starts backend (ASP.NET Core) and frontend (Vite) in two separate windows.
# Usage:
#   .\start.ps1              - start both, wait until ready, open the browser
#   .\start.ps1 -NoBrowser   - do not open the browser
#   .\start.ps1 -SkipInstall - do not run npm install even if node_modules is missing

param(
    [switch]$NoBrowser,
    [switch]$SkipInstall
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root 'backend'
$frontendDir = Join-Path $root 'frontend'

$backendUrl = 'http://localhost:5202'
$frontendUrl = 'http://localhost:5173'

function Test-Command($name) {
    return [bool](Get-Command $name -ErrorAction SilentlyContinue)
}

function Wait-Endpoint($url, $timeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($timeoutSeconds)

    while ((Get-Date) -lt $deadline) {
        try {
            Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3 | Out-Null
            return $true
        } catch {
            Start-Sleep -Seconds 2
        }
    }

    return $false
}

if (-not (Test-Path -LiteralPath $backendDir)) {
    Write-Error "Backend folder not found: $backendDir"
    exit 1
}

if (-not (Test-Path -LiteralPath $frontendDir)) {
    Write-Error "Frontend folder not found: $frontendDir"
    exit 1
}

if (-not (Test-Command 'dotnet')) {
    Write-Error 'dotnet CLI not found. Install the .NET 10 SDK first.'
    exit 1
}

if (-not (Test-Command 'node')) {
    Write-Error 'Node.js not found. Install Node.js 20+ first.'
    exit 1
}

if (-not (Test-Path -LiteralPath (Join-Path $frontendDir 'node_modules')) -and -not $SkipInstall) {
    Write-Host 'Installing frontend dependencies (npm install)...' -ForegroundColor Cyan
    Push-Location $frontendDir
    try {
        & npm.cmd install --no-audit --no-fund
    } finally {
        Pop-Location
    }
}

Write-Host "Starting backend: $backendUrl" -ForegroundColor Cyan
$backendProcess = Start-Process -FilePath 'powershell.exe' -PassThru `
    -WorkingDirectory $backendDir `
    -ArgumentList '-NoExit', '-Command', 'dotnet run'

Write-Host "Starting frontend: $frontendUrl" -ForegroundColor Cyan
$frontendProcess = Start-Process -FilePath 'powershell.exe' -PassThru `
    -WorkingDirectory $frontendDir `
    -ArgumentList '-NoExit', '-Command', 'npm.cmd run dev'

if (Wait-Endpoint $backendUrl 90) {
    Write-Host "Backend is up:  $backendUrl" -ForegroundColor Green
} else {
    Write-Warning "Backend did not respond on $backendUrl. Check its window (busy port or missing LocalDB)."
}

if (Wait-Endpoint $frontendUrl 120) {
    Write-Host "Frontend is up: $frontendUrl" -ForegroundColor Green

    if (-not $NoBrowser) {
        Start-Process $frontendUrl
    }
} else {
    Write-Warning "Frontend did not respond on $frontendUrl. Check its window for errors."
}

Write-Host ''
Write-Host "Backend window PID:  $($backendProcess.Id)"
Write-Host "Frontend window PID: $($frontendProcess.Id)"
Write-Host 'Stop the app by closing those two windows (or Ctrl+C inside them).'
Write-Host 'Demo accounts: admin / manager / dev, password Passw0rd (see README).'
Write-Host ''
Read-Host 'Press Enter to close this launcher (the application keeps running)'
