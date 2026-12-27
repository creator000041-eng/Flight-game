@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 20 or newer is required to build Sunward.
  echo Install Node.js, then run Open-Dev.cmd again.
  pause
  exit /b 1
)
echo Building the local Sunward developer version...
node tools\build.mjs --dev-tools
if errorlevel 1 (
  echo Developer build failed. Check the error above.
  pause
  exit /b 1
)
echo Opening the developer build. Use DEV MENU - Warp to test asset yard.
start "" "%~dp0dist\Sunward-Dev.html"
