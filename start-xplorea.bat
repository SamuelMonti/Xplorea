@echo off
title Xplorea server
cd /d "%~dp0backend"
if not exist node_modules call npm install
echo Starting Xplorea. Keep this window open while you use the site.
rem Closes an older Xplorea still open, so the newest version is always the one shown.
node scripts\stop-old.js
rem Opens the browser a few seconds later, once the server is ready.
start "" /b cmd /c "ping -n 4 127.0.0.1 >nul & start http://localhost:3000"
node server.js
pause
