param([int]$ParentPid = 0)
# Odczyt "teraz gra" z Windows (SMTC): Spotify, a jak go nie ma, dowolny odtwarzacz.
# Wypisuje linie JSON przy kazdej zmianie (co 2 s, gdy gra). Komendy przychodza ze stdin (playpause | next | prev | seek:SEKUNDY).
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); [void]$t.Wait(-1); $t.Result }

$mgrType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$propType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
$strType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$mgr = Await ($mgrType::RequestAsync()) $mgrType

$dir = if ($env:SYNDESK_DATA_DIR) { $env:SYNDESK_DATA_DIR } else { Join-Path $env:APPDATA 'SynDesk' }
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$cover = Join-Path $dir 'cover.png'
$lastKey = ''; $cv = 0

function Pick {
  $best = $null
  foreach ($s in $mgr.GetSessions()) {
    if ($s.SourceAppUserModelId -match 'Spotify') { return $s }
    if (-not $best) { $best = $s }
  }
  if ($best) { return $best }
  return $mgr.GetCurrentSession()
}

# Polecenia przychodza ze stdin: czekamy na linie zamiast sprawdzac plik dwa razy na sekunde. Koniec stdin = SynDesk zamkniety.
$in = New-Object System.IO.StreamReader([Console]::OpenStandardInput())
$wait = $in.ReadLineAsync()
$lastOut = ''
while ($true) {
  $s = Pick
  $playing = $false
  if ($s) {
    $p = Await ($s.TryGetMediaPropertiesAsync()) $propType
    $key = "$($p.Title)|$($p.Artist)"
    if ($key -ne $lastKey) {
      $lastKey = $key
      try {
        $ref = $p.Thumbnail
        if ($ref) {
          $st = Await ($ref.OpenReadAsync()) $strType
          $net = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($st)
          $fs = [System.IO.File]::Create($cover)
          $net.CopyTo($fs); $fs.Close(); $net.Close()
          if ((Get-Item $cover).Length -gt 1000) { $cv++ }
        }
      } catch {}
    }
    $info = $s.GetPlaybackInfo()
    $tl = $s.GetTimelineProperties()
    $playing = ("$($info.PlaybackStatus)" -eq 'Playing')
    $o = [ordered]@{
      ok = $true; title = "$($p.Title)"; artist = "$($p.Artist)"; album = "$($p.AlbumTitle)"
      playing = $playing
      pos = [math]::Round($tl.Position.TotalSeconds, 1); dur = [math]::Round($tl.EndTime.TotalSeconds, 1)
      app = "$($s.SourceAppUserModelId)"; cv = $cv
    }
    $line = $o | ConvertTo-Json -Compress
  } else { $line = '{"ok":false}' }
  # ta sama tresc nie idzie drugi raz: pulpit nie ma wtedy czego przerysowywac
  if ($line -ne $lastOut) { $lastOut = $line; [Console]::Out.WriteLine($line); [Console]::Out.Flush() }
  if ($wait.Wait($(if ($playing) { 2000 } else { 4000 }))) {
    $c = $wait.Result
    if ($null -eq $c) { break }
    $wait = $in.ReadLineAsync()
    $c = $c.Trim(); $lastOut = ''
    if ($s) {
      if ($c -eq 'playpause') { [void](Await ($s.TryTogglePlayPauseAsync()) ([bool])) }
      elseif ($c -eq 'next') { [void](Await ($s.TrySkipNextAsync()) ([bool])) }
      elseif ($c -eq 'prev') { [void](Await ($s.TrySkipPreviousAsync()) ([bool])) }
      elseif ($c -like 'seek:*') { [void](Await ($s.TryChangePlaybackPositionAsync([int64]([double]$c.Substring(5) * 10000000))) ([bool])) }
      Start-Sleep -Milliseconds 250
    }
  }
}
