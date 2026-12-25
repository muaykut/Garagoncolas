@echo off
setlocal
cd /d "%~dp0" || exit /b 1
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>&1
if errorlevel 1 goto nodeMissing
where npm.cmd >nul 2>&1
if errorlevel 1 goto nodeMissing
for %%P in (vite three express socket.io socket.io-client) do if not exist "node_modules\%%P\package.json" goto install
goto play
:install
echo Oyun paketleri kuruluyor. Ilk kurulum internet gerektirebilir.
call npm.cmd ci --include=dev --no-audit --no-fund
if errorlevel 1 (
  echo Kurulum tamamlanamadi. Internet baglantinizi ve yukaridaki npm hatasini kontrol edin.
  goto failed
)
:play
node launch-game.mjs %*
if errorlevel 1 goto failed
exit /b 0
:nodeMissing
echo Node.js 22 veya daha yeni bir LTS surumunu npm ile kurun: https://nodejs.org/en/download/
echo Kurulum bitince bu dosyayi yeniden acin.
:failed
pause
exit /b 1
