# Hidden batchmode Unity run of S2cTool.Run. env: ANIM_WORK (log goes there), ANIM_UNITY (project folder), ANIM_GITCONFIG (optional: gitconfig with the gh credential helper, for private git packages)
$Method = if ($env:S2C_METHOD) { $env:S2C_METHOD } else { "S2cTool.Run" }
if ($env:ANIM_GITCONFIG) { $env:GIT_CONFIG_NOSYSTEM = "1"; $env:GIT_CONFIG_GLOBAL = $env:ANIM_GITCONFIG }
$a = @("-batchmode", "-projectPath", $env:ANIM_UNITY, "-logFile", (Join-Path $env:ANIM_WORK "unity.log"), "-quit", "-executeMethod", $Method)
$p = Start-Process -FilePath "F:\Unity\6000.6.7f1\Editor\Unity.exe" -ArgumentList $a -WindowStyle Hidden -Wait -PassThru
"exit $($p.ExitCode)"
