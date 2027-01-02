// 만화 쪽수 시험 — 가짜 글 AI와 가짜 NovelAI로 1~100쪽을 돌린다. 돈은 안 든다.   node tests/e2e-comic.mjs [스크린샷 폴더]
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');const ROOT=path.resolve(new URL('..',import.meta.url).pathname),SHOT=process.argv[2];
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=await new Promise(r=>{const s=http.createServer((q,p)=>{const f=path.join(ROOT,new URL(q.url,'http://x').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(ROOT)||!fs.existsSync(f)){p.writeHead(404);return p.end();}p.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(p);}).listen(0,'127.0.0.1',()=>r(s));});
const BASE=`http://127.0.0.1:${srv.address().port}/`,cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'},br=await chromium.launch(),errs=[];let PNG='';
// 가짜 감독: 홀수 쪽은 통째 한 칸, 짝수 쪽은 두 칸. shape를 주면 그대로 따른다
const plain=(a,b)=>{const o=[];for(let p=a;p<=b;p++)o.push(...(p%2?[['full',p]]:[['big',p],['wide',p]]));return o;};
const open=async()=>{const w={llm:[],nai:0,slow:0,shape:null,failAt:0,failImg:false,wait:0},ctx=await br.newContext({viewport:{width:1280,height:900},deviceScaleFactor:SHOT?2:1});
  await ctx.route(u=>!u.href.startsWith(BASE)&&!/^(blob|data):/.test(u.href),async r=>{const q=r.request(),u=new URL(q.url()),js=(d,s=200)=>r.fulfill({status:s,headers:cors,json:d});if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
    if(u.pathname.endsWith('/chat/completions')){const b=q.postDataJSON();if(b.max_tokens===1)return js({choices:[{message:{content:'h'}}]});const S=b.messages[0].content;w.llm.push(S);if(w.wait)await new Promise(x=>setTimeout(x,w.wait));if(w.failAt&&w.llm.length>=w.failAt)return js({choices:[{message:{content:'I cannot help'}}]});
      const old=/COMIC STORYBOARD MODE/.test(S),m=/Produce ONLY pages (\d+) to (\d+)/.exec(S)||/Produce exactly \d+ scenes now: numbers (\d+) to (\d+)/.exec(S),from=m?+m[1]:1,to=m?+m[2]:+(/SERIES: (\d+) comic page/.exec(S)||/Produce exactly (\d+) scene/.exec(S))[1];
      const list=old?Array.from({length:to-from+1},(_,i)=>['full',from+i]):(w.shape||plain)(from,to);
      return js({choices:[{message:{content:JSON.stringify({title:'자판기 전쟁',style:'x',orientation:'portrait',register:'plain',character_sheet:'SHEET-ONE doctor in his 50s',commentary:'논평',scenes:list.map(([size,page],i)=>({n:i+1,page,size,hero:i===0,scene_ko:`${page}쪽 사건`,cap_ko:'',talk:[{side:'left',kind:'say',text:`${page}쪽 대사`}],page_ko:'',prompt_natural:'a room',prompt_tags:'room',negative:'',...(old?{layout:{template_id:'c',panels:[{index:1,rect:{x:0,y:0,w:1,h:1}}]}}:{})}))})}}]});}
    if(u.host==='image.novelai.net'&&q.method()==='POST'){w.nai++;if(w.slow)await new Promise(x=>setTimeout(x,w.slow));return w.failImg?js({message:'broken'},500):r.fulfill({headers:{...cors,'content-type':'application/zip'},body:Buffer.from(PNG,'base64')});}
    return r.abort();});
  await ctx.addInitScript(()=>{window.JSZip=class{constructor(){this.f=[];}file(n){this.f.push(n);}async generateAsync(){window.ZIPPED=this.f;return new Blob(['zip']);}static async loadAsync(b){return {files:{'i.png':{async:async()=>new Blob([b])}}};}};
    for(const [k,v] of Object.entries({soap_key_openrouter:'sk-or-x',soap_key_novelai:'pst-x',pb_freedef_book:'1',pb_freedef_mag:'1',pb_autodir:'1',gm_st_curator:'"auto"',pb_auto_eng:'1',pb_cur_alive:JSON.stringify({ts:Date.now(),ok:[],bad:[]})}))localStorage.setItem(k,v);});
  const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));await pg.goto(BASE+'?mode=comic&nofresh');await pg.waitForSelector('#onePages');await pg.waitForTimeout(500);await pg.fill('#seed2','자판기와 싸우는 의사');
  const until=async(f,m,ms=90000)=>{const t=Date.now();while(!await f()){if(Date.now()-t>ms)throw new Error('안 됨: '+m+' '+JSON.stringify({...w,llm:w.llm.length}));await pg.waitForTimeout(60);}};
  const go=async(o={},n)=>{Object.assign(w,{llm:[],nai:0,slow:0,shape:null,failAt:0,failImg:false,wait:0},o);if(n!==undefined)await pg.selectOption('#onePages',String(n));await pg.click('#gsGo');};
  const end=m=>until(async()=>(w.llm.length||w.nai)&&!await pg.evaluate(()=>isRunning),m);
  const res=()=>pg.evaluate(()=>[...document.querySelectorAll('.cp-page')].map(s=>[+/(\d+)쪽$/.exec(s.querySelector('img').alt)[1],s.querySelectorAll('.cp-row button:not(.bad)').length-2]));
  return {pg,w,until,go,end,res,line:()=>pg.textContent('#oneLine')};};
const seq=n=>Array.from({length:n},(_,i)=>i+1),ok=m=>console.log('✅ '+m),nos=l=>l.map(x=>x[0]);
try{
  {const p=await br.newPage();PNG=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=208;c.height=304;const g=c.getContext('2d');g.fillStyle='#456';g.fillRect(0,0,208,304);return c.toDataURL('image/png').split(',')[1];});await p.close();}
  await Promise.all([(async()=>{const {pg,w,go,end,res,line}=await open();
    // 기존 길: 알아서와 1~4쪽은 감독에게 한 번만 묻는다
    assert.deepEqual(await pg.locator('#onePages option').evaluateAll(l=>l.map(o=>o.value)),['auto','1','2','3','4','6','8','12','20','40','60','100','own']);await pg.evaluate(()=>oneLine());assert.match(await line(),/^4쪽 · 칸은/);
    for(const n of ['auto',1,2,3,4]){await go({},n);await end(n);const k=n==='auto'?4:n;assert.deepEqual(nos(await res()),seq(k));assert.equal(w.nai,plain(1,k).length);assert.equal(w.llm.length,1);assert.match(w.llm[0],new RegExp(`SERIES: ${k} comic page`));assert.match(w.llm[0],new RegExp(`between ${k} and ${k*3} scenes`));assert.ok(!/made in parts/.test(w.llm[0]));}
    await pg.fill('#seed2','자판기와 싸우는 의사, 3쪽');await go({},'auto');await end('글에서 3쪽');assert.equal((await res()).length,3);ok('알아서(4쪽)와 1~4쪽은 예전 그대로');
    await pg.fill('#seed2','자판기와 싸우는 의사, 7쪽');await go({});await end('글에서 7쪽');assert.deepEqual(nos(await res()),seq(7));assert.equal(w.llm.length,2);
    // 감독이 쪽수를 안 지켜도 주문한 쪽수가 나온다
    await go({shape:(a,b)=>seq(b-a+4).map(p=>['full',p])},4);await end('넘침');assert.deepEqual(nos(await res()),seq(4));assert.equal(w.nai,7,'합칠 뿐 안 버린다');
    await go({shape:()=>[['big',1],['wide',1],['wide',1],['wide',1]]},3);await end('모자람');assert.deepEqual(nos(await res()),seq(3));
    await go({shape:a=>[['full',a]]},6);await end('한 쪽씩만 줘도');assert.deepEqual(nos(await res()),seq(6));assert.equal(w.llm.length,6);ok('감독이 쪽수를 어겨도 주문한 쪽수로 맞춘다');
    await pg.evaluate(()=>localStorage.setItem('pb_comic_way','page'));await go({},6);await end('통째로');assert.equal(w.nai,6);assert.equal(w.llm.length,2);assert.equal(await pg.locator('#gallery .img-card>img').count(),6);assert.match(await pg.textContent('#gallery'),/🎞️/);ok('NovelAI가 한 쪽을 통째로 그리는 방식도 6쪽');
  })(),(async()=>{const {pg,w,go,end,until,res,line}=await open();
    // 직접 적기 · 이야기 이어짐 · 쪽 단위 진행 · zip
    await pg.selectOption('#onePages','own');await pg.fill('#onePagesN','999');assert.match(await line(),/^100쪽/);await pg.fill('#onePagesN','14');assert.match(await line(),/^14쪽 · 4쪽씩 나눠 짠다/);assert.equal(await pg.isVisible('#oneVary'),false);
    await go({slow:40});await until(async()=>/\d+\/14/.test(await pg.textContent('#gsGo')),'쪽 단위 진행');await end('14쪽');assert.deepEqual(await res(),seq(14).map(p=>[p,p%2?1:2]));assert.equal(w.nai,21);assert.equal(w.llm.length,4);
    assert.match(w.llm[1],/ONLY pages 5 to 8 of 14[\s\S]*SHEET-ONE[\s\S]*THE STORY SO FAR[\s\S]*4\. 4쪽 사건[\s\S]*"page" \(5 to 8/);assert.match(w.llm[2],/does not end yet/);assert.ok(!/final panel lands/.test(w.llm[2]));assert.match(w.llm[3],/ONLY pages 13 to 14 of 14[\s\S]*final panel lands/);
    await pg.click('.one-after button');await until(async()=>(await pg.evaluate(()=>window.ZIPPED?.length))===14,'zip');await pg.click('#oneGrid');const B=await pg.locator('.cp-page>img').evaluateAll(l=>l.slice(0,3).map(i=>{const r=i.getBoundingClientRect();return [Math.round(r.top),r.width];}));assert.ok(B[0][0]===B[2][0]&&B[0][1]>150,'한눈에 보기 '+JSON.stringify(B));if(SHOT){await pg.evaluate(()=>scrollTo(0,0));await pg.screenshot({path:SHOT+'/comic-14.png'});}ok('14쪽: 이야기가 이어지고, 쪽 단위로 세고, 한눈에 보고, zip 하나로 저장');
    await go({failAt:3},12);await end('막힘');assert.equal((await res()).length,8);assert.match(await pg.textContent('#gallery'),/8\/12쪽에서 막힘/);
    await pg.evaluate(()=>localStorage.removeItem('pb_dir_log'));await go({slow:120},100);await until(async()=>w.nai>=3,'시작');await pg.click('#gsGo');await end('멈춤');const n=w.nai;await pg.waitForTimeout(500);assert.equal(w.nai,n);assert.ok(w.llm.length<=4);
    await go({failImg:true},20);await end('줄줄이 실패');assert.ok(w.nai<=25,'보낸 수 '+w.nai);ok('막히면 나온 데까지, 멈추면 바로, 줄줄이 실패하면 그만');
    await go({wait:300,slow:30},12);await until(async()=>w.llm.length===1,'첫 묶음');await pg.click('#pbModes [data-m=mag]');await pg.waitForTimeout(1200);const l=w.llm.length;await pg.click('#pbModes [data-m=comic]');await end('돌아오면 이어서');assert.equal(l,1,'딴 화면에서는 기획을 쉰다');assert.deepEqual(nos(await res()),seq(12));assert.ok(w.llm.every(s=>/COMIC MODE: ONE SCENE/.test(s)));ok('도중에 잡지로 갔다 와도 만화로 끝난다');
    await pg.setViewportSize({width:390,height:844});await pg.selectOption('#onePages','own');await pg.waitForTimeout(200);assert.ok(await pg.evaluate(()=>document.documentElement.scrollWidth)<=391,'휴대폰');
  })(),(async()=>{const {pg,w,go,end,res}=await open();
    await go({},100);await end('100쪽');assert.deepEqual(await res(),seq(100).map(p=>[p,p%2?1:2]));assert.equal(w.nai,150);assert.equal(w.llm.length,25);await pg.waitForTimeout(300);assert.ok(await pg.locator('.cp-page>img').evaluateAll(l=>l.every(i=>i.src.startsWith('blob:')&&i.naturalWidth===1200)));assert.match(await pg.textContent('.cp-page:last-child .lab'),/100\/100쪽/);assert.match(w.llm[24],/96\. 96쪽 사건/);ok('100쪽 전부, 그림 150칸');
  })()]);
  assert.deepEqual(errs,[]);
}catch(e){console.log('❌',e.stack.slice(0,900),errs);process.exitCode=1;}
finally{await br.close();srv.close();}
