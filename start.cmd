@echo off
rem Launcher for start.ps1 (double-click friendly).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1" %*
if errorlevel 1 pause
