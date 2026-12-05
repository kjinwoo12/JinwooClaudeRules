# usage: cap.ps1 name pid [-screen]
# pid 의 보이는 창(본 창+메뉴 팝업)을 PrintWindow 로 그려 가상 화면(3840x1080) 캔버스에 합성 후
# 두 번째 모니터 영역(x 1920..3839)만 잘라 temp\ue_shots\raw\name.png 로 저장.
# -screen 이면 PrintWindow 대신 모니터 2 화면 영역을 그대로 복사한다.
param([string]$name, [int]$procId, [switch]$screen)
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Collections.Generic; using System.Runtime.InteropServices;
public class Cap {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
  public struct RECT { public int L,T,R,B; }
  public static List<IntPtr> Windows(uint pid) { var a = new List<IntPtr>();
    EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); if(p==pid && IsWindowVisible(h)) a.Add(h); return true; }, IntPtr.Zero); return a; }
}
"@
[Cap]::SetProcessDPIAware() | Out-Null
New-Item -ItemType Directory -Force "$((Get-Location).Path)\temp\ue_shots\raw" | Out-Null
$outPath = "$((Get-Location).Path)\temp\ue_shots\raw\$name.png"
if ($screen) {
  $b = New-Object System.Drawing.Bitmap 1920,1080
  $g = [System.Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(1920,0,0,0,$b.Size); $g.Dispose()
  $b.Save($outPath,[System.Drawing.Imaging.ImageFormat]::Png); "$name screen"; return
}
$wins=[Cap]::Windows([uint32]$procId); $wins.Reverse()
$out=New-Object System.Drawing.Bitmap 1920,1080; $g=[System.Drawing.Graphics]::FromImage($out); $g.Clear([System.Drawing.Color]::Black)
$info=@()
foreach ($h in $wins) {
  $r=New-Object Cap+RECT; [Cap]::GetWindowRect($h,[ref]$r) | Out-Null
  $w=$r.R-$r.L; $hh=$r.B-$r.T; if ($w -le 0 -or $hh -le 0) { continue }
  $b=New-Object System.Drawing.Bitmap $w,$hh,([System.Drawing.Imaging.PixelFormat]::Format32bppRgb); $bg=[System.Drawing.Graphics]::FromImage($b); $dc=$bg.GetHdc()
  [Cap]::PrintWindow($h,$dc,2) | Out-Null; $bg.ReleaseHdc($dc); $bg.Dispose()
  $g.DrawImage($b,$r.L-1920,$r.T); $b.Dispose(); $info += "$($r.L),$($r.T),${w}x$hh"
}
$out.Save($outPath,[System.Drawing.Imaging.ImageFormat]::Png)
"$name windows=$($wins.Count) $($info -join ' | ')"
