<#
.SYNOPSIS
  Create a new app folder in this Umbrel community app store from the template.
.EXAMPLE
  ./scripts/new-app.ps1 -Slug uptime-kuma -Name "Uptime Kuma" -Port 8788
#>
param(
  [Parameter(Mandatory)][ValidatePattern('^[a-z0-9][a-z0-9-]*$')][string]$Slug,
  [Parameter(Mandatory)][string]$Name,
  [Parameter(Mandatory)][ValidateRange(1024, 65535)][int]$Port
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

$storeYml = Get-Content (Join-Path $root 'umbrel-app-store.yml') -Raw
$storeId = [regex]::Match($storeYml, '(?m)^id:\s*"?([^"\r\n]+)"?').Groups[1].Value
$storeName = [regex]::Match($storeYml, '(?m)^name:\s*"?([^"\r\n]+)"?').Groups[1].Value
if (-not $storeId) { throw 'Could not read id from umbrel-app-store.yml' }

$appId = "$storeId-$Slug"
$target = Join-Path $root $appId
if (Test-Path $target) { throw "App folder already exists: $appId" }

# Warn if another app in this store already uses the port.
Get-ChildItem $root -Directory | ForEach-Object {
  $m = Join-Path $_.FullName 'umbrel-app.yml'
  if ((Test-Path $m) -and ((Get-Content $m -Raw) -match "(?m)^port:\s*$Port\s*$")) {
    Write-Warning "Port $Port is already used by $($_.Name)"
  }
}

New-Item -ItemType Directory $target | Out-Null
$tokens = @{ APP_ID = $appId; APP_NAME = $Name; APP_SLUG = $Slug; PORT = "$Port"; STORE_NAME = $storeName }

Get-ChildItem (Join-Path $root 'templates/app') -Filter '*.tmpl' | ForEach-Object {
  $text = Get-Content $_.FullName -Raw
  foreach ($k in $tokens.Keys) { $text = $text.Replace("{{$k}}", $tokens[$k]) }
  $out = Join-Path $target ($_.Name -replace '\.tmpl$', '')
  [IO.File]::WriteAllText($out, $text, (New-Object Text.UTF8Encoding $false))
}

Write-Host "Created $appId. Next: edit $appId/umbrel-app.yml and $appId/docker-compose.yml, then run ./scripts/validate.ps1"
