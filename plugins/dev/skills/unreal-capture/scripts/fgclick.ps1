# usage: fgclick.ps1 hwnd "x,y;x,y" [-ctrl] [-right]
# Briefly brings the UE window to the front, real-clicks each point (monitor 2 coords) with optional Ctrl, then restores the previous foreground window and cursor.
param([long]$hwnd, [string]$pts, [switch]$ctrl, [switch]$right)
Add-Type @"
using System; using System.Runtime.InteropServices;
public class Fg {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, int d, UIntPtr e);
  public struct POINT { public int X, Y; }
}
"@
[Fg]::SetProcessDPIAware() | Out-Null
$prev = [Fg]::GetForegroundWindow(); $o = New-Object Fg+POINT; [Fg]::GetCursorPos([ref]$o) | Out-Null
try {
  [Fg]::keybd_event(0x12, 0x38, 0, [UIntPtr]::Zero); [Fg]::keybd_event(0x12, 0x38, 2, [UIntPtr]::Zero)
  [Fg]::SetForegroundWindow([IntPtr]$hwnd) | Out-Null; Start-Sleep -Milliseconds 400
  "fg ok=$([Fg]::GetForegroundWindow() -eq [IntPtr]$hwnd)"
  foreach ($s in ($pts -split ';')) {
    $a = $s -split ','; [Fg]::SetCursorPos(1920 + [int]$a[0], [int]$a[1]) | Out-Null; Start-Sleep -Milliseconds 120
    [Fg]::mouse_event(1, 1, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 80
    if ($ctrl) { [Fg]::keybd_event(0x11, 0x1D, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 80 }
    $d = 2; $u = 4; if ($right) { $d = 8; $u = 16 }; [Fg]::mouse_event($d, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 70; [Fg]::mouse_event($u, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 80
    if ($ctrl) { [Fg]::keybd_event(0x11, 0x1D, 2, [UIntPtr]::Zero) }
    Start-Sleep -Milliseconds 250
  }
} finally {
  [Fg]::keybd_event(0x11, 0x1D, 2, [UIntPtr]::Zero)
  [Fg]::SetCursorPos($o.X, $o.Y) | Out-Null
  [Fg]::keybd_event(0x12, 0x38, 0, [UIntPtr]::Zero); [Fg]::keybd_event(0x12, 0x38, 2, [UIntPtr]::Zero)
  [Fg]::SetForegroundWindow($prev) | Out-Null
}
