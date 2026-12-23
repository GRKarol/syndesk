param(
  [string]$Mode = "status",     # status | enable | disable | launch
  [string]$Exe = "",            # program do uruchomienia (enable)
  [string]$AppDir = "",         # folder programu, gdy Exe to sam Electron (enable)
  [string]$DataDir = "",
  [string]$Reg = "HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Winlogon",   # testy podaja wlasny klucz
  [string]$Explorer = "",       # testy podaja atrape
  [int]$WaitSec = 45
)
# SynDesk zamiast Eksploratora po zalogowaniu. Tylko dla tego konta (HKCU), zadnych plikow systemowych nie rusza.
# Zasada: kazda watpliwosc konczy sie powrotem Eksploratora i WYLACZENIEM wariantu. Skrot powrotu: Ctrl+Alt+Shift+E.
$ErrorActionPreference = "Stop"
if (-not $DataDir) { $DataDir = if ($env:SYNDESK_DATA_DIR) { $env:SYNDESK_DATA_DIR } else { Join-Path $env:APPDATA "SynDesk" } }
if (-not $Explorer) { $Explorer = Join-Path $env:SystemRoot "explorer.exe" }
New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
$conf = Join-Path $DataDir "shell.json"; $tryFile = Join-Path $DataDir "shell.try"; $ready = Join-Path $DataDir "ready.flag"; $quit = Join-Path $DataDir "quit.flag"; $logFile = Join-Path $DataDir "shell.log"
function Log($m) { try { if ((Test-Path $logFile) -and (Get-Item $logFile).Length -gt 60000) { Remove-Item $logFile -Force }; Add-Content -Path $logFile -Value ("{0} {1}" -f (Get-Date -Format s), $m) } catch {} }
function Get-Shell { try { return [string](Get-ItemProperty -Path $Reg -Name Shell -ErrorAction Stop).Shell } catch { return "" } }
function Is-Ours($v) { return $v -like "*\shell.ps1*-Mode launch*" }
# usuwamy tylko swoj wpis; cudzy zostaje nietkniety
function Remove-Ours { if (Is-Ours (Get-Shell)) { Remove-ItemProperty -Path $Reg -Name Shell -Force }; Remove-Item $tryFile, $conf -Force -ErrorAction SilentlyContinue; return -not (Is-Ours (Get-Shell)) }

if ($Mode -eq "status") { $v = Get-Shell; if (Is-Ours $v) { "on" } elseif ($v -and $v -notmatch '^\s*(.*\\)?explorer\.exe\s*$') { "other" } else { "off" }; exit 0 }
if ($Mode -eq "disable") { if (Remove-Ours) { Log "wylaczone"; "off" } else { "error" }; exit 0 }
if ($Mode -eq "enable") {
  $me = $MyInvocation.MyCommand.Path; $old = Get-Shell
  if ($old -and -not (Is-Ours $old) -and $old -notmatch '^\s*(.*\\)?explorer\.exe\s*$') { "other"; exit 0 }
  # Winlogon dzieli wartosc po przecinkach, a cmd ma swoje znaki specjalne: z taka sciezka nie wlaczamy
  foreach ($p in $me, $Exe, $AppDir) { if ($p -match '[",%&^|<>!;]') { "path"; exit 0 } }
  if (-not (Test-Path -LiteralPath $Exe -PathType Leaf) -or ($AppDir -and -not (Test-Path -LiteralPath $AppDir)) -or -not (Test-Path -LiteralPath $Explorer)) { "path"; exit 0 }
  @{ exe = $Exe; app = $AppDir } | ConvertTo-Json | Set-Content -Path $conf -Encoding UTF8
  # gdyby ktos skasowal folder programu, cmd sam usuwa wpis i odpala Eksplorator
  $cmd = 'cmd.exe /d /c if exist "' + $me + '" (powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $me + '" -Mode launch) else (reg.exe delete "HKCU\Software\Microsoft\Windows NT\CurrentVersion\Winlogon" /v Shell /f & start "" explorer.exe)'
  if (-not (Test-Path $Reg)) { New-Item -Path $Reg -Force | Out-Null }
  New-ItemProperty -Path $Reg -Name Shell -Value $cmd -PropertyType String -Force | Out-Null
  Remove-Item $tryFile -Force -ErrorAction SilentlyContinue
  if ((Get-Shell) -eq $cmd) { Log "wlaczone"; "on" } else { Remove-Ours | Out-Null; "error" }; exit 0
}
if ($Mode -ne "launch") { "error"; exit 1 }

# ---- start sesji ----
$proc = $null
function Back($why) {
  Log ("powrot do Eksploratora: " + $why)
  # wpis musi zniknac PRZED startem Eksploratora: z obcym wpisem Shell otwiera tylko okno folderu, bez pulpitu i paska
  try { Remove-Ours | Out-Null } catch { Log ("wpis: " + $_) }
  for ($i = 0; $i -lt 3; $i++) {
    try { Start-Process -FilePath $Explorer } catch { Log ("explorer: " + $_) }
    for ($k = 0; $k -lt 40; $k++) { Start-Sleep -Milliseconds 250; try { if ([SH]::FindWindow("Shell_TrayWnd", $null) -ne [IntPtr]::Zero) { Log "Eksplorator dziala"; return } } catch { return } }
  }
  Log "pasek Eksploratora sie nie pojawil"
}
try {
  Add-Type @"
using System; using System.Runtime.InteropServices;
public class SH {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
  static bool D(int k) { return (GetAsyncKeyState(k) & 0x8000) != 0; }
  public static bool Hot() { return D(0x11) && D(0x12) && D(0x10) && D(0x45); }
}
"@
  if (Test-Path $tryFile) { Back "poprzedni start sie nie udal"; exit 0 }
  Set-Content -Path $tryFile -Value (Get-Date -Format s)
  $c = Get-Content -Path $conf -Raw -Encoding UTF8 | ConvertFrom-Json
  function Start-App {
    Remove-Item $ready, $quit -Force -ErrorAction SilentlyContinue
    $a = @(); if ($c.app) { $a += '"' + $c.app + '"' }; $a += "--shell"
    $script:proc = Start-Process -FilePath $c.exe -ArgumentList $a -PassThru
    $end = (Get-Date).AddSeconds($WaitSec)
    while ((Get-Date) -lt $end) {
      if (Test-Path $ready) { return "ok" }
      if ([SH]::Hot()) { return "skrot" }
      if ($script:proc.HasExited) { return "program zamknal sie przy starcie" }
      Start-Sleep -Milliseconds 100
    }
    return "brak gotowosci po $WaitSec s"
  }
  $r = Start-App
  if ($r -ne "ok") { if (-not $proc.HasExited -and $r -ne "skrot") { & taskkill.exe /t /f /pid $proc.Id | Out-Null }; Back $r; exit 0 }
  Remove-Item $tryFile -Force -ErrorAction SilentlyContinue; Log "SynDesk gotowy"
  $crash = 0
  while ($true) {
    if ([SH]::Hot()) { Back "skrot"; exit 0 }
    if ($proc.HasExited) {
      Start-Sleep -Seconds 3   # przy wylogowaniu Windows zamyka tez ten skrypt, wiec dalej juz nie dojdzie
      if (Test-Path $quit) { Back "SynDesk wylaczony"; exit 0 }
      $crash++; Log "SynDesk padl ($crash)"; if ($crash -gt 1) { Back "druga awaria"; exit 0 }
      $r = Start-App; if ($r -ne "ok") { Back $r; exit 0 }
    }
    Start-Sleep -Milliseconds 120
  }
} catch { Log ("blad: " + $_); Back "blad"; exit 0 }
