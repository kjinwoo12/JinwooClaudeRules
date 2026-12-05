# usage: place.ps1 hwnd [x y w h] -> move window on monitor 2 without activating, keep it at the bottom of the z-order
param([long]$hwnd, [int]$x=1920, [int]$y=0, [int]$w=1920, [int]$h=1040)
Add-Type @"
using System; using System.Runtime.InteropServices;
public class Pl { [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h,IntPtr a,int x,int y,int w,int hh,uint f); [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }
"@
[Pl]::SetProcessDPIAware() | Out-Null
[Pl]::SetWindowPos([IntPtr]$hwnd, [IntPtr]1, $x, $y, $w, $h, 0x0010) | Out-Null
