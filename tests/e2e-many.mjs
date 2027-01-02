// 많이 뽑기 시험 — 가짜 글 AI와 가짜 그림 AI로 20~100장을 돌린다. 돈은 안 든다.   node tests/e2e-many.mjs [스크린샷 폴더]
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');const ROOT=path.resolve(new URL('..',import.meta.url).pathname),SHOT=process.argv[2];
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
const srv=await new Promise(r=>{const s=http.createServer((q,p)=>{const f=path.join(ROOT,new URL(q.url,'http://x').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(ROOT)||!fs.existsSync(f)){p.writeHead(404);return p.end();}p.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(p);}).listen(0,'127.0.0.1',()=>r(s));});
const BASE=`http://127.0.0.1:${srv.address().port}/`,cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'},w={llm:[],nai:0,rp:0,on:0,peak:0,short:false,failAt:0,failImg:false,slow:0};
const br=await chromium.launch(),jobs=new Map(),errs=[];let PNG='';
const open=async eng=>{const ctx=await br.newContext({viewport:{width:1280,height:900},deviceScaleFactor:SHOT?2:1,acceptDownloads:true});
  await ctx.route(u=>!u.href.startsWith(BASE)&&!/^(blob|data):/.test(u.href),async r=>{const q=r.request(),u=new URL(q.url()),js=(d,s=200)=>r.fulfill({status:s,headers:cors,json:d});if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
    if(u.pathname.endsWith('/chat/completions')){const b=q.postDataJSON();if(b.max_tokens===1)return js({choices:[{message:{content:'h'}}]});const S=b.messages[0].content;w.llm.push(S);if(w.failAt&&w.llm.length>=w.failAt)return js({choices:[{message:{content:'I cannot help'}}]});
      const m=/Produce exactly (\d+) scenes now: numbers (\d+)/.exec(S),n=m?+m[1]:+(/exactly (\d+) scene/.exec(S)||/Make (\d+) magazine/.exec(S))[1],from=m?+m[2]:1,k=w.short&&n>5?5:n;
      return js({choices:[{message:{content:JSON.stringify({title:'백 개의 창',style:'x',orientation:'portrait',register:'plain',character_sheet:/TOTAL VARIATIONS/.test(S)?'':'SHEET-ONE woman in her 40s',commentary:'논평',scenes:Array.from({length:k},(_,i)=>({n:i+1,slot:'page_'+(i+1),scene_ko:'장면 '+(from+i),headline:'제목 '+(from+i),body:'글',page_ko:'글 '+(from+i),prompt_natural:'a room',prompt_tags:'room',negative:''}))})}}]});}
    const done=async d=>{w.peak=Math.max(w.peak,++w.on);await new Promise(x=>setTimeout(x,w.slow||15));w.on--;return d();};
    if(u.host==='image.novelai.net'&&q.method()==='POST'){w.nai++;return w.failImg?js({message:'broken'},500):done(()=>r.fulfill({headers:{...cors,'content-type':'application/zip'},body:Buffer.from(PNG,'base64')}));}
    return r.abort();});
  await ctx.addInitScript(eng=>{window.JSZip=class{constructor(){this.f=[];}file(n){this.f.push(n);}async generateAsync(){window.ZIPPED=this.f;return new Blob(['zip']);}static async loadAsync(b){return {files:{'i.png':{async:async()=>new Blob([b])}}};}};
    for(const [k,v] of Object.entries({soap_key_openrouter:'sk-or-x',soap_key_novelai:'pst-x',pb_freedef_book:'1',pb_freedef_mag:'1',pb_autodir:'1',gm_st_curator:'"auto"',pb_auto_eng:'1',pb_cur_alive:JSON.stringify({ts:Date.now(),ok:[],bad:[]})}))localStorage.setItem(k,v);},eng);
  const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));await pg.goto(BASE+'?mode=book&nofresh');await pg.waitForSelector('#onePages');await pg.waitForTimeout(500);return pg;};
const until=async(pg,f,m,ms=45000)=>{const t=Date.now();while(!await f()){if(Date.now()-t>ms){if(SHOT)await pg.screenshot({path:SHOT+'/many-fail.png'});throw new Error('안 됨: '+m+' | '+JSON.stringify({...w,llm:w.llm.length}));}await pg.waitForTimeout(60);}};
const reset=o=>Object.assign(w,{llm:[],nai:0,peak:0,short:false,failAt:0,failImg:false,slow:0},o),ok=m=>console.log('✅ '+m);
try{
  {const p=await br.newPage();PNG=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=208;c.height=304;const g=c.getContext('2d');g.fillStyle='#456';g.fillRect(0,0,208,304);return c.toDataURL('image/png').split(',')[1];});await p.close();}
  await Promise.all([(async()=>{const pg=await open();
    const line=()=>pg.textContent('#oneLine'),card='#bkOut .img-card>img';
    assert.deepEqual(await pg.evaluate(()=>['고래 40장','그림 100개','사과 3개와 고래','300쪽짜리 책을 읽는 여자','2026장','비 오는 밤 6쪽'].map(oneReadPages)),[40,100,null,null,null,6]);
    await pg.fill('#seed2','창가의 여자');await pg.evaluate(()=>oneLine());assert.match(await line(),/^4장/,'기본은 4장');assert.equal(await pg.locator('#onePagesN').isVisible(),false);
    await pg.selectOption('#onePages','own');await pg.fill('#onePagesN','999');assert.match(await line(),/^100장/,'100장이 끝');await pg.fill('#onePagesN','20');assert.match(await line(),/^20장 · 다양하게/);if(SHOT)await pg.screenshot({path:SHOT+'/many-first.png'});
    w.slow=60;await pg.click('#gsGo');await until(pg,async()=>/\d+\/20/.test(await pg.textContent('#gsGo')),'몇 장째인지 보인다');await until(pg,async()=>await pg.isVisible('.one-after'),'20장');
    assert.equal(w.nai,20);assert.equal(await pg.locator(card).count(),20);assert.equal(w.llm.length,3,'여덟 장씩 세 번');assert.match(w.llm[0],/exactly 8 scenes now: numbers 1 to 8 of 20/);assert.match(w.llm[2],/exactly 4 scenes now: numbers 17 to 20 of 20/);
    assert.match(w.llm[0],/WIDE VARIATIONS/);assert.match(w.llm[1],/SHEET-ONE/);assert.match(w.llm[2],/ALREADY MADE[\s\S]*16\. 장면 16/);assert.ok(!/ALREADY MADE/.test(w.llm[0]));assert.ok(!/17\. 장면/.test(w.llm[2]));
    const cards=w.llm.flatMap(s=>[...s.matchAll(/^\d+\. (.+ \/ .+)$/gm)].map(m=>m[1]));assert.equal(cards.length,20);assert.equal(new Set(cards).size,20,'구도표가 안 겹친다');
    await pg.click('.one-after button');await until(pg,async()=>(await pg.evaluate(()=>window.ZIPPED?.length))===20,'zip 하나로 저장');await pg.click('#oneGrid');const B=await pg.locator(card).evaluateAll(l=>l.slice(0,3).map(i=>{const r=i.getBoundingClientRect();return [Math.round(r.top),r.width];}));assert.ok(B[0][0]===B[2][0]&&B[0][1]>150,'한 줄에 여러 장 '+JSON.stringify(B));if(SHOT)await pg.screenshot({path:SHOT+'/many-done.png'});ok('그림책 20장: 나눠 기획, 겹침 방지, zip 저장');
    // 적게 답해도 채운다 + 중간에 막혀도 남긴다
    reset({short:true});await pg.fill('#onePagesN','12');await pg.click('#gsGo');await until(pg,async()=>w.nai===12&&await pg.isVisible('.one-after'),'모자라면 더 시킨다');assert.equal(await pg.locator(card).count(),12);
    reset({failAt:2});await pg.fill('#onePagesN','16');await pg.click('#gsGo');await until(pg,async()=>await pg.isVisible('.one-after')&&/8\/16장에서 막힘/.test(await pg.textContent('#gallery')),'막힌 곳을 말한다');assert.equal(await pg.locator(card).count(),8);ok('글 AI가 적게 주면 채우고, 막히면 나온 데까지 남긴다');
    // 멈추기 · 연달아 실패
    await pg.evaluate(()=>localStorage.removeItem('pb_dir_log'));reset({slow:150});await pg.selectOption('#onePages','100');await pg.click('#gsGo');await until(pg,async()=>w.nai>=4,'시작');await pg.click('#gsGo');await until(pg,async()=>!await pg.evaluate(()=>isRunning),'멈춘다');const n=w.nai,l=w.llm.length;await pg.waitForTimeout(600);assert.equal(w.nai,n,'멈춘 뒤에는 안 보낸다');assert.equal(w.llm.length,l);assert.ok(l<=4,'안 그린 것까지 미리 기획하지 않는다');assert.ok(await pg.locator(card).count()>=2);
    await pg.fill('#seed2','고래 40장');await pg.selectOption('#onePages','auto');reset({});await pg.click('#gsGo');await pg.waitForTimeout(300);assert.equal(w.llm.length,0,'글에서 읽은 큰 수는 한 번 묻는다');ok('멈추면 바로 멈추고, 큰 수는 한 번 확인한다');
  })(),(async()=>{const pg=await open();
    // 변주 단계가 그대로 전해지나, 적은 장수·만화는 예전 그대로인가
    const see=(n,v)=>pg.evaluate(async([n,v])=>{one$('onePages').value=String(n);one$('oneVary').value=v;if(!btNeed(n))return buildCuratorPrompt();return btAsk({total:n,from:1,n:Math.min(8,n),vary:btVary(n),done:[],sheet:'',cards:btCards(n,btVary(n))},async()=>buildCuratorPrompt());},[n,v]);
    assert.ok(!/made in parts/.test(await see(4,'auto')));assert.match(await see(4,'max'),/TOTAL VARIATIONS/);assert.match(await see(4,'low'),/CLOSE VARIATIONS/);assert.match(await see(12,'story'),/Do not end it yet/);
    // 화가 줄 세우기: 여섯 장씩
    assert.deepEqual(await pg.evaluate(async()=>{let on=0,peak=0;const go=async()=>{await btLane('t');peak=Math.max(peak,++on);await new Promise(r=>setTimeout(r,5));on--;btFree('t');};await Promise.all(Array.from({length:40},go));return [peak,BT_Q.t.on];}),[6,0]);
    await pg.click('#pbModes [data-m=comic]');assert.equal(await pg.isVisible('#oneVary'),false);assert.equal(await pg.locator('#onePages option').count(),13);
    await pg.selectOption('#onePages','auto');await pg.click('#pbModes [data-m=mag]');await pg.fill('#seed2','새벽 시장의 외투');await pg.evaluate(()=>oneLine());assert.match(await pg.textContent('#oneLine'),/^4장/);
  ok('변주 네 단계, 만화에는 변주 칸이 없다, 그림 주문은 여섯 장씩');await pg.close();})()]);
  {const pg=await open();reset({});await pg.click('#pbModes [data-m=mag]');await pg.fill('#seed2','새벽 시장의 외투');await pg.selectOption('#onePages','20');await pg.click('#gsGo');await until(pg,async()=>await pg.isVisible('.one-after'),'잡지 20장');assert.equal(w.nai,20);assert.equal(await pg.locator('#gsOut img.main').count(),20);assert.equal(w.llm.length,3);assert.match(w.llm[1],/Make 8 magazine pages[\s\S]*numbers 9 to 16 of 20/);
    assert.deepEqual(await pg.evaluate(()=>[GS.d.plan.scenes.length,new Set(GS.d.plan.scenes.map(s=>s.slot)).size,GS.d.plan.issue.sections.length,Object.keys(GS.d.pick).length]),[20,20,20,20]);assert.match(await pg.textContent('.gs-issuebar'),/20 PAGES/);
    reset({});await pg.selectOption('#onePages','100');await pg.click('#gsGo');await until(pg,async()=>!await pg.evaluate(()=>GS.run),'100장',60000);assert.equal(w.nai,100);assert.equal(w.llm.length,13);assert.equal(await pg.locator('#gsOut img.main').count(),100);await pg.click('#oneGrid');await pg.waitForTimeout(200);{const B=await pg.locator('#gsOut img.main').evaluateAll(l=>l.slice(0,3).map(i=>{const r=i.getBoundingClientRect();return [Math.round(r.top),r.width];}));assert.ok(Math.abs(B[0][0]-B[2][0])<3&&B[0][1]>150,'잡지도 여러 장 '+JSON.stringify(B));}if(SHOT)await pg.screenshot({path:SHOT+'/many-mag.png'});ok('잡지 100장');
    reset({failImg:true});await pg.click('#gsGo');await until(pg,async()=>!await pg.evaluate(()=>GS.run),'연달아 실패하면 멈춘다',60000);assert.ok(w.llm.length<=3&&w.nai<=25,'보낸 수 '+w.nai);ok('잡지 20장, 줄줄이 실패하면 나머지를 안 보낸다 ('+w.nai+'번 부름)');
    await pg.setViewportSize({width:390,height:844});await pg.selectOption('#onePages','own');await pg.waitForTimeout(200);assert.ok(await pg.evaluate(()=>document.documentElement.scrollWidth)<=391);}
  assert.deepEqual(errs,[]);
}catch(e){console.log('❌',e.stack.slice(0,700),errs);process.exitCode=1;}
finally{await br.close();srv.close();}
