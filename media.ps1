param([int]$ParentPid = 0)
# Odczyt "teraz gra" z Windows (SMTC): Spotify, a jak go nie ma, dowolny odtwarzacz.
# Co ~1 s wypisuje jedna linie JSON. Komendy przychodza przez plik media.cmd (playpause | next | prev).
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
$cmdFile = Join-Path $dir 'media.cmd'
$cover = Join-Path $dir 'cover.png'
$lastKey = ''; $cv = 0; $tick = 0

function Pick {
  $best = $null
  foreach ($s in $mgr.GetSessions()) {
    if ($s.SourceAppUserModelId -match 'Spotify') { return $s }
    if (-not $best) { $best = $s }
  }
  if ($best) { return $best }
  return $mgr.GetCurrentSession()
}

while ($true) {
  if ($ParentPid -gt 0 -and -not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) { break }
  $s = Pick
  if (Test-Path $cmdFile) {
    $c = (Get-Content $cmdFile -Raw).Trim()
    Remove-Item $cmdFile -Force
    $cmdDone = $true
    if ($s) {
      if ($c -eq 'playpause') { [void](Await ($s.TryTogglePlayPauseAsync()) ([bool])) }
      elseif ($c -eq 'next') { [void](Await ($s.TrySkipNextAsync()) ([bool])) }
      elseif ($c -eq 'prev') { [void](Await ($s.TrySkipPreviousAsync()) ([bool])) }
      elseif ($c -like 'seek:*') { [void](Await ($s.TryChangePlaybackPositionAsync([int64]([double]$c.Substring(5) * 10000000))) ([bool])) }
      $tick = 0
    }
  }
  if ($tick % 4 -eq 0 -or $cmdDone) {
    $cmdDone = $false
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
      $o = [ordered]@{
        ok = $true; title = "$($p.Title)"; artist = "$($p.Artist)"; album = "$($p.AlbumTitle)"
        playing = ("$($info.PlaybackStatus)" -eq 'Playing')
        pos = [math]::Round($tl.Position.TotalSeconds, 1); dur = [math]::Round($tl.EndTime.TotalSeconds, 1)
        app = "$($s.SourceAppUserModelId)"; cv = $cv
      }
      [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress))
    } else {
      [Console]::Out.WriteLine('{"ok":false}')
    }
    [Console]::Out.Flush()
  }
  Start-Sleep -Milliseconds 500
  $tick++
}
