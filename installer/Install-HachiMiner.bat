@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0Install-HachiMiner.ps1"
set "RESULT=%ERRORLEVEL%"
echo.
pause
exit /b %RESULT%
