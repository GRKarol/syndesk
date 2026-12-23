@echo off
rem Buduje instalator SynDesk dla Windows x64 (dist\SynDesk-Setup-*.exe). Uruchamiac w KOPII projektu, nie w folderze,
rem z ktorego dziala SynDesk: "npm ci" zaklada node_modules od nowa. Wymaga Node 22 lub nowszego i internetu.
setlocal
cd /d "%~dp0"
set CSC_IDENTITY_AUTO_DISCOVERY=false
call npm ci || goto :err
call npm test || goto :err
if exist dist rmdir /s /q dist
call npm run installer || goto :err
rem kontrola prywatnosci: nazwa uzytkownika i sciezka profilu nie moga trafic do paczki
findstr /s /i /m /c:"%USERNAME%" /c:"%USERPROFILE%" dist\win-unpacked\resources\app\*.js dist\win-unpacked\resources\app\*.html dist\win-unpacked\resources\app\*.json dist\win-unpacked\resources\app\*.ps1 dist\win-unpacked\resources\app\*.vbs dist\win-unpacked\resources\app\*.bat && goto :priv
dir dist\*.exe
echo Gotowe.
exit /b 0
:priv
echo UWAGA: w plikach powyzej jest nazwa uzytkownika. Nie wysylaj instalatora, najpierw sprawdz te pliki.
exit /b 2
:err
echo Budowanie nie wyszlo, patrz komunikat powyzej.
exit /b 1
