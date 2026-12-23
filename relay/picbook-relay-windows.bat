@echo off
chcp 65001 >nul
title 그림책 - ChatGPT 구독 연결
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%~dp0pbtools\node_modules\.bin;%PATH%"
echo.
echo   그림책 - ChatGPT 구독 연결 (처음 한 번은 몇 분 걸린다)
echo.

rem 1) Node.js
where node >nul 2>nul
if errorlevel 1 (
  echo   [1/4] Node.js 설치 중... "예"를 누르라는 창이 뜨면 눌러라.
  winget install -e --id OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements
  where node >nul 2>nul
  if errorlevel 1 (
    echo   자동 설치가 안 됐다. 열리는 페이지에서 큰 초록 버튼으로 설치하고, 이 파일을 다시 더블클릭해라.
    start https://nodejs.org/
    pause
    exit /b
  )
) else (echo   [1/4] Node.js 있음)

rem 2) ChatGPT 도구 (Codex CLI) - 이 폴더 안에만 설치
where codex >nul 2>nul
if errorlevel 1 (
  echo   [2/4] ChatGPT 도구 설치 중...
  call npm install --silent --no-fund --no-audit --prefix "%~dp0pbtools" @openai/codex
) else (echo   [2/4] ChatGPT 도구 있음)

rem 3) 로그인 (처음 한 번)
call codex login status >nul 2>nul
if errorlevel 1 (
  echo   [3/4] 브라우저가 열리면 ChatGPT 계정으로 로그인해라. 끝나면 이 창으로 돌아온다.
  call codex login
) else (echo   [3/4] ChatGPT 로그인 되어 있음)

rem 4) 중계 켜기
echo   [4/4] 연결 켜는 중...
curl -fsSL -o pb-relay.new https://schockwave720.github.io/picbook/relay/pb-relay.mjs 2>nul && move /y pb-relay.new pb-relay.mjs >nul
if not exist pb-relay.mjs (
  echo   연결 파일을 못 받았다. 인터넷을 확인하고 다시 더블클릭해라.
  pause
  exit /b
)
start "" https://schockwave720.github.io/picbook/
node pb-relay.mjs
pause
