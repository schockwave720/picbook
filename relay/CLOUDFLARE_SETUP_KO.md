# Cloudflare 중계 만들기 — 3단계, 무료

**먼저 읽어라: 한 컷씩 찍을 거면 안 해도 된다.** 2026-12-30에 확인해 보니 RunPod 서버리스(`api.runpod.ai`)는 브라우저 직통을 허용한다. 프록시 칸을 비워 두면 바로 붙는다. 아래는 이런 때만 필요하다.

- 직통이 막혔다는 오류가 뜰 때
- RunPod 키를 브라우저가 아니라 Cloudflare에 두고 싶을 때
- **Pod 대량 모드(15컷 이상)를 쓸 때.** Pod을 켜고 끄는 `api.runpod.io`는 브라우저 직통을 안 받는다. 중계나 내 PC 연결 창 중 하나는 꼭 있어야 한다

## 1. 만든다
[dash.cloudflare.com](https://dash.cloudflare.com) 로그인 → **Workers & Pages** → **Create** → Worker를 만들고 이름은 아무거나(예: `picbook`) → **Deploy**.

## 2. 붙인다
**Edit code**를 누르고, 안에 있던 글을 전부 지운 뒤 [`cf-worker.js`](./cf-worker.js) 내용을 통째로 붙여넣고 → **Deploy**.

## 3. 주소를 넣는다
`https://picbook.내이름.workers.dev` 같은 주소가 나온다. 그림책 → **🔑 API 키** → **🏃 RunPod 연결** → **프록시 주소** 칸에 넣는다. 끝.

## 문단속 (권장)
Worker의 **Settings → Variables and Secrets**에서 종류를 **Secret**으로 골라 넣는다.

| 이름 | 값 | 효과 |
|---|---|---|
| `PB_AUTH` | 내가 정한 긴 패스코드 | 이 패스코드를 아는 브라우저만 쓸 수 있다. 그림책의 **프록시 패스코드** 칸에도 같은 걸 넣는다 |
| `RUNPOD_API_KEY` | RunPod 키 | 브라우저에 키를 안 둬도 된다. `PB_AUTH`가 없으면 일부러 무시한다 |

키나 패스코드를 `cf-worker.js` 코드 안에 직접 적지 마라.
