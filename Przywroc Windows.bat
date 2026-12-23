@echo off
rem Awaryjne przywrocenie zwyklego pulpitu i paska zadan. Mozna odpalic w kazdej chwili.
if not exist "%APPDATA%\SynDesk" mkdir "%APPDATA%\SynDesk"
echo.>"%APPDATA%\SynDesk\quit.flag"
taskkill /f /im SynDesk.exe >nul 2>&1
rem wersja z folderu projektu dziala jako electron.exe: zamykamy tylko procesy SynDeska, nie inne programy
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-CimInstance Win32_Process -Filter \"Name='electron.exe'\" | Where-Object { $_.CommandLine -match 'SynDesk' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1
rem SynDeskBoot.exe: wylacza wpis powloki, oddaje pasek i ikony; skrypty nizej robia to samo, gdyby pliku nie bylo
set "SB=%APPDATA%\SynDesk\boot\SynDeskBoot.exe"
if not exist "%SB%" set "SB=%~dp0bin\SynDeskBoot.exe"
if exist "%SB%" start "" /wait "%SB%" --shell-off
if exist "%SB%" start "" /wait "%SB%" --restore
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0shell.ps1" -Mode disable >nul
tasklist /fi "imagename eq explorer.exe" | find /i "explorer.exe" >nul || start "" explorer.exe
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0taskbar.ps1" -Mode restore
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0attach.ps1" -Icons show
echo Gotowe. Pasek zadan i ikony pulpitu wrocily.
timeout /t 2 >nul
