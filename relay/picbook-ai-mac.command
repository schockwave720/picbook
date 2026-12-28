#!/bin/bash
# 그림책 - 내 AI 구독 연결. 더블클릭 (처음 한 번은 우클릭 → 열기)
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "  Node.js 설치 중... 맥 비밀번호를 물으면 넣어라."
  PKG=$(curl -fsSL https://nodejs.org/dist/latest-v24.x/ | grep -o 'node-v[0-9.]*\.pkg' | head -1)
  if [ -n "$PKG" ] && curl -fsSL -o /tmp/node.pkg "https://nodejs.org/dist/latest-v24.x/$PKG" && sudo installer -pkg /tmp/node.pkg -target /; then :; fi
  if ! command -v node >/dev/null 2>&1; then echo "  자동 설치가 안 됐다. 열리는 페이지에서 설치하고 다시 실행해라."; open https://nodejs.org/; read -n1; exit 1; fi
fi
for f in pb-relay pb-setup; do curl -fsSL -o $f.new "https://schockwave720.github.io/picbook/relay/$f.mjs" && mv -f $f.new $f.mjs; done
node pb-setup.mjs
