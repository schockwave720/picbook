// picbook → RunPod 중계 (Cloudflare Worker, 무료 플랜). 이 파일을 통째로 복사해 붙이고 Deploy.
//   /rpfile/p-video/…/result.mp4 → https://image.runpod.ai/… (P-Video 완성본)
//   /runpod/v2/…  → https://api.runpod.ai/v2/…      /runpod-gql → https://api.runpod.io/graphql
// 비밀값(선택, Settings → Variables and Secrets):
//   PB_AUTH        = 내가 정한 패스코드. 넣으면 이 패스코드를 아는 브라우저만 쓸 수 있다
//   RUNPOD_API_KEY = RunPod 키를 브라우저 대신 여기 둘 때. PB_AUTH가 있어야만 쓰인다 (없으면 남이 내 돈을 쓴다)
const ORIGINS = ['https://schockwave720.github.io'];
const PATH = /^\/runpod(\/v2\/[a-z0-9-]{6,40}\/(?:run|status\/[\w-]{1,80}|cancel\/[\w-]{1,80}|health))$/i;

const FILE = /^\/rpfile(\/p-video\/[\w-]{1,80}\/result\.mp4)$/;

const same = (a, b) => { // 글자를 끝까지 비교 — 시간차로 패스코드를 못 맞히게
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < y.length; i++) d |= (x[i] ?? 0) ^ y[i];
  return d === 0;
};

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    if (!ORIGINS.includes(origin)) return new Response('picbook 페이지에서 온 요청만 받는다', { status: 403 });
    const cors = {
      'Access-Control-Allow-Origin': origin, 'Vary': 'Origin',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-PB-Auth', 'Access-Control-Max-Age': '86400',
    };
    const say = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'GET' && req.method !== 'POST') return say(405, 'GET·POST만 된다');

    if (env.PB_AUTH && !same(req.headers.get('X-PB-Auth') || '', env.PB_AUTH)) return say(401, '프록시 패스코드가 틀렸다');

    const path = new URL(req.url).pathname, m = PATH.exec(path);
    const file = req.method === 'GET' && FILE.exec(path);
    if (file) {
      try {
        const r = await fetch('https://image.runpod.ai' + file[1], { redirect: 'manual', headers: {} });
        return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store' } });
      } catch (e) { return say(502, 'RunPod에서 영상을 못 받았다'); }
    }
    const target = m ? 'https://api.runpod.ai' + m[1] : path === '/runpod-gql' && req.method === 'POST' ? 'https://api.runpod.io/graphql' : null;
    if (!target) return say(404, '없는 길');

    let auth = req.headers.get('Authorization');
    if (!auth && env.PB_AUTH && env.RUNPOD_API_KEY) auth = 'Bearer ' + env.RUNPOD_API_KEY;
    if (!auth) return say(401, 'RunPod 키가 없다');

    try {
      const r = await fetch(target, {
        method: req.method, redirect: 'manual',
        headers: { 'Authorization': auth, 'Content-Type': 'application/json' },
        body: req.method === 'POST' ? req.body : undefined,
      });
      return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': r.headers.get('Content-Type') || 'application/json', 'Cache-Control': 'no-store' } });
    } catch (e) { return say(502, 'RunPod에 연결이 안 된다'); }
  },
};
