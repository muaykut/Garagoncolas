@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\vite\bin\vite.js" (
  echo Dependencies are missing. Install Node.js LTS from https://nodejs.org/en/download/ and run npm install in this folder.
  pause
  exit /b 1
)
curl.exe --silent --fail --max-time 2 http://127.0.0.1:43228/api/health >nul 2>&1
if errorlevel 1 start "Karadeniz Aeternum Server" cmd /k node server/server.mjs
curl.exe --silent --fail --max-time 2 http://127.0.0.1:43227/ >nul 2>&1
if errorlevel 1 start "Karadeniz Aeternum Client" cmd /k node node_modules/vite/bin/vite.js --host 127.0.0.1
 timeout /t 4 /nobreak >nul
start "" http://127.0.0.1:43227/
endlocal
