// 브라우저 시험 — 텍스트 AI 목록: 새 모델, 오늘 값, DeepSeek 직통, 사라진 모델 숨김.  node tests/models.e2e.mjs
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const ROOT=path.resolve(new URL('..',import.meta.url).pathname),MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
const srv=await new Promise(r=>{const s=http.createServer((q,p)=>{const f=path.join(ROOT,new URL(q.url,'http://x').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(ROOT)||!fs.existsSync(f)){p.writeHead(404);return p.end();}p.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(p);}).listen(0,'127.0.0.1',()=>r(s));});
const BASE=`http://127.0.0.1:${srv.address().port}/`,br=await chromium.launch(),ctx=await br.newContext();
const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'},GONE='z-ai/glm-5.4',seen=[];let ids=[];
await ctx.route(u=>!u.href.startsWith(BASE),async r=>{const q=r.request(),u=new URL(q.url()),js=(d,s=200)=>r.fulfill({status:s,headers:cors,json:d});
  if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  if(u.host==='openrouter.ai'&&u.pathname.endsWith('/models'))return js({data:ids.filter(i=>i!==GONE).map(id=>({id,name:id,context_length:1e6,created:1796000000,pricing:{prompt:'0.0000000225',completion:'0.00000009'},architecture:{input_modalities:['text','image'],output_modalities:['text']}}))});
  if(u.host==='api.deepseek.com'&&u.pathname.endsWith('/models'))return js({data:[{id:'deepseek-flash'},{id:'deepseek-v4-pro'}]});
  if(u.pathname.endsWith('/chat/completions')){seen.push({host:u.host,...q.postDataJSON()});return js({choices:[{message:{content:'{"scenes":[]}'},finish_reason:'stop'}]});}
  return r.abort('connectionrefused');});
await ctx.addInitScript(()=>{localStorage.setItem('soap_key_openrouter','sk-or-e2e-000000');localStorage.setItem('soap_key_deepseek','sk-e2e-000000');});
ids=[...fs.readFileSync(path.join(ROOT,'index.html'),'utf8').matchAll(/\{id:'or-[^']+',name:'[^']+',m:'([^']+)'/g)].map(m=>m[1]);
const pg=await ctx.newPage();let fail=0;const step=async(n,f)=>{try{await f();console.log('✅ '+n);}catch(e){fail++;console.log('❌ '+n+' — '+e.message.split('\n').slice(0,4).join(' '));}};
await pg.goto(BASE+'?mode=book');await pg.waitForTimeout(6000);
const opts=()=>pg.evaluate(()=>[...document.getElementById('gsCurator').options].map(o=>[o.value,o.textContent]));
await step('모델 id가 겹치지 않는다',()=>{assert.ok(ids.length>=20);assert.equal(new Set(ids).size,ids.length);});
await step('고르는 칸에 오늘 값이 붙는다',async()=>assert.match((await opts()).find(o=>o[0]==='openrouter|or-dsv41f')[1],/V4\.1 Flash \(12\/14\) \$0\.02\/0\.09$/));
await step('DeepSeek 키가 있으면 직통 모델이 바로 보인다',async()=>{const v=(await opts()).map(o=>o[0]);assert.ok(v.includes('deepseek|ds-flash')&&v.includes('deepseek|ds-v4p'));});
await step('OpenRouter에서 사라진 모델은 저절로 숨는다',async()=>assert.ok(!(await opts()).some(o=>o[0]==='openrouter|or-glm54')));
await step('감독: 긴 일은 값싼 강한 모델, 그림이 있으면 그림 보는 모델',async()=>{const r=await pg.evaluate(()=>[dirPick({scenes:12}),dirPick({scenes:2,imgs:1})].map(c=>[c.model.m,c.model.vision]));assert.equal(r[0][0],'qwen/qwen4-max');assert.equal(r[1][1],true);});
await step('무검열 모델에는 그림을 안 보낸다',async()=>assert.ok(await pg.evaluate(()=>['or-venice','or-cydonia'].every(i=>dirScore({pid:'openrouter',prov:PROVIDERS.openrouter,model:PROVIDERS.openrouter.models.find(m=>m.id===i)},{scenes:1,imgs:1,texts:0})===-1))));
await step('새 모델 id 그대로 부른다',async()=>{seen.length=0;await pg.evaluate(async()=>{for(const [p,i] of [['openrouter','or-dsv41f'],['openrouter','or-venice'],['deepseek','ds-flash']])await llmRaw(p,PROVIDERS[p].models.find(m=>m.id===i),'sys','user',[]);});assert.deepEqual(seen.map(x=>x.model),['deepseek/deepseek-v4.1-flash-1214','cognitivecomputations/dolphin-mistral-24b-venice-edition','deepseek-flash']);assert.equal(seen[1].max_tokens,8000);});
await br.close();srv.close();process.exitCode=fail?1:0;
