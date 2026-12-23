// picbook 구독 중계 — 형 PC에서 돈다.
// 그림책·잡지책 페이지가 보낸 지시문을, 형이 로그인해 둔 공식 명령줄 도구
// (ChatGPT=Codex CLI, Claude=Claude Code, Grok=Grok Build, Gemini=Gemini CLI)에 넘기고 답을 돌려준다.
// API 키도, 요금도 안 쓴다 — 각 구독의 사용 한도만 쓴다.
// 보안: 127.0.0.1에서만 듣고, picbook 페이지(Origin)에서 온 요청만 받는다.
import http from 'node:http';
import {spawn,execSync} from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';

const VERSION=1;
const PORT=Number(process.env.PB_RELAY_PORT||8787);
const ORIGINS=new Set(['https://schockwave720.github.io',...(process.env.PB_RELAY_DEV_ORIGIN?[process.env.PB_RELAY_DEV_ORIGIN]:[])]);
const WIN=process.platform==='win32';
const TIMEOUT=6*60*1000;

const q=a=>WIN&&/[\s"&|<>^()%!]/.test(a)?'"'+a.replace(/"/g,'""')+'"':a; // 윈도우 cmd 인용
function has(bin){try{execSync((WIN?'where ':'command -v ')+bin,{stdio:'ignore',shell:true});return true;}catch{return false;}}

// 각 도구 부르는 법 (공식 문서 기준)
const CLIS={
  codex:{name:'ChatGPT (Codex CLI)',bin:'codex',vision:true,
    // codex exec: 프롬프트 생략 시 stdin, -o 로 마지막 답만 파일로, 기본 읽기 전용 샌드박스
    run:({dir,imgs})=>({args:['exec','--skip-git-repo-check','--color','never','-o',path.join(dir,'out.txt'),...imgs.flatMap(f=>['-i',f]),'-'],stdin:true,outFile:path.join(dir,'out.txt')})},
  claude:{name:'Claude (Claude Code)',bin:'claude',vision:false,
    run:()=>({args:['-p','--output-format','text'],stdin:true})},
  grok:{name:'Grok (Grok Build)',bin:'grok',vision:false,
    // grok -p 는 프롬프트를 인자로만 받는다 → 긴 지시문은 파일로 두고 읽게 한다
    run:({dir,prompt})=>{const f=path.join(dir,'prompt.txt');fs.writeFileSync(f,prompt);
      return {args:['-p',`Read the file ${f} and do exactly what it says. Reply with the requested output only.`,'--output-format','plain'],stdin:false};}},
  gemini:{name:'Gemini (Gemini CLI)',bin:'gemini',vision:false,
    run:()=>({args:['-p','Follow the instructions given on stdin exactly. Reply with the requested output only.'],stdin:true})},
};
function installed(){const o={};for(const [k,c] of Object.entries(CLIS))o[k]=has(c.bin);return o;}
let INST=installed();

function runCli(key,prompt,images,onAbort){
  const c=CLIS[key];if(!c)throw new Error('모르는 도구: '+key);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pbrelay-'));
  const imgs=[];(c.vision?images:[]).slice(0,4).forEach((d,i)=>{const m=/^data:image\/(\w+);base64,(.+)$/.exec(d||'');if(m){const f=path.join(dir,`ref${i}.${m[1]==='jpeg'?'jpg':m[1]}`);fs.writeFileSync(f,Buffer.from(m[2],'base64'));imgs.push(f);}});
  const spec=c.run({dir,prompt,imgs});
  return new Promise((res,rej)=>{
    const p=spawn(WIN?c.bin:c.bin,WIN?spec.args.map(q):spec.args,{cwd:dir,shell:WIN,windowsHide:true,env:{...process.env,NO_COLOR:'1'}});
    let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);
    const t=setTimeout(()=>{p.kill();rej(new Error('6분 안에 답이 없다'));},TIMEOUT);
    onAbort(()=>{try{p.kill();}catch{}});
    p.on('error',e=>{clearTimeout(t);rej(e);});
    p.on('close',code=>{clearTimeout(t);
      let text=out;if(spec.outFile&&fs.existsSync(spec.outFile))text=fs.readFileSync(spec.outFile,'utf8');
      try{fs.rmSync(dir,{recursive:true,force:true});}catch{}
      if(code!==0&&!text.trim())return rej(new Error((err||out||('종료 코드 '+code)).trim().slice(-600)));
      res(text.trim());});
    if(spec.stdin){p.stdin.write(prompt);}p.stdin.end();
  });
}

function cors(req,res){
  const o=req.headers.origin||'';
  if(!ORIGINS.has(o)){res.writeHead(403,{'Content-Type':'text/plain; charset=utf-8'});res.end('picbook 페이지에서 온 요청만 받는다');return false;}
  res.setHeader('Access-Control-Allow-Origin',o);res.setHeader('Vary','Origin');
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network','true');
  return true;
}
const json=(res,code,o)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(o));};

http.createServer((req,res)=>{
  if(!cors(req,res))return;
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
  if(req.method==='GET'&&req.url.startsWith('/status')){INST=installed();
    return json(res,200,{ok:true,v:VERSION,clis:Object.fromEntries(Object.entries(CLIS).map(([k,c])=>[k,{name:c.name,ok:INST[k],vision:c.vision}]))});}
  if(req.method==='POST'&&req.url.startsWith('/ask')){
    let body='';req.on('data',d=>{body+=d;if(body.length>40e6)req.destroy();});
    req.on('end',async()=>{let killer=null;res.on('close',()=>{if(!res.writableEnded&&killer)killer();});
      try{const {cli,prompt,images}=JSON.parse(body||'{}');
        if(!prompt)throw new Error('지시문이 비었다');if(!INST[cli]&&!(INST=installed())[cli])throw new Error(CLIS[cli]?.name+' 가 이 PC에 안 깔렸다');
        const t0=Date.now();console.log(`→ ${CLIS[cli].name} (${prompt.length.toLocaleString()}자${images?.length?' · 그림 '+images.length:''})`);
        const text=await runCli(cli,prompt,images||[],f=>killer=f);
        console.log(`← ${((Date.now()-t0)/1000).toFixed(0)}초 · ${text.length.toLocaleString()}자`);json(res,200,{ok:true,text});}
      catch(e){console.log('✗ '+e.message.slice(0,200));json(res,500,{ok:false,error:e.message});}});
    return;}
  json(res,404,{ok:false,error:'없는 길'});
}).listen(PORT,'127.0.0.1',()=>{
  console.log(`\n  📖 picbook 구독 중계 v${VERSION} — http://127.0.0.1:${PORT}\n`);
  for(const [k,c] of Object.entries(CLIS))console.log(`   ${INST[k]?'✅':'—'} ${c.name}${INST[k]?'':'  (안 깔림)'}`);
  console.log('\n  이 창을 켜 둔 채로 그림책·잡지책에서 텍스트 AI를 "💻 내 구독"으로 고르면 된다. 끄려면 이 창을 닫아라.\n');
}).on('error',e=>{console.log(e.code==='EADDRINUSE'?`이미 켜져 있다 (포트 ${PORT}).`:e.message);});
