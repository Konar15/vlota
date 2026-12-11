@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === VLOTA: budowanie instalatora (wymaga Node.js 18+) ===
call npm install || goto :err
call npm run dist || goto :err
echo.
echo Gotowe! Instalator: dist\VLOTA-Setup-1.0.0.exe
explorer dist
pause
exit /b 0
:err
echo Blad podczas budowania.
pause
exit /b 1
