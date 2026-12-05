# usage: fg.ps1 on <hwnd> | fg.ps1 off   -> bring UE to front (saving the previous foreground window) / restore it
param([string]$mode, [long]$hwnd)
Add-Type @"
using System; using System.Runtime.InteropServices;
public class Fg2 {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e);
}
"@
$f = "$((Get-Location).Path)\temp\ue_shots\prev_fg.txt"
[Fg2]::keybd_event(0x12, 0x38, 0, [UIntPtr]::Zero); [Fg2]::keybd_event(0x12, 0x38, 2, [UIntPtr]::Zero)
if ($mode -eq 'on') { [Fg2]::GetForegroundWindow().ToInt64() | Set-Content $f; [Fg2]::SetForegroundWindow([IntPtr]$hwnd) | Out-Null }
else { [Fg2]::SetForegroundWindow([IntPtr][long](Get-Content $f)) | Out-Null }
"fg=$([Fg2]::GetForegroundWindow())"
