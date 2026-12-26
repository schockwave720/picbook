#!/bin/bash
# 그림책 - Grok 구독 연결. 더블클릭 (처음 한 번은 우클릭 → 열기)
cd "$(dirname "$0")"
unset XAI_API_KEY
export PATH="/opt/homebrew/bin:/usr/local/bin:$PWD/pbtools/node_modules/.bin:$PATH"
echo; echo "  그림책 - Grok 구독 연결 (처음 한 번은 몇 분 걸린다)"; echo
if ! command -v node >/dev/null 2>&1; then
  echo "  [1/4] Node.js 설치 중... 맥 비밀번호를 물으면 넣어라."
  PKG=$(curl -fsSL https://nodejs.org/dist/latest-v24.x/ | grep -o 'node-v[0-9.]*\.pkg' | head -1)
  if [ -n "$PKG" ] && curl -fsSL -o /tmp/node.pkg "https://nodejs.org/dist/latest-v24.x/$PKG" && sudo installer -pkg /tmp/node.pkg -target /; then :; fi
  if ! command -v node >/dev/null 2>&1; then echo "  자동 설치가 안 됐다. 열리는 페이지에서 설치하고 다시 실행해라."; open https://nodejs.org/; read -n1; exit 1; fi
else echo "  [1/4] Node.js 있음"; fi
if ! command -v grok >/dev/null 2>&1; then echo "  [2/4] Grok 도구 설치 중..."; npm install --silent --no-fund --no-audit --prefix "$PWD/pbtools" @xai-official/grok; else echo "  [2/4] Grok 도구 있음"; fi
if grok models 2>&1 | grep -q "not authenticated"; then echo "  [3/4] 브라우저가 열리면 Grok 구독 계정으로 로그인해라."; grok login --oauth; else echo "  [3/4] Grok 로그인 되어 있음"; fi
echo "  [4/4] 연결 켜는 중..."
curl -fsSL -o pb-relay.new https://schockwave720.github.io/picbook/relay/pb-relay.mjs && mv -f pb-relay.new pb-relay.mjs
open https://schockwave720.github.io/picbook/
node pb-relay.mjs
