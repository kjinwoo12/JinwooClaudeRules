# usage: win.ps1 pid [x y w h]  -> pid 의 큰 최상위 창을 모니터 2 로 옮긴다(기본: 1920,0 1920x1040). 창 목록을 출력.
param([int]$procId, [int]$x=1920, [int]$y=0, [int]$w=1920, [int]$h=1040, [switch]$list)
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public class Win {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  public struct RECT { public int L,T,R,B; }
  public static List<IntPtr> Windows(uint pid) { var a = new List<IntPtr>();
    EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); if(p==pid && IsWindowVisible(h)) a.Add(h); return true; }, IntPtr.Zero); return a; }
  public static string Title(IntPtr h) { var s=new StringBuilder(300); GetWindowText(h,s,300); return s.ToString(); }
}
"@
[Win]::SetProcessDPIAware() | Out-Null
foreach ($hw in [Win]::Windows([uint32]$procId)) {
  $r=New-Object Win+RECT; [Win]::GetWindowRect($hw,[ref]$r) | Out-Null; $t=[Win]::Title($hw)
  "$hw [$t] $($r.L),$($r.T) $($r.R-$r.L)x$($r.B-$r.T)"
  if (-not $list -and ($r.R-$r.L) -gt 600 -and $t) { [Win]::ShowWindow($hw,1) | Out-Null; [Win]::SetWindowPos($hw,[IntPtr]::Zero,$x,$y,$w,$h,0x0014) | Out-Null }
}
