<#
.SYNOPSIS
  Basic sanity checks for this Umbrel community app store.
  Checks: store manifest, required files per app, id/folder match, store-id
  prefix, unique ports, APP_HOST naming, and leftover template placeholders.
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$errors = New-Object System.Collections.Generic.List[string]
$warnings = New-Object System.Collections.Generic.List[string]

$storeFile = Join-Path $root 'umbrel-app-store.yml'
if (-not (Test-Path $storeFile)) { throw 'umbrel-app-store.yml is missing' }
$storeYml = Get-Content $storeFile -Raw
$storeId = [regex]::Match($storeYml, '(?m)^id:\s*"?([^"\r\n]+)"?').Groups[1].Value
if (-not $storeId) { $errors.Add('umbrel-app-store.yml: missing id') }
elseif ($storeId -notmatch '^[a-z0-9-]+$') { $errors.Add("store id '$storeId' must be lowercase letters, digits and dashes") }
if ($storeYml -notmatch '(?m)^name:\s*\S') { $errors.Add('umbrel-app-store.yml: missing name') }

$ports = @{}
$required = 'manifestVersion','id','category','name','version','tagline','icon','description','developer','website','port','submitter'

$appDirs = Get-ChildItem $root -Directory | Where-Object { $_.Name -notin 'scripts','templates','src','assets' -and -not $_.Name.StartsWith('.') }
foreach ($dir in $appDirs) {
  $app = $dir.Name
  $manifest = Join-Path $dir.FullName 'umbrel-app.yml'
  $compose = Join-Path $dir.FullName 'docker-compose.yml'
  if (-not (Test-Path $manifest)) { $errors.Add("${app}: umbrel-app.yml missing"); continue }
  if (-not (Test-Path $compose)) { $errors.Add("${app}: docker-compose.yml missing") }

  $m = Get-Content $manifest -Raw
  foreach ($key in $required) {
    if ($m -notmatch "(?m)^${key}:") { $errors.Add("${app}: umbrel-app.yml missing '$key'") }
  }
  $id = [regex]::Match($m, '(?m)^id:\s*"?([^"\r\n]+)"?').Groups[1].Value.Trim()
  if ($id -ne $app) { $errors.Add("${app}: id '$id' must equal folder name") }
  if (-not $id.StartsWith("$storeId-")) { $errors.Add("${app}: id must start with '$storeId-'") }

  $port = [regex]::Match($m, '(?m)^port:\s*(\d+)').Groups[1].Value
  if ($port) {
    if ($ports.ContainsKey($port)) { $errors.Add("${app}: port $port also used by $($ports[$port])") }
    else { $ports[$port] = $app }
  }

  if ($m -match '\{\{\w+\}\}' -or $m -match 'example\.com|owner/repo') { $warnings.Add("${app}: umbrel-app.yml still has template placeholders") }

  if (Test-Path $compose) {
    $c = Get-Content $compose -Raw
    $hostMatch = [regex]::Match($c, 'APP_HOST:\s*"?([^"\s]+)')
    if (-not $hostMatch.Success) { $errors.Add("${app}: docker-compose.yml has no app_proxy APP_HOST") }
    elseif (-not $hostMatch.Groups[1].Value.StartsWith("${app}_")) { $errors.Add("${app}: APP_HOST should be ${app}_<service>_1") }
    if ($c -match 'owner/image') { $warnings.Add("${app}: docker-compose.yml still uses the placeholder image") }
    foreach ($img in [regex]::Matches($c, '(?m)^\s*image:\s*(\S+)')) {
      if ($img.Groups[1].Value -notmatch '@sha256:') { $warnings.Add("${app}: image $($img.Groups[1].Value) is not pinned by digest") }
    }
  }
}

$warnings | ForEach-Object { Write-Host "WARN  $_" -ForegroundColor Yellow }
$errors   | ForEach-Object { Write-Host "ERROR $_" -ForegroundColor Red }
Write-Host "Checked $($appDirs.Count) app(s): $($errors.Count) error(s), $($warnings.Count) warning(s)."
if ($errors.Count) { exit 1 }
