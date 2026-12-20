# Runs the project's PlayMode tests split by class over several closed folders at once; each part goes through batch.ps1 (hidden, silent).
# usage: split.ps1 -Projects <folder,folder,...> -Out <folder in temp> [-Tag name] [-Times <earlier result xml,...>]
# Every folder must be on the same clean commit. -Times balances the parts by the seconds each class took; without it, by test count.
param(
  [Parameter(Mandatory)][string[]]$Projects,
  [Parameter(Mandatory)][string]$Out,
  [string]$Tag = "split",
  [string[]]$Times = @()
)
$ErrorActionPreference = "Stop"
$commits = @($Projects | ForEach-Object { "$(git -C $_ rev-parse HEAD)$(git -C $_ status --porcelain)" } | Select-Object -Unique)
if ($commits.Count -ne 1) { "refused: folders differ in commit or have local changes"; exit 2 }

$seconds = @{}
foreach ($file in $Times) {
  [xml]$x = Get-Content $file -Encoding UTF8
  foreach ($case in $x.SelectNodes("//test-case")) { $seconds[$case.classname] += [double]$case.duration }
}

$classes = Get-ChildItem "$($Projects[0])\Assets" -Recurse -Directory -Filter PlayMode | Get-ChildItem -Recurse -Filter *.cs | ForEach-Object {
  $code = [IO.File]::ReadAllText($_.FullName)
  $count = [regex]::Matches($code, "\[(UnityTest|Test|TestCase)\b").Count
  if ($count) {
    $name = [regex]::Match($code, "namespace\s+([\w.]+)").Groups[1].Value + "." + [regex]::Match($code, "public (?:sealed )?class (\w+)").Groups[1].Value
    [pscustomobject]@{ Name = $name; Weight = $(if ($seconds[$name]) { $seconds[$name] } else { $count * 0.5 }) }
  }
}

$parts = @($Projects | ForEach-Object { [pscustomobject]@{ Project = $_; Weight = 0.0; Names = @() } })
foreach ($class in $classes | Sort-Object Weight -Descending) {
  $part = $parts | Sort-Object Weight | Select-Object -First 1
  $part.Names += $class.Name
  $part.Weight += $class.Weight
}

$clock = [Diagnostics.Stopwatch]::StartNew()
$jobs = for ($i = 0; $i -lt $parts.Count; $i++) {
  Start-Job { param($batch, $project, $names, $out, $tag) & $batch -Project $project -Mode play -Arg $names -Out $out -Tag $tag } -ArgumentList "$PSScriptRoot\batch.ps1", $parts[$i].Project, ($parts[$i].Names -join ";"), $Out, "$Tag$i"
}
Wait-Job $jobs | Out-Null
$jobs | ForEach-Object { "== part"; Receive-Job $_ }

$cases = for ($i = 0; $i -lt $parts.Count; $i++) {
  if (Test-Path "$Out\$Tag$i.xml") { [xml]$x = Get-Content "$Out\$Tag$i.xml" -Encoding UTF8; $x.SelectNodes("//test-case") }
}
$ran = @($cases | ForEach-Object { $_.classname } | Select-Object -Unique)
$missing = @($classes.Name | Where-Object { $_ -notin $ran })
$twice = @($cases | Group-Object fullname | Where-Object Count -gt 1)
$failed = @($cases | Where-Object result -eq "Failed")
"all parts: total $(@($cases).Count) failed $($failed.Count), classes $($ran.Count) of $(@($classes).Count), run twice $($twice.Count), $([int]$clock.Elapsed.TotalSeconds) s"
if ($missing) { "not run: $($missing -join ', ')" }
exit [int]($failed.Count -gt 0 -or $missing.Count -gt 0)
