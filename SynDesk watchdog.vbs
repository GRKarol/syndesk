' SynDesk: straznik. Co kilka minut sprawdza, czy program dziala; jesli nie (awaria, zabicie procesu), odpala go.
' Nie odpala, gdy program zamknieto swiadomie (flaga quit.flag w %APPDATA%\\SynDesk).
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
flag = sh.ExpandEnvironmentStrings("%APPDATA%") & "\SynDesk\quit.flag"
logp = dir & "\boot.log"
Sub L(t)
  On Error Resume Next
  Set f = fso.OpenTextFile(logp, 8, True)
  f.WriteLine Now & " " & t
  f.Close
End Sub
If fso.FileExists(flag) Then WScript.Quit 0
Set e = wmi.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE Name='explorer.exe'")
If e.Count = 0 Then WScript.Quit 0
Set c = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name='electron.exe'")
For Each p In c
  If Not IsNull(p.CommandLine) Then
    If InStr(1, p.CommandLine, "SynDesk", 1) > 0 Then WScript.Quit 0
  End If
Next
L "straznik: SynDesk nie dziala, uruchamiam"
b0 = sh.ExpandEnvironmentStrings("%APPDATA%") & "\SynDesk\boot"
If fso.FileExists(b0 & "\SynDeskBoot.exe") And fso.FileExists(sh.ExpandEnvironmentStrings("%APPDATA%") & "\SynDesk\boot.ini") Then
  sh.Run """" & b0 & "\SynDeskBoot.exe"" --boot", 0, False
  WScript.Quit 0
End If
sh.CurrentDirectory = dir
sh.Run """" & dir & "\node_modules\electron\dist\electron.exe"" """ & dir & """", 0, False
