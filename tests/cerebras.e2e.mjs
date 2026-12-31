// 브라우저 시험 — Cerebras 요청 모양과, 구독 중계가 꺼졌을 때의 안내.  node tests/cerebras.e2e.mjs [앱 폴더]
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const ROOT=path.resolve(process.argv[2]||new URL('..',import.meta.url).pathname),MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
const srv=await new Promise(r=>{const s=http.createServer((q,p)=>{const f=path.join(ROOT,new URL(q.url,'http://x').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(ROOT)||!fs.existsSync(f)){p.writeHead(404);return p.end();}p.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(p);}).listen(0,'127.0.0.1',()=>r(s));});
const BASE=`http://127.0.0.1:${srv.address().port}/`,br=await chromium.launch(),ctx=await br.newContext();
const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'},seen=[];let reject='',pingBad=false;
await ctx.route(u=>!u.href.startsWith(BASE),async r=>{const q=r.request(),u=new URL(q.url()),js=(d,s=200)=>r.fulfill({status:s,headers:cors,json:d});
  if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  if(u.host!=='api.cerebras.ai'||q.method()!=='POST')return r.abort('connectionrefused'); // 구독 중계도 꺼져 있다
  const b=q.postDataJSON(),ping=b.messages[0].content==='hi',no=m=>js({message:m,type:'invalid_request_error',param:'validation_error',code:'wrong_api_format'},400);seen.push({...b,ping});
  if(ping&&pingBad)return b.model==='gpt-oss-120b'?js({message:'Model gpt-oss-120b does not exist or you do not have access to it.',type:'not_found_error',code:'model_not_found'},400):no('some odd parameter complaint');
  if(reject&&!ping)return no(reject);
  if(/qwen/.test(b.model)&&b.reasoning_format==='hidden')return no("reasoning_format 'hidden' is not supported for this model");
  return js({choices:[{message:{content:'{"scenes":[]}',reasoning:'생각'},finish_reason:'stop'}]});});
await ctx.addInitScript(()=>{localStorage.setItem('soap_key_cerebras','csk-e2e-000000');localStorage.setItem('pb_deskdef2','1');localStorage.setItem('pb_autodir','1');localStorage.setItem('pb_freedef_book','1');localStorage.setItem('gm_st_curator','"sub|codex"');
  window._toasts=[];addEventListener('DOMContentLoaded',()=>{const t=document.getElementById('toast');if(t)new MutationObserver(()=>window._toasts.push(t.textContent)).observe(t,{childList:true});});});
const ask=(m,img)=>pg.evaluate(async([m,img])=>{const mm=PROVIDERS.cerebras.models.find(x=>x.m===m);try{return await llmRaw('cerebras',mm,'sys','user',img?[{mimeType:'image/png',base64:'AA=='}]:[]);}catch(e){return 'ERR '+e.message;}},[m,img]);
const pg=await ctx.newPage();let fail=0;const step=async(n,f)=>{try{await f();console.log('✅ '+n);}catch(e){fail++;console.log('❌ '+n+' — '+e.message.split('\n')[0]);}};
await pg.goto(BASE+'?mode=book');await pg.waitForTimeout(4000);
await step('연결 확인이 Cerebras를 숨기지 않는다',async()=>{assert.equal(seen.filter(b=>b.ping).length,2);assert.deepEqual(await pg.evaluate(()=>[...deskBad()].filter(x=>/^cerebras/.test(x))),[]);});
await step('구독이 꺼졌으면 누가 대신 쓰는지 말한다',async()=>assert.match((await pg.evaluate(()=>window._toasts)).join('\n'),/ChatGPT 구독 연결이 꺼져 있다/));
await step('골라 둔 구독은 지워지지 않는다',async()=>assert.equal(await pg.evaluate(()=>GSLS.get('curator','')),'sub|codex'));
for(const [m,img] of [['qwen-3.8-27b',false],['qwen-3.8-27b',true],['gpt-oss-120b',false]])await step(`${m}${img?' + 그림':''}: 400 없이 한 번에`,async()=>{seen.length=0;assert.equal(await ask(m,img),'{"scenes":[]}');assert.equal(seen.length,1);assert.ok(!('max_tokens' in seen[0]));});
await step('다른 400이면 회사가 한 말을 그대로 보여 준다',async()=>{reject='Please reduce the length of the messages';assert.match(await ask('qwen-3.8-27b'),/HTTP 400 · Please reduce the length/);reject='';});
await step('없는 모델만 숨기고, 인사말이 틀린 400은 안 숨긴다',async()=>{pingBad=true;await pg.evaluate(()=>deskPing(true));assert.deepEqual(await pg.evaluate(()=>[...deskBad()]),['cerebras|gpt-oss-120b']);});
await br.close();srv.close();process.exitCode=fail?1:0;
