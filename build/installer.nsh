; Odinstalowanie i aktualizacja: najpierw oddajemy pasek zadan i ikony, dopiero potem znikaja pliki.
!macro customUnInstall
  CreateDirectory "$APPDATA\SynDesk"
  FileOpen $0 "$APPDATA\SynDesk\quit.flag" w
  FileClose $0
  nsExec::Exec '"$APPDATA\SynDesk\boot\SynDeskBoot.exe" --restore'
  Pop $0
  nsExec::Exec 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\app\taskbar.ps1" -Mode restore'
  Pop $0
  nsExec::Exec 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\app\attach.ps1" -Icons show'
  Pop $0
  ${ifNot} ${isUpdated}
    nsExec::Exec '"$APPDATA\SynDesk\boot\SynDeskBoot.exe" --shell-off'
    Pop $0
    nsExec::Exec 'schtasks.exe /delete /tn "SynDesk start" /f'
    Pop $0
    RMDir /r "$APPDATA\SynDesk\boot"
    ; pulpit domyslny: bez tego po odinstalowaniu Windows szukalby programu, ktorego nie ma
    nsExec::Exec 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\app\shell.ps1" -Mode disable'
    Pop $0
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "app.syndesk.desktop"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.SynDesk"
  ${endIf}
!macroend
