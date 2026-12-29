@echo off
chcp 65001 >nul
title Tester les e-mails
cd /d "%~dp0backend"
if not exist node_modules call npm install
node scripts\test-email.js
pause
