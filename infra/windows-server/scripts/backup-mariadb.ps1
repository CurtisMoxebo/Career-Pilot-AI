<#
.SYNOPSIS
  Creates a compressed daily MariaDB SQL backup and prunes backups older than RetentionDays.

.DESCRIPTION
  Intended to run via Windows Task Scheduler on Windows Server 2022.
  Credentials are NEVER hardcoded: provide DATABASE_URL (or MARIADB_HOST, MARIADB_PORT,
  MARIADB_USER, MARIADB_PASSWORD, MARIADB_DATABASE) via environment variables or a
  server-local .env file protected by NTFS ACLs.
#>
[CmdletBinding()]
param(
  [string]$BackupDir = 'C:\CareerPilotAI\backups',
  [string]$EnvFilePath = 'C:\CareerPilotAI\api\apps\api\.env',
  [int]$RetentionDays = 14,
  [string]$DumpExecutable = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Import-DotEnvIfPresent([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path)) {
    return
  }
  foreach ($line in Get-Content -LiteralPath $Path) {
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith('#')) { continue }
    $idx = $trimmed.IndexOf('=')
    if ($idx -lt 1) { continue }
    $key = $trimmed.Substring(0, $idx).Trim()
    $value = $trimmed.Substring($idx + 1).Trim().Trim('"').Trim("'")
    if (-not (Get-Item -Path "Env:$key" -ErrorAction SilentlyContinue)) {
      Set-Item -Path "Env:$key" -Value $value
    }
  }
}

function Resolve-DumpBinary([string]$ExplicitPath) {
  if ($ExplicitPath -and (Test-Path -LiteralPath $ExplicitPath)) {
    return $ExplicitPath
  }
  foreach ($candidate in @('mariadb-dump', 'mysqldump')) {
    $cmd = Get-Command $candidate -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
  }
  throw 'Neither mariadb-dump nor mysqldump was found in PATH. Pass -DumpExecutable or add MariaDB bin to PATH.'
}

function Parse-DatabaseConnection() {
  if ($env:DATABASE_URL) {
    $uri = [System.Uri]$env:DATABASE_URL
    $userInfoParts = $uri.UserInfo.Split(':', 2)
    return @{
      Host     = $uri.Host
      Port     = if ($uri.Port -gt 0) { $uri.Port } else { 3306 }
      User     = [System.Uri]::UnescapeDataString($userInfoParts[0])
      Password = if ($userInfoParts.Length -gt 1) { [System.Uri]::UnescapeDataString($userInfoParts[1]) } else { '' }
      Database = $uri.AbsolutePath.TrimStart('/')
    }
  }

  return @{
    Host     = if ($env:MARIADB_HOST) { $env:MARIADB_HOST } else { '127.0.0.1' }
    Port     = if ($env:MARIADB_PORT) { [int]$env:MARIADB_PORT } else { 3306 }
    User     = $env:MARIADB_USER
    Password = $env:MARIADB_PASSWORD
    Database = $env:MARIADB_DATABASE
  }
}

Import-DotEnvIfPresent -Path $EnvFilePath
$conn = Parse-DatabaseConnection
if (-not $conn.User -or -not $conn.Database) {
  throw 'Missing database credentials. Set DATABASE_URL or MARIADB_USER/MARIADB_DATABASE.'
}

if (-not (Test-Path -LiteralPath $BackupDir)) {
  New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
}

$dumpBin = Resolve-DumpBinary -ExplicitPath $DumpExecutable
$timestamp = (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss')
$sqlPath = Join-Path $BackupDir "careerpilot-$($conn.Database)-$timestamp.sql"
$gzPath = "$sqlPath.gz"

$previousPwd = $env:MYSQL_PWD
try {
  $env:MYSQL_PWD = $conn.Password
  $args = @(
    "--host=$($conn.Host)",
    "--port=$($conn.Port)",
    "--user=$($conn.User)",
    '--single-transaction',
    '--routines',
    '--triggers',
    '--default-character-set=utf8mb4',
    "--result-file=$sqlPath",
    $conn.Database
  )
  & $dumpBin @args
  if ($LASTEXITCODE -ne 0) {
    throw "Database dump failed with exit code $LASTEXITCODE"
  }
} finally {
  if ($null -eq $previousPwd) {
    Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
  } else {
    $env:MYSQL_PWD = $previousPwd
  }
}

# Compress SQL dump to .sql.gz and remove uncompressed file
$inputStream = [System.IO.File]::OpenRead($sqlPath)
try {
  $outputStream = [System.IO.File]::Create($gzPath)
  try {
    $gzipStream = New-Object System.IO.Compression.GZipStream(
      $outputStream,
      [System.IO.Compression.CompressionMode]::Compress
    )
    try {
      $inputStream.CopyTo($gzipStream)
    } finally {
      $gzipStream.Dispose()
    }
  } finally {
    $outputStream.Dispose()
  }
} finally {
  $inputStream.Dispose()
}
Remove-Item -LiteralPath $sqlPath -Force

# Prune backups older than RetentionDays
$cutoff = (Get-Date).AddDays(-$RetentionDays)
$pruned = @(
  Get-ChildItem -LiteralPath $BackupDir -Filter 'careerpilot-*.sql.gz' |
    Where-Object { $_.LastWriteTime -lt $cutoff }
)
foreach ($oldFile in $pruned) {
  Remove-Item -LiteralPath $oldFile.FullName -Force
}

$sizeKb = [Math]::Round((Get-Item -LiteralPath $gzPath).Length / 1KB, 2)
Write-Host "MariaDB backup succeeded: $gzPath ($sizeKb KB). Pruned $($pruned.Count) expired backup(s)."
