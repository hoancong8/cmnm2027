@echo off
title Chuc Mung Nam Moi 2027 - Xuan Dinh Mui
echo Dang khoi dong may chu tai http://127.0.0.1:8769/ ...
start "" "http://127.0.0.1:8769/"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8769
pause
