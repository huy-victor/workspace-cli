@echo off
rem ===== Workspace CLI launcher =====
rem Launches the PowerShell menu (workspace.ps1) with ExecutionPolicy Bypass,
rem so double-click works without enabling scripts system-wide.
rem %~dp0 = folder containing this .bat (same folder as workspace.ps1).

set "PS1=%~dp0workspace.ps1"
if not exist "%PS1%" (
  echo Khong tim thay %PS1%
  pause
  exit /b 1
)

rem Direct mode: workspace.bat <cmd> <args...>
if not "%~1"=="" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%" %*
  exit /b %errorlevel%
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%"
