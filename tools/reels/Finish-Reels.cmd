@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 or newer is required.
  exit /b 1
)
node "%~dp0record.mjs" --finish
exit /b %errorlevel%
