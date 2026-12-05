# usage: stroke.ps1 hwnd "x,y;x,y;..." [-shift] [-ms 30]
# Real cursor follows the points (monitor 2 coords) while button down/up and moves go to the window by PostMessage.
param([long]$hwnd, [string]$pts, [switch]$shift, [switch]$ctrl, [int]$ms = 30)
Add-Type @"
using System; using System.Runtime.InteropServices;
public class St {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] public static extern bool ScreenToClient(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e);
  public struct POINT { public int X, Y; }
  public static IntPtr LP(IntPtr h, int x, int y) { POINT p; p.X = x; p.Y = y; ScreenToClient(h, ref p); return (IntPtr)(((p.Y & 0xFFFF) << 16) | (p.X & 0xFFFF)); }
}
"@
[St]::SetProcessDPIAware() | Out-Null
$h = [IntPtr]$hwnd
$list = $pts -split ';' | ForEach-Object { $a = $_ -split ','; @{ x = 1920 + [int]$a[0]; y = [int]$a[1] } }
while ($true) { try { New-Item -ItemType Directory "$((Get-Location).Path)\temp\ue_shots\lock" -ErrorAction Stop | Out-Null; break } catch { Start-Sleep -Milliseconds 300 } }
$o = New-Object St+POINT; [St]::GetCursorPos([ref]$o) | Out-Null
try {
  $mk = 1; if ($ctrl) { $mk = $mk -bor 8; [St]::keybd_event(0x11, 0x1D, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 40; [St]::PostMessage($h, 0x100, [IntPtr]0x11, [IntPtr]0x001D0001) | Out-Null; Start-Sleep -Milliseconds 80 }; if ($shift) { $mk = $mk -bor 4; [St]::PostMessage($h, 0x100, [IntPtr]0x10, [IntPtr]0x002A0001) | Out-Null }
  $f = $list[0]
  [St]::SetCursorPos($f.x, $f.y) | Out-Null; [St]::PostMessage($h, 0x200, [IntPtr]0, [St]::LP($h, $f.x, $f.y)) | Out-Null; Start-Sleep -Milliseconds 150
  [St]::PostMessage($h, 0x201, [IntPtr]$mk, [St]::LP($h, $f.x, $f.y)) | Out-Null; Start-Sleep -Milliseconds $ms
  foreach ($p in $list) { [St]::SetCursorPos($p.x, $p.y) | Out-Null; [St]::PostMessage($h, 0x200, [IntPtr]$mk, [St]::LP($h, $p.x, $p.y)) | Out-Null; Start-Sleep -Milliseconds $ms }
  $l = $list[-1]; [St]::PostMessage($h, 0x202, [IntPtr]0, [St]::LP($h, $l.x, $l.y)) | Out-Null; Start-Sleep -Milliseconds 150
  if ($ctrl) { [St]::PostMessage($h, 0x101, [IntPtr]0x11, [IntPtr]0xC01D0001) | Out-Null; Start-Sleep -Milliseconds 60; [St]::keybd_event(0x11, 0x1D, 2, [UIntPtr]::Zero) }; if ($shift) { [St]::PostMessage($h, 0x101, [IntPtr]0x10, [IntPtr]0xC02A0001) | Out-Null }
} finally { if ($ctrl) { [St]::keybd_event(0x11, 0x1D, 2, [UIntPtr]::Zero) }; [St]::SetCursorPos($o.X, $o.Y) | Out-Null; Remove-Item "$((Get-Location).Path)\temp\ue_shots\lock" -Force -ErrorAction SilentlyContinue }
"stroke $($list.Count) pts"
