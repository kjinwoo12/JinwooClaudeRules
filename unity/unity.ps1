# 유니티를 창 없이 부린다: EditMode 테스트, PlayMode 테스트, 에디터 메서드 하나.
#   powershell -File unity.ps1 -Project <프로젝트> -Mode edit   -Arg "이름공간.또는.클래스;또하나"
#   powershell -File unity.ps1 -Project <프로젝트> -Mode method -Arg "이름공간.클래스.메서드" -Env "읽을_변수,또하나"
# 문서만 바뀌었으면 테스트를 거절한다. PlayMode는 테스트 클래스를 짚어야 돈다. 전체나 이름공간째로는 거절한다(scope.ps1, 종료 코드 5).
# 한 명령에서 이어지는 일은 켜 둔 유니티 하나를 이어 쓰고, 그 명령이 끝나면 유니티도 스스로 꺼진다. 그러니 이어지는 일은 한 명령에 묶는다.
# 켜기 전에 남은 메모리를 본다. 지난번에 이 프로젝트가 쓴 만큼 남아 있지 않으면 이 도구로 켠 다른 유니티가 꺼지기를 기다렸다가 켠다.
# 기다릴 유니티도 없으면 켜지 않고 누가 메모리를 쓰는지 보여 준다(종료 코드 4). 그러니 여러 프로젝트를 한꺼번에 시켜도 된다.
# 사용자가 연 유니티는 건드리지 않고 거절한다(종료 코드 2). 소리는 끈다. 결과와 로그는 프로젝트의 Logs/Desk에 남는다.
param(
  [Parameter(Mandatory)][string]$Project,
  [Parameter(Mandatory)][ValidateSet("edit", "play", "method")][string]$Mode,
  [Parameter(Mandatory)][string]$Arg,
  [string]$Tag = "last",
  [string]$Env = "",
  [int]$Minutes = 8
)
$ErrorActionPreference = "Stop"
$watch = [Diagnostics.Stopwatch]::StartNew()
. "$PSScriptRoot\turn.ps1"
. "$PSScriptRoot\scope.ps1"
$refusal = Get-ScopeRefusal $Project $Mode $Arg; if ($refusal) { $refusal; exit 5 }
$project = (Resolve-Path $Project).Path.TrimEnd("\")
$out = "$project\Logs\Desk"
New-Item -ItemType Directory -Force $out | Out-Null
$version = [regex]::Match([IO.File]::ReadAllText("$project\ProjectSettings\ProjectVersion.txt"), "m_EditorVersion: (\S+)").Groups[1].Value
$log = "$out\$Tag.log"
$results = "$out\$Tag.xml"
if (Test-Path $results) { Remove-Item $results -Confirm:$false }

# Which Unity does the job is decided each time from what is there:
#   an open one that is sound -> it; an open one that no longer fits (settings or packages changed, its caller died in the middle) -> closed and opened again;
#   none -> one is opened. It stays open from job to job of one command and closes itself when that command has ended (EditorDesk.cs).
$desk = "$out\state"
New-Item -ItemType Directory -Force $desk | Out-Null
function Test-Lives([int]$id) { $id -gt 0 -and $null -ne (Get-Process -Id $id -ErrorAction SilentlyContinue) }
function Get-Shape {
  $files = @(Get-ChildItem "$project\ProjectSettings" -File | Where-Object { $_.Name -notin "TimeManager.asset", "AudioManager.asset" }) + @(Get-Item "$project\Packages\manifest.json", "$project\Packages\packages-lock.json")
  ($files | Sort-Object FullName | ForEach-Object { (Get-FileHash $_.FullName -Algorithm MD5).Hash }) -join ""
}
function Get-Running { Get-CimInstance Win32_Process -Filter "Name='Unity.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine -notmatch "AssetImportWorker" -and $_.CommandLine.Replace("\", "/") -match ([regex]::Escape($project.Replace("\", "/")) + '(["\s]|$)') } }
function Read-Shared([string]$path, [long]$from) {
  if (-not (Test-Path $path)) { return New-Object byte[] 0 }
  $s = [IO.File]::Open($path, "Open", "Read", "ReadWrite,Delete")
  try { if ($s.Length -lt $from) { $from = 0 }; $null = $s.Seek($from, "Begin"); $b = New-Object byte[] ($s.Length - $from); $null = $s.Read($b, 0, $b.Length); return ,$b } finally { $s.Dispose() }
}
# the command this job belongs to: the outermost process under the session. Git Bash hides its real parents from Windows, so its own list (ps) is asked first
function Get-Work {
  $all = @{}; Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CreationDate | ForEach-Object { $all[[int]$_.ProcessId] = $_ }
  $win = @{}; $parent = @{}
  $ps = "C:\Program Files\Git\usr\bin\ps.exe"
  if (Test-Path $ps) { & $ps -el | Select-Object -Skip 1 | ForEach-Object { if ($_ -match '^\s*\S?\s+(\d+)\s+(\d+)\s+\d+\s+(\d+)\s') { $win[[int]$Matches[1]] = [int]$Matches[3]; $parent[[int]$Matches[3]] = [int]$Matches[2] } } }
  $at = $PID
  while ($true) {
    $up = [int]$all[$at].ParentProcessId
    if ($parent.ContainsKey($at) -and $win.ContainsKey($parent[$at])) { $up = $win[$parent[$at]] }
    if (-not $all.ContainsKey($up) -or $all[$up].CreationDate -gt $all[$at].CreationDate -or $all[$up].Name -match "^(claude|explorer|node|services)") { return $at }
    $at = $up
  }
}

$gate = $null
try { $gate = [IO.File]::Open("$desk\gate", "OpenOrCreate", "ReadWrite", "None") } catch { "refused: another job is running in Unity on this project"; exit 2 }
$shape = Get-Shape
$running = @(Get-Running)
$state = if (Test-Path "$desk\state.json") { Get-Content "$desk\state.json" -Raw | ConvertFrom-Json }
$why = "none was open"
if ($running) {
  $mine = $state -and $running.ProcessId -contains $state.pid
  $opened = if (Test-Path "$desk\opened.txt") { [int](Get-Content "$desk\opened.txt" -Raw) } else { 0 }
  if (-not $mine -and $running.ProcessId -notcontains $opened) { "refused: Unity already runs on this project (pid $($running.ProcessId -join ', '))"; exit 2 }
  $why = if (-not $mine) { "the open one never got ready" } elseif ($state.phase -ne "idle") { "the open one was left in the middle of a job" } elseif ((Get-Content "$desk\shape.txt" -Raw) -ne $shape) { "project settings or packages have changed" } else { $null }
  if ($why) { $running | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -Confirm:$false }; $running | ForEach-Object { try { (Get-Process -Id $_.ProcessId -ErrorAction Stop).WaitForExit() } catch {} } }
}
$editorLog = "$desk\editor.log"
$id = [guid]::NewGuid().ToString("N")
Get-ChildItem $desk -Filter "done-*" | ForEach-Object { Remove-Item $_.FullName -Confirm:$false }
# only the named variables go into the job file, never the whole environment (it may hold secrets)
$asked = @($Env -split "," | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$work = Get-Work
$envList = @($asked | ForEach-Object { "$_=$([Environment]::GetEnvironmentVariable($_))" })
$job = @{ id = $id; mode = $Mode; arg = $Arg; results = $results; ownerPid = $PID; workPid = $work; env = $envList } | ConvertTo-Json -Compress
$start = if ($why) { 0 } else { (Get-Item $editorLog).Length }
$dropped = "$project\Assets\TmpEditorDesk"
$common = & git -C $project rev-parse --path-format=absolute --git-common-dir 2>$null
if ($common) {
  $prefix = "/" + (& git -C $project rev-parse --show-prefix)
  $exclude = "$common/info/exclude"; $have = @(Get-Content $exclude -ErrorAction SilentlyContinue)
  foreach ($line in "${prefix}Assets/TmpEditorDesk/", "${prefix}Assets/TmpEditorDesk.meta") { if ($have -notcontains $line) { [IO.File]::AppendAllText($exclude, "`n$line`n") } }
}
New-Item -ItemType Directory -Force $dropped | Out-Null
# 한 폴더에 asmdef가 둘이면 컴파일되지 않으므로 다른 이름으로 남은 것을 치운다.
Get-ChildItem $dropped -Filter "*.asmdef*" | Where-Object { $_.Name -notlike "TmpEditorDesk.asmdef*" } | Remove-Item -Confirm:$false
foreach ($f in "EditorDesk.cs", "TmpEditorDesk.asmdef") { if ((Get-Content "$dropped\$f" -Raw -ErrorAction SilentlyContinue) -ne (Get-Content "$PSScriptRoot\$f" -Raw)) { Copy-Item "$PSScriptRoot\$f" "$dropped\$f" -Force } }
[IO.File]::WriteAllText("$desk\job.part", $job, (New-Object Text.UTF8Encoding $false))
if (Test-Path "$desk\job.json") { Remove-Item "$desk\job.json" -Confirm:$false }
[IO.File]::Move("$desk\job.part", "$desk\job.json")
function Open-Unity {
  $opened = Open-InTurn "$desk\size.txt" $work { Start-Unity }
  if (-not $opened) { exit 4 }
  $opened
}
function Start-Unity {
  if (Test-Path "$desk\state.json") { Remove-Item "$desk\state.json" -Confirm:$false }
  [IO.File]::WriteAllText("$desk\shape.txt", $shape)
  $env:GIL_EDITOR_DESK = $desk
  $exe = @($env:UNITY_EDITORS, "F:\Unity", "$env:ProgramFiles\Unity\Hub\Editor") | Where-Object { $_ } | ForEach-Object { "$_\$version\Editor\Unity.exe" } | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $exe) { throw "Unity $version not found; set UNITY_EDITORS to the folder that holds the versions" }
  $new = Start-Process -FilePath $exe -ArgumentList @("-batchmode", "-projectPath", "`"$project`"", "-logFile", "`"$editorLog`"") -WindowStyle Hidden -PassThru
  $null = $new.Handle
  [IO.File]::WriteAllText("$desk\opened.txt", "$($new.Id)")
  $new
}
if ($why) { $p = Open-Unity; "unity: opened, $why" } else { $p = Get-Process -Id $state.pid; $null = $p.Handle; "unity: the open one" }
$timedOut = $false
$until = (Get-Date).AddMinutes($Minutes)
$size = 0L; $look = 0
while (-not (Test-Path "$desk\done-$id")) {
  if ($watch.ElapsedMilliseconds -gt $look) { $look = $watch.ElapsedMilliseconds + 2000; $size = [math]::Max($size, (Get-Size $p.Id)) }
  if ($p.WaitForExit(200)) {
    if ($why -or -not (Test-Path "$desk\job.json")) { break }
    $why = "it was just closing"; $start = 0; $p = Open-Unity; "unity: opened, $why"
  }
  if ((Get-Date) -gt $until) { $timedOut = $true; Stop-Process -Id $p.Id -Force -Confirm:$false; $p.WaitForExit(); break }
}
$code = if (Test-Path "$desk\done-$id") { [int](Get-Content "$desk\done-$id" -Raw) } elseif ($timedOut) { 3 } elseif ($p.ExitCode) { $p.ExitCode } else { 1 }
[IO.File]::WriteAllBytes($log, (Read-Shared $editorLog $start))
Save-Size "$desk\size.txt" $size (-not $why)
$gate.Dispose()
if ($code -ne 0 -and (Select-String -Path $log -Pattern "Out of memory|OutOfMemoryException|Could not allocate memory" -Quiet)) { "out of memory: the computer ran short, the code is not to blame. Run it again when there is room:"; & "$PSScriptRoot\..\computer\memory.ps1"; "log $log"; exit 4 }

if ($timedOut) { "timeout after $Minutes min, log $log"; exit 3 }
"exit $code, log $log"
"took $([int]$watch.Elapsed.TotalSeconds) s"
Select-String -Path $log -Pattern "error CS\d+" | Select-Object -ExpandProperty Line -Unique | Select-Object -First 10
if (Test-Path $results) {
  [xml]$x = Get-Content $results -Encoding UTF8
  "total $($x.'test-run'.total) passed $($x.'test-run'.passed) failed $($x.'test-run'.failed)"
  $x.SelectNodes("//test-case") | Sort-Object { [double]$_.duration } -Descending | Select-Object -First 3 | ForEach-Object { "slowest: $($_.duration) s $($_.fullname)" }
  $x.SelectNodes("//test-case[@result='Failed']") | Select-Object -First 12 | ForEach-Object {
    $text = $_.SelectSingleNode("failure/message").InnerText
    "FAIL $($_.fullname): $($text.Substring(0, [Math]::Min(350, $text.Length)))"
  }
}
exit $code
