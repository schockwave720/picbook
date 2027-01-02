// node --test tests/unit.test.mjs   (ffmpeg가 있으면 실제 합치기까지, python3이 있으면 Pod 문지기까지 시험한다)
import test from 'node:test';import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';
import * as R from '../assets/runpod-client.js';import * as D from '../assets/drama-prompts.js';
import * as G from '../assets/camera-grammar.js';import * as K from '../assets/drama-director.js';import * as L from '../assets/cine-lint.js';
import {GATE,podInput,podEstimate,POD} from '../assets/runpod-pod.js';
import {voiced,speechLines,layoutCues,arrange,toSrt,pcmToWav,chunkText,squeeze,duckLevel,wrapRows} from '../assets/drama-stitcher.js';
import {buildPlan,checkSpec,fillLoud,loudFilter,outSize,overlap,timeline,FPS} from '../relay/stitch-plan.mjs';
import worker from '../relay/cf-worker.js';
const HAS=b=>spawnSync(b,['-version']).status===0||spawnSync(b,['--version']).status===0;
const listen=(h,p=0)=>new Promise(r=>{const s=http.createServer(h).listen(p,'127.0.0.1',()=>r(s));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

test('H3 해상도는 언제나 32의 배수',()=>{for(let w=1;w<2200;w+=7){const [a,b]=R.fixSize(w,w*1.47);assert.equal(a%32,0);assert.equal(b%32,0);assert.ok(a>=256);}
  assert.deepEqual(R.fixSize(608,896),[608,896]);assert.deepEqual(R.fixSize(1280,720),[1280,736]);for(const s of Object.values(R.SIZES))for(const k of ['portrait','landscape'])assert.deepEqual(R.fixSize(...s[k]),s[k]);});
test('H3 프레임 수는 언제나 (n-5)%17==0',()=>{for(let n=-10;n<500;n++)assert.equal((R.fixFrames(n)-5)%17,0,'n='+n);
  for(const n of [124,141,192,243])assert.equal(R.fixFrames(n),n);assert.equal(R.fixFrames(97),90);/* 97은 공식에 안 맞는다 */for(let s=1;s<16;s+=.1)assert.equal((R.framesFor(s)-5)%17,0);assert.equal(R.framesFor(5),124);assert.equal(R.framesFor(NaN),124);});
test('H3 작업표: 금지 노드가 없고 모델별 설정이 맞다',()=>{
  const p=R.buildH3({model:'prism',prompt:'x',w:600,h:900,frames:97,seed:1}),m=R.buildH3({model:'merge',prompt:'x',w:608,h:896,frames:124,seed:1}),types=Object.values(p).map(n=>n.class_type);
  for(const bad of ['CFGGuider','ModelSamplingSD3','CLIPTextEncode'])assert.ok(!types.includes(bad));assert.ok(types.includes('BasicGuider'));
  assert.equal(p[6].inputs.width%32,0);assert.equal((p[6].inputs.length-5)%17,0);assert.deepEqual([p[8].inputs.sampler_name,p[9].inputs.scheduler,p[9].inputs.steps],['euler','beta',8]);
  assert.deepEqual([m[8].inputs.sampler_name,m[9].inputs.scheduler,m[9].inputs.steps],['lcm','simple',6]);
  for(const g of [p,m,R.buildMossStill({prompt:'a',w:832,h:1216,seed:1}),R.buildZImage({prompt:'a',w:832,h:1216,seed:1})])for(const n of Object.values(g))for(const v of Object.values(n.inputs))if(Array.isArray(v))assert.ok(g[v[0]],'끊긴 선 '+v);
  const s=R.buildMossStill({prompt:'a',w:832,h:1216,seed:1});assert.deepEqual([s[8].inputs.steps,s[8].inputs.cfg,s[8].inputs.sampler_name,s[8].inputs.scheduler],[25,2.5,'er_sde','simple']);});
test('비용 추정과 상한',()=>{
  const one=R.estimate([{engine:'prism',sec:5,w:608,h:896}],{cold:false});assert.ok(one.lo>=.05&&one.hi<=.12,JSON.stringify(one));
  const st=R.estimate([{engine:'dirtymoss'}]);assert.ok(st.lo>=.01&&st.hi<=.02);
  let v=0;const g=new R.SpendGuard({perRun:.3,perSession:2,load:()=>v,save:x=>v=x});
  assert.equal(g.check(.29).length,0);assert.deepEqual(g.check(.31).map(o=>o.kind),['run']);g.add(1.9);assert.deepEqual(g.check(.2).map(o=>o.kind),['session']);assert.deepEqual(g.check(.5).map(o=>o.kind),['run','session']);assert.equal(g.check(0).length,0);});
test('키는 오류문에도 주소에도 안 남는다',async()=>{
  const KEY='rpa_SECRETSECRET123',seen=[];const c=new R.RunpodClient({auth:()=>({key:KEY}),fetchImpl:async(u,o)=>{seen.push([u,o]);return new Response(JSON.stringify({error:'bad token '+KEY}),{status:500});}});
  await assert.rejects(c.run('gm0bxfxd4tm84l',{}),e=>!e.message.includes(KEY)&&!e.message.includes('SECRET'));assert.equal(seen.length,1,'만들기 요청은 다시 보내지 않는다');assert.ok(!seen[0][0].includes('rpa_'));assert.equal(seen[0][1].headers.Authorization,'Bearer '+KEY);
  assert.ok(!R.scrub('https://x/?api_key=abcdef123&b=1').includes('abcdef123'));});
test('주소: 직통과 프록시',()=>{const mkc=p=>new R.RunpodClient({auth:()=>({key:'k',pass:'pw'}),proxy:()=>p});
  assert.equal(mkc('').url('/v2/a/run'),'https://api.runpod.ai/v2/a/run');assert.equal(mkc('https://a.workers.dev/').url('/v2/a/run'),'https://a.workers.dev/runpod/v2/a/run');
  assert.equal(mkc('').headers()['X-PB-Auth'],undefined);assert.equal(mkc('http://127.0.0.1:8787').headers()['X-PB-Auth'],'pw');assert.throws(()=>mkc('http://evil.example').url('/x'));assert.throws(()=>R.RunpodClient.ep('../x'));});
test('기다리기: 완료·실패·취소',async()=>{
  const mkc=seq=>{const calls=[];const c=new R.RunpodClient({auth:()=>({key:'k'}),pollMs:1,fetchImpl:async u=>{calls.push(u);if(u.includes('/cancel/'))return Response.json({});const x=seq.length>1?seq.shift():seq[0];if(x==='net')throw new TypeError('Failed to fetch');return Response.json(x);}});return {c,calls};};
  const a=mkc([{status:'IN_QUEUE'},'net',{status:'IN_PROGRESS'},{status:'COMPLETED',output:1}]);assert.equal((await a.c.wait('abcdef','1')).output,1);
  await assert.rejects(mkc([{status:'FAILED',error:'oom'}]).c.wait('abcdef','1'),{kind:'failed'});
  const b=mkc([{status:'IN_PROGRESS'}]),ac=new AbortController();setTimeout(()=>ac.abort(),20);await assert.rejects(b.c.wait('abcdef','j1',{signal:ac.signal}),{kind:'cancelled'});assert.ok(b.calls.at(-1).endsWith('/cancel/j1'));});
test('결과 꺼내기',()=>{const big='A'.repeat(2000);assert.ok(R.pickOutput({video:big},'video').startsWith('data:video/mp4'));assert.ok(R.pickOutput({images:[{data:big}]},'image').startsWith('data:image/png'));assert.equal(R.pickOutput({images:[{url:'https://a/b.mp4'}]},'video'),'https://a/b.mp4');assert.equal(R.pickOutput({x:1},'video'),null);});
test('검정 프레임 밝기',()=>{const f=(r,g,b)=>new Uint8ClampedArray(64).map((_,i)=>[r,g,b,255][i%4]);assert.ok(R.meanLuma(f(3,3,3))<R.BLACK_LUMA);assert.ok(R.meanLuma(f(40,40,40))>R.BLACK_LUMA);assert.ok(Math.abs(R.meanLuma(f(255,255,255))-255)<.01);});

test('움직임 안정화',()=>{const r=D.calmMotion('She quickly spins, jumps and runs while crossing her arms');for(const w of ['quickly','spin','jump','runs','crossing'])assert.ok(!r.text.includes(w),r.text);assert.ok(r.hit.length>=4);
  const ok='slow push-in, soft breathing, hair moving, rain running down the glass';assert.equal(D.calmMotion(ok).text,ok);});
test('인물표가 모든 스틸에 똑같이 들어가고 시드가 고정된다',()=>{
  const c=D.normChar({name:'민수',gender:'m',age:41,look_en:'sharp jaw',hair_en:'grey crop',outfit_en:'navy coat'}),p={chars:[c],style_en:'35mm film',seed:7};const s=[1,2].map(i=>D.normScene({still_prompt:'shot '+i,characters:['민수'],duration_sec:99},[c]));
  assert.equal(s[0].duration_sec,10);for(const x of s){assert.ok(D.stillPrompt(x,p).includes(D.charLine(c)));assert.equal(D.sceneSeed(x,p),c.seed);}s[0].seed=5;assert.equal(D.sceneSeed(s[0],p),5);assert.equal(D.sceneSeed(D.normScene({}),p),7);});
test('안전선',()=>{const mkp=(age,t)=>{const c=D.normChar({name:'수',age});return D.safety(D.normScene({still_prompt:t,characters:['수']},[c]),{chars:[c],style_en:''});};
  assert.equal(mkp(30,'nude in bath').block,false);assert.equal(mkp(16,'nude in bath').block,true);assert.equal(mkp(30,'a schoolgirl, erotic').block,true);assert.deepEqual([mkp(12,'eating rice').minor,mkp(12,'eating rice').block],[true,false]);assert.equal(mkp(41,'drinks tea').minor,false);});
test('장면 수',()=>{assert.equal(D.sceneCount(0),1);assert.ok(D.sceneCount(30)>=5&&D.sceneCount(300)<=60);});

test('대사·자막 시각',()=>{const c={id:'a',name:'민수'},L=speechLines({dialogue_ko:'민수: "가자"\n안 가',narrator_ko:'밤이었다',characters:['a']},[c]);assert.deepEqual(L,[{who:'narrator',text:'밤이었다'},{who:'a',text:'가자'},{who:'a',text:'안 가'}]);
  const q=layoutCues(L,5).cues;assert.ok(q.every((x,i)=>x.to>x.from&&(!i||x.from>=q[i-1].to))&&q.at(-1).to<=5);
  assert.ok(layoutCues([{text:'긴 말',dur:7}],5).need>7);
  const A=arrange([{sec:5,lines:L},{sec:5,lines:[{who:null,text:'둘째',dur:6}],trans:'dissolve'},{sec:4,trans:'dissolve'}]);assert.deepEqual(A.xf,[0,7,7]);assert.ok(A.frames[1]>120);assert.ok(A.cues.every(x=>x.to*FPS<=A.total+1));assert.equal(A.total,A.frames.reduce((a,b)=>a+b)-14);
  assert.match(toSrt([{from:3661.5,to:3662,text:'가'}]),/^1\n01:01:01,500 --> 01:01:02,000\n가\n/);});
test('합치기 계획: 겹침·크기·이름 검사',()=>{assert.equal(overlap(120,12,.3),4);assert.equal(overlap(120,120,0),0);assert.deepEqual(timeline([100,100,50],[0,7,0]),{starts:[0,93,193],total:243});for(const o of ['portrait','landscape'])for(const s of Object.values(R.SIZES))assert.ok(outSize(...s[o],o).every(x=>x%2===0));
  const ok={w:608,h:1080,clips:[{file:'a.mp4',frames:48}]};checkSpec(ok);for(const f of ['../a.mp4','a.mp4;rm','/etc/passwd','-i.mp4'])assert.throws(()=>checkSpec({...ok,clips:[{file:f,frames:48}]}));assert.throws(()=>checkSpec({...ok,w:'1;x'}));});

// 실제 ffmpeg로: 크기·비율이 다른 세 컷 + 자막 + 소리
const FF=HAS('ffmpeg');const mkClips=d=>{const g=(f,src,size,r,sec)=>execFileSync('ffmpeg',['-y','-loglevel','error','-f','lavfi','-i',`${src}s=${size}:r=${r}:d=${sec}`,'-c:v','libx264','-pix_fmt','yuv420p',path.join(d,f)]);
  g('clip0.mp4','testsrc=','304x448',24,2);g('clip1.mp4','color=c=red:','304x448',16,2);g('clip2.mp4','color=c=blue:','448x304',24,2);execFileSync('ffmpeg',['-y','-loglevel','error','-f','lavfi','-i','color=c=white:s=304x60:d=0.04','-frames:v','1',path.join(d,'sub0.png')]);execFileSync('ffmpeg',['-y','-loglevel','error','-f','lavfi','-i','sine=d=8',path.join(d,'mix.wav')]);};
const SPEC={w:304,h:540,clips:[{file:'clip0.mp4',frames:48},{file:'clip1.mp4',frames:60,xf:7},{file:'clip2.mp4',frames:48,xf:7}],subs:[{file:'sub0.png',clip:1,from:20,to:40,y:480}],audio:'mix.wav',loud:true,preset:'ultrafast'};
const probe=f=>JSON.parse(execFileSync('ffprobe',['-v','error','-count_frames','-show_entries','stream=codec_name,width,height,nb_read_frames','-of','json',f])).streams;
const rgb=(f,n,x,y)=>[...execFileSync('ffmpeg',['-loglevel','error','-i',f,'-vf',`select=eq(n\\,${n}),crop=2:2:${x}:${y},scale=1:1`,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'])];
function verify(out){const [v,a]=probe(out);assert.deepEqual([v.codec_name,v.width,v.height,+v.nb_read_frames],['h264',304,540,48+60+48-14]);assert.equal(a.codec_name,'aac');
  const red=rgb(out,41+30,150,270);assert.ok(red[0]>200&&red[2]<60,'둘째 장면은 빨강 '+red);const sub=rgb(out,41+30,150,520);assert.ok(sub[1]>200,'자막 '+sub);const nosub=rgb(out,41+50,150,520);assert.ok(nosub[1]<90,'자막은 사라진다 '+nosub);
  const mid=rgb(out,41+53+3,150,270);assert.ok(mid[0]>40&&mid[2]>40,'겹치는 순간엔 두 색이 섞인다 '+mid);const blue=rgb(out,41+53+30,150,270);assert.ok(blue[2]>200&&blue[0]<60,'셋째 장면은 파랑 '+blue);}
function runPlan(p,d){let log='';for(const s of p.steps){for(const [n,t] of Object.entries(s.files||{}))fs.writeFileSync(path.join(d,n),t);const r=spawnSync('ffmpeg',['-loglevel',s.measure?'info':'error',...(log?fillLoud(s.args,log):s.args)],{cwd:d});assert.equal(r.status,0,s.label+r.stderr);if(s.measure)log=String(r.stderr);}}
const loudOf=f=>{const t=String(spawnSync('ffmpeg',['-hide_banner','-i',f,'-af','ebur128=peak=true','-f','null','-']).stderr).split('Summary:')[1];return {I:+/I:\s+(-?[\d.]+)/.exec(t)[1],TP:+/Peak:\s+(-?[\d.]+)/.exec(t)[1]};};
test('합치기: 스틸 켄번스·2배 느리게·밤 마무리·J컷, 들쭉날쭉한 소리도 -14 LUFS',{skip:!FF},()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'cut2-'));mkClips(d);const g=(...a)=>execFileSync('ffmpeg',['-y','-loglevel','error',...a],{cwd:d});
  g('-f','lavfi','-i','testsrc=s=304x540:d=0.04','-frames:v','1','clip3.png');g('-f','lavfi','-i','color=c=0x808080:s=304x540:r=24:d=2','-pix_fmt','yuv420p','clip4.mp4');
  g('-f','lavfi','-i',"aevalsrc='0.05*sin(440*2*PI*t)*(1+18*lt(mod(t,1.5),0.02))':d=8:s=48000",'mix.wav');
  runPlan(buildPlan({w:304,h:540,preset:'ultrafast',loud:true,audio:'mix.wav',clips:[{file:'clip3.png',still:true,frames:48,fill:true},{file:'clip0.mp4',slow:true,frames:86,skip:10},{file:'clip4.mp4',frames:48,fill:true,grade:'night'}]}),d);
  const o=path.join(d,'out.mp4'),[v]=probe(o);assert.equal(+v.nb_read_frames,48+86+48);const l=loudOf(o);assert.ok(Math.abs(l.I+14)<=1&&l.TP<=-1,JSON.stringify(l));
  const thumb=n=>execFileSync('ffmpeg',['-loglevel','error','-i',o,'-vf',`select=eq(n\\,${n}),scale=32:32`,'-frames:v','1','-f','rawvideo','-pix_fmt','gray','-']),a=thumb(2),b=thumb(46),mid=rgb(o,48+86+20,150,270),edge=rgb(o,48+86+20,4,4);assert.ok(a.some((x,i)=>Math.abs(x-b[i])>12),'그림이 움직여야 한다');assert.ok(mid[0]<110&&mid[0]>40,'밤은 어두워진다 '+mid);assert.ok(edge[0]<mid[0]-10,'가장자리가 더 어둡다 '+edge);
  fs.rmSync(d,{recursive:true});});
test('소리가 없으면 크기 맞추기를 건너뛴다',()=>{assert.equal(loudFilter('{"input_i" : "-inf","input_tp" : "-inf"}'),null);assert.deepEqual(fillLoud(['-af','{LOUD}'],'x'),['-af','anull']);assert.throws(()=>checkSpec({w:608,h:1080,clips:[{file:'a.png',frames:48}]}));});
test('합치기: 실제 ffmpeg',{skip:!FF},()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'cut-'));mkClips(d);const p=buildPlan(SPEC);assert.equal(p.total,142);runPlan(p,d);const l=loudOf(path.join(d,'out.mp4'));assert.ok(Math.abs(l.I+14)<=1&&l.TP<=-1,JSON.stringify(l));verify(path.join(d,'out.mp4'));fs.rmSync(d,{recursive:true});});

const ORG='https://schockwave720.github.io';
test('중계: /runpod 프록시와 /stitch',{skip:!FF},async()=>{
  const got=[];const up=await listen((q,r)=>{let b='';q.on('data',x=>b+=x).on('end',()=>{got.push([q.method,q.url,q.headers.authorization,b]);r.setHeader('content-type','application/json');r.end('{"id":"j1"}');});});
  const port=18787,d=fs.mkdtempSync(path.join(os.tmpdir(),'rel-'));mkClips(d);const u='http://127.0.0.1:'+port;let log='';
  const p=spawn(process.execPath,[new URL('../relay/pb-relay.mjs',import.meta.url).pathname],{env:{...process.env,PB_RELAY_PORT:port,PB_RELAY_DEV_ORIGIN:'http://dev',PB_RUNPOD_API:'http://127.0.0.1:'+up.address().port,PB_RUNPOD_FILES:'http://127.0.0.1:'+up.address().port}});p.stdout.on('data',x=>log+=x);p.stderr.on('data',x=>log+=x);
  try{
    let st;for(let i=0;i<80;i++){try{st=await (await fetch(u+'/status',{headers:{Origin:ORG}})).json();if(st.stitch)break;}catch(e){}await sleep(150);}assert.equal(st?.stitch,true,log);
    const H={Origin:ORG,Authorization:'Bearer rpa_TESTKEY999'};const pre=await fetch(u+'/runpod/v2/abcdef/run',{method:'OPTIONS',headers:{Origin:ORG}});assert.match(pre.headers.get('access-control-allow-headers'),/Authorization/);
    assert.deepEqual(await (await fetch(u+'/runpod/v2/abcdef/run',{method:'POST',headers:H,body:'{"input":1}'})).json(),{id:'j1'});assert.deepEqual(got[0],['POST','/v2/abcdef/run','Bearer rpa_TESTKEY999','{"input":1}']);
    assert.equal((await fetch(u+'/runpod/v2/abcdef/../../x',{headers:H})).status,404);assert.equal((await fetch(u+'/runpod/v1/pods',{headers:H})).status,404);assert.equal((await fetch(u+'/runpod/v2/abcdef/run',{method:'POST',headers:{Origin:'https://evil.example'},body:'{}'})).status,403);assert.equal((await fetch(u+'/runpod/v2/abcdef/run',{method:'POST',headers:{Origin:ORG},body:'{}'})).status,401);assert.equal(got.length,1);
    {const f=await fetch(u+'/rpfile/p-video/ab-1/result.mp4',{headers:{Origin:ORG}});assert.deepEqual([f.status,f.headers.get('content-type'),got[1][1],got[1][2]],[200,'video/mp4','/p-video/ab-1/result.mp4',undefined]);for(const x of ['/rpfile/p-video/../x/result.mp4','/rpfile/other/a/result.mp4','/rpfile/p-video/a/b.mp4'])assert.equal((await fetch(u+x,{headers:{Origin:ORG}})).status,404);assert.equal(got.length,2);}
    const J=async(x,o={})=>{const r=await fetch(u+x,{...o,headers:{Origin:ORG}});return r.json();};const {id}=await J('/stitch',{method:'POST'});
    for(const f of ['clip0.mp4','clip1.mp4','clip2.mp4','sub0.png','mix.wav'])assert.ok((await J(`/stitch/${id}/file/${f}`,{method:'POST',body:fs.readFileSync(path.join(d,f))})).ok);
    assert.equal((await J(`/stitch/${id}/file/x.sh`,{method:'POST',body:'x'})).ok,false);assert.ok((await J(`/stitch/${id}/run`,{method:'POST',body:JSON.stringify(SPEC)})).ok);
    let j;for(let i=0;i<200;i++){j=await J('/stitch/'+id);if(j.status!=='running')break;await sleep(100);}assert.equal(j.status,'done',j.error);
    fs.writeFileSync(path.join(d,'got.mp4'),Buffer.from(await (await fetch(`${u}/stitch/${id}/out.mp4`,{headers:{Origin:ORG}})).arrayBuffer()));verify(path.join(d,'got.mp4'));assert.ok(!log.includes('TESTKEY'),'키가 창에 찍혔다');
  }finally{p.kill();up.close();fs.rmSync(d,{recursive:true,force:true});}});

test('Cloudflare Worker',async()=>{
  const real=globalThis.fetch,sent=[];globalThis.fetch=async(u,o)=>{sent.push([u,o.headers.Authorization]);return Response.json({id:'1'});};
  const go=(p,h={},env={},m='POST')=>worker.fetch(new Request('https://w.dev'+p,{method:m,headers:{Origin:ORG,...h},body:m==='POST'?'{}':undefined}),env);const K={Authorization:'Bearer k'};
  try{
    let r=await go('/runpod/v2/abcdef/run',K);assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),ORG);assert.deepEqual(sent.pop(),['https://api.runpod.ai/v2/abcdef/run','Bearer k']);
    await go('/runpod-gql',K);assert.equal(sent.pop()[0],'https://api.runpod.io/graphql');assert.equal((await go('/runpod/v2/abcdef/status/j-1',K,{},'GET')).status,200);sent.length=0;
    assert.equal((await go('/runpod/v2/abcdef/run',{...K,Origin:'https://evil.example'})).status,403);assert.equal((await go('/runpod/v1/pods',K)).status,404);assert.equal((await go('/x',K)).status,404);{const n=sent.length;assert.equal((await go('/rpfile/p-video/ab-1/result.mp4',{},{},'GET')).status,200);assert.deepEqual(sent.pop(),['https://image.runpod.ai/p-video/ab-1/result.mp4',undefined]);assert.equal((await go('/rpfile/evil/a/result.mp4',K,{},'GET')).status,404);assert.equal(sent.length,n);}
    assert.equal((await go('/runpod/v2/abcdef/run',{},{RUNPOD_API_KEY:'S'})).status,401,'패스코드 없이 비밀 키를 쓰면 안 된다');
    assert.equal((await go('/runpod/v2/abcdef/run',{'X-PB-Auth':'no'},{RUNPOD_API_KEY:'S',PB_AUTH:'pw'})).status,401);assert.equal(sent.length,0);
    assert.equal((await go('/runpod/v2/abcdef/run',{'X-PB-Auth':'pw'},{RUNPOD_API_KEY:'S',PB_AUTH:'pw'})).status,200);assert.equal(sent.pop()[1],'Bearer S');assert.equal((await go('/runpod/v2/abcdef/run',{},{},'OPTIONS')).status,204);
  }finally{globalThis.fetch=real;}});

test('Pod 주문서',()=>{const i=podInput('t',30,ORG);assert.equal(i.imageName,'runpod/comfyui:4.1.0-comfyuiv0.46.0-cuda12.8');assert.equal(i.networkVolumeId,'6fzuhafjs2');const a=JSON.parse(i.dockerArgs);assert.deepEqual(a.entrypoint,['python3','-c']);assert.equal(a.cmd[0],GATE);
  assert.ok(podEstimate(20,'prism',30).fit<20);assert.equal(podEstimate(20,'merge',90).fit,20);assert.ok(podEstimate(99,'prism',30).usd<=.5*POD.rate+1e-9);});
test('Pod 문지기: 암호 없으면 막고, 상한이 되면 스스로 끈다',{skip:!HAS('python3')},async()=>{
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'gate-')),die=path.join(d,'died');fs.mkdirSync(d+'/bin');fs.writeFileSync(d+'/bin/runpodctl',`#!/bin/sh\necho "$@" >> ${die}\n`,{mode:0o755});
  const comfy=await listen((q,r)=>{r.setHeader('content-type','application/json');r.end(JSON.stringify({u:q.url}));}),cp=comfy.address().port,port=18555;
  const code=GATE.replaceAll('/root/',d+'/').replace(/C=subprocess\.Popen\(.*\)/,"C=subprocess.Popen(['sleep','60'])").replaceAll('127.0.0.1:8188','127.0.0.1:'+cp).replace("('0.0.0.0',8000)",`('127.0.0.1',${port})`).replace("time.sleep(5);n=","time.sleep(.2);n=").replace('https://rest.runpod.io/v1/pods/','http://127.0.0.1:9/');
  const p=spawn('python3',['-c',code],{env:{...process.env,PATH:d+'/bin:'+process.env.PATH,PB_TOKEN:'tok',PB_ORIGIN:ORG,PB_CAP_MIN:'0.05',RUNPOD_POD_ID:'pod9'}});let e='';p.stderr.on('data',x=>e+=x);
  try{const u='http://127.0.0.1:'+port,A={Origin:ORG,Authorization:'Bearer tok'};let r;for(let i=0;i<40;i++){try{r=await fetch(u+'/system_stats',{headers:A});break;}catch(x){await sleep(50);}}
    assert.equal(r?.status,200,e);assert.equal(r.headers.get('access-control-allow-origin'),ORG);assert.equal((await fetch(u+'/system_stats',{headers:{Authorization:'Bearer no'}})).status,401);assert.equal((await fetch(u+'/customnode/install',{headers:A})).status,404);assert.equal((await fetch(u+'/view?filename=a_1.mp4&subfolder=video&type=output',{headers:A})).status,200);assert.equal((await fetch(u+'/prompt',{method:'OPTIONS',headers:{Origin:ORG}})).status,204);
    for(let i=0;i<60&&!fs.existsSync(die);i++)await sleep(100);assert.match(fs.readFileSync(die,'utf8'),/pod delete pod9/);
  }finally{p.kill('SIGKILL');comfy.close();fs.rmSync(d,{recursive:true,force:true});}});
test('PCM → WAV',async()=>{const b=new Uint8Array(await pcmToWav(new Uint8Array([0,0,255,127])).arrayBuffer());assert.equal(String.fromCharCode(...b.slice(0,4)),'RIFF');assert.equal(b.length,48);});
test('Pod 켜고 끄기: 프록시 없으면 요청 0건, 키를 못 알아보면 꺼졌다고 하지 않는다, 내 Pod만 끈다',async()=>{
  const {PodRunner}=await import('../assets/runpod-pod.js');const kept={},f0=globalThis.fetch;globalThis.localStorage={getItem:k=>kept[k]||null,setItem:(k,v)=>{kept[k]=v;},removeItem:k=>{delete kept[k];}};
  try{let calls=0,pods=null;const killed=[];globalThis.fetch=async(u,o)=>{if(!String(u).endsWith('/runpod-gql'))return new Response('');calls++;const {query,variables}=JSON.parse(o.body);if(/podTerminate/.test(query)){killed.push(variables.id);pods=pods.filter(p=>p.id!==variables.id);return Response.json({data:{podTerminate:null}});}return Response.json({data:{myself:pods&&{pods}}});};
    const mk=proxy=>new PodRunner({auth:()=>({key:'k'}),proxy:()=>proxy,pollMs:1});
    await assert.rejects(mk('').start({capMin:30,origin:'x'}),/바로 못 켠다/);assert.equal(calls,0);
    kept.pb_vs_pod=JSON.stringify({id:'a',token:'t'});const p=mk('https://w.example.dev');await assert.rejects(p.stop(),/직접 꺼라/);assert.ok(p.pod.failed&&kept.pb_vs_pod);
    pods=[{id:'a',name:'picbook-drama'},{id:'b',name:'other'}];assert.equal(await p.stop(),true);assert.deepEqual(killed,['a']);assert.equal(p.pod,null);
  }finally{globalThis.fetch=f0;delete globalThis.localStorage;}
});

const pair=()=>[D.normChar({name:'수연',gender:'f',age:34,look_en:'oval face, slim build, sad eyes, freckles',hair_en:'black bob',outfit_en:'red coat'}),D.normChar({name:'민수',gender:'m',age:41,look_en:'sharp jaw, tall',outfit_en:'navy coat'})];
const badFilm=n=>{const c=pair();return {chars:c,style_en:'film',look:'',style:'',scenes:Array.from({length:n},()=>D.normScene({shot:'cu',lens:85,angle:'front',purpose:'talk',duration_sec:8,characters:['수연','민수'],location:'밤 골목',still_prompt:"수연 in a dark alley at night, a bird's-eye view, no people behind, she looks sad.",motion_prompt:'slow push-in, she is angry and spins',cam:{movement:'orbit'}},c))};};
test('카메라 문법: 금칙어, 4요소, 얼굴 컷은 고정, 따라가기는 걸을 때만',()=>{
  assert.equal(G.fixBanned("a bird's-eye view, worm’s-eye view, hero shot").hit.length,3);assert.ok(!/bird|worm|hero/i.test(G.fixBanned("bird's eye view, worm's-eye view, hero view").text));assert.equal(G.fixBanned('a bird on a wire, a war hero').hit.length,0);
  const b=G.cameraBlock(G.normCam({movement:'crane up'},'ms'));for(const k of ['Movement:','Speed:','Framing:','End:','handheld','vlog'])assert.ok(b.toLowerCase().includes(k.toLowerCase()),k);assert.ok(!/vlog/i.test(G.cameraBlock(G.normCam({},'ms'),{vlog:false})));
  assert.equal(G.steadyCam(G.normCam({movement:'orbit',speed:'fast'},'cu'),'cu').movement,'static');assert.equal(G.steadyCam(G.normCam({movement:'track'},'full'),'full','she sits').movement,'push');assert.equal(G.steadyCam(G.normCam({movement:'track'},'full'),'full','she walks home').movement,'track');
  assert.deepEqual(G.movesIn('slow push-in then pan left'),['pan','push']);assert.deepEqual(G.movesIn('a frying pan, she pushes the door'),[]);assert.ok(!/cowboy/.test(G.shotLine({shot:'cowboy',angle:'front',lens:50})));assert.ok(/cowboy/.test(G.shotLine({shot:'cowboy',angle:'front',lens:50},{tags:true})));});
test('30° 규칙: 무엇이 와도 첫 컷은 넓고, 끝은 정면 얼굴이 아니고, 옆 컷과 안 겹친다',()=>{const S=Object.keys(G.SHOTS),A=Object.keys(G.ANGLES),pick=a=>a[Math.floor(Math.random()*a.length)];
  for(let k=0;k<3000;k++){const l=Array.from({length:2+k%9},()=>({shot:k%3?pick(S):'cu',lens:k%3?pick([24,35,50,85]):85,angle:pick(A),rel:''}));G.sequence(l);const at=JSON.stringify(l);assert.ok(G.isWide(l[0]),at);assert.ok(!G.badLast(l.at(-1)),at);l.forEach((x,i)=>assert.ok(!i||!G.same(l[i-1],x),at));}});
test('감정은 근육으로, 부정문은 네거티브로, 인물표에 표정 없음',()=>{const e=K.showEmotion('She looks sad. 그가 화나게 본다');assert.equal(K.emotionsIn(e.text).length,0);assert.match(e.text,/brows/);assert.ok(Object.keys(K.ACTING).length>=20);for(const [k,v] of Object.entries(K.ACTING))assert.equal(K.emotionsIn(v[1]).length+D.calmMotion(v[1]).hit.length,0,k);
  const n=K.splitNeg('a room with no people, without any text, warm light');assert.deepEqual(n.neg,['people','text']);assert.ok(!/\b(no|without)\b/.test(n.text));assert.equal(K.splitNeg('a snowy window, a note on the desk').neg.length,0);assert.ok(!/sad/.test(D.charLine(pair()[0])));assert.ok(!/freckles|oval/.test(D.charLine(pair()[0],{wide:true})));});
test('밤: 스틸은 밝고, 어둠은 영상에서',()=>{const p=badFilm(1),s=p.scenes[0],t=D.stillPrompt(s,p);assert.ok(K.isNight(s,p));assert.ok(t.includes(K.BRIGHT));assert.ok(!/\b(dark|night)\b|밤/i.test(t),t);assert.match(D.motionPrompt(s,p),/night falls and the ambient light dims/);assert.equal(K.isNight({location:'밤나무 숲',still_prompt:''}),false);s.night=false;assert.ok(!D.stillPrompt(s,p).includes(K.BRIGHT));assert.match(K.brighten('dark hair, a dark room'),/dark hair, a room/);});
test('영상 글 3겹과 사람 수 잠금',()=>{const p=badFilm(1),m=D.motionPrompt(p.scenes[0],p).split('\n');assert.equal(m.length,5);assert.match(m[3],/^overall_soundscape: /);assert.match(m[4],/^non_diegetic_music: /);assert.match(m[0],/^EXACTLY 2 PEOPLE AND NO ONE ELSE, exactly 4 hands\. Only what is written happens in this take\./);assert.match(m[1],/Movement:.*Speed:.*Framing:.*End:/);assert.ok(!/push-in, she|angry|spin/.test(m[1]),m[1]);assert.match(m[2],/Final frame/);
  const q={...p,scenes:[{...p.scenes[0],characters:[p.chars[0].id]}]};assert.ok(D.motionPrompt(q.scenes[0],q,{sheet:true}).startsWith(K.SHEET_LOCK));const h=R.buildH3({prompt:'x',w:608,h:896,frames:124,seed:1,sheet:'sheet.png'});assert.deepEqual(h[6].inputs['ref_images.ref_image_1'],['7',0]);assert.equal(R.buildH3({prompt:'x',w:608,h:896,frames:124,seed:1})[7],undefined);});
test('대사: 말한 사람마다 따로, 공식 대사 태그로, 목소리는 처음 한 번만 적는다',()=>{const c=pair();c[0].voice_en='low husky voice';const s=D.normScene({shot:'ms',characters:['수연','민수'],dialogue_ko:'수연: 왜 이제 왔어?\n민수: 미안해.\n수연: 가.',motion_prompt:'she looks up'},c),p={chars:c,scenes:[s],style_en:'',look:'',style:''},m=D.motionPrompt(s,p,{scored:true});
  assert.deepEqual(D.speakers(s,c).map(l=>[l.who.name,l.text]),[['수연','왜 이제 왔어?'],['민수','미안해.'],['수연','가.']]);assert.match(m,/The woman with black bob, wearing red coat, low husky voice \(S1\)[^<]*<d>\[Korean\] 왜 이제 왔어\?<\/d> Then The man[^<]*\(S2\)[^<]*<d>\[Korean\] 미안해\.<\/d> Then The woman[^<]*\(S1\)[^<]*<d>\[Korean\] 가\.<\/d>/);assert.equal(m.match(/husky/g).length,1);assert.match(m,/non_diegetic_music: N\/A/);assert.ok(!/Forbidden|extra limbs/.test(m));
  const x=D.motionPrompt(s,p,{h3:false});assert.ok(!/<d>/.test(x)&&/"미안해\."/.test(x));assert.match(D.motionPrompt({...s,dialogue_ko:'',narrator_ko:'밤이었다'},p,{nar:true}),/off-screen voiceover in Korean: <d>\[Korean\] 밤이었다<\/d> All lips on screen stay closed/);assert.match(D.motionPrompt({...s,dialogue_ko:''},p),/Everyone is silent/);});
test('고정 카메라에는 손떨림 말이 없다',()=>{assert.ok(!/vlog/i.test(G.cameraBlock(G.normCam({movement:'static'},'cu'))));assert.match(G.cameraBlock(G.normCam({movement:'push'},'ms')),/vlog/i);});
test('기본 크기는 9:16이라 위아래가 안 흐려진다, 동시 작업 수',()=>{for(const k of ['fast','base','full'])for(const o of ['portrait','landscape']){const [w,h]=R.SIZES[k][o],[a,b]=outSize(w,h,o);assert.ok(Math.abs(w/h/(a/b)-1)<.04,k+o);}assert.deepEqual([R.lanesFor(3),R.lanesFor(4),R.lanesFor(8),R.lanesFor(50),R.lanesFor(9,1),R.lanesFor(2,9)],[1,2,3,4,1,4]);assert.ok(R.estimate([{engine:'prism',sec:5}],{lanes:2}).hi>R.estimate([{engine:'prism',sec:5}]).hi);});
test('말소리 찾기: 자막은 진짜 말하는 때에, 밤 컷의 앞 1초는 버린다',()=>{const r=16000,x=Float32Array.from({length:5*r},(_,i)=>{const t=i/r,on=t>1.5&&t<3.5;return .004*Math.sin(i*1.7)+(on?.2*Math.sin(2*Math.PI*600*t)*(Math.sin(2*Math.PI*4*t)>-.6?1:0):0);}),v=voiced([x],r);assert.ok(Math.abs(v.from-1.5)<.2&&Math.abs(v.to-3.5)<.25,JSON.stringify(v));
  assert.equal(voiced([Float32Array.from({length:3*r},(_,i)=>.1*Math.sin(i*.2))],r),null,'소리가 고르면 모른다고 한다');assert.equal(voiced([new Float32Array(r)],r),null);
  const c=layoutCues([{text:'왜 이제 왔어'},{text:'미안해'}],5,.25,{from:1.5,to:3.5}).cues;assert.equal(c[0].from,1.5);assert.ok(Math.abs(c[1].to-3.5)<1e-9);assert.equal(layoutCues([{text:'가'.repeat(40)}],5,.25,{from:1,to:1.5}).cues[0].from,.25,'너무 짧게 잡히면 안 믿는다');
  const A=arrange([{sec:4,lead:1},{sec:4,lead:1,trans:'j'}]);assert.deepEqual(A.skip,[24,34]);assert.deepEqual(A.frames,[96,86]);assert.ok(Math.abs(A.audio[1].at-(96-10)/FPS)<1e-9);});
test('시킨 동작은 그대로, 맨 앞에: 스틸·영상·감독·안전선까지',()=>{const c=pair(),mk=(a,o={})=>D.normScene({shot:'full',characters:['수연'],action_en:a,still_prompt:'a wet alley, puddles',motion_prompt:'she runs, spins and jumps over the puddle',...o},c),s=mk('she runs and jumps over the puddle, both feet off the ground'),p={chars:c,scenes:[s],style_en:'film',look:'',style:'',idea:'뛰어넘는다'};
  const t=D.stillPrompt(s,p);assert.ok(t.indexOf('jumps over the puddle, both feet')<t.indexOf('film.'),t);assert.match(D.stillPrompt(s,p,{tags:true}),/1\.3::she runs and jumps/);const m=D.motionPrompt(s,p,{calm:false});assert.match(m,/performed fully[^\n]*jumps over the puddle, both feet off the ground/);assert.match(m,/she runs, spins and jumps/);assert.match(m,/the action is complete/);
  assert.match(D.motionPrompt(s,p),/both feet off the ground/,'얌전하게를 켜도 시킨 동작은 안 지운다');assert.ok(!/undefined/.test(D.motionPrompt(mk(''),p)));
  assert.match(D.directorAsk(p,''),/both feet off the ground/);assert.match(D.storyboardSys({ori:'portrait',target:30}),/THE ORDER COMES FIRST/);assert.ok(!/moment just before or just after/.test(D.storyboardSys({ori:'portrait',target:30})));assert.match(D.checkAsk(p,[s]),/scene_no 1\. Requested action: she runs/);
  const w=AU.snap(s);assert.equal(AU.needs(w,{...s,action_en:'she sits'}).still,true);assert.equal(D.safety(mk('a schoolgirl, nude'),p).block,true);
  const l=[mk('x',{shot:'cu'}),mk('x',{shot:'cu',angle:'front'})];G.sequence(l);assert.deepEqual([l[0].shot,l[1].angle],['full','side']);});
test('린트: 다 잡고, 자동 보정하면 0건',()=>{for(const n of [2,3,5,8]){const p=badFilm(n);p.scenes[1].cam.end='';p.scenes[0].frames=97;const c=new Set(L.lint(p,{size:[600,896]}).map(x=>x.code));for(const k of ['size','frames','cam','moves','neg','night','emotion','ban','first','last','axis','wild'])assert.ok(c.has(k),k);L.autofix(p);assert.deepEqual(L.lint(p,{size:[608,896]}),[]);}
  const p=badFilm(3),shots=p.scenes.map(s=>s.shot);L.autofix(p,{kind:'video'});assert.deepEqual(p.scenes.map(s=>s.shot),shots,'영상만 찍을 때 스틸 구도는 안 건드린다');assert.deepEqual(L.lint(p,{kind:'video'}),[]);});
test('컷 길이와 감독의 수정',()=>{assert.equal(K.fitSec(20,'insert'),4);assert.equal(K.fitSec(3,'talk'),7);const p=badFilm(2),s=p.scenes[0];assert.ok(D.applyPatch(s,{shot:'ecu',emotion:'fear',evil:1,id:'x'})>=2);assert.equal(s.shot,'ecu');assert.equal(s.acting,'fear');assert.equal(s.evil,undefined);assert.notEqual(s.id,'x');assert.equal(D.applyPatch(s,{}),0);assert.equal(D.applyPatch(s,null),0);assert.deepEqual(K.normScores({hook:4,tone:'9',subs:'3'}),{hook:4,subs:3});
  const old={chars:[],scenes:[{id:'a',characters:[],still_prompt:'x',motion_prompt:'y',camera_move:'slow pan left',duration_sec:5,dialogue_ko:'',stills:[{k:1}]}]};D.upgrade(old);assert.equal(old.scenes[0].cam.movement,'panl');assert.equal(old.scenes[0].id,'a');assert.equal(old.scenes[0].stills.length,1);});
test('자막 토막·금색·제목·J/L컷',()=>{assert.ok(chunkText('그날 밤 우리는 아무 말도 없이 비를 맞으며 서 있었다. 그리고 그가 먼저 입을 열었다').every(x=>x.length<=24));assert.equal(chunkText('가'.repeat(60)).join(''),'가'.repeat(60));assert.equal(wrapRows('가 나 다 라',2,t=>t.length),null);
  const A=arrange([{sec:5,lines:[{text:'비가 오네요 정말'}],keyword:'정말'},{sec:5,trans:'j',lines:[{text:'늦었네'}]},{sec:5,trans:'l'}],{title:true});assert.equal(A.cues[0].from,1.2);assert.equal(A.subs[0].gold,'정말');assert.equal(A.subs.filter(c=>c.scene===0&&c.gold).length,1);
  assert.deepEqual(A.frames,[120,100,120]);assert.equal(A.skip[1],10);assert.ok(Math.abs(A.audio[1].at-(120-10)/FPS)<1e-9,'J: 소리가 0.4초 먼저');assert.ok(Math.abs(A.audio[1].at+A.audio[1].dur-(A.starts[2]+10)/FPS)<1e-9,'L: 앞 소리가 0.4초 남는다');assert.equal(A.total,340);});
test('침묵 줄이기와 덕킹',()=>{const r=8000,tone=s=>Array.from({length:s*r},(_,i)=>.3*Math.sin(i)),x=Float32Array.from([...Array(r/2).fill(0),...tone(1),...Array(r).fill(0),...tone(1),...Array(r*.2).fill(0),...tone(1),...Array(r).fill(0)]),[y]=squeeze([x],r);
  const sec=y.length/r;assert.ok(sec>3.2&&sec<3.6,'침묵 1초는 줄고 0.2초는 남는다: '+sec);assert.equal(squeeze([new Float32Array(r)],r)[0].length,r);assert.ok(Math.abs(20*Math.log10(duckLevel(.1,.2,.8,24)*.2/.1)+24)<.01);assert.ok(duckLevel(.1,.1,1,3)<=10**(-15/20)+1e-9,'최소 15dB');});

import * as AU from '../assets/drama-auto.js';
test('글에서 길이와 비율을 읽는다',()=>{
  for(const [t,n] of [['편의점. 1분, 내레이션은 여자',60],['90초짜리 드라마',90],['2분 30초로 만들어',150],['1분 반짜리',90],['15초 쇼츠',15],['길이: 40초',40],['5초 뒤에 터지는 20초 영상',20],['그는 10분 뒤에 온다',null],['[0~2초] 문이 열린다. 3초 뒤 비',null]])assert.equal(AU.parseLen(t),n,t);
  assert.equal(AU.parseOri('유튜브용 가로 영상'),'landscape');assert.equal(AU.parseOri('릴스로'),'portrait');assert.equal(AU.parseOri('문이 열린다'),null);
  assert.deepEqual(AU.settle({idea:'고양이 7초',len:'auto',oriSel:'auto'}),{sec:7,target:0,shotSec:7,ori:'portrait',cuts:1});assert.equal(AU.settle({idea:'3분 드라마',len:'60',oriSel:'landscape'}).target,60,'고른 값이 먼저다');});
test('컷 길이 합이 목표에 맞는다',()=>{for(const t of [15,20,45,90,120,300]){const n=D.sceneCount(t),l=Array.from({length:n},(_,i)=>D.normScene({purpose:['insert','talk','action','setting'][i%4],duration_sec:3+i%8,still_prompt:'x'},[]));AU.fitTotal(l,t);const sum=l.reduce((a,s)=>a+s.duration_sec,0);assert.ok(Math.abs(sum-t)<=1,t+'초인데 '+sum);assert.ok(l.every(s=>s.duration_sec>=3&&s.duration_sec<=10));}});
test('고친 말이 어디까지 다시 만들게 하나',()=>{const s=D.normScene({still_prompt:'a',motion_prompt:'b',narrator_ko:'말'},[]),w=AU.snap(s);assert.deepEqual(AU.needs(w,s),{still:false,clip:false});assert.deepEqual(AU.needs(w,{...s,narrator_ko:'다른 말'}),{still:false,clip:false});assert.equal(AU.needs(w,{...s,narrator_ko:'다른 말'},{nar:true}).clip,true);assert.deepEqual(AU.needs(w,{...s,motion_prompt:'c'}),{still:false,clip:true});assert.deepEqual(AU.needs(w,{...s,shot:'ecu'}),{still:true,clip:true});});
test('AI가 읽은 설정은 아는 값만 받는다',()=>assert.deepEqual(AU.readSettings({subtitles:false,music:'no',transition:'warp',title_card:true}),{subs:false,title:true}));

test('올린 그림의 쓰임과 자리',()=>{const sc=()=>[1,2,3].map(()=>D.normScene({},[])),I=(...u)=>({imgs:u.map((use,i)=>({k:'k'+i,use}))});
  let s=sc(),r=I('auto','animate');s[2].picture=1;let o=AU.seatPictures(r,s,[{n:1,use:'animate',real_person:false}]);assert.deepEqual(o.map(([x,i])=>[s.indexOf(x),i.k]),[[2,'k0'],[0,'k1']]);assert.deepEqual(r.imgs.map(x=>x.real),[false,true],'말이 없으면 진짜 사람으로 본다');
  s=sc();s[0].picture=1;r=I('vibe');assert.equal(AU.seatPictures(r,s,[{n:1,use:'animate'}]).length,0,'주인이 고른 쓰임이 이긴다');
  r=I('auto');assert.equal(AU.seatPictures(r,sc(),[{n:1,use:'animate'}],{animate:false}).length,0);assert.equal(r.imgs[0].as,'character');
  assert.equal(AU.settle({idea:'',len:'auto',oriSel:'auto',refs:{imgs:[{w:1600,h:900}]}}).ori,'landscape');});
test('자료가 지시문에 들어간다',()=>{const base={idea:'',target:15,from:1,to:3,total:3,chars:[],done:{scenes:[]}},refs={imgs:[{use:'animate'}],texts:[{name:'a.txt',text:'등대'}]},q=D.storyboardAsk({...base,refs});assert.match(q,/make the film from the references[\s\S]*등대[\s\S]*1=animate[\s\S]*"pictures"[\s\S]*"picture":0/);assert.ok(!/"picture":0|1=animate/.test(D.storyboardAsk({...base,refs,animate:false})));assert.ok(!/REFERENCE|"picture/.test(D.storyboardAsk({...base,idea:'x'})));assert.ok(!/"pictures"/.test(D.scenarioAsk({idea:'x',target:30,refs})));});
test('그림책 🎬 단추의 H3 작업표가 스튜디오의 Merge와 같은 모델·단계다, Wan은 고를 수 없다',()=>{const v=fs.readFileSync(new URL('../assets/studio-video.js',import.meta.url),'utf8'),s=fs.readFileSync(new URL('../assets/video-studio.js',import.meta.url),'utf8'),m=R.H3_MODELS.merge;
  assert.ok(v.includes(`unet_name:"${m.unet}"`)&&v.includes(`sampler_name:"${m.sampler}"`)&&v.includes(`scheduler:"${m.scheduler}",steps:${m.steps}`));assert.match(s,/DEF=\{still:'auto',video:'merge'/);assert.doesNotMatch(s.match(/const VIDEOS=\{.*/)[0],/wan:/);});
test('P-Video 주문서: 정수 초, 부풀리기 끔, 값은 5초 $0.10 · 초벌 $0.025, 결과 주소를 꺼낸다',()=>{const b=R.buildPVideo({image:'x',prompt:'p',sec:4.6,seed:7,draft:true});
  assert.deepEqual([b.duration,b.draft,b.prompt_upsampling,b.seed],[5,true,false,7]);assert.equal(R.pvSeconds(99),10);assert.equal(R.realSec('pvideo',5),5);
  const c=e=>R.estimate([{engine:e,sec:5,w:608,h:896}]).hi;assert.ok(Math.abs(c('pvideo')-.1)<1e-9&&Math.abs(c('pdraft')-.025)<1e-9);assert.equal(R.pickOutput({result:'https://image.runpod.ai/a.mp4',cost:.1},'video'),'https://image.runpod.ai/a.mp4');
  assert.equal(R.pvFile('https://image.runpod.ai/p-video/ab-1/result.mp4'),'/rpfile/p-video/ab-1/result.mp4');assert.equal(R.pvFile('https://evil.example/p-video/a/result.mp4'),null);});
test('SANA 주문서: 공식 규격이고 기본 엔드포인트는 없다',()=>{
  const b=R.buildSanaVideo({image:'x',prompt:'p',ori:'portrait',sec:5,seed:7});assert.deepEqual([b.task,b.width,b.height,b.num_frames,b.steps,b.guidance,b.motion_score,b.seed],['i2v',480,832,81,50,6,30,7]);
  assert.deepEqual(R.sanaSize('landscape'),[832,480]);for(const s of [0,1,2,3.3,5,8,15]){const f=R.sanaFrames(s);assert.equal((f-1)%4,0);assert.ok(f>=49&&f<=81);}
  assert.equal(R.DEFAULT_EP.sana,undefined);assert.ok(R.isMute('sanav')&&R.isMute('pvideo')&&!R.isMute('merge'));assert.ok(R.isVideo('sanav'));assert.ok(Math.abs(R.realSec('sanav',9)-81/16)<1e-9);});
test('SANA 값: 그림 한 장 $0.002 이하, 5초 영상 $0.01~0.04, 잠든 GPU 깨우는 시간이 붙는다',()=>{const e=R.estimate([{engine:'sana'}]);assert.ok(e.hi<=.002&&e.sec>=150);const [w,h]=R.sanaSize('portrait'),v=R.estimate([{engine:'sanav',sec:5,w,h}]);assert.ok(v.lo>.01&&v.hi<.04,JSON.stringify(v));});
test('앱이 만드는 SANA 주문서를 진짜 worker의 검사기가 받아 준다',()=>{
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',L=[];
  for(const [w,h] of [[832,1216],[1216,832],[1024,1024],[768,1344],[1344,768]])L.push(R.buildSanaImage({prompt:'p'.repeat(9000),w,h,seed:2**32-1}));
  for(const ori of ['portrait','landscape'])for(const sec of [3,4,5,8])L.push(R.buildSanaVideo({image:png,prompt:'p',ori,sec}));
  const out=JSON.parse(execFileSync('python3',[new URL('./sana_worker_test.py',import.meta.url).pathname,'--parse'],{input:JSON.stringify(L)}));assert.deepEqual(out,L.map(()=>'ok'));});
test('RunPod에 실행 제한을 싣고, worker가 보낸 진행을 읽는다',async()=>{const sent=[],q=[{status:'IN_QUEUE'},{status:'IN_PROGRESS',output:{note:'찍는 중',pct:40}},{status:'COMPLETED',output:{video:'x'}}],t=[];
  const c=new R.RunpodClient({auth:()=>({key:'rpa_x1234567'}),pollMs:1,fetchImpl:async(u,o)=>{if(o.method==='POST')sent.push(JSON.parse(o.body));return new Response(JSON.stringify(/\/run$/.test(u)?{id:'j1'}:q.shift()));}});
  await c.run('myendpoint',{a:1},R.SANA_POLICY.video);await c.run('myendpoint',{a:1});assert.deepEqual(sent,[{input:{a:1},policy:{executionTimeout:900000,ttl:1200000}},{input:{a:1}}]);
  await c.wait('myendpoint','j1',{onTick:x=>t.push(x)});assert.deepEqual(t.map(x=>[x.state,x.note,x.pct]),[['IN_QUEUE',undefined,undefined],['IN_PROGRESS','찍는 중',40]]);});
