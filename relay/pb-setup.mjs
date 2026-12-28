// picbook 구독 연결 — 연결 파일(더블클릭)이 부른다.
// 공식 도구 5개를 하나씩 깔고 로그인시킨 뒤 중계(pb-relay.mjs)를 켠다. 이미 된 건 묻지 않고 넘어간다.
import {spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {fileURLToPath} from 'node:url';

const WIN=process.platform==='win32',HERE=path.dirname(fileURLToPath(import.meta.url)),TOOLS=path.join(HERE,'pbtools'),SKIP=path.join(TOOLS,'skip.json');
fs.mkdirSync(TOOLS,{recursive:true});
// 구독 로그인만 쓰게: 이 창에서는 API 키를 치운다
for(const k of ['XAI_API_KEY','GROK_CODE_XAI_API_KEY','OPENAI_API_KEY','CODEX_API_KEY','ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN','GEMINI_API_KEY','GOOGLE_API_KEY','META_API_KEY'])delete process.env[k];

const sh=(cmd,quiet)=>spawnSync(cmd,{shell:true,stdio:quiet?'pipe':'inherit',encoding:'utf8',timeout:quiet?30000:undefined});
const has=b=>sh((WIN?'where ':'command -v ')+b,true).status===0;
function refreshPath(){ // 설치기가 방금 늘린 PATH를 이 창에도 반영
  const add=[path.join(TOOLS,'node_modules','.bin'),path.join(os.homedir(),'.local','bin')];
  if(WIN){add.push(path.join(process.env.LOCALAPPDATA||'','Programs','muse'));
    const r=sh(`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('Path','User')"`,true);if(r.status===0)add.push(...r.stdout.trim().split(';'));}
  const now=(process.env.PATH||'').split(path.delimiter);process.env.PATH=[...new Set([...add,...now])].filter(Boolean).join(path.delimiter);
}
const npm=p=>`npm install --silent --no-fund --no-audit --prefix "${TOOLS}" ${p}`;
const web=(ps,bash)=>WIN?`powershell -NoProfile -ExecutionPolicy Bypass -Command "irm ${ps} | iex"`:`curl -fsSL ${bash} | bash`;
const ok=cmd=>()=>sh(cmd,true).status===0;
const AIS=[
  {k:'codex',name:'ChatGPT',bin:'codex',get:npm('@openai/codex'),in:ok('codex login status'),login:'codex login'},
  {k:'gemini',name:'Gemini',bin:'agy',get:web('https://antigravity.google/cli/install.ps1','https://antigravity.google/cli/install.sh'),in:ok('agy login --status'),login:'agy login'},
  {k:'claude',name:'Claude',bin:'claude',get:npm('@anthropic-ai/claude-code'),in:ok('claude auth status'),login:'claude auth login'},
  {k:'grok',name:'Grok',bin:'grok',get:npm('@xai-official/grok'),in:()=>{const r=sh('grok models',true);return r.status===0&&!/not authenticated/i.test(r.stdout+r.stderr);},login:'grok login --oauth'},
  // Muse Code에는 로그인 확인 명령이 없다 → 로그인에 성공한 걸 적어 둔다
  {k:'meta',name:'Meta AI',bin:'muse',get:web('https://dev.meta.ai/install.ps1','https://dev.meta.ai/install.sh'),in:()=>!!saved.metaIn,login:'muse login',
    note:'Meta AI 앱 구독과는 별개로 Muse Code 요금제(월 $5부터)가 있어야 한다. 없으면 건너뛰어라.',no:true},
];
let saved={};try{saved=JSON.parse(fs.readFileSync(SKIP,'utf8'));}catch{}
const save=()=>fs.writeFileSync(SKIP,JSON.stringify(saved));
const rl=createInterface({input:process.stdin,output:process.stdout});
const ask=async(t,def)=>{const a=(await rl.question(t)).trim().toLowerCase();return a?/^(y|ㅛ|예|네|응)/.test(a):def;};

console.log('\n  그림책 — 내 AI 구독 연결\n');refreshPath();
const todo=[],skipped=[],ready=[];
for(const a of AIS){if(has(a.bin)&&a.in()){ready.push(a.k);console.log(`  ✅ ${a.name} 연결되어 있음`);}else (saved[a.k]==='skip'?skipped:todo).push(a);}
if(!todo.length&&skipped.length&&await ask(`\n  건너뛴 AI(${skipped.map(a=>a.name).join(', ')})를 지금 연결할까? [y / 그냥 Enter=아니오] `,false))todo.push(...skipped);
for(const a of todo){
  console.log(`\n  ── ${a.name}`);if(a.note)console.log('  '+a.note);
  if(!await ask(`  ${a.name} 구독을 연결할까? [${a.no?'y / 그냥 Enter=건너뛰기':'그냥 Enter=예 / n=건너뛰기'}] `,!a.no)){saved[a.k]='skip';save();continue;}
  delete saved[a.k];save();
  if(!has(a.bin)){console.log('  도구 까는 중... (1~3분)');sh(a.get);refreshPath();
    if(!has(a.bin)){console.log(`  ❌ ${a.name} 도구가 안 깔렸다 — 일단 넘어간다. 다음에 다시 더블클릭하면 또 시도한다.`);continue;}}
  if(!a.in()){console.log(`  브라우저가 열리면 ${a.name} 구독 계정으로 로그인해라.`);
    rl.pause();const r=sh(a.login);rl.resume();
    if(a.k==='meta'&&r.status===0){saved.metaIn=true;save();}
    if(!a.in()){console.log(`  ❌ ${a.name} 로그인이 안 끝났다 — 일단 넘어간다. 다음에 다시 더블클릭해라.`);continue;}}
  ready.push(a.k);console.log(`  ✅ ${a.name} 연결됨`);
}
rl.close();
process.env.PB_IN=ready.join(',');process.env.PB_OPEN='https://schockwave720.github.io/picbook/';
await import('./pb-relay.mjs');
