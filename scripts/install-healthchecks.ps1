# Install from an elevated Windows PowerShell session on the Lab computer.
[CmdletBinding()]
param(
  [ValidateSet('Install', 'UpdateDockerBackend', 'Host', 'Backend')]
  [string]$Mode = 'Install'
)

$ErrorActionPreference = 'Stop'
$installDirectory = Join-Path ([Environment]::GetFolderPath('ProgramFiles')) 'FinalProject-Healthchecks'
$inheritance = [Security.AccessControl.InheritanceFlags]::ContainerInherit -bor
  [Security.AccessControl.InheritanceFlags]::ObjectInherit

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
      try {
        $docker = Get-Command docker.exe -CommandType Application
        $body = & $docker.Source exec finalproject_backend-backend-1 curl --fail --silent --max-time 5 http://127.0.0.1:8081/actuator/health/monitoring 2>$null
        $healthy = $LASTEXITCODE -eq 0 -and ($body | ConvertFrom-Json).status -eq 'UP'
      } catch {
        $healthy = $false
      }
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

function New-TaskXml([string]$Check, [string]$ScriptPath, [datetime]$FirstRun, [string]$DockerUserSid) {
  $executable = Join-Path $PSHOME 'powershell.exe'
  $commandLine = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File `"$ScriptPath`" -Mode $Check"
  $start = $FirstRun.ToString('yyyy-MM-ddTHH:mm:ss', [Globalization.CultureInfo]::InvariantCulture)
  $principal = '<UserId>S-1-5-19</UserId>'
  if ($DockerUserSid) {
    $principal = "<UserId>$DockerUserSid</UserId><LogonType>InteractiveToken</LogonType>"
    $launcher = Join-Path (Split-Path -Parent $ScriptPath) 'run-hidden.vbs'
    $commandLine = "//B //NoLogo `"$launcher`" `"$executable`" `"$ScriptPath`""
    $executable = Join-Path $env:SystemRoot 'System32\wscript.exe'
  }
  $command = [Security.SecurityElement]::Escape($executable)
  $arguments = [Security.SecurityElement]::Escape($commandLine)
  return @"
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <Triggers>
    <TimeTrigger>
      <Repetition><Interval>PT1M</Interval></Repetition>
      <StartBoundary>$start</StartBoundary>
    </TimeTrigger>
  </Triggers>
  <Principals>
    <Principal id="Heartbeat">$principal</Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <ExecutionTimeLimit>PT1M</ExecutionTimeLimit>
  </Settings>
  <Actions Context="Heartbeat">
    <Exec><Command>$command</Command><Arguments>$arguments</Arguments></Exec>
  </Actions>
</Task>
"@
}

if ($Mode -in 'Host', 'Backend') {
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

if ($Mode -eq 'UpdateDockerBackend') {
  $directory = Get-Item -LiteralPath $installDirectory
  if (-not $directory.PSIsContainer -or $directory.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'The Healthchecks installation directory must be a regular directory.'
  }
  if (-not (Test-Path -LiteralPath (Join-Path $installDirectory 'Backend.url') -PathType Leaf)) {
    throw 'The existing Lab backend Ping URL was not found.'
  }

  $docker = Get-Command docker.exe -CommandType Application
  $null = & $docker.Source exec finalproject_backend-backend-1 curl --fail --silent --show-error --max-time 5 http://127.0.0.1:8081/actuator/health/monitoring
  if ($LASTEXITCODE -ne 0) { throw 'Verify Docker Desktop and the backend container before updating the task.' }

  $installedScript = Join-Path $installDirectory 'healthchecks.ps1'
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  $acl = $directory.GetAccessControl()
  $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
    $identity.User, 'ReadAndExecute', $inheritance, 'None', 'Allow'
  ))
  $directory.SetAccessControl($acl)
  Copy-Item -LiteralPath $PSCommandPath -Destination $installedScript -Force
  @'
Option Explicit
Dim shell, arguments
Set shell = CreateObject("WScript.Shell")
Set arguments = WScript.Arguments
WScript.Quit shell.Run(Quote(arguments(0)) & " -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File " & Quote(arguments(1)) & " -Mode Backend", 0, True)

Function Quote(value)
  Quote = Chr(34) & value & Chr(34)
End Function
'@ | Set-Content -LiteralPath (Join-Path $installDirectory 'run-hidden.vbs') -Encoding Ascii

  $taskName = 'FinalProject-Healthchecks-Backend'
  $xml = New-TaskXml -Check 'Backend' -ScriptPath $installedScript -FirstRun (Get-Date).AddMinutes(1) -DockerUserSid $identity.User.Value
  Register-ScheduledTask -TaskName $taskName -Xml $xml -Force | Out-Null
  Start-ScheduledTask -TaskName $taskName
  Write-Host 'The Docker backend heartbeat task was updated and started.'
  return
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
    $identity, $entry.Rights, $inheritance, 'None', 'Allow'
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
