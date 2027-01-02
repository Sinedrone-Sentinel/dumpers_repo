<#
.SYNOPSIS
    Extracts Star Citizen game data using StarBreaker CLI.
    
.DESCRIPTION
    This script extracts the DataForge database from Star Citizen's Data.p4k
    and converts it to JSON format for use by the parsing scripts. It also
    pulls each star system's container (planets, moons, stations, gateways)
    so the nav map can be parsed. A new system container is picked up by the
    same filter. Shop socpaks stay optional.
    
.PARAMETER StarCitizenPath
    Path to Star Citizen installation. Defaults to standard location.
    
.PARAMETER StarBreakerPath  
    Path to StarBreaker CLI executable.
    
.PARAMETER OutputPath
    Where to output extracted data. Defaults to extracted-data/ in project root.

.PARAMETER IncludeShopData
    Also extract shop socpaks and ShopInventories (not used by this app today).
    Skipped by default to save extraction time.

.EXAMPLE
    .\extract-game-data.ps1
    
.EXAMPLE
    .\extract-game-data.ps1 -StarCitizenPath "D:\Games\StarCitizen\LIVE"

.EXAMPLE
    .\extract-game-data.ps1 -IncludeShopData
#>

param(
    [string]$StarCitizenPath = "C:\Program Files\Roberts Space Industries\StarCitizen\LIVE",
    [string]$StarBreakerPath = "F:\SC Profiles\starbreaker-cli-v0.2.2-windows-x86_64\starbreaker.exe",
    [string]$OutputPath = $null,
    [switch]$IncludeShopData
)

$ErrorActionPreference = "Stop"

# Get project root (parent of scripts folder)
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir

# Default output to extracted-data in project root
if (-not $OutputPath) {
    $OutputPath = Join-Path $ProjectRoot "extracted-data"
}

$DataP4kPath = Join-Path $StarCitizenPath "Data.p4k"

function Write-Utf8NoBom {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$Content
    )
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($Path, $Content, $utf8NoBom)
}

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Star Citizen Game Data Extraction" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Configuration:"
Write-Host "  Star Citizen: $StarCitizenPath"
Write-Host "  StarBreaker:  $StarBreakerPath"
Write-Host "  Output:       $OutputPath"
Write-Host "  Shop data:    $(if ($IncludeShopData) { 'included' } else { 'skipped (use -IncludeShopData to extract)' })"
Write-Host ""

# Validate paths
if (-not (Test-Path $DataP4kPath)) {
    Write-Host "ERROR: Data.p4k not found at: $DataP4kPath" -ForegroundColor Red
    Write-Host "Please check your Star Citizen installation path." -ForegroundColor Yellow
    exit 1
}

if (-not (Test-Path $StarBreakerPath)) {
    Write-Host "ERROR: StarBreaker not found at: $StarBreakerPath" -ForegroundColor Red
    Write-Host "Please download StarBreaker from: https://github.com/diogotr7/StarBreaker/releases" -ForegroundColor Yellow
    exit 1
}

# Clean previous extraction (optional - comment out to keep old data)
if (Test-Path $OutputPath) {
    Write-Host "Cleaning previous extraction..." -ForegroundColor Yellow
    Remove-Item -Path $OutputPath -Recurse -Force
}

# Create output directory
New-Item -ItemType Directory -Path $OutputPath -Force | Out-Null

# Capture game build version from the LIVE install (used by parse scripts + site UI).
# ALWAYS pull launcherVersion from the RSI Launcher log — that is the UI string
# (e.g. 4.10.3-live.13165946). Never invent the patch digit from build_manifest
# Data.Version (4.10.200.58746) or Branch (sc-alpha-4.10.0).
function Get-RsiLauncherVersionLabel {
    param([string]$Channel = 'live')
    $logPath = Join-Path $env:APPDATA 'rsilauncher\logs\log.log'
    if (-not (Test-Path $logPath)) { return $null }
    $token = $Channel.ToUpperInvariant()
    $pattern = "\b$token\s+(\d+\.\d+\.\d+-$([regex]::Escape($Channel.ToLowerInvariant()))\.\d+)\b"
    $last = $null
    foreach ($m in (Select-String -Path $logPath -Pattern $pattern -AllMatches)) {
        foreach ($gm in $m.Matches) {
            $last = $gm.Groups[1].Value
        }
    }
    return $last
}

$channelLeaf = Split-Path -Leaf $StarCitizenPath
$channel = if ($channelLeaf) { $channelLeaf.ToLowerInvariant() } else { 'live' }
$BuildManifestPath = Join-Path $StarCitizenPath "build_manifest.id"
$GameBuildVersion = $null
if (Test-Path $BuildManifestPath) {
    try {
        $manifest = Get-Content $BuildManifestPath -Raw | ConvertFrom-Json
        $internalVersion = $manifest.Data.Version
        $p4Change = $manifest.Data.RequestedP4ChangeNum
        $branch = $manifest.Data.Branch
        $GameBuildVersion = $null

        $fromLauncher = Get-RsiLauncherVersionLabel -Channel $channel
        $launcherVersion = $fromLauncher
        if (-not $launcherVersion) {
            Write-Host "WARNING: RSI Launcher log had no $channel label; falling back to branch+P4 (may be wrong on hotfixes)." -ForegroundColor Yellow
            $semver = $null
            if ($branch -match '(\d+)\.(\d+)\.(\d+)') {
                $semver = "$($Matches[1]).$($Matches[2]).$($Matches[3])"
            }
            elseif ($branch -match '(\d+)\.(\d+)') {
                $semver = "$($Matches[1]).$($Matches[2]).0"
            }
            if ($semver -and $p4Change) {
                $launcherVersion = "$semver-$channel.$p4Change"
            }
        }

        if ($launcherVersion -match '^(\d+)\.(\d+)\.\d+-') {
            $GameBuildVersion = "$($Matches[1]).$($Matches[2]).x"
        }
        elseif ($branch -match 'sc-alpha-(\d+)\.(\d+)') {
            $GameBuildVersion = "$($Matches[1]).$($Matches[2]).x"
        }
        elseif ($internalVersion -and $internalVersion -ne 'None' -and $internalVersion -notmatch '^1\.') {
            $parts = $internalVersion -split '\.'
            if ($parts.Length -ge 2) {
                $GameBuildVersion = "$($parts[0]).$($parts[1]).x"
            }
        }
        if (-not $GameBuildVersion -and $branch -match '(\d+)\.(\d+)') {
            $GameBuildVersion = "$($Matches[1]).$($Matches[2]).x"
        }

        $gameBuild = @{
            version = $GameBuildVersion
            launcherVersion = $launcherVersion
            internalVersion = $internalVersion
            branch = $branch
            p4Change = $p4Change
            buildDate = $manifest.Data.BuildDateStamp
            extracted = (Get-Date).ToUniversalTime().ToString("o")
            source = if ($fromLauncher) { 'rsi-launcher-log' } else { 'build-manifest-fallback' }
        }
        $gameBuildJson = $gameBuild | ConvertTo-Json -Depth 3
        Write-Utf8NoBom -Path (Join-Path $OutputPath "game-build.json") -Content $gameBuildJson
        Write-Host "Game build: $launcherVersion ($GameBuildVersion, $($branch), internal $($internalVersion))" -ForegroundColor Gray
    }
    catch {
        Write-Host "WARNING: Could not read build_manifest.id: $_" -ForegroundColor Yellow
    }
}
else {
    Write-Host "WARNING: build_manifest.id not found at: $BuildManifestPath" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[1/3] Extracting DataForge database to JSON..." -ForegroundColor Green
Write-Host "      This may take several minutes..." -ForegroundColor Gray
Write-Host ""

$stopwatch = [System.Diagnostics.Stopwatch]::StartNew()

try {
    & $StarBreakerPath dcb extract `
        --p4k $DataP4kPath `
        --output $OutputPath `
        --format json
        
    if ($LASTEXITCODE -ne 0) {
        throw "StarBreaker DCB extraction exited with code $LASTEXITCODE"
    }
}
catch {
    Write-Host "ERROR: DataForge extraction failed: $_" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "[2/4] Extracting localization files..." -ForegroundColor Green
Write-Host "      Getting english language strings for lore/descriptions..." -ForegroundColor Gray
Write-Host ""

try {
    & $StarBreakerPath p4k extract `
        --p4k $DataP4kPath `
        --output $OutputPath `
        --filter "**/Localization/english/**"
        
    if ($LASTEXITCODE -ne 0) {
        Write-Host "WARNING: Localization extraction returned code $LASTEXITCODE (may be partial)" -ForegroundColor Yellow
    }
}
catch {
    Write-Host "WARNING: Localization extraction failed: $_" -ForegroundColor Yellow
    Write-Host "Continuing without localization data..." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[3/5] Extracting star system containers..." -ForegroundColor Green
Write-Host "      Planets, moons, stations, and jump gateways for the nav map..." -ForegroundColor Gray
Write-Host ""

try {
    & $StarBreakerPath p4k extract `
        --p4k $DataP4kPath `
        --output $OutputPath `
        --filter "Data/ObjectContainers/PU/system/*/*.socpak" `
        --convert cryxml

    if ($LASTEXITCODE -ne 0) {
        throw "System container extraction exited with code $LASTEXITCODE"
    }

    # Sub-folders the Star Map reads: Lagrange point containers, and segmented
    # belts / rings (Nyx Keeger Belt segments + _bg bounds give the band edge).
    # p4k filters are case-sensitive (Nyx ships "glaciemRing/"), so list both cases.
    foreach ($subFilter in @(
        "Data/ObjectContainers/PU/system/*/lagrangepoints/*.socpak",
        "Data/ObjectContainers/PU/system/*/*belt*/**/*.socpak",
        "Data/ObjectContainers/PU/system/*/*Belt*/**/*.socpak",
        "Data/ObjectContainers/PU/system/*/*ring*/**/*.socpak",
        "Data/ObjectContainers/PU/system/*/*Ring*/**/*.socpak"
    )) {
        & $StarBreakerPath p4k extract `
            --p4k $DataP4kPath `
            --output $OutputPath `
            --filter $subFilter `
            --convert cryxml
        if ($LASTEXITCODE -ne 0) {
            throw "System sub-container extraction ($subFilter) exited with code $LASTEXITCODE"
        }
    }

    # Map files that name each Loot Finder place's loot table (checked by audit-site-loot.mjs).
    $lootTables = Get-Content (Join-Path $PSScriptRoot "lib/lootLocationTables.json") -Raw | ConvertFrom-Json
    $lootContainers = $lootTables.PSObject.Properties | Where-Object { $_.Name -ne "_about" } |
        ForEach-Object { $_.Value } | ForEach-Object { $_.container } | Sort-Object -Unique
    foreach ($container in $lootContainers) {
        & $StarBreakerPath p4k extract `
            --p4k $DataP4kPath `
            --output $OutputPath `
            --filter "Data/ObjectContainers/PU/$container.socpak"
        if ($LASTEXITCODE -ne 0) {
            throw "Loot container extraction ($container) exited with code $LASTEXITCODE"
        }
    }
}
catch {
    Write-Host "ERROR: System container extraction failed: $_" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "[4/6] Extracting vehicle XML (ship hardpoints for Fuzy's Ship Shop)..." -ForegroundColor Green
Write-Host "      Scripts/Entities/Vehicles/Implementations/Xml → vehicle-xml/..." -ForegroundColor Gray
Write-Host ""

try {
    $vehicleXmlStaging = Join-Path $OutputPath "_tmp-vehicle-xml"
    $vehicleXmlOut = Join-Path $OutputPath "vehicle-xml"
    if (Test-Path $vehicleXmlStaging) {
        Remove-Item -Path $vehicleXmlStaging -Recurse -Force
    }
    New-Item -ItemType Directory -Path $vehicleXmlOut -Force | Out-Null

    & $StarBreakerPath p4k extract `
        --p4k $DataP4kPath `
        --output $vehicleXmlStaging `
        --filter "Data/Scripts/Entities/Vehicles/Implementations/Xml/**" `
        --convert cryxml

    if ($LASTEXITCODE -ne 0) {
        throw "Vehicle XML extraction exited with code $LASTEXITCODE"
    }

    Get-ChildItem -Path $vehicleXmlStaging -Recurse -Filter *.xml | ForEach-Object {
        Copy-Item -Path $_.FullName -Destination (Join-Path $vehicleXmlOut $_.Name) -Force
    }
    Remove-Item -Path $vehicleXmlStaging -Recurse -Force
    $vehicleCount = (Get-ChildItem -Path $vehicleXmlOut -Filter *.xml).Count
    Write-Host "  Copied $vehicleCount vehicle XML files into vehicle-xml/" -ForegroundColor Gray
}
catch {
    Write-Host "ERROR: Vehicle XML extraction failed: $_" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "[5/6] Extracting character loadout XML (NPC worn gear for Loot Finder)..." -ForegroundColor Green
Write-Host "      Scripts/Loadouts/Character → character-loadouts/..." -ForegroundColor Gray
Write-Host ""

try {
    $loadoutStaging = Join-Path $OutputPath "_tmp-character-loadouts"
    $loadoutOut = Join-Path $OutputPath "character-loadouts"
    if (Test-Path $loadoutStaging) {
        Remove-Item -Path $loadoutStaging -Recurse -Force
    }
    if (Test-Path $loadoutOut) {
        Remove-Item -Path $loadoutOut -Recurse -Force
    }
    New-Item -ItemType Directory -Path $loadoutOut -Force | Out-Null

    & $StarBreakerPath p4k extract `
        --p4k $DataP4kPath `
        --output $loadoutStaging `
        --filter "Data/Scripts/Loadouts/Character/**" `
        --convert cryxml

    if ($LASTEXITCODE -ne 0) {
        throw "Character loadout extraction exited with code $LASTEXITCODE"
    }

    $charSrc = Join-Path $loadoutStaging "Data\Scripts\Loadouts\Character"
    if (-not (Test-Path $charSrc)) {
        $charSrc = Join-Path $loadoutStaging "Scripts\Loadouts\Character"
    }
    if (Test-Path $charSrc) {
        Copy-Item -Path $charSrc -Destination (Join-Path $loadoutOut "Character") -Recurse -Force
    }
    Remove-Item -Path $loadoutStaging -Recurse -Force -ErrorAction SilentlyContinue
    $loadoutCount = (Get-ChildItem -Path $loadoutOut -Recurse -Filter *.xml -ErrorAction SilentlyContinue).Count
    Write-Host "  Copied $loadoutCount character loadout XML files into character-loadouts/" -ForegroundColor Gray
}
catch {
    Write-Host "ERROR: Character loadout extraction failed: $_" -ForegroundColor Red
    exit 1
}

if ($IncludeShopData) {
    Write-Host ""
    Write-Host "[6/6] Extracting shop socpaks + inventory JSON (optional)..." -ForegroundColor Green
    Write-Host ""

    try {
        & $StarBreakerPath p4k extract `
            --p4k $DataP4kPath `
            --output $OutputPath `
            --filter "Data/ObjectContainers/PU/Shops/**/*.socpak"

        & $StarBreakerPath p4k extract `
            --p4k $DataP4kPath `
            --output $OutputPath `
            --filter "Data/ObjectContainers/PU/loc/mod/**/reststop_*/**/*.socpak"

        & $StarBreakerPath p4k extract `
            --p4k $DataP4kPath `
            --output $OutputPath `
            --filter "Data/ObjectContainers/PU/loc/mod/**/reststop_ref/**/*.socpak"

        & $StarBreakerPath p4k extract `
            --p4k $DataP4kPath `
            --output $OutputPath `
            --filter "Data/Scripts/ShopInventories/**"

        Write-Host "  Shop socpaks and ShopInventories extracted" -ForegroundColor Gray
    }
    catch {
        Write-Host "WARNING: Shop data extraction failed: $_" -ForegroundColor Yellow
    }
}
else {
    Write-Host ""
    Write-Host "[6/6] Skipping shop socpaks + ShopInventories (not used by this app)." -ForegroundColor Green
    Write-Host "      Pass -IncludeShopData if you need them for a separate project." -ForegroundColor Gray
}

$stopwatch.Stop()
$elapsed = $stopwatch.Elapsed

Write-Host ""
Write-Host "Extraction complete!" -ForegroundColor Green
Write-Host ""

# Count extracted files
$fileCount = (Get-ChildItem -Path $OutputPath -Recurse -File).Count
$sizeMB = [math]::Round((Get-ChildItem -Path $OutputPath -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1MB, 2)

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Extraction Summary" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Files extracted: $fileCount"
Write-Host "  Total size:      $sizeMB MB"
Write-Host "  Time elapsed:    $($elapsed.ToString('mm\:ss'))"
Write-Host "  Output path:     $OutputPath"
if ($GameBuildVersion) {
    Write-Host "  Game build:      $GameBuildVersion"
}
Write-Host ""
Write-Host "Quality bands and mission broker data come from the full DCB extract." -ForegroundColor DarkGray
Write-Host "No separate StarBreaker dcb query steps are required." -ForegroundColor DarkGray
Write-Host ""
Write-Host "Next step: Run the parsing scripts to generate app data files." -ForegroundColor Yellow
Write-Host "  node scripts/parse-extracted-data.mjs" -ForegroundColor Gray
Write-Host ""
