$t = (Get-Clipboard) -join "`r`n"
[IO.File]::WriteAllText($args[0], $t, (New-Object Text.UTF8Encoding $false))
