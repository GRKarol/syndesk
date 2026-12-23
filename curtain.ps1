param([string]$DataDir = "", [int]$MaxSec = 20)
# Zaslona przy logowaniu: sama tapeta na pelnym ekranie, zanim wstanie SynDesk, zeby nie bylo widac starego pulpitu.
# Znika, gdy pojawi sie ready.flag, po kliknieciu, po klawiszu albo po MaxSec sekund. Niczego w Windows nie zmienia.
try {
  if (-not $DataDir) { $DataDir = Join-Path $env:APPDATA 'SynDesk' }
  $ready = Join-Path $DataDir 'ready.flag'
  if (Test-Path -LiteralPath $ready) { exit 0 }
  $cfgFile = Join-Path $DataDir 'config.json'
  if (-not (Test-Path -LiteralPath $cfgFile)) { exit 0 }
  $cfg = [IO.File]::ReadAllText($cfgFile, [Text.Encoding]::UTF8) | ConvertFrom-Json
  if ($cfg.curtain -eq $false) { exit 0 }
  if ($MaxSec -lt 1 -or $MaxSec -gt 30) { $MaxSec = 20 }

  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  Add-Type -Name Dpi -Namespace Syn -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);'
  [void][Syn.Dpi]::SetProcessDPIAware()

  $file = $cfg.wallpaper; $lock = Join-Path $DataDir 'lock.png'
  if ($cfg.lockSync -and (Test-Path -LiteralPath $lock)) { $file = $lock }
  $img = $null
  if ($file -and (Test-Path -LiteralPath $file)) {
    try { $ms = New-Object IO.MemoryStream (,[IO.File]::ReadAllBytes($file)); $img = [Drawing.Image]::FromStream($ms) } catch { $img = $null }
  }

  $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds
  $f = New-Object Windows.Forms.Form
  $f.FormBorderStyle = 'None'; $f.StartPosition = 'Manual'; $f.Bounds = $b; $f.TopMost = $true; $f.ShowInTaskbar = $false
  $f.BackColor = [Drawing.Color]::FromArgb(8, 8, 12); $f.KeyPreview = $true; $f.Text = 'SynDesk start'
  if ($img) {
    # jak "cover" w CSS: wypelnia ekran i zachowuje proporcje
    $bmp = New-Object Drawing.Bitmap $b.Width, $b.Height
    $g = [Drawing.Graphics]::FromImage($bmp); $g.InterpolationMode = 'HighQualityBilinear'
    $s = [Math]::Max($b.Width / $img.Width, $b.Height / $img.Height); $w = $img.Width * $s; $h = $img.Height * $s
    $g.DrawImage($img, [single](($b.Width - $w) / 2), [single](($b.Height - $h) / 2), [single]$w, [single]$h); $g.Dispose()
    $f.BackgroundImage = $bmp
  }
  $script:end = [DateTime]::UtcNow.AddSeconds($MaxSec)
  $f.Add_Click({ $f.Close() }); $f.Add_KeyDown({ $f.Close() })
  $t = New-Object Windows.Forms.Timer; $t.Interval = 150
  $t.Add_Tick({ if ((Test-Path -LiteralPath $ready) -or [DateTime]::UtcNow -gt $script:end) { $t.Stop(); $f.Close() } })
  $t.Start()
  # proces startuje ukryty (SW_HIDE), wiec okno pokazujemy jawnie drugim wywolaniem
  $f.Show(); [void][Syn.Dpi]::ShowWindow($f.Handle, 5)
  [Windows.Forms.Application]::Run($f)
} catch { }
exit 0
