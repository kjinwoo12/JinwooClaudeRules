# 남은 메모리와 많이 쓰는 프로그램을 보여 준다. 띄운 쪽이 이미 끝났는데 남아 있는 프로세스 수(남은 것)도 센다.
#   powershell -File memory.ps1
# 남은 것이 수십 개면 누가 치우지 않은 것이다. 내가 띄운 것인지 확인하고 치운다.
$o = Get-CimInstance Win32_OperatingSystem
"free {0:n1} of {1:n1} GB (RAM free {2:n1} GB)" -f ($o.FreeVirtualMemory / 1MB), ($o.TotalVirtualMemorySize / 1MB), ($o.FreePhysicalMemory / 1MB)
$all = @(Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CreationDate, PageFileUsage)
$born = @{}; foreach ($p in $all) { $born[[int]$p.ProcessId] = $p.CreationDate }
$all | Group-Object Name | ForEach-Object {
  $left = @($_.Group | Where-Object { $up = [int]$_.ParentProcessId; -not $born.ContainsKey($up) -or $born[$up] -gt $_.CreationDate }).Count
  [pscustomobject]@{ name = $_.Name; count = $_.Count; left = $left; gb = [math]::Round(($_.Group | Measure-Object PageFileUsage -Sum).Sum / 1MB, 1) }
} | Sort-Object gb, count -Descending | Select-Object -First 12 | ForEach-Object { "{0,-28} {1,4} (left over {2,4}) {3,6:n1} GB" -f $_.name, $_.count, $_.left, $_.gb }
