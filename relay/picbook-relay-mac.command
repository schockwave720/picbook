#!/bin/bash
# picbook 구독 중계 — 더블클릭해서 켠다 (처음 한 번: 우클릭 → 열기)
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then echo "Node.js 가 없다. 열리는 페이지에서 LTS 를 설치하고 다시 실행해라."; open https://nodejs.org/; read -n1; exit 1; fi
curl -fsSL -o pb-relay.new https://schockwave720.github.io/picbook/relay/pb-relay.mjs && mv -f pb-relay.new pb-relay.mjs
node pb-relay.mjs
