@echo off
cd /d "%~dp0"
if not exist "node_modules\three\build\three.module.js" (
  call npm.cmd ci
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
node launch-game.mjs
if errorlevel 1 pause
