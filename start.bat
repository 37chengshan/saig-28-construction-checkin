@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==> [蜂鸟现场 · 施工进度与现场验收打卡] Checking Node.js...
where node >nul 2>nul || (echo Error: Please install Node.js 20+ first. & exit /b 1)
if exist .env (
  for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
    if not "%%A"=="" if not "%%A:~0,1%"=="#" set "%%A=%%B"
  )
)
if not exist node_modules (
  echo ==> Installing dependencies...
  call npm install --no-audit --no-fund || exit /b 1
)
echo ==> Building frontend...
call npm run build || exit /b 1
if "%PORT%"=="" set PORT=3056
if "%HOST%"=="" set HOST=127.0.0.1
echo ==> Ready: http://%HOST%:%PORT%
node service/server.mjs
