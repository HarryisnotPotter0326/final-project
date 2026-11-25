# Install from an elevated Windows PowerShell session on the Lab computer.
[CmdletBinding()]
param(
  [ValidateSet('Install', 'Host', 'Backend')]
  [string]$Mode = 'Install'
)

$ErrorActionPreference = 'Stop'
$installDirectory = Join-Path ([Environment]::GetFolderPath('ProgramFiles')) 'FinalProject-Healthchecks'

function Get-PingUrl([string]$Prompt) {
  $secret = Read-Host $Prompt -AsSecureString
  $url = [System.Net.NetworkCredential]::new('', $secret).Password.Trim()
  if ($url -notmatch '\Ahttps://hc-ping\.com/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/?\z') {
    throw 'Copy the default UUID Ping URL from the Healthchecks.io dashboard.'
  }
  return $url.TrimEnd('/').ToLowerInvariant()
}

function Send-Report([string]$Check, [string]$PingUrl) {
  if ($Check -eq 'Backend') {
    try {
      $health = Invoke-RestMethod -Uri 'http://127.0.0.1:8081/actuator/health/monitoring' `
        -Method Get -TimeoutSec 8 -MaximumRedirection 0 -UseBasicParsing
      $healthy = $health.status -eq 'UP'
    } catch {
      $healthy = $false
    }
    if (-not $healthy) {
      $PingUrl += '/fail'
    }
  }

  try {
    Invoke-RestMethod -Uri $PingUrl -Method Post -TimeoutSec 10 -MaximumRedirection 0 -UseBasicParsing | Out-Null
  } catch {
    throw "Could not send the $Check report to Healthchecks.io."
  }
}

function New-TaskXml([string]$Check, [string]$ScriptPath, [datetime]$FirstRun) {
  $command = [Security.SecurityElement]::Escape((Join-Path $PSHOME 'powershell.exe'))
  $arguments = [Security.SecurityElement]::Escape(
    "-NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File `"$ScriptPath`" -Mode $Check"
  )
  $start = $FirstRun.ToString('yyyy-MM-ddTHH:mm:ss', [Globalization.CultureInfo]::InvariantCulture)
  return @"
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <Triggers>
    <TimeTrigger>
      <Repetition><Interval>PT1M</Interval></Repetition>
      <StartBoundary>$start</StartBoundary>
    </TimeTrigger>
  </Triggers>
  <Principals>
    <Principal id="LocalService"><UserId>S-1-5-19</UserId></Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <ExecutionTimeLimit>PT1M</ExecutionTimeLimit>
  </Settings>
  <Actions Context="LocalService">
    <Exec><Command>$command</Command><Arguments>$arguments</Arguments></Exec>
  </Actions>
</Task>
"@
}

if ($Mode -ne 'Install') {
  $pingUrl = [IO.File]::ReadAllText((Join-Path $installDirectory "$Mode.url"))
  Send-Report -Check $Mode -PingUrl $pingUrl
  return
}

$operator = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if ($PSVersionTable.PSEdition -ne 'Desktop') {
  throw 'Run this installer with Windows PowerShell 5.1 (powershell.exe).'
}
if (-not $operator.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'Open Windows PowerShell as administrator, then run this installer again.'
}

$hostUrl = Get-PingUrl 'Paste the Lab host heartbeat Ping URL'
$backendUrl = Get-PingUrl 'Paste the Lab backend health Ping URL'
if ($hostUrl -eq $backendUrl) {
  throw 'Use a different Ping URL for each check.'
}

$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true, $false)
foreach ($entry in @(
  @{ Sid = 'S-1-5-32-544'; Rights = 'FullControl' }
  @{ Sid = 'S-1-5-18'; Rights = 'FullControl' }
  @{ Sid = 'S-1-5-19'; Rights = 'ReadAndExecute' }
)) {
  $identity = [Security.Principal.SecurityIdentifier]::new($entry.Sid)
  $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
    $identity, $entry.Rights, 'ContainerInherit, ObjectInherit', 'None', 'Allow'
  ))
}

$directory = [IO.Directory]::CreateDirectory($installDirectory, $acl)
if ($directory.Attributes -band [IO.FileAttributes]::ReparsePoint) {
  throw 'The Healthchecks installation directory must be a regular directory.'
}
$directory.SetAccessControl($acl)

$installedScript = Join-Path $installDirectory 'healthchecks.ps1'
Copy-Item -LiteralPath $PSCommandPath -Destination $installedScript -Force
[IO.File]::WriteAllText((Join-Path $installDirectory 'Host.url'), $hostUrl)
[IO.File]::WriteAllText((Join-Path $installDirectory 'Backend.url'), $backendUrl)

$serviceAccount = [Security.Principal.SecurityIdentifier]::new('S-1-5-19').
  Translate([Security.Principal.NTAccount]).Value
$firstRun = (Get-Date).AddMinutes(1)
foreach ($check in 'Host', 'Backend') {
  $taskName = "FinalProject-Healthchecks-$check"
  $xml = New-TaskXml -Check $check -ScriptPath $installedScript -FirstRun $firstRun
  Register-ScheduledTask -TaskName $taskName -Xml $xml -User $serviceAccount -Force | Out-Null
  Start-ScheduledTask -TaskName $taskName
}

Write-Host 'Both scheduled tasks were registered and started. Check the Healthchecks.io dashboard.'
