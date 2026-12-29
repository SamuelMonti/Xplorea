@echo off
chcp 65001 >nul
title Fabriquer application Android
cd /d "%~dp0"
node mobile\build-apk.js
pause
