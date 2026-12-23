param(
  [Int64]$Hwnd = 0,
  [string]$Icons = "keep"   # hide | show | keep
)
# Podpina okno SynDesk pod warstwe tapety pulpitu (za ikonami) i opcjonalnie chowa/pokazuje ikony pulpitu.
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class SynW {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint t, out IntPtr r);
  [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr c, IntPtr p);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
}
"@

$prog = [SynW]::FindWindow("Progman", [NullString]::Value)
$r = [IntPtr]::Zero
[void][SynW]::SendMessageTimeout($prog, 0x052C, [IntPtr]0xD, [IntPtr]0x1, 0, 1000, [ref]$r)

$script:worker = [IntPtr]::Zero
$script:defview = [IntPtr]::Zero
$cb = [SynW+EnumProc]{
  param($h, $l)
  $d = [SynW]::FindWindowEx($h, [IntPtr]::Zero, "SHELLDLL_DefView", [NullString]::Value)
  if ($d -ne [IntPtr]::Zero) {
    $script:defview = $d
    $script:worker = [SynW]::FindWindowEx([IntPtr]::Zero, $h, "WorkerW", [NullString]::Value)
  }
  return $true
}
[void][SynW]::EnumWindows($cb, [IntPtr]::Zero)

# Windows 11 24H2+: DefView i WorkerW sa dziecmi Progmana
if ($script:defview -eq [IntPtr]::Zero) {
  $script:defview = [SynW]::FindWindowEx($prog, [IntPtr]::Zero, "SHELLDLL_DefView", [NullString]::Value)
}
if ($script:worker -eq [IntPtr]::Zero) {
  $script:worker = [SynW]::FindWindowEx($prog, [IntPtr]::Zero, "WorkerW", [NullString]::Value)
}

if ($Icons -ne "keep" -and $script:defview -ne [IntPtr]::Zero) {
  $lv = [SynW]::FindWindowEx($script:defview, [IntPtr]::Zero, "SysListView32", [NullString]::Value)
  if ($lv -ne [IntPtr]::Zero) {
    if ($Icons -eq "hide") { [void][SynW]::ShowWindow($lv, 0) } else { [void][SynW]::ShowWindow($lv, 5) }
  }
}

if ($Hwnd -ne 0) {
  $parent = $script:worker
  if ($parent -eq [IntPtr]::Zero) { Write-Output "fail:no-worker"; exit 0 }
  $old = [SynW]::SetParent([IntPtr]$Hwnd, $parent)
  if ($old -eq [IntPtr]::Zero) { Write-Output "fail:setparent"; exit 0 }
  Write-Output "ok"
} else {
  Write-Output "done"
}
