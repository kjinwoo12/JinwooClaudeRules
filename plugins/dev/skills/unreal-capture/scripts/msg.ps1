# usage: msg.ps1 pid "<cmd>;<cmd>;..."
# 실제 마우스/키보드를 건드리지 않고 UE 창에 Win32 메시지를 PostMessage 로 넣는다(포커스·락 불필요).
# Slate 는 버튼 down/up 메시지의 lParam 좌표로 히트 테스트하므로 클릭·드래그·휠·키 입력이 동작한다.
# (호버/브러시 커서처럼 실제 커서 위치를 읽는 것은 안 된다 -> inp.ps1 의 move 사용)
# 좌표는 모니터 2 기준(0..1919).
# cmd: click x y | rclick x y | dclick x y | down x y | up x y | drag x1 y1 x2 y2 | rdrag x1 y1 x2 y2 (pan) | mmove x y
#      key <a+b> (ctrl+v, shift+2, enter, esc ...) | kdown k | kup k | text <문자열> | wheel x y n | wait ms | cap name
#      paste <t3d file> x y  (lock, clipboard <- file, click x y, ctrl+v; use instead of Set-Clipboard + key ctrl+v)
param([int]$procId, [string]$cmds)
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public class Msg {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ScreenToClient(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint c, uint t);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e);
  public struct RECT { public int L,T,R,B; }
  public struct POINT { public int X,Y; }
  public static IntPtr Pick(uint pid, int x, int y) { IntPtr hit=IntPtr.Zero, big=IntPtr.Zero; int area=0;
    EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); if(p==pid && IsWindowVisible(h)) { RECT r; GetWindowRect(h,out r);
      int a=(r.R-r.L)*(r.B-r.T); if(a>area){area=a;big=h;} if(hit==IntPtr.Zero && x>=r.L && x<r.R && y>=r.T && y<r.B) hit=h; } return true; }, IntPtr.Zero);
    return hit!=IntPtr.Zero ? hit : big; }
  public static IntPtr LP(IntPtr h, int sx, int sy) { POINT p; p.X=sx; p.Y=sy; ScreenToClient(h, ref p); return (IntPtr)(((p.Y & 0xFFFF) << 16) | (p.X & 0xFFFF)); }
  public static void M(uint pid, uint m, int w, int sx, int sy) { IntPtr h=Pick(pid,sx,sy); PostMessage(h, m, (IntPtr)w, LP(h,sx,sy)); }
  public static void Wheel(uint pid, int sx, int sy, int n) { IntPtr h=Pick(pid,sx,sy); PostMessage(h, 0x20A, (IntPtr)((n*120) << 16), (IntPtr)(((sy & 0xFFFF) << 16) | (sx & 0xFFFF))); }
  public static void K(uint pid, uint m, int vk, IntPtr h0) { uint sc=MapVirtualKey((uint)vk,0); long l = 1 | (sc << 16); if(m==0x101) l |= 0xC0000000L; PostMessage(h0, m, (IntPtr)vk, (IntPtr)l); }
  public static void C(IntPtr h0, char c) { PostMessage(h0, 0x102, (IntPtr)c, (IntPtr)1); }
}
"@
[Msg]::SetProcessDPIAware() | Out-Null
$vk = @{ ctrl=0x11; shift=0x10; alt=0x12; enter=0x0D; esc=0x1B; tab=0x09; del=0x2E; space=0x20; back=0x08; home=0x24; end=0x23;
  left=0x25; up=0x26; right=0x27; down=0x28; f11=0x7A; f10=0x79; f2=0x71 }
function VK($n) { if ($vk.ContainsKey($n)) { return [int]$vk[$n] } ; return [int][char]($n.ToUpper()) }
$u=[uint32]$procId
$script:kh = [Msg]::Pick($u, -1, -1)   # 키는 가장 큰 창으로
$btn = 0
function Lock { $t=0; while ($true) { try { New-Item -ItemType Directory "$((Get-Location).Path)\temp\ue_shots\lock" -ErrorAction Stop | Out-Null; break } catch { $t++; if ($t -gt 240) { throw "lock timeout" }; Start-Sleep -Milliseconds 500 } } }
function Unlock { Remove-Item "$((Get-Location).Path)\temp\ue_shots\lock" -Force -ErrorAction SilentlyContinue }
function MM($x,$y) { [Msg]::M($u,0x200,$script:btn,1920+[int]$x,[int]$y); Start-Sleep -Milliseconds 40 }
foreach ($c in ($cmds -split ';')) {
  $a = $c.Trim() -split '\s+', 2; if (-not $a[0]) { continue }
  $p = @(if ($a.Count -gt 1) { $a[1] -split '\s+' })
  switch ($a[0]) {
    'mmove'  { MM $p[0] $p[1] }
    'hclick' { Lock; $o=New-Object Msg+POINT; [Msg]::GetCursorPos([ref]$o) | Out-Null; [Msg]::SetCursorPos(1920+[int]$p[0],[int]$p[1]) | Out-Null; MM $p[0] $p[1]; Start-Sleep -Milliseconds 200; MM $p[0] $p[1]; Start-Sleep -Milliseconds 200
               [Msg]::M($u,0x201,1,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 120; [Msg]::M($u,0x202,0,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 350; [Msg]::SetCursorPos($o.X,$o.Y) | Out-Null; Unlock; Start-Sleep -Milliseconds 200 }
    'hmove'  { Lock; [Msg]::SetCursorPos(1920+[int]$p[0],[int]$p[1]) | Out-Null; MM $p[0] $p[1]; Start-Sleep -Milliseconds 150; MM $p[0] $p[1]; Unlock }
    'click'  { MM $p[0] $p[1]; [Msg]::M($u,0x201,1,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 80; [Msg]::M($u,0x202,0,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 300 }
    'dclick' { MM $p[0] $p[1]; [Msg]::M($u,0x201,1,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 50; [Msg]::M($u,0x202,0,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 60; [Msg]::M($u,0x203,1,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 50; [Msg]::M($u,0x202,0,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 300 }
    'rclick' { MM $p[0] $p[1]; [Msg]::M($u,0x204,2,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 80; [Msg]::M($u,0x205,0,1920+[int]$p[0],[int]$p[1]); Start-Sleep -Milliseconds 300 }
    'down'   { MM $p[0] $p[1]; [Msg]::M($u,0x201,1,1920+[int]$p[0],[int]$p[1]); $btn=1; Start-Sleep -Milliseconds 100 }
    'up'     { [Msg]::M($u,0x202,0,1920+[int]$p[0],[int]$p[1]); $btn=0; Start-Sleep -Milliseconds 150 }
    'drag'   { MM $p[0] $p[1]; [Msg]::M($u,0x201,1,1920+[int]$p[0],[int]$p[1]); $btn=1; Start-Sleep -Milliseconds 120
               $n=10; for($i=1;$i -le $n;$i++){ MM ([int]$p[0]+([int]$p[2]-[int]$p[0])*$i/$n) ([int]$p[1]+([int]$p[3]-[int]$p[1])*$i/$n) }
               [Msg]::M($u,0x202,0,1920+[int]$p[2],[int]$p[3]); $btn=0; Start-Sleep -Milliseconds 300 }
    'rdrag'  { MM $p[0] $p[1]; [Msg]::M($u,0x204,2,1920+[int]$p[0],[int]$p[1]); $btn=2; Start-Sleep -Milliseconds 120
               $n=10; for($i=1;$i -le $n;$i++){ MM ([int]$p[0]+([int]$p[2]-[int]$p[0])*$i/$n) ([int]$p[1]+([int]$p[3]-[int]$p[1])*$i/$n) }
               [Msg]::M($u,0x205,0,1920+[int]$p[2],[int]$p[3]); $btn=0; Start-Sleep -Milliseconds 300 }
    'wheel'  { [Msg]::Wheel($u,1920+[int]$p[0],[int]$p[1],[int]$p[2]); Start-Sleep -Milliseconds 150 }
    'paste'  { Lock; Set-Clipboard -Value ([IO.File]::ReadAllText($p[0],[Text.Encoding]::UTF8)); $o=New-Object Msg+POINT; [Msg]::GetCursorPos([ref]$o) | Out-Null; [Msg]::SetCursorPos(1920+[int]$p[1],[int]$p[2]) | Out-Null; MM $p[1] $p[2]; [Msg]::M($u,0x201,1,1920+[int]$p[1],[int]$p[2]); Start-Sleep -Milliseconds 80; [Msg]::M($u,0x202,0,1920+[int]$p[1],[int]$p[2]); Start-Sleep -Milliseconds 200
               foreach($k in 'ctrl','v'){ [Msg]::K($u,0x100,(VK $k),$script:kh); Start-Sleep -Milliseconds 40 }; foreach($k in 'v','ctrl'){ [Msg]::K($u,0x101,(VK $k),$script:kh); Start-Sleep -Milliseconds 40 }; Start-Sleep -Milliseconds 600; [Msg]::SetCursorPos($o.X,$o.Y) | Out-Null; Unlock }
    'key'    { $ks = @($p[0] -split '\+'); foreach($k in $ks){ [Msg]::K($u,0x100,(VK $k),$script:kh); Start-Sleep -Milliseconds 40 }; [array]::Reverse($ks); foreach($k in $ks){ [Msg]::K($u,0x101,(VK $k),$script:kh); Start-Sleep -Milliseconds 40 }; Start-Sleep -Milliseconds 250 }
    'kdown'  { [Msg]::K($u,0x100,(VK $p[0]),$script:kh); Start-Sleep -Milliseconds 60 }
    'kup'    { [Msg]::K($u,0x101,(VK $p[0]),$script:kh); Start-Sleep -Milliseconds 60 }
    'text'   { foreach($ch in $a[1].ToCharArray()){ [Msg]::C($script:kh,$ch); Start-Sleep -Milliseconds 25 }; Start-Sleep -Milliseconds 200 }
    'wait'   { Start-Sleep -Milliseconds ([int]$p[0]) }
    'cap'    { & "$PSScriptRoot\cap.ps1" $p[0] $procId }
    default  { "unknown cmd $($a[0])" }
  }
}
