# Hidden, silent batchmode Unity run on a closed project folder; every batchmode run goes through this, never a copy in temp.
# usage: batch.ps1 -Project <folder> -Mode <edit|play|method> -Arg <Test1;Test2 | Class.Method> -Out <folder in temp> [-Tag name] [-Minutes n]
# Sound: FMOD ignores m_DisableAudio (user 12/19), so play-in-editor FMOD output goes to NOSOUND and, for tests, m_DisableAudio
# to 1; both files are put back byte for byte. method leaves m_DisableAudio alone, since a player build would ship with it.
# Time limit (user 12/22 「타임아웃 걸어 놓으라고」): past -Minutes Unity is killed and the run fails, so a hung test ends instead of
# running for hours. Default 5: the longest measured run was the full PlayMode split, 121 s.
param(
  [Parameter(Mandatory)][string]$Project,
  [Parameter(Mandatory)][ValidateSet("edit", "play", "method")][string]$Mode,
  [string]$Arg,
  [Parameter(Mandatory)][string]$Out,
  [string]$Tag = $Mode,
  [string]$Unity,
  [int]$Minutes = 5
)
$ErrorActionPreference = "Stop"
$Project = (Resolve-Path $Project).Path.TrimEnd("\")
if (-not $Unity) {
  $version = [regex]::Match([IO.File]::ReadAllText("$Project\ProjectSettings\ProjectVersion.txt"), "m_EditorVersion: (\S+)").Groups[1].Value
  $Unity = "F:\Unity\$version\Editor\Unity.exe"
}
$folder = [regex]::Escape($Project.Replace("\", "/")) + '(["\s]|$)'
$busy = Get-CimInstance Win32_Process -Filter "Name='Unity.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Replace("\", "/") -match $folder }
if ($busy) { "refused: Unity already runs on $Project (pid $($busy.ProcessId -join ', '))"; exit 2 }

New-Item -ItemType Directory -Force $Out | Out-Null
$Out = (Resolve-Path $Out).Path
$log = "$Out\$Tag.log"
$results = "$Out\$Tag.xml"
if (Test-Path $results) { Remove-Item $results -Confirm:$false }

$unityArgs = @("-batchmode", "-projectPath", "`"$Project`"", "-logFile", "`"$log`"")
if ($Mode -eq "edit") { $unityArgs += "-nographics" }
if ($Mode -eq "method") { $unityArgs += @("-quit", "-executeMethod", $Arg) }
else {
  $platform = @{ edit = "EditMode"; play = "PlayMode" }[$Mode]
  $unityArgs += @("-runTests", "-testPlatform", $platform, "-testResults", "`"$results`"")
  if ($Arg) { $unityArgs += @("-testFilter", "`"$Arg`"") }
}

$mutes = @(@{ File = "$Project\Assets\Plugins\FMOD\Resources\FMODStudioSettings.asset"; Find = '(?s)(identifier: playInEditor\r?\n.*?OutputTypeName:)[^\r\n]*'; Put = '$1 NOSOUND' })
if ($Mode -ne "method") { $mutes += @{ File = "$Project\ProjectSettings\AudioManager.asset"; Find = 'm_DisableAudio: 0'; Put = 'm_DisableAudio: 1' } }
$mutes = @($mutes | Where-Object { Test-Path $_.File })
foreach ($m in $mutes) {
  $m.Bytes = [IO.File]::ReadAllBytes($m.File)
  $m.Muted = [regex]::Replace([Text.Encoding]::UTF8.GetString($m.Bytes), $m.Find, $m.Put)
  if ($m.Muted -notmatch "NOSOUND|m_DisableAudio: 1") { "refused: cannot mute $($m.File)"; exit 2 }
}

$env:GCM_INTERACTIVE = "never"
$env:GIT_TERMINAL_PROMPT = "0"
$env:GIT_CONFIG_COUNT = "1"
$env:GIT_CONFIG_KEY_0 = "credential.https://github.com.helper"
$env:GIT_CONFIG_VALUE_0 = "!'$($env:LOCALAPPDATA.Replace('\', '/'))/Programs/GitHub CLI/bin/gh.exe' auth git-credential"
try {
  foreach ($m in $mutes) { [IO.File]::WriteAllText($m.File, $m.Muted, (New-Object Text.UTF8Encoding $false)) }
  $p = Start-Process -FilePath $Unity -ArgumentList $unityArgs -WindowStyle Hidden -PassThru
  $timedOut = -not $p.WaitForExit($Minutes * 60000)
  if ($timedOut) { Stop-Process -Id $p.Id -Force; $p.WaitForExit() }
} finally {
  foreach ($m in $mutes) { [IO.File]::WriteAllBytes($m.File, $m.Bytes) }
}

if ($timedOut) { "timeout: killed Unity after $Minutes min, log $log"; exit 3 }
"exit $($p.ExitCode), log $log"
if (Test-Path $log) { Select-String -Path $log -Pattern "error CS\d+" | Select-Object -ExpandProperty Line -Unique | Select-Object -First 10 }
if (Test-Path $results) {
  [xml]$x = Get-Content $results -Encoding UTF8
  "total $($x.'test-run'.total) passed $($x.'test-run'.passed) failed $($x.'test-run'.failed)"
  $x.SelectNodes("//test-case[@result='Failed']") | Select-Object -First 12 | ForEach-Object {
    $text = $_.SelectSingleNode("failure/message").InnerText
    "FAIL $($_.fullname): $($text.Substring(0, [Math]::Min(350, $text.Length)))"
  }
  if ($x.'test-run'.total -eq "0") { "no test matched: $Arg"; exit 1 }
}
exit $p.ExitCode
