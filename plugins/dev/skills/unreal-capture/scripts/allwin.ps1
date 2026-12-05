# usage: allwin.ps1 pid [-show hwnd]  -> list all top-level windows (visible or not) of pid; -show: ShowWindow(hwnd,4) (no activate)
param([int]$procId, [long]$show = 0)
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public class AW {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  public struct RECT { public int L,T,R,B; }
  public static List<IntPtr> All(uint pid) { var a = new List<IntPtr>();
    EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); if(p==pid) a.Add(h); return true; }, IntPtr.Zero); return a; }
  public static string Title(IntPtr h) { var s=new StringBuilder(300); GetWindowText(h,s,300); return s.ToString(); }
}
"@
[AW]::SetProcessDPIAware() | Out-Null
if ($show) { [AW]::ShowWindow([IntPtr]$show, 4) | Out-Null }
foreach ($h in [AW]::All([uint32]$procId)) {
  $t = [AW]::Title($h); if (-not $t) { continue }
  $r = New-Object AW+RECT; [AW]::GetWindowRect($h, [ref]$r) | Out-Null
  "$h vis=$([AW]::IsWindowVisible($h)) [$t] $($r.L),$($r.T) $($r.R-$r.L)x$($r.B-$r.T)"
}
