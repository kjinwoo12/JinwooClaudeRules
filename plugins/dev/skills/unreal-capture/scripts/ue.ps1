# usage: ue.ps1 <python file | inline python> [-timeout sec] [-proj <project folder>]
# Runs python inside the running editor of -proj (default: temp\ue_shots\proj.txt) through the file channel (Content/Python/init_unreal.py).
param([string]$code, [int]$timeout = 120, [string]$proj = '')
if (-not $proj) { $proj = (Get-Content "$((Get-Location).Path)\temp\ue_shots\proj.txt").Trim() }
$dir = "$proj\cmd"
if (Test-Path $code) { $code = [IO.File]::ReadAllText($code, [Text.Encoding]::UTF8) }
$n = 'c' + [DateTime]::Now.ToString('HHmmssfff')
[IO.File]::WriteAllText("$dir\$n.tmp", $code, (New-Object Text.UTF8Encoding $false))
Rename-Item "$dir\$n.tmp" "$n.py"
$t = 0
while (-not (Test-Path "$dir\$n.out")) { Start-Sleep -Milliseconds 300; $t += 0.3; if ($t -gt $timeout) { "TIMEOUT"; return } }
[IO.File]::ReadAllText("$dir\$n.out", [Text.Encoding]::UTF8); Remove-Item "$dir\$n.out"
