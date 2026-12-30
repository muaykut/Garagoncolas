@echo off
cd /d "%~dp0"
if not exist node_modules\vite\package.json (
 call npm.cmd ci
 if errorlevel 1 exit /b 1
)
node launch.mjs
if errorlevel 1 pause
