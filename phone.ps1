param([string]$Cmd = 'status', [string]$Arg = '')
# Lacze z telefonem (Phone Link): stan, przelaczanie kart, ekran telefonu, udostepnianie plikow. Wszystko przez UI Automation.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$AE = [Windows.Automation.AutomationElement]

function Win {
  $p = Get-Process PhoneExperienceHost | Where-Object MainWindowHandle -ne 0 | Select-Object -First 1
  if ($p) { return $AE::FromHandle($p.MainWindowHandle) } return $null
}
function ById($root, $id) { $root.FindFirst('Descendants', (New-Object Windows.Automation.PropertyCondition($AE::AutomationIdProperty, $id))) }
function Open {
  $w = Win
  if (-not $w) { Start-Process explorer.exe 'shell:AppsFolder\Microsoft.YourPhone_8wekyb3d8bbwe!App'; for ($i = 0; $i -lt 30 -and -not $w; $i++) { Start-Sleep -Milliseconds 200; $w = Win } }
  else { Start-Process explorer.exe 'shell:AppsFolder\Microsoft.YourPhone_8wekyb3d8bbwe!App' }
  return $w
}

switch ($Cmd) {
  'status' {
    $w = Win
    $run = [bool](Get-Process PhoneExperienceHost)
    if (-not $w) { "{`"run`":$($run.ToString().ToLower()),`"open`":false}"; break }
    $n = (ById $w 'PhoneNameTextBlock').Current.Name
    $s = (ById $w 'ConnectivityStatusTextBlock').Current.Name
    if (-not $s) { $s = (ById $w 'ConnectivityCardOpenButton').Current.Name }
    $m = (ById $w 'MessagingNodeAutomationId').Current.Name
    $u = 0; if ($m -match 'Nieprzeczytane elementy: (\d+)|Unread items: (\d+)') { $u = [int]("$($Matches[1])$($Matches[2])") }
    $o = [ordered]@{ run = $true; open = $true; name = "$n"; state = "$s"; unread = $u }
    ConvertTo-Json $o -Compress
  }
  'tab' {
    $w = Open; if (-not $w) { '{"ok":false}'; break }
    Start-Sleep -Milliseconds 250
    $e = ById $w $Arg
    if ($e) { try { $e.GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Select() } catch { try { $e.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke() } catch {} } }
    if ($Arg -eq 'MessagingNodeAutomationId' -and $env:SYN_NEW -eq '1') { Start-Sleep -Milliseconds 300; $b = ById $w 'NewMessageButton'; if ($b) { $b.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke() } }
    '{"ok":true}'
  }
  'screen' {
    $w = Open; if (-not $w) { '{"ok":false}'; break }
    Start-Sleep -Milliseconds 300
    $b = ById $w 'PhoneIcon'
    if ($b) { $b.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke(); '{"ok":true}' } else { '{"ok":false}' }
  }
  'share' {
    # okno Udostepnij Windows dla pliku; na liscie jest Lacze z telefonem
    $f = Get-Item -LiteralPath $Arg; if (-not $f) { '{"ok":false}'; break }
    $sh = New-Object -ComObject Shell.Application
    $it = $sh.NameSpace($f.DirectoryName).ParseName($f.Name)
    $v = $it.Verbs() | Where-Object { $_.Name -replace '&', '' -match '^(Udostępnij|Share)$' } | Select-Object -First 1
    if ($v) { $v.DoIt(); Start-Sleep 4; '{"ok":true}' } else { '{"ok":false}' }
  }
}
