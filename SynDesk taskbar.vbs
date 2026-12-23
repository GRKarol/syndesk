' Daemon paska zadan: osobny proces, niezalezny od SynDesk (uruchamia go zadanie "SynDesk taskbar")
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
' argumenty (opcjonalne): folder danych, PID programu
extra = ""
If WScript.Arguments.Count > 1 Then extra = " -ParentPid " & CLng(WScript.Arguments(1)) & " -DataDir """ & WScript.Arguments(0) & """"
sh.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & dir & "\taskbar.ps1"" -Mode daemon" & extra, 0, False
