@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
set "GAME_ROOT=%CD%"
set "GAME_SCRIPT=%~f0"
if /i "%~1"=="watch" goto watch
echo Garagoncolas - Windows otomatik yerel sunucu
echo.
echo 1 - Kur ve baslat (her oturum acilisinda calisir)
echo 2 - Otomatik baslatmayi kaldir
echo 3 - Cik
echo.
echo Sadece bu Windows hesabinda calisir. LAN veya Hamachi acmaz.
echo Oyunu kalici, yalnizca sizin yazabildiginiz bir klasorde tutun.
choice /c 123 /n /m "Secim: "
if errorlevel 3 exit /b 0
if errorlevel 2 goto remove
if not errorlevel 1 exit /b 1
if not exist "launch-game.mjs" goto folder
if not exist "oyunu-ac.cmd" goto folder
if not exist "server\server.mjs" goto folder
node -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)" >nul 2>&1
if errorlevel 1 goto missing
where npm.cmd >nul 2>&1
if errorlevel 1 goto missing
for %%P in (vite three express socket.io socket.io-client) do if not exist "node_modules\%%P\package.json" goto deps
goto install
:deps
call npm.cmd ci --include=dev --no-audit --no-fund
if errorlevel 1 goto failed
:install
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $sh=New-Object -ComObject WScript.Shell; $file=Join-Path ([Environment]::GetFolderPath('Startup')) 'Garagoncolas-Local.lnk'; $link=$sh.CreateShortcut($file); if((Test-Path -LiteralPath $file) -and ($link.WorkingDirectory -ne $env:GAME_ROOT -or $link.Description -ne 'Garagoncolas local watchdog')){throw 'Once eski klasorden otomatik baslatmayi kaldirin.'}; $link.TargetPath=Join-Path $PSHOME 'powershell.exe'; $link.WorkingDirectory=$env:GAME_ROOT; $link.Description='Garagoncolas local watchdog'; $link.WindowStyle=7; $link.Arguments='-NoProfile -WindowStyle Hidden -Command '+[char]34+'& '+[char]39+$env:GAME_SCRIPT.Replace([string][char]39,([string][char]39)*2)+[char]39+' watch'+[char]34; $link.Save(); Start-Process -FilePath $file -WindowStyle Hidden"
if errorlevel 1 goto failed
echo Kuruldu. Oyuna girmek icin oyunu-ac.cmd dosyasini kullanin.
echo Sunucu arka planda calisir. Bu pencereyi kapatabilirsiniz.
pause
exit /b 0
:watch
powershell.exe -NoProfile -WindowStyle Hidden -Command "$ErrorActionPreference='Stop'; $file=Join-Path ([Environment]::GetFolderPath('Startup')) 'Garagoncolas-Local.lnk'; $sh=New-Object -ComObject WScript.Shell; $created=$false; $mutex=[Threading.Mutex]::new($true,'Local\GaragoncolasLocalWatcher',[ref]$created); if(!$created){exit}; try{while((Test-Path -LiteralPath $file) -and $sh.CreateShortcut($file).WorkingDirectory -eq $env:GAME_ROOT){if(!(Test-Path -LiteralPath 'launch-game.mjs')){break}; $p=Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList 'launch-game.mjs','--no-browser' -WindowStyle Hidden -PassThru; while(!$p.WaitForExit(3000)){if(!(Test-Path -LiteralPath $file)){exit}}; Start-Sleep -Seconds 12}}finally{$mutex.ReleaseMutex();$mutex.Dispose()}"
exit /b
:remove
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $file=Join-Path ([Environment]::GetFolderPath('Startup')) 'Garagoncolas-Local.lnk'; if(Test-Path -LiteralPath $file){$link=(New-Object -ComObject WScript.Shell).CreateShortcut($file); if($link.Description -ne 'Garagoncolas local watchdog'){throw 'Kisayol baska bir uygulamaya ait.'}; Remove-Item -LiteralPath $file}"
if errorlevel 1 goto failed
echo Otomatik baslatma kaldirildi. Acik oyun oturum kapanana kadar calisabilir.
echo Karakter kayitlariniz ve oyun dosyalariniz korunur.
pause
exit /b 0
:folder
echo Bu dosyayi ZIP'ten cikardiginiz oyunu-ac.cmd dosyasinin yanina koyun.
goto failed
:missing
echo Node.js 22 veya daha yeni bir LTS surumu ve npm kurun.
:failed
echo Kurulum veya kaldirma tamamlanamadi.
pause
exit /b 1

