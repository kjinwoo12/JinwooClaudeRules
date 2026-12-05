# usage: inp.ps1 "<cmd>;<cmd>;..." [-capName name -procId pid]
# 좌표는 모니터 2 기준(0..1919). 락(temp\ue_shots\lock)을 잡고 입력 후 해제한다.
# cmd: click x y | rclick x y | dclick x y | move x y | drag x1 y1 x2 y2 | down x y | up x y
#      key <vk names with +> (예: ctrl+v, shift+2, enter, esc) | text <문자열> | wait ms | wheel n
#      kdown <vk> | kup <vk> | cap name (입력 도중 캡처, 메뉴가 열린 상태 등)
param([string]$cmds, [int]$procId = 0)
Add-Type @"
using System; using System.Runtime.InteropServices;
public class Inp {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, int d, UIntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint c, uint t);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
}
"@
Add-Type -AssemblyName System.Windows.Forms
[Inp]::SetProcessDPIAware() | Out-Null
$vk = @{ ctrl=0x11; shift=0x10; alt=0x12; enter=0x0D; esc=0x1B; tab=0x09; del=0x2E; space=0x20; back=0x08; home=0x24; end=0x23;
  left=0x25; up=0x26; right=0x27; down=0x28; f=0x46; g=0x47; f11=0x7A; f10=0x79 }
function VK($n) { if ($vk.ContainsKey($n)) { return [byte]$vk[$n] } ; return [byte][char]($n.ToUpper()) }
function KD($n) { $v=VK $n; [Inp]::keybd_event($v,[byte][Inp]::MapVirtualKey($v,0),0,[UIntPtr]::Zero) }
function KU($n) { $v=VK $n; [Inp]::keybd_event($v,[byte][Inp]::MapVirtualKey($v,0),2,[UIntPtr]::Zero) }
function Pos($x,$y) { [Inp]::SetCursorPos(1920+[int]$x,[int]$y) | Out-Null; Start-Sleep -Milliseconds 60; [Inp]::mouse_event(1,1,0,0,[UIntPtr]::Zero); [Inp]::mouse_event(1,-1,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 80 }
function SmoothTo($x1,$y1,$x2,$y2) { $n=12; for($i=1;$i -le $n;$i++){ [Inp]::SetCursorPos(1920+[int]($x1+($x2-$x1)*$i/$n),[int]($y1+($y2-$y1)*$i/$n)) | Out-Null; [Inp]::mouse_event(1,1,0,0,[UIntPtr]::Zero); [Inp]::mouse_event(1,-1,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 25 } }
$tries=0
while ($true) { try { New-Item -ItemType Directory "$((Get-Location).Path)\temp\ue_shots\lock" -ErrorAction Stop | Out-Null; break } catch { $tries++; if ($tries -gt 240) { throw "lock timeout" }; Start-Sleep -Milliseconds 500 } }
try {
  foreach ($c in ($cmds -split ';')) {
    $a = $c.Trim() -split '\s+', 2; if (-not $a[0]) { continue }
    $p = @(if ($a.Count -gt 1) { $a[1] -split '\s+' })
    switch ($a[0]) {
      'move'   { Pos $p[0] $p[1] }
      'click'  { Pos $p[0] $p[1]; [Inp]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 60; [Inp]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 250 }
      'dclick' { Pos $p[0] $p[1]; 1..2 | ForEach-Object { [Inp]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 40; [Inp]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 70 }; Start-Sleep -Milliseconds 250 }
      'rclick' { Pos $p[0] $p[1]; [Inp]::mouse_event(8,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 60; [Inp]::mouse_event(16,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 250 }
      'down'   { Pos $p[0] $p[1]; [Inp]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 100 }
      'up'     { Pos $p[0] $p[1]; [Inp]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 100 }
      'drag'   { Pos $p[0] $p[1]; [Inp]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 120; SmoothTo $p[0] $p[1] $p[2] $p[3]; Start-Sleep -Milliseconds 120; [Inp]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 250 }
      'slide'  { SmoothTo $p[0] $p[1] $p[2] $p[3] }
      'wheel'  { [Inp]::mouse_event(0x800,0,0,[int]$p[0]*120,[UIntPtr]::Zero); Start-Sleep -Milliseconds 150 }
      'key'    { $ks = $p[0] -split '\+'; foreach($k in $ks){ KD $k; Start-Sleep -Milliseconds 30 }; [array]::Reverse($ks); foreach($k in $ks){ KU $k; Start-Sleep -Milliseconds 30 }; Start-Sleep -Milliseconds 200 }
      'kdown'  { KD $p[0]; Start-Sleep -Milliseconds 60 }
      'kup'    { KU $p[0]; Start-Sleep -Milliseconds 60 }
      'text'   { [System.Windows.Forms.SendKeys]::SendWait(($a[1] -replace '([+^%~(){}\[\]])','{$1}')); Start-Sleep -Milliseconds 200 }
      'wait'   { Start-Sleep -Milliseconds ([int]$p[0]) }
      'cap'    { & "$PSScriptRoot\cap.ps1" $p[0] $procId }
      'scap'   { & "$PSScriptRoot\cap.ps1" $p[0] $procId -screen }
      default  { "unknown cmd $($a[0])" }
    }
  }
  $fp=0; [Inp]::GetWindowThreadProcessId([Inp]::GetForegroundWindow(),[ref]$fp) | Out-Null; "foreground pid=$fp"
} finally { foreach($k in 'ctrl','shift','alt'){ KU $k }; Remove-Item "$((Get-Location).Path)\temp\ue_shots\lock" -Force -ErrorAction SilentlyContinue }
