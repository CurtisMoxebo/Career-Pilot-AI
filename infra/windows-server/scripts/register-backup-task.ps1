<#
.SYNOPSIS
  Registers a daily Windows Task Scheduler job for CareerPilot AI MariaDB backups.

.DESCRIPTION
  Run once as Administrator on Windows Server 2022 to schedule backup-mariadb.ps1 daily.
#>
[CmdletBinding()]
param(
  [string]$TaskName = 'CareerPilotAI-MariaDB-DailyBackup',
  [string]$ScriptPath = 'C:\CareerPilotAI\scripts\backup-mariadb.ps1',
  [string]$BackupDir = 'C:\CareerPilotAI\backups',
  [string]$EnvFilePath = 'C:\CareerPilotAI\api\apps\api\.env',
  [int]$RetentionDays = 14,
  [string]$TriggerTime = '02:00'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $ScriptPath)) {
  throw "Backup script not found at $ScriptPath. Copy backup-mariadb.ps1 there first."
}

$argumentList = @(
  '-NoProfile',
  '-NonInteractive',
  '-ExecutionPolicy', 'Bypass',
  '-File', "`"$ScriptPath`"",
  '-BackupDir', "`"$BackupDir`"",
  '-EnvFilePath', "`"$EnvFilePath`"",
  '-RetentionDays', $RetentionDays
) -join ' '

$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $argumentList
$trigger = New-ScheduledTaskTrigger -Daily -At $TriggerTime
$principal = New-ScheduledTaskPrincipal -UserId 'NT AUTHORITY\SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $action `
  -Trigger $trigger `
  -Principal $principal `
  -Settings $settings `
  -Force | Out-Null

Write-Host "Scheduled task '$TaskName' registered to run daily at $TriggerTime."
