@echo off
cd /d "%~dp0"
echo Importing Blender models from assets\models...
node tools\build.mjs --import-models --standalone
if errorlevel 1 (
  echo.
  echo Import failed. Check the error above and assets\models\README.md.
  pause
  exit /b 1
)
echo.
echo Done. Open dist\Sunward.html to preview your models.
pause
