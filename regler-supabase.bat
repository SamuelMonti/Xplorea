@echo off
chcp 65001 >nul
title Regler Supabase
cd /d "%~dp0backend"
if not exist node_modules call npm install
node scripts\setup-supabase.js
pause
