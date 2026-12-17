@echo off
setlocal
title Whiteout by Team Heisenet
cd /d "%~dp0"
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo Install Node.js 24 LTS from nodejs.org and try again.
    pause
    exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
    call npm.cmd ci
    if errorlevel 1 goto failed
)
call npm.cmd run build
if errorlevel 1 goto failed
set "HOST=127.0.0.1"
set "PORT=4173"
echo Open http://127.0.0.1:4173/ once the server is ready.
echo This server runs locally. Press Ctrl+C to stop it.
call npm.cmd start
if errorlevel 1 goto failed
exit /b 0

:failed
echo Could not start Whiteout. Check the message above and see docs\monish.md.
pause
exit /b 1
