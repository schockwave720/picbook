@echo off
chcp 65001 >nul
title picbook 구독 중계
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 가 없다. 열리는 페이지에서 LTS 를 설치하고 이 파일을 다시 더블클릭해라.
  start https://nodejs.org/
  pause
  exit /b
)
curl -fsSL -o pb-relay.new https://schockwave720.github.io/picbook/relay/pb-relay.mjs 2>nul && move /y pb-relay.new pb-relay.mjs >nul
if not exist pb-relay.mjs (
  echo 중계 파일을 못 받았다. 인터넷 연결을 확인해라.
  pause
  exit /b
)
node pb-relay.mjs
pause
