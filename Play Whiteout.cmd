@echo off
setlocal
cd /d "%~dp0"
title WHITEOUT - Team Heisenet
echo WHITEOUT  /  MONISH R + JENIN JOHN S
echo.
echo This opens a temporary public Pinggy link to the compiled game.
echo Anyone with the link can open the game. Keep this window open to play.
echo Press Ctrl+C to cancel or to end your session.
echo.
where node.exe >nul 2>nul || goto :needsnode
where ssh.exe >nul 2>nul || goto :needsssh
if not exist node_modules\.bin\vite.cmd (
  call npm.cmd ci
  if errorlevel 1 goto :failed
)
call npm.cmd run build
if errorlevel 1 goto :failed
call npm.cmd run phone
if errorlevel 1 goto :failed
exit /b 0
:needsnode
echo Install Node.js 22.18 or later and try again.
goto :failed
:needsssh
echo Install OpenSSH Client from Windows Optional Features and try again.
:failed
echo Check the message above.
pause
exit /b 1
