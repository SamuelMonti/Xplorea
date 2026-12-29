@echo off
chcp 65001 >nul
title Verifier Supabase
cd /d "%~dp0backend"
if not exist node_modules call npm install
node scripts/check.js
pause
