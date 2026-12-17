<#
.SYNOPSIS
    UniChat mobile-only dev runner.

.DESCRIPTION
    Web, Core API and AI Service run on AWS EC2 (https://unichat.id.vn), so this
    script starts ONLY the Expo dev server for the mobile app and points it at the
    deployed API. No ChromaDB, AI Service, Core API or Vite are started locally.

    The previous full-stack runner is kept at .local-archive\dev-full-stack.ps1.

.PARAMETER ApiUrl
    API origin the app talks to (REST /api/v1 and WebSocket /ws/work-chat).
    Default: https://unichat.id.vn

.PARAMETER Port
    Metro port. Default: first free of 8081, 8085, 8086.

.PARAMETER Tunnel
    Use an Expo tunnel when the phone is not on the same Wi-Fi/LAN.

.PARAMETER NoClear
    Skip clearing the Metro cache. Cache is cleared by default because
    EXPO_PUBLIC_* values are inlined into the bundle at build time.

.EXAMPLE
    .\dev.ps1
.EXAMPLE
    .\dev.ps1 -Tunnel
.EXAMPLE
    .\dev.ps1 -ApiUrl http://192.168.1.10:8082
#>
[CmdletBinding()]
param(
    [string]$ApiUrl = 'https://unichat.id.vn',
    [int]$Port = 0,
    [switch]$Tunnel,
    [switch]$NoClear
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$rootDir = $PSScriptRoot
$mobileDir = Join-Path $rootDir 'mobile'

function Write-Step([string]$Message) { Write-Host "  [*] $Message" -ForegroundColor Cyan }
function Write-Ok([string]$Message) { Write-Host "  [OK] $Message" -ForegroundColor Green }
function Write-Warn([string]$Message) { Write-Host "  [!] $Message" -ForegroundColor Yellow }
function Write-Fail([string]$Message) { Write-Host "  [X] $Message" -ForegroundColor Red }

function Test-PortFree([int]$CandidatePort) {
    $listener = Get-NetTCPConnection -LocalPort $CandidatePort -State Listen -ErrorAction SilentlyContinue
    return ($null -eq $listener)
}

function Resolve-MetroPort {
    if ($Port -gt 0) {
        if (-not (Test-PortFree $Port)) { throw "Port $Port is already in use." }
        return $Port
    }
    foreach ($candidate in 8081, 8085, 8086) {
        if (Test-PortFree $candidate) { return $candidate }
    }
    throw 'Ports 8081, 8085 and 8086 are all in use. Pass -Port <number>.'
}

function Use-BundledNode {
    $toolsNode = Join-Path $rootDir '.tools\node-v24.18.0-win-x64'
    if (Test-Path $toolsNode) { $env:PATH = "$toolsNode;$env:PATH" }
    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
        throw 'npm was not found. Install Node.js or restore .tools\node-v24.18.0-win-x64.'
    }
}

function Assert-ApiUrl([string]$Url) {
    if ($Url -notmatch '^https?://[^/\s:]+(:\d+)?/?$') {
        throw "ApiUrl '$Url' must be an origin such as https://unichat.id.vn (no path)."
    }
}

function Test-ApiReachable([string]$Origin) {
    $probe = "$($Origin.TrimEnd('/'))/api/v1/auth/csrf"
    try {
        $response = Invoke-WebRequest -Uri $probe -UseBasicParsing -TimeoutSec 10
        Write-Ok "API reachable: $probe (HTTP $($response.StatusCode))"
    }
    catch {
        Write-Warn "Could not reach $probe : $($_.Exception.Message)"
        Write-Warn 'Expo will still start, but login and data calls will fail until the API is up.'
    }
}

function Install-MobileDependencies {
    if (Test-Path (Join-Path $mobileDir 'node_modules')) { return }
    Write-Step 'mobile/node_modules missing - running npm ci...'
    Push-Location $mobileDir
    try {
        & npm ci
        if ($LASTEXITCODE -ne 0) { throw "npm ci failed with exit code $LASTEXITCODE." }
    }
    finally { Pop-Location }
}

function Start-Expo([int]$MetroPort) {
    $expoArgs = @('run', 'dev', '--', '--port', "$MetroPort")
    if ($Tunnel) { $expoArgs += '--tunnel' } else { $expoArgs += '--lan' }
    if (-not $NoClear) { $expoArgs += '--clear' }

    Push-Location $mobileDir
    try {
        & npm @expoArgs
        if ($LASTEXITCODE -ne 0) { throw "Expo exited with code $LASTEXITCODE." }
    }
    finally { Pop-Location }
}

try {
    $host.UI.RawUI.WindowTitle = 'UniChat Mobile (Expo)'
    $normalizedApi = $ApiUrl.TrimEnd('/')
    Assert-ApiUrl $normalizedApi
    if (-not (Test-Path $mobileDir)) { throw "Mobile folder not found: $mobileDir" }

    Write-Host ''
    Write-Host '  +--------------------------------------------------+' -ForegroundColor DarkGray
    Write-Host '  |  UniChat Mobile Dev  (Expo only)                 |' -ForegroundColor White
    Write-Host '  +--------------------------------------------------+' -ForegroundColor DarkGray
    Write-Host ''

    Use-BundledNode
    Install-MobileDependencies
    $metroPort = Resolve-MetroPort

    # Process env wins over mobile/.env, so the LAN URL stored there is ignored.
    $env:EXPO_PUBLIC_API_URL = $normalizedApi
    $env:APP_ENV = 'development'

    Write-Step "API origin : $normalizedApi"
    Write-Step "WebSocket  : $($normalizedApi -replace '^http', 'ws')/ws/work-chat"
    Write-Step "Metro port : $metroPort  ($(if ($Tunnel) { 'tunnel' } else { 'LAN' }))"
    Test-ApiReachable $normalizedApi

    Write-Host ''
    Write-Ok 'Starting Expo. Scan the QR code with Expo Go (Android) or the Camera app (iOS).'
    Write-Host '      Press Ctrl+C to stop.' -ForegroundColor DarkGray
    Write-Host ''

    Start-Expo $metroPort
}
catch {
    Write-Fail $_.Exception.Message
    exit 1
}
