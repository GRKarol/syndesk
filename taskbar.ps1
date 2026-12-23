param(
  [string]$Mode = "daemon",   # daemon | restore
  [int]$ParentPid = 0,
  [string]$DataDir = ""       # osobny folder danych (kopia testowa); puste = %APPDATA%\SynDesk
)
# Calkowicie chowa pasek zadan Windows (autohide + ukrycie okna) i pilnuje, zeby sie nie pojawil.
# Gdy proces nadrzedny (SynDesk) zniknie, pasek wraca do pierwotnego stanu.
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class TB {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("shell32.dll")] public static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA { public uint cbSize; public IntPtr hWnd; public uint cb; public uint edge; public RECT rc; public IntPtr lParam; }
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a, uint b, ref RECT r, uint f);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  public static RECT GetWork() { RECT r = new RECT(); SystemParametersInfo(0x30, 0, ref r, 0); return r; }
  public static void SetWork(int l, int t, int r2, int b) { RECT r = new RECT(); r.l = l; r.t = t; r.r = r2; r.b = b; SystemParametersInfo(0x2F, 0, ref r, 2); }
  public static int GetState() { APPBARDATA d = new APPBARDATA(); d.cbSize = (uint)Marshal.SizeOf(d); d.hWnd = FindWindow("Shell_TrayWnd", null); return (int)SHAppBarMessage(4, ref d).ToUInt32(); }
  public static void SetState(int s) { APPBARDATA d = new APPBARDATA(); d.cbSize = (uint)Marshal.SizeOf(d); d.hWnd = FindWindow("Shell_TrayWnd", null); d.lParam = (IntPtr)s; SHAppBarMessage(10, ref d); }
}
"@

if (-not $DataDir) { $DataDir = $env:SYNDESK_DATA_DIR }
$dir = if ($DataDir) { $DataDir } else { Join-Path $env:APPDATA "SynDesk" }
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$stateFile = Join-Path $dir "taskbar.state"
$workFile = Join-Path $dir "workarea.state"
$logFile = Join-Path $dir "taskbar.log"
$pidFile = Join-Path $dir "syndesk.pid"
# SynDesk wylaczony albo ukryty celowo: konczymy od razu, zamiast chowac pasek z powrotem
$offFiles = (Join-Path $dir "taskbar.off"), (Join-Path $dir "quit.flag")
function Is-Off { foreach ($f in $offFiles) { if (Test-Path -LiteralPath $f) { return $true } }; return $false }
function Log($m) { try { if ((Test-Path $logFile) -and (Get-Item $logFile).Length -gt 60000) { Remove-Item $logFile -Force }; Add-Content -Path $logFile -Value ("{0} {1}" -f (Get-Date -Format HH:mm:ss), $m) } catch {} }

function Restore-Work {
  if (Test-Path $workFile) {
    $v = (Get-Content $workFile -Raw).Trim().Split(',') | % { [int]$_ }
    if ($v.Count -eq 4) { [TB]::SetWork($v[0], $v[1], $v[2], $v[3]) }
    Remove-Item $workFile -Force -ErrorAction SilentlyContinue
  }
}
# Autoukrywanie tylko w pamieci Explorera: zwalnia obszar roboczy (zmaksymalizowane okna wypelniaja ekran),
# a rejestr dostaje z powrotem pierwotna wartosc, wiec po twardym wylaczeniu nic nie zostaje.
$sr = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StuckRects3'
$markFile = Join-Path $dir "autohide.mem"
$origFile = Join-Path $dir "stuckrects.orig"
function Get-SR { try { ,[byte[]](Get-ItemProperty -Path $sr -Name Settings -ErrorAction Stop).Settings } catch { $null } }
function Put-SR($b) { if ($b) { try { Set-ItemProperty -Path $sr -Name Settings -Value ([byte[]]$b) -Type Binary -ErrorAction Stop } catch {} } }
function Read-Orig {
  if (-not (Test-Path $origFile)) { return $null }
  $h = (Get-Content $origFile -Raw).Trim(); $o = New-Object byte[] ([int]($h.Length / 2))
  for ($i = 0; $i -lt $o.Length; $i++) { $o[$i] = [Convert]::ToByte($h.Substring(2 * $i, 2), 16) }
  ,$o
}
# Explorer czasem nie zdazy przelaczyc autoukrywania. Dlatego: ustaw, sprawdz odczytem, ponow. Zwraca $true dopiero, gdy odczyt sie zgadza.
function Set-AutoHide([bool]$on, [int]$tries = 5) {
  for ($n = 1; $n -le $tries; $n++) {
    $cur = [TB]::GetState()
    if ((($cur -band 1) -ne 0) -eq $on) { return $true }
    if ($on) { [TB]::SetState($cur -bor 1) } else { [TB]::SetState($cur -band (-bnot 1)) }
    for ($i = 0; $i -lt 7; $i++) { Start-Sleep -Milliseconds 100; if ((([TB]::GetState() -band 1) -ne 0) -eq $on) { return $true } }
    Log "autoukrywanie on=$on nie weszlo, proba $n"
  }
  return $false
}
# Demon i "restore" to dwa procesy. Bez wspolnej blokady jeden potrafil wlaczyc autoukrywanie tuz po tym, jak drugi skasowal znacznik.
$stMtx = New-Object System.Threading.Mutex($false, "Local\SynDeskTaskbarState")
function Enter-St { try { $stMtx.WaitOne(3500) } catch [System.Threading.AbandonedMutexException] { $true } }
function Exit-St($o) { if ($o) { try { $stMtx.ReleaseMutex() } catch {} } }
function Force-AutoHide {
  if (([TB]::GetState() -band 1) -ne 0) { return }
  $o = Enter-St
  try {
    if (Is-Off) { return }   # w miedzyczasie ktos wylaczyl SynDeska
    if (-not (Test-Path $markFile)) {
      $b = Get-SR
      if ($b) { (($b | % { $_.ToString('x2') }) -join '') | Out-File $origFile -Encoding ascii }
      'x' | Out-File $markFile -Encoding ascii
    }
    [void](Set-AutoHide $true 1); Start-Sleep -Milliseconds 400
    Put-SR (Read-Orig)
  } finally { Exit-St $o }
}
function Show-Bars {
  foreach ($c in "Shell_TrayWnd", "Shell_SecondaryTrayWnd") {
    $h = [TB]::FindWindow($c, [NullString]::Value)
    if ($h -ne [IntPtr]::Zero) { [void][TB]::ShowWindow($h, 5) }
  }
}
function Restore-Taskbar {
  Log ("restore start state=" + [TB]::GetState() + " mark=" + (Test-Path $markFile))
  Show-Bars   # najpierw widoczny pasek, dopiero potem ponawianie autoukrywania, ktore moze potrwac
  Restore-Work
  $o = Enter-St
  try {
    if (Test-Path $markFile) {
      $okOff = Set-AutoHide $false
      Start-Sleep -Milliseconds 300
      if ($okOff -and (([TB]::GetState() -band 1) -ne 0)) { $okOff = Set-AutoHide $false 2 }   # Explorer potrafi cofnac zmiane po chwili
      Put-SR (Read-Orig)
      # znacznik znika tylko po potwierdzonym oddaniu paska; inaczej nastepny start albo "Przywroc Windows.bat" dokonczy robote
      if ($okOff) { Remove-Item $markFile, $origFile -Force -ErrorAction SilentlyContinue } else { Log "UWAGA: autoukrywanie dalej wlaczone, znacznik zostaje" }
    }
  } finally { Exit-St $o }
  if (Test-Path $stateFile) {
    $orig = [int](Get-Content $stateFile -Raw)
    [TB]::SetState($orig)
    Remove-Item $stateFile -Force -ErrorAction SilentlyContinue
  }
  Show-Bars
  Log ("restore done state=" + [TB]::GetState())
}

if ($Mode -eq "restore") { Log "mode restore"; Restore-Taskbar; exit 0 }
# jedna kopia daemona; kolejne uruchomienia tylko konczymy (SynDesk i tak zapisal swoj PID do pliku)
$mtx = New-Object System.Threading.Mutex($false, "Local\SynDeskTaskbarDaemon")
$own = $false
try { $own = $mtx.WaitOne(4000) } catch [System.Threading.AbandonedMutexException] { $own = $true }   # poprzedni demon mogl wlasnie oddawac pasek
if (-not $own) { Log "daemon juz dziala"; exit 0 }
Log ("daemon start parent=" + $ParentPid)

# Pasek jest ukrywany oknem (SW_HIDE) i ma autoukrywanie wylacznie w pamieci Explorera (patrz wyzej).
# Po restarcie albo twardym wylaczeniu rejestr jest nietkniety, wiec pasek wraca sam.
if (Test-Path $stateFile) { Restore-Taskbar }
if ((Test-Path $markFile) -and (([TB]::GetState() -band 1) -eq 0)) { Remove-Item $markFile, $origFile -Force -ErrorAction SilentlyContinue }

$gone = 0
try {
  while ($true) {
    if (Is-Off) { Log 'wylaczone celowo'; break }
    # kogo pilnujemy: PID z pliku (daemon dziala poza SynDesk, wiec przezyje jego awarie) albo -ParentPid
    $watch = $ParentPid
    if ($watch -le 0) { try { $watch = [int](Get-Content $pidFile -ErrorAction Stop | Select-Object -First 1) } catch { $watch = 0 } }
    $alive = ($watch -gt 0 -and (Get-Process -Id $watch -ErrorAction SilentlyContinue))
    if (-not $alive) {
      # plik z PID bywa chwilowo pusty albo stary przy restarcie SynDesk: patrzymy, czy dziala jakikolwiek proces SynDesk
      $any = $false
      try { $any = [bool](Get-CimInstance Win32_Process -Filter "Name='electron.exe' OR Name='SynDesk.exe'" -ErrorAction Stop | ? { $_.CommandLine -match 'SynDesk' } | Select-Object -First 1) } catch {}
      $alive = $any
    }
    if ($alive) { $gone = 0 } else { $gone++ }
    if ($gone -ge 3) { Log "SynDesk zniknal (pid=$watch)"; break }
    Force-AutoHide
    foreach ($c in "Shell_TrayWnd", "Shell_SecondaryTrayWnd") {
      $h = [TB]::FindWindow($c, [NullString]::Value)
      if ($h -ne [IntPtr]::Zero -and [TB]::IsWindowVisible($h)) { [void][TB]::ShowWindow($h, 0) }
    }
    # znak zycia dopiero PO schowaniu paska: SynDesk zdejmuje zaslone, gdy go zobaczy
    try { Set-Content -Path (Join-Path $dir "taskbar.hb") -Value (Get-Date).Ticks -ErrorAction Stop } catch {}
    Start-Sleep -Milliseconds 1500
  }
} catch { Log ("ERR " + $_.Exception.Message) } finally {
  Log "finally"
  Restore-Taskbar
}
