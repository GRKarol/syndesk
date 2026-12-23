' SynDesk: start przy logowaniu z ponawianiem i logiem (bez okien)
' od wersji 1.5 cala robote robi SynDeskBoot.exe (zaslona od razu, zwykly priorytet, pasek); reszta tego skryptu to droga zapasowa, gdy pliku nie ma
Set fs0 = CreateObject("Scripting.FileSystemObject")
Set sh0 = CreateObject("WScript.Shell")
b0 = sh0.ExpandEnvironmentStrings("%APPDATA%") & "\SynDesk\boot"
If fs0.FileExists(b0 & "\SynDeskBoot.exe") And fs0.FileExists(sh0.ExpandEnvironmentStrings("%APPDATA%") & "\SynDesk\boot.ini") Then
  sh0.Run """" & b0 & "\SynDeskBoot.exe"" --boot", 0, False
  WScript.Quit 0
End If
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
logp = dir & "\boot.log"
Sub L(t)
  On Error Resume Next
  Set f = fso.OpenTextFile(logp, 8, True)
  f.WriteLine Now & " " & t
  f.Close
End Sub
Function Up()
  Up = False
  Set c = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name='electron.exe'")
  For Each p In c
    If Not IsNull(p.CommandLine) Then
      If InStr(1, p.CommandLine, "SynDesk", 1) > 0 Then Up = True
    End If
  Next
End Function
' drugi bezpiecznik: gdyby okno zaslony zawislo, konczymy jego proces
Sub KillCurtain()
  On Error Resume Next
  Set cc = wmi.ExecQuery("SELECT * FROM Win32_Process WHERE Name='powershell.exe'")
  For Each p In cc
    If Not IsNull(p.CommandLine) Then
      If InStr(1, p.CommandLine, "curtain.ps1", 1) > 0 Then p.Terminate
    End If
  Next
End Sub
L "start launchera"
n = 0
Do While n < 60
  Set e = wmi.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE Name='explorer.exe'")
  If e.Count > 0 Then Exit Do
  WScript.Sleep 1000
  n = n + 1
Loop
L "explorer po " & n & " s"
sh.CurrentDirectory = dir
For i = 1 To 6
  If Up() Then
    L "dziala (proba " & i & ")"
    WScript.Quit 0
  End If
  L "uruchamiam, proba " & i
  extra = ""
  If i = 1 Then
    ' zaslona z tapeta stoi, zanim wstanie Electron; znika, gdy pulpit zglosi gotowosc, najpozniej po 20 s
    On Error Resume Next
    ready = sh.ExpandEnvironmentStrings("%APPDATA%") & "\SynDesk\ready.flag"
    If fso.FileExists(ready) Then fso.DeleteFile ready, True
    sh.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & dir & "\curtain.ps1""", 0, False
    On Error GoTo 0
    extra = " --boot"
  End If
  sh.Run """" & dir & "\node_modules\electron\dist\electron.exe"" """ & dir & """" & extra, 0, False
  WScript.Sleep 25000
  If i = 1 Then KillCurtain
Next
If Up() Then L "dziala na koncu" Else L "NIE WSTAL po 6 probach"