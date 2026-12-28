<#
.SYNOPSIS
  Deploys a verified CareerPilot AI release bundle to Windows Server 2022 + IIS.

.DESCRIPTION
  Runs on the self-hosted GitHub Actions Windows runner:
    1. Ensures required server directories exist (keeping private-uploads outside IIS web root).
    2. Syncs compiled API, shared workspace, Prisma schema/migrations, and production dependencies into C:\CareerPilotAI\api while preserving server-side .env.
    3. Runs Prisma database migrations (`npx prisma migrate deploy`).
    4. Updates C:\CareerPilotAI\web with the compiled Vite SPA bundle and production IIS web.config.
    5. Restarts the CareerPilotAI-API Windows Service.
    6. Verifies GET http://127.0.0.1:4000/api/health returns HTTP 200 with status=ok and database=connected.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$ReleaseDir,

  [string]$DeployRoot = 'C:\CareerPilotAI',
  [string]$ServiceName = 'CareerPilotAI-API',
  [string]$HealthUrl = 'http://127.0.0.1:4000/api/health',
  [int]$HealthRetries = 15,
  [int]$HealthRetryDelaySeconds = 2
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Write-Step([string]$Message) {
  Write-Host "==> $Message"
}

$resolvedRelease = (Resolve-Path -Path $ReleaseDir).Path
$webRoot = Join-Path $DeployRoot 'web'
$apiRoot = Join-Path $DeployRoot 'api'
$privateUploads = Join-Path $DeployRoot 'private-uploads'
$logsDir = Join-Path $DeployRoot 'logs'
$backupsDir = Join-Path $DeployRoot 'backups'

# Guardrail: private-uploads must never live inside IIS web root
if ($privateUploads.StartsWith($webRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Security violation: private-uploads ($privateUploads) must not be inside IIS web root ($webRoot)."
}

Write-Step "Ensuring target directories exist under $DeployRoot"
foreach ($dir in @($DeployRoot, $webRoot, $apiRoot, $privateUploads, $logsDir, $backupsDir)) {
  if (-not (Test-Path -LiteralPath $dir)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
  }
}

$sourceWebDir = Join-Path $resolvedRelease 'web'
$sourceWebConfig = Join-Path $resolvedRelease 'iis\web.config'
$sourceApiDir = Join-Path $resolvedRelease 'api'

foreach ($required in @($sourceWebDir, $sourceWebConfig, $sourceApiDir)) {
  if (-not (Test-Path -LiteralPath $required)) {
    throw "Required release payload missing: $required"
  }
}

Write-Step "Syncing API bundle into $apiRoot (preserving server .env)"
$robocopyArgs = @(
  $sourceApiDir,
  $apiRoot,
  '/MIR',
  '/XF', '.env', '.env.local', '.env.production',
  '/XD', 'node_modules',
  '/NFL', '/NDL', '/NJH', '/NJS', '/NP'
)
& robocopy @robocopyArgs | Out-Null
if ($LASTEXITCODE -ge 8) {
  throw "robocopy failed syncing API bundle with exit code $LASTEXITCODE"
}

Write-Step 'Installing workspace dependencies and generating Prisma Client'
Push-Location $apiRoot
try {
  & npm.cmd ci --workspace=@careerpilot/shared --workspace=@careerpilot/api --include-workspace-root
  if ($LASTEXITCODE -ne 0) {
    throw "npm ci failed with exit code $LASTEXITCODE"
  }

  & npm.cmd run db:generate --workspace=@careerpilot/api
  if ($LASTEXITCODE -ne 0) {
    throw "prisma generate failed with exit code $LASTEXITCODE"
  }

  Write-Step 'Applying Prisma migrations (prisma migrate deploy)'
  & npm.cmd run db:migrate:deploy --workspace=@careerpilot/api
  if ($LASTEXITCODE -ne 0) {
    throw "prisma migrate deploy failed with exit code $LASTEXITCODE"
  }
} finally {
  Pop-Location
}

Write-Step "Updating IIS static web root ($webRoot) and web.config"
$webRobocopyArgs = @(
  $sourceWebDir,
  $webRoot,
  '/MIR',
  '/NFL', '/NDL', '/NJH', '/NJS', '/NP'
)
& robocopy @webRobocopyArgs | Out-Null
if ($LASTEXITCODE -ge 8) {
  throw "robocopy failed syncing web bundle with exit code $LASTEXITCODE"
}
Copy-Item -LiteralPath $sourceWebConfig -Destination (Join-Path $webRoot 'web.config') -Force

Write-Step "Restarting Windows Service '$ServiceName'"
$service = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
if ($null -eq $service) {
  throw "Windows Service '$ServiceName' was not found. Configure it with NSSM or PM2 before enabling CD."
}
Restart-Service -Name $ServiceName -Force
$service.WaitForStatus('Running', [TimeSpan]::FromSeconds(30))

Write-Step "Verifying API health at $HealthUrl"
$healthy = $false
for ($attempt = 1; $attempt -le $HealthRetries; $attempt++) {
  try {
    $response = Invoke-RestMethod -Uri $HealthUrl -Method Get -TimeoutSec 5
    if ($response.data.status -eq 'ok' -and $response.data.database -eq 'connected') {
      $healthy = $true
      Write-Host "Health check passed on attempt $attempt (env=$($response.data.env), aiProvider=$($response.data.aiProvider))."
      break
    }
  } catch {
    Write-Host "Attempt $attempt/$HealthRetries failed: $($_.Exception.Message)"
  }
  Start-Sleep -Seconds $HealthRetryDelaySeconds
}

if (-not $healthy) {
  throw "API health check at $HealthUrl did not pass after $HealthRetries attempts."
}

Write-Step 'Deployment to Windows Server 2022 completed successfully.'
