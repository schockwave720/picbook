@echo off
chcp 65001 >nul
title picbook AI
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"

rem 1) Node.js
where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js 설치 중... "예"를 누르라는 창이 뜨면 눌러라.
  winget install -e --id OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements
  where node >nul 2>nul
  if errorlevel 1 (
    echo   자동 설치가 안 됐다. 열리는 페이지에서 설치하고, 이 파일을 다시 더블클릭해라.
    start https://nodejs.org/
    pause
    exit /b
  )
)

rem 2) 최신 연결 프로그램 받아서 실행
curl -fsSL -o pb-relay.new https://schockwave720.github.io/picbook/relay/pb-relay.mjs 2>nul && move /y pb-relay.new pb-relay.mjs >nul
curl -fsSL -o pb-setup.new https://schockwave720.github.io/picbook/relay/pb-setup.mjs 2>nul && move /y pb-setup.new pb-setup.mjs >nul
if not exist pb-setup.mjs (
  echo   연결 프로그램을 못 받았다. 인터넷을 확인하고 다시 더블클릭해라.
  pause
  exit /b
)
node pb-setup.mjs
pause
