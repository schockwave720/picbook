// node --test tests/unit.test.mjs   (ffmpeg가 있으면 실제 합치기까지, python3이 있으면 Pod 문지기까지 시험한다)
import test from 'node:test';import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';
import * as R from '../assets/runpod-client.js';import * as D from '../assets/drama-prompts.js';
import {GATE,podInput,podEstimate,POD} from '../assets/runpod-pod.js';
import {speechLines,layoutCues,arrange,toSrt,pcmToWav} from '../assets/drama-stitcher.js';
import {buildPlan,checkSpec,outSize,overlap,timeline,FPS} from '../relay/stitch-plan.mjs';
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
  assert.equal(s[0].duration_sec,8);for(const x of s){assert.ok(D.stillPrompt(x,p).includes(D.charLine(c)));assert.equal(D.sceneSeed(x,p),c.seed);}s[0].seed=5;assert.equal(D.sceneSeed(s[0],p),5);assert.equal(D.sceneSeed(D.normScene({}),p),7);});
test('안전선',()=>{const mkp=(age,t)=>{const c=D.normChar({name:'수',age});return D.safety(D.normScene({still_prompt:t,characters:['수']},[c]),{chars:[c],style_en:''});};
  assert.equal(mkp(30,'nude in bath').block,false);assert.equal(mkp(16,'nude in bath').block,true);assert.equal(mkp(30,'a schoolgirl, erotic').block,true);assert.deepEqual([mkp(12,'eating rice').minor,mkp(12,'eating rice').block],[true,false]);assert.equal(mkp(41,'drinks tea').minor,false);});
test('장면 수',()=>{assert.equal(D.sceneCount(0),1);assert.ok(D.sceneCount(30)>=5&&D.sceneCount(300)<=60);});

test('대사·자막 시각',()=>{const c={id:'a',name:'민수'},L=speechLines({dialogue_ko:'민수: "가자"\n안 가',narrator_ko:'밤이었다',characters:['a']},[c]);assert.deepEqual(L,[{who:'narrator',text:'밤이었다'},{who:'a',text:'가자'},{who:'a',text:'안 가'}]);
  const q=layoutCues(L,5).cues;assert.ok(q.every((x,i)=>x.to>x.from&&(!i||x.from>=q[i-1].to))&&q.at(-1).to<=5);
  assert.ok(layoutCues([{text:'긴 말',dur:7}],5).need>7);
  const A=arrange([{sec:5,lines:L},{sec:5,lines:[{who:null,text:'둘째',dur:6}]},{sec:4}],.3);assert.equal(A.T,7);assert.ok(A.frames[1]>120);assert.ok(A.cues.every(x=>x.to*FPS<=A.total+1));assert.equal(A.total,A.frames.reduce((a,b)=>a+b)-14);
  assert.match(toSrt([{from:3661.5,to:3662,text:'가'}]),/^1\n01:01:01,500 --> 01:01:02,000\n가\n/);});
test('합치기 계획: 겹침·크기·이름 검사',()=>{assert.equal(overlap([120,12],.3),4);assert.equal(overlap([120],.3),0);assert.deepEqual(timeline([100,100],7),{starts:[0,93],total:193});for(const o of ['portrait','landscape'])for(const s of Object.values(R.SIZES))assert.ok(outSize(...s[o],o).every(x=>x%2===0));
  const ok={w:608,h:1080,clips:[{file:'a.mp4',frames:48}]};checkSpec(ok);for(const f of ['../a.mp4','a.mp4;rm','/etc/passwd','-i.mp4'])assert.throws(()=>checkSpec({...ok,clips:[{file:f,frames:48}]}));assert.throws(()=>checkSpec({...ok,w:'1;x'}));});

// 실제 ffmpeg로: 크기·비율이 다른 세 컷 + 자막 + 소리
const FF=HAS('ffmpeg');const mkClips=d=>{const g=(f,src,size,r,sec)=>execFileSync('ffmpeg',['-y','-loglevel','error','-f','lavfi','-i',`${src}s=${size}:r=${r}:d=${sec}`,'-c:v','libx264','-pix_fmt','yuv420p',path.join(d,f)]);
  g('clip0.mp4','testsrc=','304x448',24,2);g('clip1.mp4','color=c=red:','304x448',16,2);g('clip2.mp4','color=c=blue:','448x304',24,2);execFileSync('ffmpeg',['-y','-loglevel','error','-f','lavfi','-i','color=c=white:s=304x60:d=0.04','-frames:v','1',path.join(d,'sub0.png')]);execFileSync('ffmpeg',['-y','-loglevel','error','-f','lavfi','-i','sine=d=8',path.join(d,'mix.wav')]);};
const SPEC={w:304,h:540,xf:7,clips:[{file:'clip0.mp4',frames:48},{file:'clip1.mp4',frames:60},{file:'clip2.mp4',frames:48}],subs:[{file:'sub0.png',clip:1,from:20,to:40}],audio:'mix.wav',preset:'ultrafast'};
const probe=f=>JSON.parse(execFileSync('ffprobe',['-v','error','-count_frames','-show_entries','stream=codec_name,width,height,nb_read_frames','-of','json',f])).streams;
const rgb=(f,n,x,y)=>[...execFileSync('ffmpeg',['-loglevel','error','-i',f,'-vf',`select=eq(n\\,${n}),crop=2:2:${x}:${y},scale=1:1`,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'])];
function verify(out){const [v,a]=probe(out);assert.deepEqual([v.codec_name,v.width,v.height,+v.nb_read_frames],['h264',304,540,48+60+48-14]);assert.equal(a.codec_name,'aac');
  const red=rgb(out,41+30,150,270);assert.ok(red[0]>200&&red[2]<60,'둘째 장면은 빨강 '+red);const sub=rgb(out,41+30,150,520);assert.ok(sub[1]>200,'자막 '+sub);const nosub=rgb(out,41+50,150,520);assert.ok(nosub[1]<90,'자막은 사라진다 '+nosub);
  const mid=rgb(out,41+53+3,150,270);assert.ok(mid[0]>40&&mid[2]>40,'겹치는 순간엔 두 색이 섞인다 '+mid);const blue=rgb(out,41+53+30,150,270);assert.ok(blue[2]>200&&blue[0]<60,'셋째 장면은 파랑 '+blue);}
test('합치기: 실제 ffmpeg',{skip:!FF},()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'cut-'));mkClips(d);const p=buildPlan(SPEC);assert.equal(p.total,142);for(const s of p.steps){for(const [n,t] of Object.entries(s.files||{}))fs.writeFileSync(path.join(d,n),t);execFileSync('ffmpeg',['-loglevel','error',...s.args],{cwd:d});}verify(path.join(d,'out.mp4'));fs.rmSync(d,{recursive:true});});

const ORG='https://schockwave720.github.io';
test('중계: /runpod 프록시와 /stitch',{skip:!FF},async()=>{
  const got=[];const up=await listen((q,r)=>{let b='';q.on('data',x=>b+=x).on('end',()=>{got.push([q.method,q.url,q.headers.authorization,b]);r.setHeader('content-type','application/json');r.end('{"id":"j1"}');});});
  const port=18787,d=fs.mkdtempSync(path.join(os.tmpdir(),'rel-'));mkClips(d);const u='http://127.0.0.1:'+port;let log='';
  const p=spawn(process.execPath,[new URL('../relay/pb-relay.mjs',import.meta.url).pathname],{env:{...process.env,PB_RELAY_PORT:port,PB_RELAY_DEV_ORIGIN:'http://dev',PB_RUNPOD_API:'http://127.0.0.1:'+up.address().port}});p.stdout.on('data',x=>log+=x);p.stderr.on('data',x=>log+=x);
  try{
    let st;for(let i=0;i<80;i++){try{st=await (await fetch(u+'/status',{headers:{Origin:ORG}})).json();if(st.stitch)break;}catch(e){}await sleep(150);}assert.equal(st?.stitch,true,log);
    const H={Origin:ORG,Authorization:'Bearer rpa_TESTKEY999'};const pre=await fetch(u+'/runpod/v2/abcdef/run',{method:'OPTIONS',headers:{Origin:ORG}});assert.match(pre.headers.get('access-control-allow-headers'),/Authorization/);
    assert.deepEqual(await (await fetch(u+'/runpod/v2/abcdef/run',{method:'POST',headers:H,body:'{"input":1}'})).json(),{id:'j1'});assert.deepEqual(got[0],['POST','/v2/abcdef/run','Bearer rpa_TESTKEY999','{"input":1}']);
    assert.equal((await fetch(u+'/runpod/v2/abcdef/../../x',{headers:H})).status,404);assert.equal((await fetch(u+'/runpod/v1/pods',{headers:H})).status,404);assert.equal((await fetch(u+'/runpod/v2/abcdef/run',{method:'POST',headers:{Origin:'https://evil.example'},body:'{}'})).status,403);assert.equal((await fetch(u+'/runpod/v2/abcdef/run',{method:'POST',headers:{Origin:ORG},body:'{}'})).status,401);assert.equal(got.length,1);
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
    assert.equal((await go('/runpod/v2/abcdef/run',{...K,Origin:'https://evil.example'})).status,403);assert.equal((await go('/runpod/v1/pods',K)).status,404);assert.equal((await go('/x',K)).status,404);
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
