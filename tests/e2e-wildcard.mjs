// 와일드카드 시험 — 미리 보여 준 항목 = 실제로 보낸 지시문 = 결과에 적힌 항목인지 본다. 가짜 AI라 돈은 안 든다.   node tests/e2e-wildcard.mjs [스크린샷 폴더]
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');const ROOT=path.resolve(new URL('..',import.meta.url).pathname),SHOT=process.argv[2];
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=await new Promise(r=>{const s=http.createServer((q,p)=>{const f=path.join(ROOT,new URL(q.url,'http://x').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(ROOT)||!fs.existsSync(f)){p.writeHead(404);return p.end();}p.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(p);}).listen(0,'127.0.0.1',()=>r(s));});
const BASE=`http://127.0.0.1:${srv.address().port}/`,cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'},br=await chromium.launch(),errs=[];let PNG='';
const PICK=/^- (EVERY (?:picture|comic page)|(?:Picture|Comic page) (\d+)) \| (.+?) \| (.+)$/gm,sent=S=>[...S.matchAll(PICK)].map(m=>({no:m[2]?+m[2]:null,file:m[3],text:m[4]}));
const open=async mode=>{const w={llm:[],nai:0,wait:0,bad:0},ctx=await br.newContext({viewport:{width:1280,height:1000},deviceScaleFactor:SHOT?2:1});
  await ctx.route(u=>!u.href.startsWith(BASE)&&!/^(blob|data):/.test(u.href),async r=>{const q=r.request(),u=new URL(q.url()),js=(d,s=200)=>r.fulfill({status:s,headers:cors,json:d});if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
    if(u.pathname.endsWith('/chat/completions')){const b=q.postDataJSON();if(b.max_tokens===1)return js({choices:[{message:{content:'h'}}]});const S=b.messages[0].content;w.llm.push(S);if(w.wait)await new Promise(x=>setTimeout(x,w.wait));if(w.bad>0){w.bad--;return js({choices:[{message:{content:'nope'}}]});}
      const m=/Produce ONLY pages (\d+) to (\d+)/.exec(S)||/Produce exactly \d+ scenes now: numbers (\d+) to (\d+)/.exec(S),from=m?+m[1]:1,to=m?+m[2]:+(/SERIES: (\d+) comic page/.exec(S)||/Make (\d+) magazine/.exec(S)||/exactly (\d+) scene/.exec(S)||[0,8])[1],l=sent(S);
      // 홀수 그림만 항목을 지시문에 옮겨 적는 게으른 감독
      return js({choices:[{message:{content:JSON.stringify({title:'시험',style:'x',orientation:'portrait',register:'plain',character_sheet:'',commentary:'논평',scenes:Array.from({length:to-from+1},(_,i)=>{const no=from+i;return {n:i+1,slot:'page_'+no,page:no,size:'full',scene_ko:'장면 '+no,headline:'제목',body:'글',page_ko:'글',prompt_natural:'a room',prompt_tags:no%2?'room, 1.2::'+l.filter(x=>x.no===null||x.no===no).map(x=>x.text).join(', ')+'::':'room',negative:''};})})}}]});}
    if(u.host==='image.novelai.net'&&q.method()==='POST'){w.nai++;return r.fulfill({headers:{...cors,'content-type':'application/zip'},body:Buffer.from(PNG,'base64')});}
    return r.abort();});
  await ctx.addInitScript(()=>{window.JSZip=class{static async loadAsync(b){return {files:{'i.png':{async:async()=>new Blob([b])}},file:()=>null};}};
    for(const [k,v] of Object.entries({soap_key_openrouter:'sk-or-x',soap_key_novelai:'pst-x',pb_freedef_book:'1',pb_freedef_mag:'1',pb_autodir:'1',gm_st_curator:'"auto"',pb_auto_eng:'1',pb_cur_alive:JSON.stringify({ts:Date.now(),ok:[],bad:[]})}))localStorage.setItem(k,v);});
  const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));await pg.goto(BASE+`?mode=${mode}&nofresh`);await pg.waitForSelector('#onePages');await pg.waitForTimeout(500);await pg.fill('#seed2','창가의 여자');
  const until=async(f,m,ms=45000)=>{const t=Date.now();while(!await f()){if(Date.now()-t>ms)throw new Error('안 됨: '+m);await pg.waitForTimeout(60);}};
  const add=async(name,text)=>{await pg.setInputFiles('#gsMatIn',{name,mimeType:'text/plain',buffer:Buffer.from(text)});await until(()=>pg.evaluate(n=>GS.mat.texts.some(t=>t.name===n),name),'첨부 '+name);};
  const go=async()=>{Object.assign(w,{llm:[],nai:0});await pg.click('#gsGo');},busy=()=>pg.evaluate(()=>isRunning||!!GS.run),end=()=>until(async()=>w.llm.length&&!await busy(),'끝');
  const rows=(k=0)=>pg.locator('.wc-card').nth(k).locator('.wc-row .wc-txt').allTextContents();
  const notes=()=>pg.evaluate(()=>[...document.querySelectorAll('.wc-sent')].map(d=>[...d.querySelectorAll('.wc-line')].map(l=>({file:l.querySelector('b').textContent,text:l.querySelector('.wc-txt').textContent,say:l.querySelector('small').textContent}))));
  return {pg,w,until,add,go,end,rows,notes};};
const HAIR='\uFEFF# 머리\nred bob, wet hair\r\n\r\nlong black hair\nsilver pixie cut\nblonde twin braids\ngreen undercut\nbrown messy bun\n',DRESS='빨간 드레스\n검은 <b>코트</b>\n흰 셔츠\n파란 한복\n',ok=m=>console.log('✅ '+m);
try{
  {const p=await br.newPage();PNG=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=208;c.height=304;c.getContext('2d').fillRect(0,0,208,304);return c.toDataURL('image/png').split(',')[1];});await p.close();}
  await Promise.all([(async()=>{const {pg,w,add,go,end,rows,notes,until}=await open('book');
    // 읽기와 알아보기
    const g=await pg.evaluate(([h,d])=>({p:wcParse(h).items,a:wcParse('["a b","c"]').items,o:wcParse('{"a":["b"]}').items,e:wcParse('').items,bad:wcParse('[긴 글이다\n둘째 줄').items.length,dup:wcParse('a\na\nb').items,
      hair:wcGuess('hair.txt',h),dress:wcGuess('dress.txt',d),name:wcGuess('의상_와일드카드.txt',d),tok:wcGuess('dress.txt',d,'여자가 __dress__ 를 입었다'),story:wcGuess('novel.txt','그는 문을 열었다.\n비가 왔다.\n그녀가 웃었다.\n밤이었다.\n끝이었다.'),talk:wcGuess('talk.txt','민수: 늦었네\n수연: 비가 와\n민수: 가자\n수연: 그래'),md:wcGuess('note.md',h),one:wcGuess('wildcard.txt','한 줄'),
      seen:[wcSeen('red bob',{prompt_tags:'1girl, 1.3::red_bob::'}),wcSeen('red bob',{prompt_tags:'red bobcat'}),wcSeen('a (b) [c',{prompt_natural:'an a (b) [c here'}),wcSeen('wet',{characters:[{tags:'wet'}]})]}),[HAIR,DRESS]);
    assert.deepEqual(g,{p:['red bob, wet hair','long black hair','silver pixie cut','blonde twin braids','green undercut','brown messy bun'],a:['a b','c'],o:[],e:[],bad:2,dup:['a','b'],hair:'sure',dress:'maybe',name:'sure',tok:'sure',story:'no',talk:'no',md:'no',one:'no',seen:[true,false,true,true]});ok('목록은 목록으로, 소설과 대본은 글로 읽는다');
    // 첨부가 없을 때
    await go();await end();assert.ok(!/WILDCARD PICKS/.test(w.llm[0]));assert.equal(await pg.locator('.wc-sent,.wc-card').count(),0);assert.equal(w.nai,4);
    // 미리보기 = 보낸 것 = 결과
    await add('hair.txt',HAIR);await add('dress.txt',DRESS);assert.equal(await pg.locator('.wc-card').count(),1);assert.match(await pg.textContent('.wc-ask'),/dress\.txt — 목록처럼 생겼다 \(4줄\)/);await pg.click('.wc-ask button');assert.equal(await pg.locator('.wc-card').count(),2);
    let a=await rows(0);assert.equal(a.length,4);assert.equal(new Set(a).size,4,'안 겹치게 뽑는다');
    const b0=a[1];await pg.locator('.wc-card').first().locator('.wc-row').nth(1).locator('button').first().click();a=await rows(0);assert.notEqual(a[1],b0);
    await pg.locator('.wc-card').first().locator('.wc-row').nth(2).locator('button').nth(1).click();await pg.fill('#wcPick input','silver');await pg.click('#wcPick .wc-list button');assert.equal((await rows(0))[2],'silver pixie cut');
    await pg.locator('.wc-card').nth(1).locator('button:has-text("장마다 하나")').click();assert.equal((await rows(1)).length,1);await pg.locator('.wc-card').nth(1).locator('.wc-row button').nth(1).click();await pg.click('#wcPick .wc-list button:has-text("코트")');assert.deepEqual(await rows(1),['검은 <b>코트</b>'],'꺾쇠도 글자 그대로');
    a=await rows(0);if(SHOT)await pg.screenshot({path:SHOT+'/wildcard-preview.png'});
    await go();await end();let S=w.llm[0];assert.deepEqual(sent(S),[...a.map((t,i)=>({no:i+1,file:'hair',text:t})),{no:null,file:'dress',text:'검은 <b>코트</b>'}]);
    const rest=['red bob, wet hair','long black hair','silver pixie cut','blonde twin braids','green undercut','brown messy bun'].filter(x=>!a.includes(x));assert.ok(rest.length>=2&&rest.every(x=>!S.includes(x)),'안 뽑힌 항목은 안 보낸다');assert.ok(!/REFERENCE TEXT/.test(S));
    let n=await notes();assert.deepEqual(n.map(x=>x.map(y=>y.text)),a.map(t=>[t,'검은 <b>코트</b>']));assert.match(n[0][0].say,/같은 문구가 있다/);assert.match(n[1][0].say,/같은 문구는 없다/);assert.match(await pg.textContent('.wc-sent'),/확인하지 않았다/);assert.ok(!/사용했|반영했|적용됨/.test(await pg.evaluate(()=>[...document.querySelectorAll('.wc-sent')].map(e=>e.textContent).join())));
    if(SHOT){await pg.evaluate(()=>{document.querySelectorAll('.wc-sent').forEach(d=>d.open=true);document.querySelector('.wc-sent').scrollIntoView({block:'end'});});await pg.screenshot({path:SHOT+'/wildcard-result.png'});await pg.evaluate(()=>scrollTo(0,0));}ok('그림책: 보여 준 원문 그대로 보내고, 그대로 적는다');
    // 만드는 도중에 바꿔도 지금 판은 안 흔들린다, 나눠 기획해도 번호가 맞는다, 한 번 실패해도 같은 항목
    await pg.selectOption('#onePages','20');await pg.evaluate(()=>oneLine());a=await rows(0);assert.equal(a.length,20);w.wait=250;w.bad=1;await go();await until(async()=>w.llm.length>=1,'시작');assert.match(await pg.textContent('#wcBox'),/다음 판부터/);await pg.locator('.wc-card').first().locator('.wc-hd button:has-text("다시 뽑기")').click();await end();w.wait=0;
    assert.equal(w.llm.length,4);assert.deepEqual(sent(w.llm[1]),sent(w.llm[0]));assert.deepEqual(w.llm.slice(1).flatMap(x=>sent(x).filter(y=>y.no)).map(x=>x.text),a);assert.deepEqual(sent(w.llm[3]).filter(x=>x.no).map(x=>x.no),[17,18,19,20]);assert.deepEqual((await notes()).map(x=>x[0].text),a);ok('20장: 시작할 때의 뽑기로 끝까지 간다');
    // 글로 되돌리기, 섞어 쓰기, 못 읽는 형식
    await pg.selectOption('#onePages','2');await pg.locator('.wc-card').first().locator('button:has-text("글로 쓰기")').click();await add('novel.txt','그는 문을 열었다.\n비가 왔다.\n그녀가 웃었다.\n밤이었다.');await pg.setInputFiles('#gsMatIn',{name:'x.yaml',mimeType:'application/octet-stream',buffer:Buffer.from('a: b')});await add('__빈카드__.txt','{"a":1}');await pg.waitForTimeout(200);assert.match(await pg.textContent('#wcBox'),/novel\.txt — 이야기 글로 넘긴다/);assert.equal(await pg.locator('.wc-card').count(),1);
    await go();await end();S=w.llm[0];assert.match(S,/REFERENCE TEXT[\s\S]*--- hair\.txt ---[\s\S]*green undercut[\s\S]*--- novel\.txt ---[\s\S]*문을 열었다/);assert.ok(!/--- dress\.txt ---/.test(S));assert.equal(sent(S).length,1);assert.ok(!/x\.yaml/.test(S));
    await pg.click('#oneNew');assert.equal(await pg.textContent('#wcBox'),'');ok('글로 되돌리면 예전처럼 통째로, 못 읽는 파일은 안 들어간다');
    await add('hair.txt',HAIR);await pg.setViewportSize({width:390,height:844});await pg.waitForTimeout(200);assert.ok(await pg.evaluate(()=>document.documentElement.scrollWidth)<=391,'휴대폰');
    // 웹에 붙여 넣는 지시문에도 같은 것이 들어간다
    const W=await pg.evaluate(async()=>{let t;const f=gmCopy;window.gmCopy=gmCopy=async x=>{t=x;return false;};const box=document.createElement('div'),p=gsWebCurator('s',box,null);await 0;box.querySelector('textarea').value='{"title":"t","scenes":[{"prompt_natural":"x","prompt_tags":"y"}]}';box.querySelector('[data-a=go]').onclick();const r=await p;window.gmCopy=gmCopy=f;return [t,r.scenes[0]._wc[0].text];});assert.equal(sent(W[0])[0].text,W[1]);
    const Q=await pg.evaluate(async()=>{const f=window.fetch,g=gmSubStatus;let t;window.gmSubStatus=gmSubStatus=async()=>{await new Promise(r=>setTimeout(r,20));return window.GM_SUB={ok:true,v:7,clis:{codex:{ok:true}}};};window.fetch=async(u,o)=>{t=JSON.parse(o.body).prompt;return new Response(JSON.stringify({ok:true,text:'{"title":"t","scenes":[{"prompt_natural":"x","prompt_tags":"y"}]}'}));};
      try{const r=await gmSubCurator('codex','s',null,null);return [t,r.scenes[0]._wc[0].text];}finally{window.fetch=f;window.gmSubStatus=gmSubStatus=g;}});assert.equal(sent(Q[0])[0].text,Q[1]);ok('웹 구독과 PC 구독 길도 같다');
  })(),(async()=>{const {pg,w,add,go,end,rows,notes}=await open('comic');
    await add('hair.txt',HAIR);await pg.selectOption('#onePages','6');await pg.evaluate(()=>oneLine());const a=await rows();assert.equal(a.length,6);await go();await end();assert.equal(w.llm.length,2);assert.deepEqual(w.llm.flatMap(sent).map(x=>[x.no,x.text]),a.map((t,i)=>[i+1,t]));assert.match(w.llm[0],/- Comic page 1 \|/);
    assert.deepEqual((await notes()).map(x=>x.map(y=>y.text)),a.map(t=>[t]));ok('만화: 쪽마다 하나, 나눠 기획해도 맞는다');
  })(),(async()=>{const {pg,w,add,go,end,rows,notes}=await open('mag');
    await add('hair.txt',HAIR);await pg.selectOption('#onePages','3');await pg.evaluate(()=>oneLine());const a=await rows();await go();await end();assert.deepEqual(sent(w.llm[0]).map(x=>x.text),a);assert.deepEqual((await notes()).map(x=>x[0].text),a);
    await pg.selectOption('#onePages','issue');await pg.evaluate(()=>oneLine());const o=await rows();assert.equal(o.length,1);await go();await end();assert.deepEqual(sent(w.llm[0]),[{no:null,file:'hair',text:o[0]}]);ok('잡지와 한 호 통째');
  })()]);
  assert.deepEqual(errs,[]);
}catch(e){console.log('❌',e.stack.slice(0,1500),errs);process.exitCode=1;}
finally{await br.close();srv.close();}
