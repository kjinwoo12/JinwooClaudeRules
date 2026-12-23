# 유니티를 켜기 전에 남은 메모리를 보고 차례를 기다린다. unity.ps1이 불러 쓴다.
# 필요한 양은 정해 둔 숫자가 아니라 지난번에 그 프로젝트의 유니티와 딸린 프로세스가 실제로 쓴 양이다.
$seats = "$env:TEMP\unity-desk"
New-Item -ItemType Directory -Force $seats | Out-Null

# what one Unity and the helpers it started (import workers, compilers) hold now, in bytes
function Get-Size([int]$id) {
  [long](Get-CimInstance Win32_Process -Filter "ProcessId=$id OR ParentProcessId=$id" -Property PageFileUsage | Measure-Object PageFileUsage -Sum).Sum * 1KB
}
# one small file per Unity opened by this tool: "<what it will need> <when it was born> <the command it works for>"
function Get-Seats {
  Get-ChildItem $seats -Filter "*.txt" | ForEach-Object {
    $of = Get-Process -Id ([int]$_.BaseName) -ErrorAction SilentlyContinue
    $need, $born, $work = "$(Get-Content $_.FullName -Raw -ErrorAction SilentlyContinue)".Trim() -split " "
    if ($of -and "$($of.StartTime.Ticks)" -eq $born) { [pscustomobject]@{ process = $of; work = $work; yet = [math]::Max(0L, [long]$need - (Get-Size $of.Id)) } }
    else { Remove-Item $_.FullName -Confirm:$false -ErrorAction SilentlyContinue }
  }
}
# never opened here before: as much as the biggest Unity running now
function Get-Need([string]$sizeFile) {
  if (Test-Path $sizeFile) { return [long](Get-Content $sizeFile -Raw) }
  [long](Get-CimInstance Win32_Process -Filter "Name='Unity.exe'" | Where-Object { $_.CommandLine -match "-projectPath" -and $_.CommandLine -notmatch "AssetImportWorker" } | ForEach-Object { Get-Size $_.ProcessId } | Measure-Object -Maximum).Maximum
}
# runs $open (it returns the process) as soon as there is room. $null: no room, and no Unity of another command that will close.
# There is no time limit: every Unity waited for has its own (-Minutes)
function Open-InTurn([string]$sizeFile, [int]$work, [scriptblock]$open) {
  $door = New-Object Threading.Mutex $false, "Local\unity-desk-door"
  try { if (-not $door.WaitOne(0)) { Write-Host "memory: others wait for their turn before this one"; $null = $door.WaitOne() } } catch [Threading.AbandonedMutexException] { }
  try {
    $need = Get-Need $sizeFile; $told = $false
    while ($true) {
      $all = @(Get-Seats); $others = @($all | Where-Object { $_.work -ne "$work" })
      $free = [long](Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory * 1KB - [long]($all | Measure-Object yet -Sum).Sum
      if ($free -ge $need) { break }
      $short = "memory: {0:n1} GB free, this Unity needs {1:n1} GB" -f ($free / 1GB), ($need / 1GB)
      if (-not $others) { Write-Host "refused: $short"; & "$PSScriptRoot\..\computer\memory.ps1" | Out-Host; return $null }
      if (-not $told) { Write-Host "$short; it opens when one of $($others.Count) other Unity closes"; $told = $true }
      $null = $others[0].process.WaitForExit(1000)
    }
    $new = & $open
    [IO.File]::WriteAllText("$seats\$($new.Id).txt", "$need $($new.StartTime.Ticks) $work")
    return $new
  } finally { $door.ReleaseMutex() }
}
# the most it has held so far; a run that joined an open Unity can only raise it
function Save-Size([string]$sizeFile, [long]$size, [bool]$joined) {
  if ($joined -and (Test-Path $sizeFile)) { $size = [math]::Max($size, [long](Get-Content $sizeFile -Raw)) }
  if ($size -gt 0) { [IO.File]::WriteAllText($sizeFile, "$size") }
}
