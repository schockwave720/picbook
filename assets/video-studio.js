/* 🎬 비디오·드라마 스튜디오 — 이야기 → 콘티 → 스틸 확정 → 영상 → 한 편.
   그림책 본체의 텍스트 AI(llmRaw·구독 중계), 화가(genNAI), 영상 엔진(pvStartWS·pvStartGK), 키 금고(getKey)를 그대로 빌려 쓴다.
   돈 낸 결과물은 받자마자 IndexedDB에 넣고, 작업 번호도 적어 둔다 → 새로고침해도 이어받는다. */
import * as R from './runpod-client.js?v=20270102e';
import * as D from './drama-prompts.js?v=20270102e';
import * as G from './camera-grammar.js?v=20270102e';
import * as K from './drama-director.js?v=20270102e';
import * as L from './cine-lint.js?v=20270102e';
import * as A from './drama-auto.js?v=20270102e';
import {POD,PodRunner,podEstimate,NEED_PROXY} from './runpod-pod.js?v=20270102e';
import {speechLines,arrange,stitch,ttsGemini,ttsEleven,musicGemini,musicEleven,MUSIC_USD,voiceFor,toSrt} from './drama-stitcher.js?v=20270102e';

const $=(s,r=document)=>r.querySelector(s),root=$('#vsRoot');
const mk=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const btn=(cls,text,fn,title)=>{const b=mk('button',cls,text);b.type='button';if(title)b.title=title;b.onclick=fn;return b;};
const toast=t=>showToast(t);

// ── 설정 (키는 여기 없다 — 금고에만)
const CFG='pb_vs_cfg',DEF={still:'auto',video:'merge',size:'base',lanes:0,naiRef:true,perRun:.3,perSession:2,proxy:'',ep:{},calm:false,check:true,pay:'',trans:'cut',title:true,subs:true,native:true,tts:'auto',pro:false,bgmVol:.25,duck:24,tight:true,grade:true,sheetRef:false,usePc:true};
{const o=JSON.parse(localStorage.getItem(CFG)||'{}');if(!o.rpFirst)localStorage.setItem(CFG,JSON.stringify({...o,rpFirst:1,...(o.video==='ws'?{video:DEF.video}:{})}));}
{const o=JSON.parse(localStorage.getItem(CFG)||'{}');if(!o.autoStill)localStorage.setItem(CFG,JSON.stringify({...o,autoStill:1,...(o.still==='dirtymoss'?{still:'auto'}:{})}));} // 예전 WaveSpeed 선택은 한 번만 RunPod으로
{const o=JSON.parse(localStorage.getItem(CFG)||'{}');if(!o.lanes2)localStorage.setItem(CFG,JSON.stringify({...o,lanes2:1,...(+o.lanes===1?{lanes:0}:{})}));} // 하나씩 → 알아서 (한 번만)
{const o=JSON.parse(localStorage.getItem(CFG)||'{}');if(!o.act1)localStorage.setItem(CFG,JSON.stringify({...o,act1:1,calm:false}));} // 시킨 동작을 얌전하게 바꾸던 기본값을 끈다 (한 번만)
{const o=JSON.parse(localStorage.getItem(CFG)||'{}');if(!o.fast1)localStorage.setItem(CFG,JSON.stringify({...o,fast1:1,...(o.video==='prism'||o.video==='wan'?{video:'merge'}:{})}));} // 더 빠르고 싼 H3 Merge로 (한 번만). Wan은 뺐다
const rawCfg=()=>{try{return {...DEF,...JSON.parse(localStorage.getItem(CFG)||'{}')};}catch(e){return {...DEF};}};
// 스틸 '알아서': 그림체 작품은 NovelAI(키가 있으면), 실사는 RunPod
// 💻 구독만: 글·그림·영상을 전부 구독으로. 돈 드는 API(RunPod·NovelAI·목소리·작곡)는 하나도 안 부른다
const PAY={'':'⚡ RunPod·NovelAI',grok:'💻 구독만: Grok',flow:'💻 구독만: Flow'};
const SUBS=['subgrok','subgemini','subgpt'],subOn=e=>typeof gmSubPaintOn==='function'&&gmSubPaintOn(e);
const cfg=()=>{const c=rawCfg();if(!PAY[c.pay])c.pay='';if(c.pay){c.still=c.pay==='flow'&&!subOn('subgrok')&&subOn('subgemini')?'subgemini':'subgrok';c.video=c.pay==='flow'?'flow':'gk';c.tts='off';}if(c.still==='auto')c.still=P?.drawn&&getKey('novelai')?'nai':'dirtymoss';return c;};
const setCfg=o=>localStorage.setItem(CFG,JSON.stringify({...rawCfg(),...o}));
const epOf=k=>cfg().ep?.[k]||R.DEFAULT_EP[k];
const auth=()=>({key:getKey('runpod'),pass:getKey('rpproxy')});
const rp=new R.RunpodClient({auth,proxy:()=>cfg().proxy,pollMs:window.VS_POLL_MS||3000});
const pod=new PodRunner({auth,proxy:()=>cfg().proxy,relay:async()=>{try{const d=await (await fetch(PB_RELAY+'/status',{signal:AbortSignal.timeout(1500),cache:'no-store'})).json();return d.runpod?PB_RELAY:'';}catch(e){return '';}},onState:()=>podBadge(),...(window.VS_POD||{})});
const guard=()=>new R.SpendGuard({perRun:cfg().perRun,perSession:cfg().perSession,load:()=>sessionStorage.getItem('pb_vs_spent'),save:v=>sessionStorage.setItem('pb_vs_spent',v)});
const sanaState=t=>epOf('sana')?'내 RunPod·'+t+'·실전 시험 전':'아직 못 쓴다 (백엔드 없음)';
const STILLS={auto:'알아서 — 그림체는 NovelAI, 실사는 RunPod',dirtymoss:'🏃 Dirty-Moss V2 — 실사·영화',zimage:'🏃 Z-Image — 제일 빠르고 쌈',yogi:'🏃 Yogi MOSS — 실사',primelust:'🏃 PrimeLust MOSS — 화보',nai:'🎨 NovelAI V5 — 그림체',get sana(){return '🟢 SANA Sprint — '+sanaState('초고속');},subgrok:'💻 내 Grok 구독 (0원)',subgemini:'💻 내 Gemini 구독 (0원)',subgpt:'💻 내 ChatGPT 구독 (0원)'};
const VIDEOS={merge:'🏃 H3 Merge — 빠르고 쌈·소리 (기본)',pvideo:'⚡ P-Video — 20초면 나온다·대사 없는 컷용',pdraft:'⚡ P-Video 초벌 — 제일 싸다·움직임 확인용',prism:'🏃 H3 PRISM — 느리고 비쌈·소리',get sanav(){return '🟢 SANA-Video 2B — '+sanaState('480p·최대 5초·소리 없음');},gk:'💻 내 Grok 구독 (0원)',flow:'💻 Google Flow (손으로 옮긴다)',xai:'🤖 Grok 영상 API',ws:'🌊 WaveSpeed H3 — 비상용'};
// 결과물 아래에 작게 적는 이름: 글 AI → 그림 모델 → 영상 모델
const MADE={dirtymoss:'Dirty-Moss V2',zimage:'Z-Image Turbo',yogi:'Yogi MOSS',primelust:'PrimeLust MOSS',nai:'NovelAI V5',sana:'SANA Sprint 1.6B',sanav:'SANA-Video 2B',subgrok:'Grok Imagine',subgemini:'Gemini',subgpt:'ChatGPT',prism:'MiniMax H3 PRISM',merge:'MiniMax H3 Merge',pvideo:'P-Video',pdraft:'P-Video 초벌',wan:'Wan 2.2',gk:'Grok Imagine',flow:'Google Flow',xai:'Grok Imagine API',ws:'MiniMax H3 (WaveSpeed)',upload:'직접 올림'};
const nameOf=e=>MADE[e]||(typeof engLabel==='function'?engLabel(e):e);
const uniq=l=>[...new Set(l.filter(Boolean))].join(', ');
function madeBy(list){const st=uniq(list.map(s=>still(s)&&nameOf(still(s).engine))),cl=uniq(list.map(s=>clip(s)&&nameOf(clip(s).engine)));return [P.by&&`✍️ ${P.by}`,P.byDir&&P.byDir!==P.by&&`🎬 감독 ${P.byDir}`,st&&`🖼️ ${st}`,cl&&`🎥 ${cl}`].filter(Boolean).join(' · ');}
const needKey={nai:'novelai',ws:'wavespeed',xai:'xai',gk:null,flow:null,subgrok:null,subgemini:null,subgpt:null};
const isRp=e=>!(e in needKey);
const isSana=e=>e==='sana'||e==='sanav';

// ── 저장소
let _db;const db=()=>_db||(_db=new Promise((res,rej)=>{const r=indexedDB.open('picbook-video',2);r.onupgradeneeded=e=>{const d=r.result;if(e.oldVersion<1){d.createObjectStore('proj',{keyPath:'id'});d.createObjectStore('blob');}d.createObjectStore('seeds',{keyPath:'id'});};r.onsuccess=()=>res(r.result);r.onerror=()=>{_db=null;rej(r.error);};}));
const tx=async(store,mode,fn)=>{const t=(await db()).transaction(store,mode),q=fn(t.objectStore(store));return new Promise((res,rej)=>{t.oncomplete=()=>res(q?.result);t.onerror=t.onabort=()=>rej(t.error||new Error('저장 공간이 없다'));});};
const URLS=new Map();
async function putBlob(b,k=D.uid()+Date.now().toString(36)){
  try{await tx('blob','readwrite',s=>s.put(b,k));}catch(e){toast('⚠️ 브라우저 저장 공간이 찼다 — 이 결과는 지금 내려받아라');}
  URLS.set(k,URL.createObjectURL(b));return k;}
const getBlob=k=>tx('blob','readonly',s=>s.get(k));
async function urlOf(k){if(URLS.has(k))return URLS.get(k);let b=await getBlob(k);if(!b)return null;const u=URL.createObjectURL(b);URLS.set(k,u);return u;}
async function dropBlobs(keys){for(const k of keys){if(URLS.has(k)){URL.revokeObjectURL(URLS.get(k));URLS.delete(k);}await tx('blob','readwrite',s=>s.delete(k));}}
const blobsOf=p=>[...p.scenes.flatMap(s=>[...s.stills,...s.clips].map(x=>x.k)),...Object.values(p.tts||{}),...p.chars.map(c=>c.sheet),...(p.refs?.imgs||[]).map(x=>x.k),p.bgm?.k,p.film?.k].filter(Boolean);

let P=null,saveT=null;
const blank=()=>({v:1,id:D.uid()+Date.now().toString(36),title:'',ori:'portrait',target:0,idea:'',script:'',hook:'',len:'auto',oriSel:'auto',shotSec:5,music:'',refs:{imgs:[],texts:[]},opt:{},auto:null,drawn:false,look:'',vlog:true,scores:null,notes:'',style:'',style_en:'',synopsis:'',seed:D.newSeed(),chars:[],scenes:[],tts:{},bgm:null,film:null,planLeft:null,updated:Date.now()});
async function saveNow(){clearTimeout(saveT);saveT=null;if(!P)return;P.updated=Date.now();localStorage.setItem('pb_vs_cur',P.id);const st=$('#vsSaved');
  try{await tx('proj','readwrite',s=>s.put(JSON.parse(JSON.stringify(P))));if(st)st.textContent='💾 저장됨 '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'});}catch(e){if(st)st.textContent='⚠️ 저장 실패: '+e.message;}}
const save=()=>{clearTimeout(saveT);saveT=setTimeout(saveNow,400);};
addEventListener('pagehide',()=>{if(saveT)saveNow();});
const still=s=>s.stills[s.si]||null,clip=s=>s.clips[s.ci]||null;
// 말로 고친 컷은 dirty: 옛 결과를 들고 있어도 다시 만들어야 한다. 직접 올린 그림은 안 갈아치운다
const needStill=s=>!still(s)||!!s.dirty?.still&&!still(s).up,needClip=s=>!clip(s)||!!(s.dirty?.clip||s.dirty?.still);

// ── 창(확인·안내)
function modal(title,body,buttons){return new Promise(res=>{
  const m=mk('div','dk-modal'),b=mk('div','dk-box vs-ask');b.append(mk('h3','',title));[].concat(body).forEach(x=>b.append(typeof x==='string'?mk('p','',x):x));
  const row=mk('div','vs-row');const end=v=>{m.remove();res(v);};buttons.forEach(([t,v,c])=>row.append(btn('gs-btn '+(c||''),t,()=>end(typeof v==='function'?v():v))));
  b.append(row);m.append(b);m.onclick=e=>{if(e.target===m)end(null);};document.body.append(m);row.lastChild.focus();});}
// 돈 나가기 전: 상한을 넘으면 물어본다. true면 진행
async function okSpend(est,what){
  const g=guard(),over=g.check(est.hi);if(!over.length)return true;
  return !!await modal('💸 상한을 넘는다',[`${what} — 예상 ${R.money(est)}, 약 ${R.clock(est.sec)}.`,...over.map(o=>o.kind==='run'?`한 번에 쓰는 상한 $${o.limit.toFixed(2)}를 넘는다.`:`이 창에서 이미 약 $${o.spent.toFixed(2)} 썼다. 더하면 전체 상한 $${o.limit.toFixed(2)}를 넘는다.`)],[['그만둔다',false],['그래도 한다',true,'vs-hot']]);}

// ── 엔진 준비: 키가 없으면 키 창을 열어 준다
async function ready(engine){
  if(isSana(engine)&&!epOf('sana'))throw new Error(SANA_NEED);
  if(engine==='flow')return;
  if(SUBS.includes(engine)){await gmSubStatus();if(!subOn(engine)){gmSubSetup();throw new Error(`${STILLS[engine].split(' (')[0].slice(3)} 연결이 꺼져 있다 — 열린 창대로 켜라`);}if(GM_SUB.v<6){gmSubSetup();throw new Error('연결 창이 옛 버전이다 — 검은 창을 닫고 연결 파일을 다시 더블클릭해라');}return;}
  if(engine==='gk'){const s=await gmSubStatus();if(!s.ok||!s.clis.grok?.ok){gmSubSetup();throw new Error('Grok 구독 연결이 꺼져 있다 — 열린 창대로 켜라');}return;}
  if(!await vaultEnsure('만들려면 키 금고를 열어라'))throw new Error('금고가 잠겨 있다');
  if(R.isPV(engine)&&!await pvHost()){gmSubSetup();throw new Error(PV_NEED());}
  const id=isRp(engine)?'runpod':needKey[engine];
  if(!getKey(id)&&!(id==='runpod'&&cfg().proxy&&getKey('rpproxy'))){deskKeys();throw new Error((API_KEYS_CONFIG.find(k=>k.id===id)?.label.split('(')[0].trim()||id)+' 키가 없다 — 열린 창에 넣고 다시 눌러라');}
}
// 안전선을 거쳐 실제로 쓸 엔진을 정한다
// 기본은 RunPod MiniMax. 미성년 장면과 올린 사진의 야한 장면만 검열 있는 엔진으로 보내고, 그때도 WaveSpeed는 맨 끝
const filtered=()=>typeof pvGrokOn==='function'&&pvGrokOn()?'gk':getKey('xai')?'xai':getKey('wavespeed')?'ws':null;
function pick(kind,s,engine){
  const sf=D.safety(s,P);if(sf.block)throw new Error('🚫 '+sf.why);
  if(sf.adult&&s.characters.length&&P.refs?.imgs.some(x=>x.as==='character'&&x.real))throw new Error('🚫 올린 사진 속 사람을 닮은 인물은 노골 장면에 안 쓴다 — 사진을 "분위기만"으로 바꿔라');
  if(kind==='still'&&engine==='sana'&&sf.adult){if(!getKey('novelai')&&!getKey('runpod'))throw new Error('노출 장면은 NovelAI·RunPod만 그린다 — 둘 중 하나의 키를 넣어라');return {engine:P.drawn&&getKey('novelai')||!getKey('runpod')?'nai':'dirtymoss',minor:false,sana:true};} // SANA의 글 해석기가 Gemma라 노골 장면은 안 맡긴다
  if(kind==='still')return {engine:sf.minor&&['dirtymoss','yogi','primelust'].includes(engine)?'zimage':engine,minor:sf.minor};
  const up=!!still(s)?.up;
  if((sf.minor||up&&sf.adult)&&isRp(engine)){const alt=filtered();
    if(!alt)throw new Error(`${sf.minor?`미성년이 나오는 장면("${sf.word}")`:'올린 사진의 야한 장면'}은 검열 있는 엔진으로만 만든다 — Grok 구독이나 xAI 키가 필요하다`);
    return {engine:alt,minor:sf.minor,moved:true};}
  if((R.isPV(engine)||engine==='sanav')&&sf.adult)return {engine:'merge',minor:false,h3:true}; // P-Video는 남의 서버, SANA는 Gemma 약관 → 야한 장면은 내 RunPod의 H3
  return {engine,minor:sf.minor||up}; // 올린 사진은 옷차림 그대로
}
const estItem=(kind,s,engine)=>{const [w,h]=engine==='sanav'?R.sanaSize(P.ori):R.sizeOf(cfg().size,P.ori);return {engine,sec:s.duration_sec+(kind==='video'?leadOf(s,engine):0),w,h};};
const isH3=e=>e==='prism'||e==='merge',leadOf=(s,e)=>isH3(e)&&K.isNight(s,P)?1:0; // 밤 컷은 1초 더 찍고, 어두워지는 그 1초를 편집에서 버린다
function costOf(kind,list){return R.estimate(list.map(s=>{let e=cfg()[kind==='still'?'still':'video'];try{e=pick(kind,s,e).engine;}catch(x){}return estItem(kind,s,e);}),{lanes:R.lanesFor(list.length,cfg().lanes)});}

// ── 만들기
async function cropPng(blob,w,h){const i=await createImageBitmap(blob),c=document.createElement('canvas');c.width=w;c.height=h;const k=Math.max(w/i.width,h/i.height),x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,(w-i.width*k)/2,(h-i.height*k)/2,i.width*k,i.height*k);i.close();return new Promise(r=>c.toBlob(r,'image/png'));}
const jpgUrl=async(b,w,h)=>{const i=await createImageBitmap(await cropPng(b,w,h)),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0);i.close();return c.toDataURL('image/jpeg',.92);};
const b64=async b=>(await pvB64(b)).replace(/^data:[^,]+,/,'');
const jobSet=async(s,j)=>{s.job=j;await saveNow();};
// 얼굴 기준 그림: 그 사람 혼자 나온 스틸 중 얼굴이 제일 잘 보이는 것. 새로 사지 않고 이미 뽑은 것을 쓴다. 올린 사진은 안 쓴다
const FACE_RANK=['mcu','upper','cu','ms','cowboy','mfs','full','est','ecu'];
const solo=(s,id)=>s.characters.length===1&&s.characters[0]===id&&s.angle!=='behind';
function anchorOf(s,{close=false}={}){if(s.characters.length!==1)return null;
  const l=P.scenes.filter(x=>x!==s&&solo(x,s.characters[0])&&still(x)&&!still(x).up&&!x.dirty?.still&&(!close||FACE_RANK.indexOf(x.shot)<3));return l.sort((a,b)=>FACE_RANK.indexOf(a.shot)-FACE_RANK.indexOf(b.shot))[0]||null;}
// NovelAI 먼저 그릴 장면: 두 번 넘게 나오는 사람마다 얼굴 컷 하나 → 나머지는 그 얼굴을 보고 그린다
const anchorsFirst=list=>P.chars.filter(c=>P.scenes.filter(s=>s.characters.includes(c.id)).length>1&&!P.scenes.some(s=>solo(s,c.id)&&still(s)&&!still(s).up&&!s.dirty?.still)).map(c=>list.filter(s=>solo(s,c.id)).sort((a,b)=>FACE_RANK.indexOf(a.shot)-FACE_RANK.indexOf(b.shot))[0]).filter(Boolean);
async function makeStill(s,{engine,minor},signal,tick){
  const cast=D.castOf(s,P.chars),split=engine==='nai'&&cast.length>1&&naiCfg().chars,prompt=D.stillPrompt(s,P,{minor,tags:engine==='nai',split}),extra=D.stillNeg(s,P),seed=D.sceneSeed(s,P),[w,h]=P.ori==='landscape'?[1344,768]:[768,1344];
  if(engine==='nai'){tick('NovelAI가 그리는 중');const an=cfg().naiRef&&anchorOf(s),ab=an&&await getBlob(still(an).k),ref=ab?await b64(await cropPng(ab,...(P.ori==='landscape'?[1216,832]:[832,1216]))):null;const u=await genNAI({prompt_tags:prompt,negative:[minor?'nsfw, nude':'',R.NEG_BASE,extra].filter(Boolean).join(', '),characters:split?cast.map(c=>({tags:D.charLine(c,{wide:G.isWide(s)})})):[],_seed:seed,_ref:ref,_drama:true},'nai-diffusion-5-full',[w,h],signal);return {blob:await (await fetch(u)).blob(),engine,seed,ref:!!ref&&/정밀/.test(NAI_USED.get(u)||'')};}
  if(SUBS.includes(engine)){tick(`${STILLS[engine].split(' (')[0].slice(3)}이 그리는 중`);const an=engine==='subgrok'&&anchorOf(s),z=an?await gmShrink(await urlOf(still(an).k),1024):null,ref=z&&`data:${z.mimeType};base64,${z.base64}`,go=r=>gmSubPaint(engine,{prompt_natural:prompt},P.ori==='landscape'?'landscape169':'portrait916',signal,r);
    let u,used=!!ref;try{u=await go(ref);}catch(e){if(!ref||signal.aborted||/한도|거절|로그인|끊겼다|꺼져/.test(e.message))throw e;used=false;tick('얼굴 참조가 안 먹어 그냥 그리는 중');u=await go();}
    return {blob:await (await fetch(u)).blob(),engine,seed,ref:used};}
  if(engine==='sana'){tick('보내는 중');const ep=epOf('sana'),id=await rp.run(ep,R.buildSanaImage({prompt,w,h,seed}),R.SANA_POLICY.image);paid(R.estimate([{engine}],{cold:false}));await jobSet(s,{kind:'still',engine,ep,id,seed,ts:Date.now()});return takeStill(s,signal,tick);}
  const wf=engine==='zimage'?R.buildZImage({prompt,w,h,seed}):R.buildMossStill({model:engine,prompt,negative:[minor?'nsfw, nude, cleavage':R.NEG_NO_MINOR,extra].filter(Boolean).join(', '),w,h,seed}),ep=epOf(engine==='zimage'?'zimage':'h3');
  tick('보내는 중');const id=await rp.run(ep,{workflow:wf});paid(R.estimate([{engine}],{cold:false}));await jobSet(s,{kind:'still',engine,ep,id,seed,ts:Date.now()});
  return takeStill(s,signal,tick);
}
async function takeStill(s,signal,tick){const j=s.job,d=await rp.wait(j.ep,j.id,{signal,since:j.ts,onTick:t=>tick(isSana(j.engine)?sanaTick(t):`${t.state==='IN_QUEUE'?'GPU 깨우는 중':'그리는 중'} ${t.sec}초`)});
  const u=R.pickOutput(d.output,'image');if(!u)throw new R.RpError('failed','끝났다는데 그림이 없다');return {blob:await R.toBlob(u),engine:j.engine,seed:j.seed};}
const paid=e=>{guard().add((e.lo+e.hi)/2);spentLine();};
const native=()=>['off','web','auto'].includes(cfg().tts); // 대사를 영상 AI가 직접 말한다
// 내레이션: Gemini 목소리로 따로 읽을 수 있으면 그쪽, 아니거나 대사와 섞인 컷이면 영상 AI가 읽는다
const bakeNar=(s,e)=>native()&&e!=='wan'&&!R.isMute(e)&&!!s.narrator_ko&&!(cfg().tts==='auto'&&getKey('gemini')&&!s.dialogue_ko);
const musicKey=()=>!cfg().pay&&!!(getKey('gemini')||getKey('elevenlabs'));
const scored=()=>P.opt?.music!==false&&!!(P.bgm||P.auto&&P.target&&musicKey());
function clipPrompt(s,minor,sheet=false,engine=cfg().video){return D.motionPrompt(s,P,{calm:cfg().calm,minor,sheet,speak:native()&&!R.isMute(engine),nar:bakeNar(s,engine),scored:scored(),h3:isH3(engine)});}
const META=['action_en','still_prompt','motion_prompt','shot','angle','lens','rel','cam','acting'];
const metaOf=s=>({...JSON.parse(JSON.stringify(Object.fromEntries(META.map(k=>[k,s[k]])))),stillSeed:still(s)?.seed??null});
async function makeClip(s,{engine,minor,plain},signal,tick){
  const st=still(s);if(!st)throw new Error('스틸부터 뽑아라');
  const src=await getBlob(st.k);if(!src)throw new Error('스틸 파일이 사라졌다 — 다시 뽑아라');
  const [w,h]=R.sizeOf(cfg().size,P.ori),png=await cropPng(src,w,h),cast=D.castOf(s,P.chars),solo1=isH3(engine)&&cast.length===1&&!plain,sheet0=solo1&&cfg().sheetRef?cast[0].sheet:null,near=!sheet0&&solo1&&['cowboy','mfs','full','est'].includes(s.shot)&&s.angle!=='behind'?anchorOf(s,{close:true}):null,sheetK=sheet0||(near?still(near).k:null),lead=leadOf(s,engine), // 멀리 찍은 컷은 얼굴이 뭉개진다 → 가까운 컷의 얼굴을 같이 보여 준다
    prompt=clipPrompt(s,minor,!!sheetK,engine),seed=Number.isInteger(s.vseed)?s.vseed:D.newSeed(),est=R.estimate([estItem('video',s,engine)],{cold:false});
  const job={kind:'video',engine,seed,sec:s.duration_sec,w,h,ts:Date.now(),nar:bakeNar(s,engine),lead,meta:metaOf(s)};tick('그림 보내는 중');s.vseed=null;
  if(R.isPV(engine)){job.ep=R.DEFAULT_EP.pvideo;const [W,H]=P.ori==='landscape'?[1280,720]:[720,1280];job.w=W;job.h=H;
    job.id=await rp.run(job.ep,R.buildPVideo({image:await jpgUrl(src,W,H),prompt,sec:s.duration_sec,seed,draft:engine==='pdraft'}));}
  else if(engine==='sanav'){job.ep=epOf('sana');const [W,H]=R.sanaSize(P.ori);job.w=W;job.h=H;job.id=await rp.run(job.ep,R.buildSanaVideo({image:await b64(await cropPng(src,W,H)),prompt,ori:P.ori,sec:s.duration_sec,seed}),R.SANA_POLICY.video);}
  else if(isRp(engine)){job.ep=epOf(engine==='wan'?'wan':'h3');const image=await b64(png);
    job.id=await rp.run(job.ep,engine==='wan'?R.buildWanInput({imageB64:image,prompt,negative:minor?'nsfw':R.NEG_NO_MINOR,w,h,sec:s.duration_sec,seed}):{workflow:R.buildH3({model:engine,prompt,w,h,frames:R.framesFor(s.duration_sec+lead),seed,sheet:sheetK?'sheet.png':null,...(near?{sheetNote:'shows the same person up close, for face and outfit only'}:{})}),images:[{name:'src.png',image},...(sheetK?[{name:'sheet.png',image:await b64(await getBlob(sheetK))}]:[])]});}
  else if(engine==='ws'){job.id=await pvStartWS({src:await pvB64(png)},PV_WS_STD,prompt,Math.max(5,s.duration_sec),getKey('wavespeed'));}
  else if(engine==='gk'){job.id=await pvStartGK({src:await pvB64(png)},prompt,s.duration_sec>=7?10:6);}
  else if(engine==='xai'){const d=await xaiCall('generations',{method:'POST',body:JSON.stringify({model:'grok-imagine-video-1.5-lite',prompt,image:{url:await pvB64(png)},duration:s.duration_sec,resolution:'720p'})});job.id=d.request_id;if(!job.id)throw new Error('Grok 영상: 작업 번호가 안 왔다');}
  paid(est);await jobSet(s,job);return takeClip(s,signal,tick);
}
async function xaiCall(path,o={}){let r;try{r=await fetch('https://api.x.ai/v1/videos/'+path,{...o,headers:{Authorization:'Bearer '+getKey('xai'),'Content-Type':'application/json'}});}catch(e){throw new Error('Grok 영상 API에 연결이 안 된다 — 브라우저 직통이 막혔을 수 있다');}return xJSON(r,'Grok 영상');}
// ⚡ P-Video 완성본을 받아 줄 중계 주소. 돈 내기 전에 먼저 확인한다
async function pvHost(){let px='';try{px=R.cleanProxy(cfg().proxy);}catch(e){}if(px)return {base:px,h:getKey('rpproxy')?{'X-PB-Auth':getKey('rpproxy')}:{}};await gmSubStatus();return GM_SUB.ok&&GM_SUB.v>=7?{base:PB_RELAY,h:{}}:null;}
const PV_NEED=()=>GM_SUB.ok&&GM_SUB.v<7?'연결 창이 옛 버전이다 — 검은 창을 닫고 연결 파일을 다시 더블클릭해라':'P-Video는 PC 연결 창이 켜져 있어야 영상을 받아 온다 — 연결 파일을 더블클릭해라';
async function pvGrab(url){const f=R.pvFile(url);if(!f)return R.toBlob(url,'video/mp4');const h=await pvHost();if(!h)throw new Error(PV_NEED());
  const r=await fetch(h.base+f,{headers:h.h,cache:'no-store'});if(r.status===404)throw new R.RpError('gone','영상이 지워졌다 (RunPod은 7일만 보관한다)');if(!r.ok)throw new Error('중계가 영상을 못 받았다');const b=await r.blob();if(b.size<1000)throw new Error('받은 영상이 비었다');return new Blob([b],{type:'video/mp4'});}
async function takeClip(s,signal,tick){
  const j=s.job;let url=j.url;
  if(url);else if(j.ep){const d=await rp.wait(j.ep,j.id,{signal,since:j.ts,onTick:t=>tick(isSana(j.engine)?sanaTick(t):`${t.state==='IN_QUEUE'?'GPU 깨우는 중':'찍는 중'} ${t.sec}초`)});url=R.pickOutput(d.output,'video');if(!url)throw new R.RpError('failed','끝났다는데 영상이 없다');if(R.isPV(j.engine)){j.url=url;await saveNow();}}
  else{let miss=0;for(;;){
      if(signal.aborted){const e=new Error('기다리기를 멈췄다 — 이 회사는 취소를 안 받는다. 이어받기로 결과를 받을 수 있다');e.keep=1;throw e;}
      if(Date.now()-j.ts>25*60e3){const e=new Error('25분이 지나도 안 끝났다');e.keep=1;throw e;}
      try{if(j.engine==='xai'){const d=await xaiCall(encodeURIComponent(j.id));if(d.status==='done')url=d.video?.url;if(d.status==='failed'||d.status==='expired')throw new PvDead(d.error?.message||'Grok이 거절했다');}
        else url=await pvOnce({id:j.id,eng:j.engine},getKey(needKey[j.engine]||''));miss=0;}
      catch(e){if(e instanceof PvDead)throw new R.RpError('failed',e.message);if(e.auth||++miss>=8){e.keep=1;throw e;}}
      if(url)break;tick(`찍는 중 ${Math.round((Date.now()-j.ts)/1000)}초`);await new Promise(r=>setTimeout(r,window.VS_POLL_MS||4000));}}
  tick('받는 중');let blob;try{blob=await pvGrab(url);}catch(e){if(!(e instanceof R.RpError)){e=new Error('영상은 됐는데 내려받기가 막혔다 — '+(R.isPV(j.engine)?e.message+'. 그다음 ':'')+'이어받기를 눌러라');e.keep=1;}throw e;}
  return {blob,engine:j.engine,seed:j.seed,meta:j.meta,nar:j.nar,lead:j.lead||0};
}
async function addStill(s,r,extra={}){const k=await putBlob(r.blob);s.stills.push({k,engine:r.engine,seed:r.seed,...(r.ref?{ref:true}:{}),...extra});s.si=s.stills.length-1;s.dirty=s.clips.length?{clip:true}:null;s.job=null;s.err=null;await saveNow();paintMedia(s);bars();}
async function addClip(s,r,extra={}){
  const k=await putBlob(r.blob);let i={dur:s.duration_sec,w:0,h:0,luma:null},strip=[];try{i=await R.videoInfo(r.blob);}catch(e){}try{strip=await L.frameStrip(r.blob);}catch(e){}
  const [w,h]=R.sizeOf(cfg().size,P.ori);s.clips.push({k,engine:r.engine,seed:r.seed,sec:Number.isFinite(i.dur)?i.dur:s.duration_sec,w:i.w||w,h:i.h||h,luma:i.luma,strip,nar:!!r.nar,lead:r.lead||0,meta:r.meta||metaOf(s),black:i.luma!=null&&i.luma<R.BLACK_LUMA||strip.some(x=>x.luma<R.BLACK_LUMA),...extra});
  s.ci=s.clips.length-1;s.dirty=null;s.job=null;s.err=null;await saveNow();paintMedia(s);bars();}

// ── 줄: 동시에 1~4개. RunPod이 "실패"라고 확정한 것만 한 번 더. 잔액·키 문제면 줄 전체를 세운다
const Q=[],RUN=new Map();let Qtot=0,Qdone=0;
const keyOf=(s,k)=>s.id+k,busy=s=>[...RUN.values()].some(t=>t.s===s)||Q.some(t=>t.s===s);
function enqueue(list){for(const t of list){if(busy(t.s))continue;t.s.err=null;t.proj=P.id;Q.push(t);Qtot++;note(t.s,'차례 기다리는 중');}pump();}
function pump(){
  while(RUN.size<R.lanesFor(Qtot,cfg().lanes)&&Q.length)runTask(Q.shift());
  const quiet=!RUN.size&&!Q.length;if(quiet){Qtot=Qdone=0;IDLE.splice(0).forEach(f=>f());}bars();if(quiet)paintAuto();}
const IDLE=[],idle=()=>RUN.size||Q.length?new Promise(r=>IDLE.push(r)):Promise.resolve();
async function runTask(t){
  const s=t.s,ac=new AbortController(),k=keyOf(s,t.kind);t.ac=ac;RUN.set(k,t);const tick=m=>note(s,m);
  try{for(;;){try{
        const r=t.resume?await (t.kind==='still'?takeStill:takeClip)(s,ac.signal,tick):await (t.kind==='still'?makeStill:makeClip)(s,{...pick(t.kind,s,t.engine),plain:!!t.again},ac.signal,tick);
        await (t.kind==='still'?addStill:addClip)(s,r);break;}
      catch(e){if(isSana(s.job?.engine))e.message=sanaWhy(e.message);if(e.kind==='failed'&&!/주문서를 worker가 거절|이 모델이 없다/.test(e.message)&&!t.again&&!ac.signal.aborted){t.again=true;t.resume=false;s.job=null;note(s,'실패 — 한 번 더 해 본다');continue;}throw e;}}
  }catch(e){
    // 결과가 확정된 실패만 번호를 지운다. 연결 문제면 번호를 남겨 이어받게 한다
    if(!e.keep&&['failed','gone','cancelled','timeout'].includes(e.kind)&&e.sent!==false)s.job=null;
    s.err=ac.signal.aborted&&!s.job?null:{kind:t.kind,msg:R.scrub(e.message),why:e.kind||(gmCreditErr(e)?'credit':'')};
    if(!ac.signal.aborted&&['credit','auth'].includes(s.err?.why)&&Q.length){const n=Q.splice(0);n.forEach(x=>{x.s.err=null;note(x.s,'');});Qtot-=n.length;toast(`⛔ ${s.err.why==='credit'?'잔액':'키'} 문제 — 남은 ${n.length}개를 세웠다`);}
    await saveNow();
  }finally{RUN.delete(k);Qdone++;note(s,'');paintMedia(s);pump();}
}
function stopScene(s){const i=Q.findIndex(t=>t.s===s);if(i>=0){Q.splice(i,1);Qtot--;note(s,'');paintMedia(s);bars();return;}for(const t of RUN.values())if(t.s===s)t.ac.abort();}
function stopAll(){Q.splice(0).forEach(t=>{note(t.s,'');paintMedia(t.s);Qtot--;});for(const t of RUN.values())t.ac.abort();podStop?.abort();if(!RUN.size)IDLE.splice(0).forEach(f=>f());bars();}
// 🚦 돈 나가기 전 검사. 걸리면 보여 주고, 고쳐서 갈지 그대로 갈지 묻는다. true면 진행
const lintOf=(kind,only)=>L.lint(P,{kind,only,size:R.sizeOf(cfg().size,P.ori),calm:cfg().calm});
async function gate(kind,list){
  const bad=lintOf(kind,list);if(!bad.length)return true;
  const ul=mk('ul','vs-lint');bad.slice(0,10).forEach(x=>ul.append(mk('li','',(x.i>=0?`${x.i+1}번 — `:'')+x.msg)));if(bad.length>10)ul.append(mk('li','',`… 그리고 ${bad.length-10}개 더`));
  const a=await modal(`🚦 찍기 전에 ${bad.length}군데 걸렸다`,[ul],[['그만둔다',null],['그대로 간다','go'],['자동 보정하고 간다','fix','vs-hot']]);
  if(a==='fix'){fixScenes(list,kind);const left=lintOf(kind,list);if(left.some(x=>x.code==='empty'))throw new Error('장면 묘사가 비었다 — 직접 적어라');}return !!a;}
function fixScenes(only,kind){const n=L.autofix(P,{only,kind,calm:cfg().calm});save();const y=scrollY;paint();scrollTo(0,y);return n;}
// 한 장면 또는 여러 장면 시키기
async function order(kind,list,{engine,reseed}={}){
  try{
    const e=engine||cfg()[kind==='still'?'still':'video'];list=list.filter(s=>!busy(s));if(!list.length)return;if(kind==='video'&&e==='flow'){for(const s of list.filter(still).slice(0,1))await flowGive(s);return;}
    list=list.filter(s=>P.scenes.includes(s));for(const s of list)if(kind==='still'&&!s.still_prompt.trim())throw new Error('장면 묘사가 비었다 — 콘티를 짜거나 직접 적어라');
    if(!await gate(kind,list))return;
    const plan=list.map(s=>({s,...pick(kind,s,e)}));for(const x of new Set(plan.map(p=>p.engine)))await ready(x);
    const est=R.estimate(plan.map(p=>estItem(kind,p.s,p.engine)),{lanes:R.lanesFor(plan.length,cfg().lanes)});
    if(kind==='video'&&list.length>=15&&['prism','merge'].includes(e)&&plan.every(p=>p.engine===e)){const how=await askPod(list.length,e,est);if(!how)return;if(how.pod)return void podBatch(list,e,how.cap);}
    if(!await okSpend(est,`${kind==='still'?'스틸':'영상'} ${list.length}개`))return;
    if(plan.some(p=>p.sana))toast('↪️ 노출 장면은 SANA 대신 NovelAI·RunPod가 그린다');
    if(plan.some(p=>p.moved||p.h3))toast(plan.some(p=>p.moved)?'↪️ 올린 사진·미성년 장면은 검열 있는 엔진으로 보낸다':'↪️ 야한 장면은 내 RunPod의 H3로 찍는다');
    if(reseed)list.forEach(s=>{s.seed=D.newSeed();});
    enqueue(list.map(s=>({s,kind,engine:e})));
  }catch(e){toast('❌ '+e.message);}
}
async function resume(list){list=list.filter(s=>s.job&&!busy(s));if(!list.length)return;try{for(const e of new Set(list.map(s=>s.job.engine)))await ready(e);}catch(e){return toast('❌ '+e.message);}enqueue(list.map(s=>({s,kind:s.job.kind,engine:s.job.engine,resume:true})));}

// ── Pod 대량 모드
let podStop=null;
async function askPod(n,engine,est){
  const can=await pod.via();
  const sel=mk('select','gs-in');[30,60,90,120].forEach(m=>sel.append(new Option(m+'분 상한',m)));const info=mk('p','');const w=mk('div');w.append(mk('label','','Pod 시간 상한 '),sel,info);
  const paint=()=>{const e=podEstimate(n,engine,+sel.value);info.textContent=`Pod: 약 $${e.usd.toFixed(2)}, ${R.clock(e.sec)}. ${e.fit>=n?`${n}컷 전부 들어간다.`:`이 시간이면 ${n}컷 중 약 ${e.fit}컷까지. 나머지는 줄에 남는다.`}`;};sel.onchange=paint;paint();
  return modal(`🎞️ ${n}컷 — 어떻게 찍을까`,[`서버리스: 예상 ${R.money(est)}, 약 ${R.clock(est.sec)}. 쓴 만큼만 내고 저절로 꺼진다.`,`Pod: GPU 한 대를 시간당 $${POD.rate}에 빌려 몰아 찍는다. 켜는 데 8~10분. 끝나거나 상한이 되면 끈다.`,can?w:NEED_PROXY+'.'],
    [['그만둔다',null],...(can?[['Pod로 몰아 찍기',()=>({pod:true,cap:+sel.value})]]:[]),['서버리스로',{pod:false},'vs-hot']]);}
async function podBatch(list,engine,cap){
  const e=podEstimate(list.length,engine,cap);if(!await okSpend({lo:e.usd,hi:cap/60*POD.rate,sec:e.sec},`Pod ${cap}분`))return;
  if(podStop)return toast('Pod이 이미 돈다');const ac=podStop=new AbortController(),[w,h]=R.sizeOf(cfg().size,P.ori);let n=0,why='';
  try{
    await pod.start({capMin:cap,origin:location.origin,signal:ac.signal,say:m=>podSay(m)});
    for(const s of list){
      if(ac.signal.aborted)break;if(pod.left()<POD.per[engine]*.8){why='시간 상한이 다 됐다';break;}
      for(let t=0;t<2;t++)try{const {minor}=pick('video',s,engine),seed=Number.isInteger(s.vseed)&&!t?s.vseed:D.newSeed(),png=await cropPng(await getBlob(still(s).k),w,h);s.vseed=null;
          const blob=await pod.render({png,name:s.id+'.png',workflow:R.buildH3({model:engine,prompt:clipPrompt(s,minor,false,engine),w,h,frames:R.framesFor(s.duration_sec+leadOf(s,engine)),seed,image:s.id+'.png'}),signal:ac.signal,onTick:x=>{note(s,`Pod에서 찍는 중 ${x.sec}초`);podSay(`${n+1}/${list.length}컷 찍는 중`);}});
          await addClip(s,{blob,engine,seed,nar:bakeNar(s,engine),lead:leadOf(s,engine)});n++;break;}
        catch(x){note(s,'');if(x.kind==='failed'&&!t)continue;if(x.kind==='failed'){s.err={kind:'video',msg:x.message,why:'failed'};paintMedia(s);break;}throw x;}
    }
  }catch(x){why=x.message;}
  finally{list.forEach(s=>note(s,''));if(pod.pod){guard().add((Date.now()-pod.pod.t0)/3600e3*pod.pod.rate);spentLine();}
    podStop=null;podSay('끄는 중');try{await pod.stop();toast(`🖥️ Pod 껐다 — ${n}/${list.length}컷 완성${why?' · '+why:''}`);}catch(x){modal('⚠️ Pod을 직접 꺼라',[x.message],[['알았다',1]]);}bars();}
}
let podMsg='';function podSay(m){podMsg=m;podBadge();}
function podBadge(){
  let b=$('#vsPod');const p=pod?.pod;if(!p){b?.remove();podMsg='';return;}
  if(!b){b=mk('div','');b.id='vsPod';b.append(mk('span','t'),btn('gs-btn vs-hot','⏹ 즉시 종료',async e=>{e.target.disabled=true;if(podStop)podStop.abort();else try{if(await vaultEnsure('Pod을 끄려면 키가 필요하다'))await pod.stop();toast('🖥️ Pod 껐다');}catch(x){toast('❌ '+x.message);}e.target.disabled=false;}));document.body.append(b);}
  const m=(Date.now()-p.t0)/60e3;$('.t',b).textContent=`🖥️ Pod ${p.failed?'⚠️ 꺼졌는지 모른다':p.stopping?'끄는 중':'켜짐'} · ${Math.floor(m)}분/${p.cap}분 · 약 $${(m/60*p.rate).toFixed(2)}${podMsg?' · '+podMsg:''}`;}
setInterval(podBadge,5000);
const working=()=>!!(RUN.size||Q.length||podStop||AUTO||cutting);
addEventListener('beforeunload',e=>{if(working()){e.preventDefault();e.returnValue='';}});

// ── 콘티: 텍스트 AI에게 12장면씩
let NOT=[];
const subOnly=()=>(pbMode()==='video'||AUTO||planning||writing)&&cfg().pay; // '구독만'은 비디오 설정이다. 비디오가 뒤에서 돌 때도 지키고, 그림책·만화·잡지 글을 고칠 때만 안 따진다
const cur=()=>{const c=$('#gsCurator')?.value==='auto'?dirCur(NOT):gsCurOf($('#gsCurator')?.value||'');if(!subOnly()||c?.pid==='sub'&&c.cli!=='setup')return c;return gmSubCur(gmSubFirst()||'grok');};
const sees=c=>!!(c&&(c.model?.vision||c.prov?.vision));
// 그림이 있는데 고른 텍스트 AI가 못 보면, 키가 있는 다른 AI를 빌린다
function seer(c){if(sees(c))return c;const o=[...($('#gsCurator')?.options||[])].map(x=>gsCurOf(x.value)).find(x=>sees(x)&&x.pid!=='web'&&(!subOnly()||x.pid==='sub')&&(x.pid==='sub'?GM_SUB.ok&&GM_SUB.clis[x.cli]?.ok:!!getKey(x.prov.keyId||x.pid)));
  if(!o&&subOnly())throw new Error('연결된 구독 중에 그림을 볼 줄 아는 AI가 없다 — ChatGPT나 Claude 구독을 연결해라');
  if(!o)throw new Error('지금 텍스트 AI는 그림을 못 본다 — Gemini나 OpenRouter 키를 넣어라');toast(`👁️ 그림은 ${o.model.name}가 본다`);return o;}
async function refPics(){const out=[];for(const x of P.refs.imgs){const u=await urlOf(x.k);if(u)out.push(await gmShrink(u,1280));}return out;}
let WHO='',LASTC=null;
async function ask(sys,user,signal,pics=[]){
  const viaSub=async cli=>{if(!GM_SUB.clis[cli]?.ok)await gmSubStatus();if(!GM_SUB.ok||!GM_SUB.clis[cli]?.ok){gmSubSetup();throw new Error('💻 구독 연결이 꺼져 있다');}
    const r=await fetch(PB_RELAY+'/ask',{method:'POST',headers:{'Content-Type':'application/json'},signal,body:JSON.stringify({cli,prompt:sys+'\n\n'+user+'\n\nReply with the JSON object ONLY. Do not run commands or edit files.',images:pics.map(x=>`data:${x.mimeType};base64,${x.base64}`)})});const d=await r.json().catch(()=>({}));if(!d.ok)throw new Error(d.error||'구독 AI가 답을 안 했다');WHO=(GM_SUB_NAMES[cli]||cli)+' (구독)';return d.text;};
  if($('#gsCurator')?.value==='auto'&&!subOnly())await vaultEnsure('감독을 뽑으려면 키 금고를 열어라');let c=cur();if(!c){deskKeys();throw new Error('글 쓰는 AI가 없다 — 키를 하나 넣어라');}if(pics.length&&!sees(c)){if(!subOnly())await vaultEnsure('그림을 보려면 키 금고를 열어라');c=seer(c);}
  LASTC=c;if(c.pid==='sub'){if(c.cli==='setup'){gmSubSetup();throw new Error('구독을 먼저 연결해라');}return viaSub(c.cli);}
  if(!await vaultEnsure('콘티를 짜려면 키 금고를 열어라'))throw new Error('금고가 잠겨 있다');
  if(!getKey(c.prov.keyId||c.pid)){if(c.pid==='gemini')gmFreeSetup();else deskKeys();throw new Error(c.prov.name+' 키가 없다');}
  try{const t=await llmRaw(c.pid,c.model,sys,user,pics,signal);WHO=c.model.name.replace(/\s*\$[\d.].*$/,'');return t;}
  catch(e){if(signal.aborted||!gmCreditErr(e))throw e;await gmSubStatus();const k=gmSubFirst();if(!k)throw e;toast('💸 한도 부족 — 💻 구독으로 넘긴다');return viaSub(k);}
}
function parse(raw){let t=String(raw).trim();const a=t.indexOf('{'),b=t.lastIndexOf('}');t=a>=0?t.slice(a,b>a?b+1:undefined):t;let j;try{j=JSON.parse(t);}catch(e){try{j=JSON.parse(repairJSON(t));}catch(e2){throw new Error('텍스트 AI가 콘티 형식을 안 지켰다 — 다시 누르거나 다른 AI로');}}
  if(!Array.isArray(j.scenes)||!j.scenes.length)throw new Error('콘티에 장면이 없다 (내용 때문에 거절했을 수 있다)');return j;}
let planning=null;
const told=()=>!!(P.idea.trim()||P.refs.imgs.length||P.refs.texts.length); // 글이든 자료든 하나는 있어야 한다
async function fork(){const n=blank();n.refs.texts=P.refs.texts.map(x=>({...x}));for(const x of P.refs.imgs){const b=await getBlob(x.k);if(b)n.refs.imgs.push({...x,k:await putBlob(b)});}for(const k of ['idea','script','scriptFor','look','lookAi','vlog','style','ori','target','len','oriSel','shotSec'])n[k]=P[k];return n;} // 지금 작품은 그대로 두고 같은 주문으로 새 작품
const hasMedia=()=>P.scenes.some(s=>s.stills.length||s.clips.length||s.job);
async function plan(cont,signal,say){
  if(!cont){P.scenes=[];P.chars=[];if(P.lookAi){P.look='';P.lookAi=false;}if(P.refs.imgs.length&&!P.look&&!P.style.trim()){P.look='none';P.lookAi=true;}}const pics=await refPics();
  const total=cont?P.planLeft.total:D.sceneCount(P.target),sys=D.storyboardSys(P);
  while(P.scenes.length<total){
    const from=P.scenes.length+1,to=Math.min(total,from+Math.min(D.BATCH,cur()?dirCard(cur()).batch:D.BATCH)-1);say(total>1?`콘티 짜는 중 — ${from}~${to} / ${total}장면`:'콘티 짜는 중');
    const q=D.storyboardAsk({refs:P.refs,idea:P.idea,script:P.script,look:K.lookOf(P),style:P.style,target:P.target,shotSec:P.shotSec,from,to,total,chars:P.chars,done:{synopsis:P.synopsis,story:P.story,scenes:P.scenes.map((s,i)=>({...s,scene_no:i+1}))}});
    let j;const t0=Date.now(),take=async t=>{try{const x=parse(await ask(sys,t,signal,pics));if(LASTC)dirNote(LASTC,{ok:true,want:to-from+1,got:x.scenes.length,ms:Date.now()-t0});return x;}catch(e){if(LASTC&&!signal.aborted&&/형식을 안|장면이 없다/.test(e.message))dirNote(LASTC,{ok:false});throw e;}};
    try{j=await take(q);}catch(e){if(signal.aborted||!/형식을 안|장면이 없다/.test(e.message))throw e;if($('#gsCurator')?.value==='auto'&&LASTC){NOT=[dirKey(LASTC)];if(!cur())NOT=[];}try{j=await take(q+'\n\nYour last answer was not valid JSON. Answer again, JSON only.');}finally{NOT=[];}}
    if(signal.aborted)throw new Error('멈췄다');
    P.by=WHO;if(from===1){P.byDir='';P.title=String(j.title||P.title||'무제').slice(0,60);P.synopsis=String(j.synopsis||'').slice(0,1500);P.story=j.story&&typeof j.story==='object'&&JSON.stringify(j.story).length<9000?j.story:null;if(j.settings?.handheld===false)P.vlog=false;P.hook=P.target?String(j.hook_title_ko||j.title||'').slice(0,40):'';P.music=String(j.music_en||'').slice(0,600);P.opt=A.readSettings(j.settings);P.drawn=j.settings?.medium==='drawn';if(P.drawn&&!P.look){P.look='none';P.lookAi=true;}
      if(!P.look&&!P.style.trim()){P.look=A.readLook(j.settings);P.lookAi=!!P.look;}
      P.picSaid=j.pictures;P.scores=null;P.notes='';P.style_en=String(j.style_en||P.style||'').slice(0,600);P.chars=(Array.isArray(j.characters)?j.characters:[]).slice(0,4).map(D.normChar);}
    P.scenes.push(...j.scenes.slice(0,to-from+1).map(s=>D.normScene(s,P.chars)));P.planLeft=P.scenes.length<total?{total}:null;await saveNow();paint();
  }
  if(P.target)A.fitTotal(P.scenes,P.target);else P.scenes.forEach(s=>{s.duration_sec=P.shotSec;s.purpose='';});
  L.autofix(P,{calm:cfg().calm});
  for(const [s,im] of A.seatPictures(P.refs,P.scenes,P.picSaid))if(!s.stills.length){const b=await getBlob(im.k);if(b){s.stills.push({k:await putBlob(b),engine:'upload',seed:null,up:true});s.si=0;}}
  delete P.picSaid;await saveNow();paint();
}
async function storyboard(cont){
  if(planning){planning.abort();return;}
  if(!told())return toast('무엇을 찍을지 적거나 자료를 올려라');
  if(working())return toast('만드는 중이다 — 끝나고 해라');
  if(!cont&&hasMedia()){const a=await modal('콘티를 새로 짤까',['이미 만든 스틸·영상이 있다. 지금 작품은 그대로 두고 새 작품으로 시작한다.'],[['그만둔다',0],['새 작품으로',1,'vs-hot']]);if(!a)return;await saveNow();P=await fork();}
  if(!cont)setLen();const ac=planning=new AbortController(),go=$('#vsPlan');if(go)go.textContent='⏹ 멈추기';
  try{await plan(cont,ac.signal,m=>{const e=$('#vsPlanSt');if(e){e.textContent='✍️ '+m;e.className='vs-st';}});toast(`✅ 콘티 ${P.scenes.length}장면`);}
  catch(e){const m=$('#vsPlanSt');if(m){m.className='vs-st bad';m.textContent=ac.signal.aborted?'멈췄다':'❌ '+R.scrub(e.message);}}
  finally{planning=null;const g=$('#vsPlan');if(g)g.textContent=planLabel();}
}
// 📝 시나리오 / 🎬 감독: 같은 텍스트 AI를 부른다
let writing=null;
async function talk(id,label,fn){
  if(writing){writing.abort();return;}if(planning||working())return toast('만드는 중이다 — 끝나고 해라');
  const ac=writing=new AbortController(),b=$('#'+id),st=$('#'+id+'St'),was=b.textContent;b.textContent='⏹ 멈추기';if(st){st.className='vs-st';st.textContent=label;}
  try{await fn(ac.signal);}catch(e){const m=$('#'+id+'St');if(m){m.className='vs-st bad';m.textContent=ac.signal.aborted?'멈췄다':'❌ '+R.scrub(e.message);}}finally{writing=null;const x=$('#'+id);if(x)x.textContent=was;}}
const scenario=()=>told()?(setLen(),talk('vsScript','📝 시나리오 쓰는 중',async sig=>{
  const t=String(await ask(D.scenarioSys(P),D.scenarioAsk(P),sig,await refPics())).replace(/^```\w*\n?|```\s*$/g,'').trim();if(t.length<40)throw new Error('시나리오가 안 왔다 (내용 때문에 거절했을 수 있다)');
  P.script=t.slice(0,20000);P.scriptFor=P.idea;await saveNow();paint();$('#vsScriptText')?.scrollIntoView({behavior:'smooth',block:'center'});})):toast('무엇을 찍을지 적어라');
// 감독에게 물어 고친다. 바뀐 컷에는 다시 찍을 것을 표시한다. 돌려주는 값: 손본 장면 수
async function direct(order,sig){
  const raw=String(await ask(D.directorSys(P),D.directorAsk(P,order),sig)),a=raw.indexOf('{'),t=raw.slice(a,raw.lastIndexOf('}')+1);let j;try{j=JSON.parse(t);}catch(e){try{j=JSON.parse(repairJSON(t));}catch(x){throw new Error('텍스트 AI가 형식을 안 지켰다 — 다시 눌러라');}}
  if(sig.aborted)throw new Error('멈췄다');const sc=K.normScores(j.scores);if(!Object.keys(sc).length&&!Array.isArray(j.scenes)&&!j.film&&!j.characters)throw new Error('텍스트 AI가 답을 안 했다 — 다시 눌러라');
  const was=P.scenes.map(A.snap),hit=new Set(),made=hasMedia();
  for(const o of Array.isArray(j.scenes)?j.scenes:[]){const s=P.scenes[(+o?.scene_no||0)-1];if(s&&D.applyPatch(s,o))hit.add(s);}
  const recast=new Set();for(const o of Array.isArray(j.characters)?j.characters:[]){const c=P.chars.find(c=>c.name===String(o?.name||'').trim());if(!c)continue;const n=D.normChar({...c,...o,name:c.name}),old=JSON.stringify(c);for(const k of ['age','look_en','hair_en','outfit_en'])if(o[k]!=null&&o[k]!=='')c[k]=n[k];if(JSON.stringify(c)!==old)recast.add(c.id);}
  const f=j.film;if(f&&typeof f==='object'){if(f.title)P.title=String(f.title).slice(0,60);if(f.hook_title_ko)P.hook=String(f.hook_title_ko).slice(0,40);if(f.music_en)P.music=String(f.music_en).slice(0,600);P.opt={...P.opt,...A.readSettings(f.settings)};}
  if(hit.size||!made)L.autofix(P,{only:made?[...hit]:null,seq:!made,calm:cfg().calm});
  P.scenes.forEach((s,i)=>{const n=A.needs(was[i],s,{nar:!!clip(s)?.nar});if(s.characters.some(c=>recast.has(c)))n.still=n.clip=true;if((n.still||n.clip)&&(s.stills.length||s.clips.length))s.dirty={still:n.still||!!s.dirty?.still,clip:n.clip||!!s.dirty?.clip};});
  P.byDir=WHO;P.scores=sc;P.notes=String(j.notes_ko||'').slice(0,800);await saveNow();return hit.size;}
const director=order=>talk('vsDirect','🎬 감독이 콘티를 보는 중',async sig=>{const n=await direct(order,sig),y=scrollY;paint();scrollTo(0,y);toast(`🎬 감독이 ${n}장면을 손봤다`);});
const planLabel=()=>{const x=A.settle(P);return x.target?`✍️ 콘티만 짜기 — ${x.cuts}장면`:'✍️ 콘티만 짜기 — 한 컷';};

// ── 목소리: 같은 글·같은 목소리는 한 번만 산다
let elv=null;
async function voiceBlob(line,signal){
  const c=cfg(),v=voiceFor(line.who,P.chars);let voice=v;
  if(c.tts==='eleven'){elv=elv||await elVoices();if(!elv.length)throw new Error('ElevenLabs에 목소리가 없다');const ch=P.chars.find(x=>x.id===line.who),g=ch?.gender==='m'?'male':'female',pool=elv.filter(x=>x.labels?.gender===g),n=Math.max(0,P.chars.filter(x=>x.gender===ch?.gender).indexOf(ch));
    voice=line.who==='narrator'||!ch?(localStorage.getItem('pb_el_voice')||elv[0].voice_id):(pool.length?pool:elv)[n%(pool.length||elv.length)].voice_id;}
  const style=c.tts==='eleven'?'':line.who==='narrator'?'calm, low and intimate Korean drama narration, unhurried, with natural breaths':P.chars.find(x=>x.id===line.who)?.voice_en||'',k=c.tts+'|'+voice+'|'+(style?style+'|':'')+line.text;P.tts=P.tts||{};if(P.tts[k]){const b=await getBlob(P.tts[k]);if(b)return b;}
  const b=c.tts==='eleven'?await ttsEleven(line.text,{key:getKey('elevenlabs'),voice,signal}):await ttsGemini(line.text,{key:getKey('gemini'),voice,style,signal});
  P.tts[k]=await putBlob(b);await saveNow();return b;}
async function hear(s,b){const L=speechLines(s,P.chars);if(!L.length)return toast('대사가 없다');b.disabled=true;
  try{if(['gemini','eleven'].includes(cfg().tts)){await vaultEnsure('목소리를 만들려면 금고를 열어라');for(const l of L){const a=new Audio(URL.createObjectURL(await voiceBlob(l)));await a.play();await new Promise(r=>{a.onended=a.onerror=r;});}}
    else{speechSynthesis.cancel();for(const l of L){const u=new SpeechSynthesisUtterance(l.text);u.lang='ko-KR';speechSynthesis.speak(u);}}}catch(e){toast('❌ '+e.message);}b.disabled=false;}

// ── 한 편으로
let cutting=null;
async function makeFilm({auto=null,say:tell}={}){
  if(cutting){cutting.abort();return;}if(!auto&&AUTO)return toast('만드는 중이다');
  const list=P.scenes.filter(s=>clip(s)||still(s));if(!list.some(clip)&&!list.length)return toast('스틸이나 영상부터 만들어라');
  const miss=P.scenes.length-list.length,only=list.filter(s=>!clip(s)).length;if(!auto&&(miss||only)&&!await modal('영상이 다 안 찼다',[only?`${only}장면은 스틸뿐이다 → 그림에 천천히 다가가는 컷으로 넣는다.`:'',miss?`${miss}장면은 아무것도 없다 → 뺀다.`:''].filter(Boolean),[['그만둔다',0],['이대로 합친다',1,'vs-hot']]))return;
  const c={...cfg(),...P.opt},ac=cutting=new AbortController(),el=(i,f)=>{const e=$(i);if(e)f(e);},say=tell||((m,p)=>{el('#vsCutSt',e=>{e.className='vs-st';e.textContent='🎞️ '+m;});el('#vsCutBar',e=>e.style.width=Math.round((p||0)*100)+'%');});el('#vsCut',e=>e.textContent='⏹ 멈추기');auto?.addEventListener('abort',()=>ac.abort(),{once:true});let lost='';
  try{
    const scenes=[];const paidVoice=['gemini','eleven'].includes(c.tts);if(paidVoice&&!await vaultEnsure('목소리를 만들려면 금고를 열어라'))throw new Error('금고가 잠겨 있다');
    for(const [i,s] of list.entries()){const k=clip(s)||still(s),pic=!clip(s);let blob=await getBlob(k.k);if(!blob)throw new Error(`${P.scenes.indexOf(s)+1}번 파일이 사라졌다`);const [sw,sh]=P.ori==='landscape'?[1280,720]:[720,1280];if(pic)blob=await cropPng(blob,sw,sh);const lines=speechLines(s,P.chars);
      if(c.tts==='auto'&&!k.nar&&getKey('gemini')&&!lost)for(const l of lines)if(l.who==='narrator'||pic||R.isMute(k.engine))try{say(`목소리 만드는 중 ${i+1}/${list.length}`,0);l.audio=await voiceBlob(l,ac.signal);}catch(e){if(ac.signal.aborted)throw e;lost='목소리를 못 만들어 자막으로만 넣은 말이 있다 ('+R.scrub(e.message).slice(0,90)+')';break;}
      if(paidVoice)for(const l of lines){say(`목소리 만드는 중 ${i+1}/${list.length}`,0);l.audio=await voiceBlob(l,ac.signal);if(ac.signal.aborted)throw new Error('멈췄다');}
      scenes.push({blob,still:pic,w:pic?sw:k.w,h:pic?sh:k.h,sec:pic?s.duration_sec:k.sec,plan:!pic&&(isH3(k.engine)||['gk','flow'].includes(k.engine))?s.duration_sec:0,lead:pic?0:k.lead||0,slow:s.slow,keyword:s.keyword,trans:s.trans||c.trans,lines,
        grade:!pic&&c.grade&&K.isNight(s,P)&&!(k.luma<40)?(K.lookOf(P)==='noir'?'noir':'night'):null});}
    let relay=null;if(c.usePc)try{const d=await (await fetch(PB_RELAY+'/status',{signal:AbortSignal.timeout(1500),cache:'no-store'})).json();if(d.stitch)relay=PB_RELAY;}catch(e){}
    const r=await stitch({scenes,ori:P.ori,title:c.title&&P.target?P.hook||P.title:'',subs:c.subs,duckDb:+c.duck,tight:c.tight,keepNative:c.native,bgm:P.bgm&&c.music!==false?await getBlob(P.bgm.k):null,bgmVol:+c.bgmVol,relay,signal:ac.signal,say});
    const old=P.film?.k,k=await putBlob(r.blob);P.film={k,sig:filmSig(),sec:r.sec,srt:r.srt,via:r.via,w:r.w,h:r.h,at:Date.now()};await saveNow();if(old)await dropBlobs([old]);
    el('#vsCutSt',e=>e.textContent='');el('#vsCutBar',e=>e.style.width='0');paintFilm();if(!auto){if(lost)modal('⚠️ 다 됐는데 하나 빠졌다',[lost],[['알았다',1]]);toast('🎬 한 편 완성');$('#vsFilm')?.scrollIntoView({behavior:'smooth',block:'center'});}return lost;
  }catch(e){if(auto)throw e;el('#vsCutSt',x=>{x.className='vs-st bad';x.textContent=ac.signal.aborted?'멈췄다':'❌ '+R.scrub(e.message);});el('#vsCutBar',x=>x.style.width='0');}
  finally{cutting=null;el('#vsCut',e=>e.textContent='🎬 한 편으로 합치기');}
}
const filmSig=()=>P.scenes.map(s=>(clip(s)||still(s))?.k||'').join();

// ══ 🎬 한 번에: 주문 한 줄 → 콘티 → 스틸 → 영상 + 음악 → 합치기 ══
let AUTO=null;
const STAGES=['이야기','그림','영상','합치기'],STOP='멈췄다 — 만든 것은 남아 있다';
function setLen(){const x=A.settle(P);Object.assign(P,{target:x.target,shotSec:x.shotSec,ori:x.ori});return x;}
const plus=(a,b)=>({lo:a.lo+b.lo,hi:a.hi+b.hi,sec:a.sec+b.sec});
// 작곡을 (다시) 시켜야 하나. 직접 올린 배경음은 안 건드린다
const needMusic=()=>P.target&&P.opt?.music!==false&&(!P.bgm||P.bgm.auto&&P.bgm.p!==P.music);
// 남은 일의 값. 콘티가 아직 없으면(fresh) 컷 수로 어림한다
function autoCost(fresh=!P.scenes.length||!!P.planLeft){const x=A.settle(P),c=cfg(),key=musicKey()||!c.pay&&vaultExists()&&!vaultOpen(),song=key&&(fresh?x.target:needMusic())?MUSIC_USD:0,[w,h]=R.sizeOf(c.size,x.ori),est=l=>R.estimate(l,{lanes:R.lanesFor(l.length,c.lanes)});let st,cl;
  if(fresh){const l=Array.from({length:x.cuts},()=>({w,h,sec:x.sec/x.cuts}));const mine=Math.min(x.cuts,P.refs.imgs.filter(i=>i.use==='animate').length);st=l.slice(mine).map(i=>({...i,engine:c.still}));cl=l.map(i=>({...i,engine:c.video}));}
  else{const eng=(k,s)=>{try{return pick(k,s,c[k]).engine;}catch(e){return c[k];}};st=P.scenes.filter(s=>needStill(s)&&!s.job).map(s=>estItem('still',s,eng('still',s)));cl=P.scenes.filter(s=>needClip(s)&&s.job?.kind!=='video').map(s=>estItem('video',s,eng('video',s)));}
  const zero={lo:0,hi:0,sec:0},e=plus(plus(st.length?est(st):zero,cl.length?est(cl):zero),{lo:song,hi:song,sec:0});if(c.check&&st.length){const r=est(st);e.hi+=r.hi*.5;} // 주문과 다른 그림을 다시 그릴 몫
  e.sec+=40+(cl.length||P.scenes.length)*5;return e;}
const hasDirty=()=>P.scenes.some(s=>s.dirty);
const readyAll=async()=>{await ready(cfg().still);await ready(cfg().video);};
async function autoStart(){
  if(AUTO)return stopAuto();if(!told())return toast('무엇을 만들지 적거나 자료를 올려라');if(READING)return toast('올린 자료를 읽는 중이다');if(planning||writing||working())return toast('만드는 중이다 — 끝나고 해라');
  try{await readyAll();}catch(e){return autoFail(e);}
  if(!await okSpend(autoCost(true),A.settle(P).target?'드라마 한 편':'영상 한 컷'))return;
  if(hasMedia()||P.film){await saveNow();P=await fork();}else{P.scenes=[];P.chars=[];P.planLeft=null;}
  if(P.script&&P.scriptFor!==P.idea)P.script='';setLen();P.said=null;P.auto={ok:autoCost(true).hi,hold:cfg().hold};await autoRun();}
async function autoGoOn(what='남은 컷'){if(AUTO||working())return;try{await readyAll();}catch(e){return autoFail(e);}const c=autoCost();if(c.hi>0&&!await okSpend(c,what))return;P.auto={ok:c.hi};await autoRun();}
function stopAuto(){AUTO?.ac.abort();stopAll();cutting?.abort();}
function autoFail(e){const x=$('#vsAutoSt');if(x){x.className='vs-st bad';x.textContent='❌ '+R.scrub(e.message);}else toast('❌ '+R.scrub(e.message));}
function autoSay(stage,msg,pct=0){if(!AUTO)return;Object.assign(AUTO,{stage,msg,pct});paintAuto();}
// 한 단계의 장면들을 다 돌린다. 잔액·키 문제면 멈추고, 못 받은 결과는 한 번 이어받고, 스틸 실패는 다른 엔진으로 한 번 더
async function autoBatch(kind,need,signal){
  const eng=cfg()[kind],halt=()=>{if(signal.aborted)throw new Error(STOP);const bad=P.scenes.find(s=>['credit','auth'].includes(s.err?.why));if(bad)throw new Error(bad.err.msg);};
  const go=async(list,engine)=>{const ok=[];for(const s of list)try{await ready(pick(kind,s,engine).engine);ok.push({s,kind,engine});}catch(e){s.err={kind,msg:R.scrub(e.message),why:'pick'};paintMedia(s);}
    if(signal.aborted)throw new Error(STOP);enqueue(ok);await idle();halt();};
  const take=async()=>{const l=P.scenes.filter(s=>s.job?.kind===kind);if(l.length){await resume(l);await idle();halt();}};
  P.scenes.forEach(s=>{if(s.err&&!s.job)s.err=null;});await take();
  let list=P.scenes.filter(s=>need(s)&&!s.job);if(kind==='still'&&(eng==='nai'&&cfg().naiRef||eng==='subgrok')){const a=anchorsFirst(list);if(a.length){await go(a,eng);list=list.filter(s=>need(s)&&!s.job&&!a.includes(s));}}if(list.length)await go(list,eng);
  await take();if(P.scenes.some(s=>s.job))throw new Error('돈 낸 결과를 아직 못 받았다 — 이어서 만들기를 누르면 다시 결제하지 않고 받는다');
  if(kind==='still'&&SUBS.includes(eng)){const alt=SUBS.find(e=>e!==eng&&subOn(e));list=P.scenes.filter(s=>need(s)&&s.err&&!s.job&&s.err.why!=='pick');if(alt&&list.length)await go(list,alt);} // 구독이 거절하면 다른 구독으로. 돈 드는 엔진으로는 안 넘긴다
  else if(kind==='still'&&eng!=='zimage'){list=P.scenes.filter(s=>need(s)&&s.err?.why==='failed');if(list.length)await go(list,'zimage');}
}
// 👁️ 그림이 주문대로 나왔는지 텍스트 AI가 보고, 틀린 컷만 한 번 다시 그린다. 못 보는 AI거나 답을 안 하면 그냥 간다
async function checkStills(had,signal){
  if(!cfg().check)return '';const list=P.scenes.filter(s=>still(s)&&!still(s).up&&!had.has(still(s).k)),bad=[];
  for(let i=0;i<list.length;i+=4){const l=list.slice(i,i+4);autoSay(1,`주문대로 그렸는지 보는 중 ${Math.min(i+4,list.length)}/${list.length}`);
    try{const pics=[];for(const s of l)pics.push(await gmShrink(await urlOf(still(s).k),768));const j=parse(await ask(D.checkSys(),D.checkAsk(P,l),signal,pics));
      for(const o of j.scenes){const s=P.scenes[(+o?.scene_no||0)-1];if(s&&l.includes(s)&&o.ok===false&&String(o.still_prompt||'').length>30)bad.push([s,String(o.still_prompt).slice(0,2500)]);}}
    catch(e){if(signal.aborted)throw new Error(STOP);break;}}
  if(!bad.length)return '';
  for(const [s,t] of bad){const was=s.still_prompt;s.still_prompt=t;if(D.safety(s,P).block){s.still_prompt=was;continue;}s.seed=D.newSeed();s.dirty={still:true,clip:!!s.clips.length};}
  L.autofix(P,{only:bad.map(x=>x[0]),kind:'still',seq:false});await saveNow();autoSay(1,`${bad.length}컷이 주문과 달라 다시 그리는 중`);await autoBatch('still',needStill,signal);
  for(const [s] of bad)if(s.dirty?.still&&still(s))s.dirty=s.clips.length?{clip:true}:null;await saveNow();return `${bad.length}컷은 그림이 주문과 달라 한 번 다시 그렸다`;}
async function makeMusic(signal){
  if(!needMusic())return '';if(cfg().pay)return '구독으로는 작곡을 못 해서 배경음악은 영상 AI가 붙인 소리만 있다';const sec=P.scenes.reduce((a,s)=>a+s.duration_sec,0),q=A.musicPrompt(P,sec),g=getKey('gemini'),e=getKey('elevenlabs');if(!g&&!e)return '음악 AI 키(Gemini나 ElevenLabs)가 없어 배경음악은 뺐다';
  let b,why='';if(g)try{b=await musicGemini(q,{key:g,signal});paid({lo:MUSIC_USD,hi:MUSIC_USD});}catch(x){if(signal.aborted)return '';why=x.message;}
  if(!b&&e)try{b=await musicEleven(q,sec,{key:e,signal});}catch(x){if(signal.aborted)return '';why=x.message;}
  if(!b)return '배경음악을 못 만들었다 ('+R.scrub(why).slice(0,90)+')';const old=P.bgm?.k;P.bgm={k:await putBlob(b),name:'AI 음악',auto:true,p:P.music};await saveNow();if(old)await dropBlobs([old]);return '';}
async function autoRun(){
  const ac=new AbortController(),sg=ac.signal;AUTO={ac,stage:0,msg:'',pct:0,t0:Date.now()};let lock=null;try{lock=await navigator.wakeLock?.request('screen');}catch(e){}await saveNow();paint();const notes=[];
  try{
    if(!P.scenes.length||P.planLeft){await plan(!!P.planLeft,sg,m=>autoSay(0,m));if(P.target)try{autoSay(0,'감독이 콘티를 고치는 중');await direct('',sg);A.fitTotal(P.scenes,P.target);await saveNow();paint();}catch(e){if(sg.aborted)throw e;}const c=autoCost();if(c.hi>P.auto.ok*1.25){if(!await okSpend(c,'콘티를 짜 보니 처음 어림보다 비싸다'))throw new Error(STOP);P.auto.ok=c.hi;}}
    if(P.scenes.every(s=>D.safety(s,P).block))throw new Error('🚫 '+D.safety(P.scenes[0],P).why);
    autoSay(1,'');const had=new Set(P.scenes.filter(s=>still(s)).map(s=>still(s).k));await autoBatch('still',needStill,sg);notes.push(await checkStills(had,sg));if(!P.scenes.some(still))throw new Error('그림이 한 장도 안 나왔다 — '+(P.scenes.find(s=>s.err)?.err.msg||''));
    if(cfg().video==='flow'&&flowWait().length){for(const x of notes.filter(Boolean))toast(x);AUTO=null;await saveNow();paint();toast('🖼️ 그림은 다 됐다 — 이제 Flow 차례다');return;}
    if(P.auto?.hold){P.auto.hold=false;for(const x of notes.filter(Boolean))toast(x);AUTO=null;await saveNow();paint();toast('🖼️ 그림이 다 나왔다 — 보고 괜찮으면 영상을 찍어라');return;}
    autoSay(2,'');const mus=makeMusic(sg).catch(()=>'배경음악을 못 만들었다');if(cfg().video!=='flow')await autoBatch('video',s=>still(s)&&needClip(s)&&!(s.dirty?.still&&!still(s).up),sg);autoSay(2,'음악 기다리는 중');notes.push(await mus);{const r=P.scenes.filter(s=>still(s)?.ref&&still(s).engine==='nai').length;if(r)notes.push(`얼굴을 맞추려고 NovelAI 참조를 ${r}컷에 썼다 (컷당 5 Anlas)`);}if(sg.aborted)throw new Error(STOP);
    const n=f=>P.scenes.filter(f).length,pics=n(s=>still(s)&&!clip(s)),gone=n(s=>!still(s)&&!clip(s)),old=n(s=>s.dirty&&clip(s));if(pics)notes.push(`${pics}컷은 영상이 안 나와 그림으로 넣었다`);if(gone)notes.push(`${gone}컷은 빠졌다`);if(old)notes.push(`${old}컷은 다시 찍기에 실패해 예전 것을 썼다`);
    autoSay(3,'');notes.push(await makeFilm({auto:sg,say:(m,p)=>autoSay(3,m,p)}));P.auto=null;P.flowSkip=false;P.said=notes.filter(Boolean);AUTO=null;await saveNow();paint();toast('🎬 다 됐다');$('#vsFilm')?.scrollIntoView({behavior:'smooth',block:'center'});
  }catch(e){AUTO=null;await saveNow();paint();autoFail(sg.aborted?new Error(STOP):e);}
  finally{if(AUTO?.ac===ac)AUTO=null;lock?.release?.().catch?.(()=>{});}
}
// 🌀 Google Flow: 구글이 구독용 자동 통로를 안 열어 놔서 Flow 화면만 사람이 누른다. 앞뒤(그림·지시문·받아서 합치기)는 앱이 한다
const flowWait=()=>P.flowSkip?[]:P.scenes.filter(s=>still(s)&&needClip(s)&&!(s.dirty?.still&&!still(s).up));
async function flowGive(s){
  try{const n=P.scenes.indexOf(s)+1,{minor}=pick('video',s,'flow'),t=clipPrompt(s,minor,false,'flow'),b=await getBlob(still(s).k);let ok=true;try{await navigator.clipboard.writeText(t);}catch(e){ok=false;}
    dl(b,`flow_${String(n).padStart(2,'0')}.png`);s.flowed=true;await saveNow();paintAuto();
    if(!ok)await modal(`${n}번 지시문 — 복사해서 Flow에 붙여라`,(()=>{const a=mk('textarea','gs-in');a.rows=9;a.value=t;a.readOnly=true;a.onfocus=()=>a.select();return a;})(),[['닫기',null]]);
    else toast(`📋 ${n}번 그림은 받았고 지시문은 복사했다 — Flow에 그림을 올리고 붙여 넣어라`);}
  catch(e){toast('❌ '+e.message);}}
async function flowTake(files){
  files=files.filter(f=>/^video\//.test(f.type)).sort((a,b)=>a.lastModified-b.lastModified);const w=flowWait();if(!files.length||AUTO||working())return;
  for(const [i,f] of files.slice(0,w.length).entries())await addClip(w[i],{blob:f,engine:'flow',seed:null});
  if(files.length>w.length)toast(`영상이 ${files.length-w.length}개 남는다 — 앞에서부터 ${w.length}개만 넣었다`);paint();if(!flowWait().length)await autoRun();}
function flowBox(w){
  const l=flowWait(),b=mk('div','vs-flow');b.append(mk('b','',`🌀 Flow에서 ${l.length}컷 만들 차례`),mk('p','','번호를 누르면 그림이 내려받아지고 지시문이 복사된다. Flow에 둘 다 넣어 만들고, 나온 영상을 컷 순서대로 올려라. 다 차면 저절로 합친다.'));
  const r=mk('div','vs-row');l.forEach(s=>r.append(btn('gs-btn'+(s.flowed?'':' vs-hot'),`${s.flowed?'✓ ':''}${P.scenes.indexOf(s)+1}번`,()=>flowGive(s),'그림 받기 + 지시문 복사')));
  const q=mk('div','vs-row'),up=btn('gs-btn vs-hot','🎞️ 영상 올리기',()=>{const i=mk('input');i.type='file';i.multiple=true;i.accept='video/mp4,video/webm';i.onchange=()=>flowTake([...i.files]);i.click();},'여러 개를 한꺼번에 — 먼저 받은 파일부터 앞 컷에 들어간다');up.id='vsFlowUp';
  q.append(btn('gs-btn','🌐 Flow 열기',()=>open('https://labs.google/flow','_blank','noopener')),up,btn('gs-linkbtn','빈 컷은 그림으로 두고 합치기',()=>{P.flowSkip=true;autoRun();}));b.append(r,q);w.append(b);}
// 다 나온 뒤: 말로 고친다. 바뀐 컷만 다시
async function autoFix(){
  if(AUTO)return stopAuto();const t=$('#vsFix').value.trim();if(!t)return toast('어떻게 고칠지 적어라');if(planning||writing||working())return toast('만드는 중이다 — 끝나고 해라');
  const ac=new AbortController();AUTO={ac,stage:0,msg:'고칠 곳을 찾는 중',pct:0,t0:Date.now()};paintAuto();
  try{await ready(cfg().video);await direct(t,ac.signal);AUTO=null;paint();const c=autoCost(),n=P.scenes.filter(s=>needStill(s)||needClip(s)).length;
    if(c.hi>0&&!await modal(n?`🔁 ${n}컷을 다시 찍는다`:'🎵 음악을 다시 만든다',[P.notes,`예상 ${R.money(c)}, 약 ${R.clock(c.sec)}. 나머지는 그대로 쓴다.`,...guard().check(c.hi).map(o=>`${o.kind==='run'?'한 번에 쓰는':'이 창 전체'} 상한 $${o.limit.toFixed(2)}를 넘는다.`)].filter(Boolean),[['그만둔다',0],['다시 만든다',1,'vs-hot']]))return;
    await readyAll();P.auto={ok:c.hi};await autoRun();}
  catch(e){AUTO=null;paintAuto();autoFail(ac.signal.aborted?new Error('멈췄다'):e);}
}
const fname=()=>safeName(P.title||'drama');
function dl(blob,name){dlBlob(blob,name);toast('💾 '+name);}
async function paintFilm(){const w=$('#vsFilm');if(!w)return;w.replaceChildren();if(!P.film)return;const u=await urlOf(P.film.k);if(!u)return;
  const v=mk('video');v.src=u;v.controls=true;v.playsInline=true;const row=mk('div','vs-row');
  row.append(btn('gs-btn vs-hot','💾 drama_ep01.mp4',async()=>dl(await getBlob(P.film.k),'drama_ep01.mp4')),btn('gs-btn','📝 자막 .srt',()=>dl(new Blob(['\ufeff'+P.film.srt],{type:'application/x-subrip'}),'drama_ep01.srt')),mk('small','',`${R.clock(P.film.sec)} · ${P.film.w}×${P.film.h}${P.film.via==='pc'?' · PC ffmpeg':''}`));w.append(v,row,mk('p','vs-made',madeBy(P.scenes)));}
function saveSrt(){const list=P.scenes,A=arrange(list.map(s=>({sec:clip(s)?.sec||R.realSec(cfg().video,s.duration_sec),trans:s.trans||cfg().trans,still:!clip(s)&&!!still(s),lines:speechLines(s,P.chars)})),{title:cfg().title&&!!P.target&&!!(P.hook||P.title)});if(!A.subs.length)return toast('대사가 없다');dl(new Blob(['\ufeff'+toSrt(A.subs)],{type:'application/x-subrip'}),fname()+'.srt');}

// ── 작품 파일: 결과물까지 통째로 (JSON 하나)
async function exportProj(){await saveNow();const parts=['{"picbook_drama":1,"project":',JSON.stringify(P),',"blobs":{'];let first=true;
  for(const k of new Set(blobsOf(P))){const b=await getBlob(k);if(!b)continue;parts.push((first?'':',')+JSON.stringify(k)+':"',new Blob([await pvB64(b)]),'"');first=false;}parts.push('}}');dl(new Blob(parts,{type:'application/json'}),fname()+'.picbook.json');}
async function importProj(f){
  try{const j=JSON.parse(await f.text());if(!j.picbook_drama||!Array.isArray(j.project?.scenes))throw new Error('드라마 작품 파일이 아니다');
    const map={};for(const [k,u] of Object.entries(j.blobs||{}))if(/^data:(image|video|audio)\/[\w.+-]+;base64,/.test(u))map[k]=await putBlob(await (await fetch(u)).blob());
    const q=j.project,p=blank();for(const k of ['title','idea','script','hook','notes','style','style_en','synopsis','by','byDir'])p[k]=String(q[k]||'').slice(0,20000);p.ori=q.ori==='landscape'?'landscape':'portrait';p.target=q.target>10&&q.target<=600?Math.round(q.target):0;p.shotSec=Math.max(4,Math.min(10,+q.shotSec||5));p.len=String(p.target||p.shotSec);p.oriSel=p.ori;p.music=String(q.music||'').slice(0,600);if(q.opt&&typeof q.opt==='object')for(const k of ['subs','title','music'])if(typeof q.opt[k]==='boolean')p.opt[k]=q.opt[k];if(D.TRANS[q.opt?.trans])p.opt.trans=q.opt.trans;if(Number.isInteger(q.seed))p.seed=q.seed;p.look=K.LOOKS[q.look]?q.look:'';p.drawn=q.drawn===true;p.vlog=q.vlog!==false;p.scores=q.scores?K.normScores(q.scores):null;
    const ids={};p.chars=(q.chars||[]).slice(0,8).map(c=>{const n=D.normChar(c);if(Number.isInteger(c.seed))n.seed=c.seed;n.sheet=map[c.sheet]||null;ids[c.id]=n.id;return n;});
    const take=(l,ex)=>(Array.isArray(l)?l:[]).filter(x=>map[x.k]).map(x=>({k:map[x.k],engine:String(x.engine||''),seed:x.seed,...ex(x)}));
    p.scenes=q.scenes.slice(0,200).map(s=>{const n=D.normScene({...s,characters:(s.characters||[]).map(i=>ids[i])},p.chars);n.seed=Number.isInteger(s.seed)?s.seed:null;n.stills=take(s.stills,x=>({up:!!x.up}));n.clips=take(s.clips,x=>({sec:+x.sec||5,w:+x.w||608,h:+x.h||896,luma:+x.luma||null,black:!!x.black,nar:!!x.nar,up:!!x.up,star:!!x.star,meta:x.meta&&typeof x.meta==='object'?x.meta:null,strip:(Array.isArray(x.strip)?x.strip:[]).slice(0,5).filter(y=>/^data:image\/jpeg;base64,/.test(y?.src)).map(y=>({t:+y.t||0,src:y.src,luma:+y.luma||0}))}));n.si=Math.min(s.si|0,Math.max(0,n.stills.length-1));n.ci=Math.min(s.ci|0,Math.max(0,n.clips.length-1));return n;});
    for(const [k,v] of Object.entries(q.tts||{}))if(map[v])p.tts[k]=map[v];if(map[q.bgm?.k])p.bgm={k:map[q.bgm.k],name:String(q.bgm.name||'배경음'),auto:!!q.bgm.auto,p:String(q.bgm.p||'')};for(const x of (q.refs?.imgs||[]).slice(0,4))if(map[x.k])p.refs.imgs.push({k:map[x.k],name:String(x.name||'그림').slice(0,80),w:+x.w||0,h:+x.h||0,use:D.REF_USE[x.use]?x.use:'auto',as:D.REF_USE[x.as]?x.as:undefined,real:x.real!==false});for(const x of (q.refs?.texts||[]).slice(0,4))p.refs.texts.push({name:String(x.name||'문서').slice(0,80),text:String(x.text||'').slice(0,REF_TXT)});if(map[q.film?.k])p.film={...q.film,k:map[q.film.k]};
    await saveNow();P=p;await saveNow();paint();toast('📂 불러왔다');
  }catch(e){toast('❌ '+e.message);}}
const allProj=()=>tx('proj','readonly',s=>s.getAll());
async function openList(){
  const l=(await allProj()).sort((a,b)=>b.updated-a.updated),w=mk('div','vs-list');
  const m=modal('📂 내 작품',l.length?w:'아직 없다',[['닫기',null]]);const shut=()=>w.closest('.dk-modal')?.querySelector('.vs-row:last-child button').click();
  l.forEach(p=>{const r=mk('div','vs-li');r.append(btn('gs-btn',`${p.ori==='landscape'?'▭':'▯'} ${p.title||p.idea.slice(0,24)||'무제'} — ${p.scenes.length}장면`,async()=>{if(working()||planning||writing)return toast('만드는 중에는 못 바꾼다');await saveNow();P=D.upgrade(p);await saveNow();shut();paint();autoResume();}));
    const x=btn('gs-btn','✕',async()=>{if(!x.dataset.arm){x.dataset.arm=1;x.textContent='진짜 지울까?';setTimeout(()=>{delete x.dataset.arm;x.textContent='✕';},3000);return;}if(p.id===P.id){if(working()||planning||writing)return toast('만드는 중에는 못 지운다');clearTimeout(saveT);saveT=null;P=blank();paint();}await dropBlobs(blobsOf(p));await tx('proj','readwrite',s=>s.delete(p.id));r.remove();});r.append(x);w.append(r);});return m;}
async function newProj(){if(working()||planning||writing)return toast('만드는 중이다 — 끝나고 해라');await saveNow();const o=P;P=blank();for(const k of ['ori','target','len','oriSel','shotSec','vlog'])P[k]=o[k];await saveNow();paint();}

// ★ 시드 창고: 마음에 든 컷의 엔진·시드·글을 모아 두고 다음 작품에서 꺼내 쓴다
async function star(s){const c=clip(s);if(!c)return;c.star=!c.star;
  if(c.star){const m=c.meta||metaOf(s);await tx('seeds','readwrite',t=>t.put({id:c.k,at:Date.now(),title:P.title||'',no:P.scenes.indexOf(s)+1,engine:c.engine,model:R.H3_MODELS[c.engine]?.unet||c.engine,seed:c.seed??null,...m,thumb:c.strip?.[1]?.src||c.strip?.[0]?.src||''}));}
  else await tx('seeds','readwrite',t=>t.delete(c.k));save();paintMedia(s);toast(c.star?'★ 시드 창고에 넣었다':'☆ 뺐다');}
const allSeeds=async()=>(await tx('seeds','readonly',t=>t.getAll())).sort((a,b)=>b.at-a.at);
async function openSeeds(target){
  const l=await allSeeds(),w=mk('div','vs-seeds');const m=modal(target?`★ ${P.scenes.indexOf(target)+1}번에 넣을 컷`:'★ 시드 창고',l.length?w:'아직 없다 — 잘 나온 영상 밑의 ☆를 눌러라',[...(l.length?[['💾 seeds.json','dl']]:[]),['닫기',null]]);const shut=()=>w.closest('.dk-modal')?.remove();
  l.forEach(x=>{const r=mk('div','vs-seed');if(/^data:image\//.test(x.thumb)){const i=mk('img');i.src=x.thumb;r.append(i);}
    r.append(mk('small','',`${x.title||'무제'} ${x.no}번 · ${(VIDEOS[x.engine]||x.engine).split(' — ')[0]} · ${x.seed??'시드 없음'}\n${(x.still_prompt||'').slice(0,90)}`),btn('gs-btn vs-hot',target?'이 장면에':'새 장면으로',()=>{const s=target||D.normScene({...x,duration_sec:5});for(const k of META)if(x[k]!=null)s[k]=JSON.parse(JSON.stringify(x[k]));s.seed=Number.isInteger(x.stillSeed)?x.stillSeed:null;s.vseed=Number.isInteger(x.seed)?x.seed:null;if(!target)P.scenes.push(s);save();shut();paint();toast('★ 글·카메라·시드를 그대로 넣었다');}),
      btn('gs-btn','✕',async()=>{await tx('seeds','readwrite',t=>t.delete(x.id));for(const s of P.scenes)for(const c of s.clips)if(c.k===x.id)c.star=false;save();r.remove();}));w.append(r);});
  if(await m==='dl')dl(new Blob([JSON.stringify(l.map(({thumb,...x})=>x),null,1)],{type:'application/json'}),'seeds.json');}
// 🧍 3패널 인물 시트: 목 아래 앞 / 뒤 / 얼굴 한 번
const SHEETING=new Set();
async function makeSheet(x){
  if(SHEETING.has(x.id))return;const one={...D.normScene({still_prompt:'reference sheet'}),characters:[x.id]};
  try{const sf=D.safety(one,P);if(sf.block)throw new Error('🚫 '+sf.why);let eng=cfg().still;if(sf.minor&&!['nai','sana'].includes(eng)&&!SUBS.includes(eng))eng='zimage';if(eng==='sana'&&sf.adult)eng=getKey('novelai')?'nai':'dirtymoss';
    const prompt=K.sheetPrompt(x,D.charLine(x)+(sf.minor?'. Family-friendly, fully clothed.':'')),neg=sf.minor?'nsfw, nude, cleavage':R.NEG_NO_MINOR,seed=x.seed;await ready(eng);let blob;
    if(!x.job&&!await okSpend(R.estimate([{engine:eng}]),'인물 시트 1장'))return;SHEETING.add(x.id);paintSheet(x,'시트 그리는 중');
    if(SUBS.includes(eng)&&!x.job)blob=await (await fetch(await gmSubPaint(eng,{prompt_natural:prompt},'landscape'))).blob();
    else if(eng==='nai'&&!x.job)blob=await (await fetch(await genNAI({prompt_tags:prompt,negative:neg+', '+R.NEG_BASE,characters:[],_seed:seed,_drama:true},'nai-diffusion-5-full',[1216,832]))).blob();
    else{if(!x.job){const sa=eng==='sana',ep=epOf(sa?'sana':eng==='zimage'?'zimage':'h3'),id=await rp.run(ep,sa?R.buildSanaImage({prompt,w:1216,h:832,seed}):{workflow:eng==='zimage'?R.buildZImage({prompt,w:1216,h:832,seed}):R.buildMossStill({model:eng,prompt,negative:neg,w:1216,h:832,seed})},sa?R.SANA_POLICY.image:undefined);paid(R.estimate([{engine:eng}],{cold:false}));x.job={ep,id,ts:Date.now()};await saveNow();}
      let d;try{d=await rp.wait(x.job.ep,x.job.id,{since:x.job.ts,onTick:t=>paintSheet(x,`시트 그리는 중 ${t.sec}초`)});}catch(e){if(['failed','gone','cancelled','timeout'].includes(e.kind))x.job=null;throw e;}
      const u=R.pickOutput(d.output,'image');x.job=null;if(!u)throw new Error('시트 그림이 안 왔다');blob=await R.toBlob(u);}
    const old=x.sheet;x.sheet=await putBlob(blob);await saveNow();if(old)await dropBlobs([old]);
  }catch(e){toast('❌ '+R.scrub(e.message));await saveNow();}finally{SHEETING.delete(x.id);paintSheet(x);}}
async function paintSheet(x,msg){const w=document.getElementById('vsSheet_'+x.id);if(!w)return;w.replaceChildren();if(msg){w.append(mk('i','vs-spin'),' '+msg);return;}
  if(x.sheet){const u=await urlOf(x.sheet);if(u){const i=mk('img');i.src=u;i.onclick=()=>showModal(u,x.name+'_sheet');w.append(i);}}
  w.append(btn('gs-btn',x.job?'⏬ 시트 이어받기':`${x.sheet?'🔄':'🧍'} 3패널 시트 ${R.money(R.estimate([{engine:cfg().still}],{cold:false}))}`,()=>makeSheet(x),'앞·뒤·얼굴 한 장. 같은 얼굴은 한 번만 넣는다'));}

// 📖 그림책 그림 → 장면
async function fromBook(){
  const pics=(window.PB_PICS||[]).filter(x=>x.slot.isConnected&&x.slot.querySelector('img'));if(!pics.length)return toast('그림책에 그림이 없다 — 📖 그림책에서 먼저 그려라');
  const grid=mk('div','vs-pick'),on=new Set(pics);pics.forEach(x=>{const i=mk('img','on');i.src=x.slot._raw||x.slot.querySelector('img').src;i.onclick=()=>{on.has(x)?on.delete(x):on.add(x);i.classList.toggle('on',on.has(x));};grid.append(i);});
  if(!await modal('📖 어느 그림을 움직일까',grid,[['그만둔다',0],['가져온다',1,'vs-hot']]))return;
  for(const x of pics.filter(p=>on.has(p))){const s=D.normScene({still_prompt:x.c.scene?.prompt_natural||x.c.scene?.prompt_tags||'',narrator_ko:'',motion_prompt:'soft breathing, a small gaze shift, hair and fabric moving in a light breeze',camera_move:'slow push-in',location:''});
    s.caption=x.c.scene?.scene_ko||'';const blob=await srcToBlob(x.slot._raw||x.slot.querySelector('img').src);P.scenes.push(s);if(!P.title)P.title=x.c.title||'그림책';const k=await putBlob(blob);s.stills.push({k,engine:x.c.eng,seed:null,up:!!x.c.vidRef});}
  await saveNow();paint();}

// ══ 화면 ══
const opts=(sel,o,v)=>{Object.entries(o).forEach(([k,t])=>sel.append(new Option(t,k)));sel.value=v;return sel;};
function seg(o,v,fn){const w=mk('div','gs-seg');Object.entries(o).forEach(([k,t])=>{const b=btn(String(v)===k?'on':'',t,()=>{w.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));fn(k);});w.append(b);});return w;}
function area(v,ph,rows,fn){const t=mk('textarea','gs-in');t.value=v||'';t.placeholder=ph;t.rows=rows;t.oninput=()=>{fn(t.value);save();};return t;}
function field(label,el){const f=mk('label','vs-f');f.append(mk('span','',label),el);return f;}
function step(n,cls,title,sub){const s=mk('section','gs-step '+cls),h=mk('div','gs-stephd');h.append(mk('b','',n),mk('span','',title),mk('small','',sub||''));s.append(h);return s;}
function filePick(accept,fn){const i=mk('input');i.type='file';i.accept=accept;i.onchange=()=>i.files[0]&&fn(i.files[0]);i.click();}

function paint(){
  if(!P)return;const c=cfg();root.replaceChildren();
  const top=mk('div','vs-top'),pro=c.pro,tools=[btn('gs-btn','📂 내 작품',openList)];
  if(pro){const ti=mk('input','gs-in vs-title');ti.placeholder='제목';ti.value=P.title;ti.oninput=()=>{P.title=ti.value;save();};top.append(ti);tools.push(btn('gs-btn','★ 시드 창고',()=>openSeeds()),btn('gs-btn','⬇ 작품 파일',exportProj,'스틸·영상까지 통째로 파일 하나'),btn('gs-btn','⬆ 불러오기',()=>filePick('.json',importProj)));}
  else top.append(mk('b','vs-name',P.title||'🎬 비디오·드라마'));
  const sv=mk('small','');sv.id='vsSaved';top.append(sv,mk('span','gs-sp'),...tools);root.append(top,oneBox());
  if(!pro){CARDS.clear();paintFilm();paintAuto();P.scenes.forEach(paintThumb);return;}
  // ① 이야기
  const a=step('①','s1','이야기 다듬기','');a.append(area(P.style,'화풍 — 비우면 AI가 고른다',1,v=>P.style=v));
  const lk=opts(mk('select','gs-in'),Object.fromEntries(Object.entries(K.LOOKS).map(([k,v])=>[k,v.ko])),K.lookOf(P));lk.id='vsLook';lk.onchange=()=>{P.look=lk.value;P.lookAi=false;save();};const vl=mk('label','gs-chk'),vi=mk('input');vi.type='checkbox';vi.checked=P.vlog!==false;vi.onchange=()=>{P.vlog=vi.checked;save();};vl.append(vi,' 손에 든 카메라 느낌');vl.title='handheld vlog. 사극·성경극처럼 격식 있는 그림이면 꺼라';
  const cs=mk('select','gs-in');cs.id='vsCur';cs.onchange=()=>{const g=$('#gsCurator');g.value=cs.value;g.dispatchEvent(new Event('change'));};
  const go=btn('gs-go',planLabel(),()=>storyboard(false));go.id='vsPlan';const st=mk('div','vs-st');st.id='vsPlanSt';const r2=mk('div','vs-row');r2.append(field('텍스트 AI',cs),field('룩',lk),vl,btn('gs-btn','➕ 빈 장면',()=>addScene()),btn('gs-btn','📖 그림책 그림으로',fromBook));
  const sb=btn('gs-btn vs-wide','📝 시나리오부터 쓰기',scenario);sb.id='vsScript';const ss=mk('div','vs-st');ss.id='vsScriptSt';a.append(r2,sb,ss);if(P.script){const t=area(P.script,'',12,v=>P.script=v);t.id='vsScriptText';const d=mk('details','vs-more');d.open=!P.scenes.length;d.append(mk('summary','','📝 시나리오 — 고치면 콘티가 이대로 나온다'),t,btn('gs-linkbtn','시나리오 버리기',()=>{P.script='';save();paint();}));a.append(d);}a.append(go,st);if(P.planLeft&&!planning)a.append(btn('gs-btn',`▶ 콘티 이어 짜기 (${P.scenes.length}/${P.planLeft.total})`,()=>storyboard(true)));root.append(a);syncCur();
  // ② 인물
  if(P.scenes.length||P.chars.length){const b=step('②','s2','인물','여기 적힌 얼굴·머리·옷이 모든 장면에 똑같이 들어간다');const g=mk('div','vs-chars');P.chars.forEach(x=>g.append(charCard(x)));b.append(g);
    if(P.chars.length<4)b.append(btn('gs-linkbtn','➕ 인물 추가',()=>{P.chars.push(D.normChar({name:'인물'+(P.chars.length+1)}));save();paint();}));root.append(b);}
  // ③ 장면
  if(P.scenes.length){const s=step('③','s3','장면','스틸을 먼저 고르고, 마음에 들면 영상으로. 스틸은 싸고 영상은 비싸다');if(P.target||P.scenes.length>1)s.append(directorBox());const bar=mk('div','vs-bar');bar.id='vsBar';const g=mk('div','vs-scenes');g.id='vsScenes';P.scenes.forEach(x=>g.append(sceneCard(x)));s.append(bar,g);root.append(s);
    const f=step('④','s4','한 편으로','');f.append(finishBox());root.append(f);}
  bars();spentLine();paintFilm();paintAuto();P.scenes.forEach(paintThumb);
}
// 📎 자료: 그림 4장, 글 3만 자까지
const REF_IMG=4,REF_TXT=30000;let READING=0;
async function addRefs(files){
  const p=P;READING++;
  try{for(const f of files)try{
      if(f.type.startsWith('image/')){if(p.refs.imgs.length>=REF_IMG){toast(`그림은 ${REF_IMG}장까지`);continue;}let i;try{i=await createImageBitmap(f);}catch(e){throw new Error('이 그림 형식은 브라우저가 못 연다 — JPG나 PNG로');}
        const w=i.width,h=i.height;i.close();p.refs.imgs.push({k:await putBlob(f),name:f.name||'그림',w,h,use:'auto'});}
      else{const room=REF_TXT-p.refs.texts.reduce((a,x)=>a+x.text.length,0);if(room<200){toast('글이 꽉 찼다');continue;}const t=await gmFileText(f,REF_TXT);p.refs.texts.push({name:f.name||'문서',text:t.slice(0,room)});if(t.length>room)toast(`✂️ ${f.name}: 앞 ${room.toLocaleString()}자만 읽는다`);}
    }catch(e){toast('❌ '+(f.name||'파일')+': '+e.message);}
  }finally{READING--;}
  if(p!==P)return;await saveNow();paintRefs();}
async function paintRefs(){const w=$('#vsRefs');if(!w)return;const urls=await Promise.all(P.refs.imgs.map(x=>urlOf(x.k)));if(!w.isConnected)return;w.replaceChildren();
  const x=fn=>btn('vs-x','✕',()=>{if(AUTO||planning)return toast('만드는 중이다');fn();save();paintRefs();},'빼기');
  P.refs.imgs.forEach((im,i)=>{const c=mk('div','vs-ref'),g=mk('img');g.src=urls[i]||'';g.alt=im.name;const u=opts(mk('select','gs-in'),D.REF_USE,im.use);u.title='이 그림을 어떻게 쓸까';u.onchange=()=>{im.use=u.value;save();costLine();};c.append(g,u,x(()=>{P.refs.imgs=P.refs.imgs.filter(y=>y!==im);dropBlobs([im.k]);}));w.append(c);});
  P.refs.texts.forEach(t=>{const c=mk('div','vs-ref');c.append(mk('span','','📄 '+t.name),mk('small','',t.text.length.toLocaleString()+'자'),x(()=>{P.refs.texts=P.refs.texts.filter(y=>y!==t);}));w.append(c);});costLine();}
// 첫 화면: 적고, 누르고, 기다린다
function oneBox(){
  const w=mk('section','vs-one'),t=mk('textarea','gs-in');t.id='vsIdea';t.rows=4;t.value=P.idea;t.placeholder='어떤 영상을 만들까? 줄거리, 분위기, 대사, 길이까지 말하듯 적어라.\n예: 비 오는 밤 편의점에서 헤어진 연인이 마주친다. 잔잔하다가 끝에 반전. 1분, 음악은 피아노.\n그림이나 문서를 여기 끌어다 놓으면 그걸로 만든다.';
  const len=mk('select','gs-in'),ori=opts(mk('select','gs-in'),{auto:'비율 알아서',portrait:'▯ 세로 9:16',landscape:'▭ 가로 16:9'},P.oriSel);len.id='vsLen';ori.id='vsOri';
  len.append(new Option(A.LENS_SEC.auto,'auto'));const ks=Object.keys(A.LENS_SEC).filter(k=>k!=='auto');if(P.len!=='auto'&&!ks.includes(P.len))ks.push(P.len);ks.sort((x,y)=>x-y).forEach(k=>len.append(new Option(A.LENS_SEC[k]||R.clock(+k),k)));len.value=P.len;
  const cost=mk('small','vs-cost');cost.id='vsCost';const re=()=>{save();costLine();const g=$('#vsPlan');if(g&&!planning)g.textContent=planLabel();};
  t.oninput=()=>{P.idea=t.value;re();};len.onchange=()=>{P.len=len.value;re();};ori.onchange=()=>{P.oriSel=ori.value;re();};
  const go=btn('gs-go','🎬 만들기',autoStart);go.id='vsGo';const r=mk('div','vs-row');const clipb=btn('gs-btn','📎 그림·문서',()=>{const i=mk('input');i.type='file';i.multiple=true;i.accept='image/*,.txt,.md,.docx,.pdf,.html,.htm,.csv,.srt';i.onchange=()=>addRefs([...i.files]);i.click();},'그림은 분위기·인물·첫 장면으로, 문서는 이야기로 쓴다. 끌어다 놓거나 붙여 넣어도 된다');clipb.id='vsAttach';const qk=opts(mk('select','gs-in'),{base:'화질 보통',fast:'⚡ 초벌 — 작게, 빨리, 싸게'},cfg().size==='fast'?'fast':'base');qk.id='vsQuick';if(!['base','fast'].includes(cfg().size)){qk.options[0].text='화질 '+R.SIZES[cfg().size]?.name.split(' ')[0];}qk.onchange=()=>{if(AUTO||working()){qk.value=cfg().size==='fast'?'fast':'base';return toast('만드는 중이다');}setCfg({size:qk.value});costLine();};r.append(clipb,len,ori,qk,cost,go);
  const rf=mk('div','vs-refs');rf.id='vsRefs';queueMicrotask(paintRefs);
  t.onpaste=e=>{const f=[...(e.clipboardData?.files||[])];if(f.length&&!e.clipboardData.getData('text/plain')){e.preventDefault();addRefs(f);}};
  w.ondragover=e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();w.classList.add('over');}};w.ondragleave=e=>{if(!w.contains(e.relatedTarget))w.classList.remove('over');};w.ondrop=e=>{w.classList.remove('over');if(e.dataTransfer.files.length){e.preventDefault();if([...e.dataTransfer.files].some(f=>/^video\//.test(f.type))&&cfg().video==='flow')return void flowTake([...e.dataTransfer.files]);addRefs([...e.dataTransfer.files]);}};
  const st=mk('div','vs-st');st.id='vsAutoSt';const pr=mk('div');pr.id='vsAuto';const th=mk('div','vs-thumbs '+P.ori);th.id='vsThumbs';P.scenes.forEach(s=>{const b=btn('vs-thumb','',()=>peek(s));b.dataset.id=s.id;th.append(b);});const f=mk('div');f.id='vsFilm';
  w.append(t,rf,r,pr,st,f);if(P.said?.length&&P.film)w.append(mk('p','vs-notes','ℹ️ '+P.said.join(' · ')));
  if(P.film&&!AUTO){const fx=mk('textarea','gs-in');fx.id='vsFix';fx.rows=2;fx.placeholder='고칠 점을 말해라 — 예: 3번은 더 가까이, 여자 머리는 단발로, 자막 빼고, 음악은 더 어둡게';const b=btn('gs-btn vs-hot','🔁 말로 고치기',autoFix);b.id='vsFixGo';const q=mk('div','vs-row vs-fix');q.append(fx,b);w.append(q);}
  w.append(th);const more=btn('gs-linkbtn',cfg().pro?'▴ 직접 손보기 닫기':'🛠️ 컷마다 직접 손보기',()=>{setCfg({pro:!cfg().pro});const y=scrollY;paint();scrollTo(0,y);});more.id='vsPro';w.append(more);return w;}
function costLine(){const e=$('#vsCost');if(!e||!P)return;const x=A.settle(P),c=autoCost(true);e.textContent=`${R.clock(x.sec)} · ${x.cuts}컷 · ${cfg().pay?'API 0원 (구독 한도만 쓴다)':R.money(c)} · 만드는 데 약 ${R.clock(c.sec)}${dirLine()}`;}
function dirLine(){if(vaultExists()&&!vaultOpen()&&!cfg().pay)return '';const d=cur();return d?` · 🎬 감독 ${dirName(d)}${$('#gsCurator')?.value==='auto'?` (${dirWhy(d,dirJob())})`:''}`:' · 🔑 설정에 글 AI 키가 없다';}
function paintAuto(){
  costLine();const w=$('#vsAuto'),go=$('#vsGo');if(!w)return;w.replaceChildren();if(go)go.textContent=AUTO?'⏹ 멈추기':hasMedia()||P.film?'🎬 새로 만들기':'🎬 만들기';
  if(!AUTO){if(RUN.size||Q.length||!P.scenes.length)return;const stale=P.film?.sig&&P.film.sig!==filmSig();if(cfg().video==='flow'&&(P.auto||hasDirty())&&flowWait().length){flowBox(w);if(!P.scenes.some(needStill))return;}if(!P.auto&&!hasDirty()&&!stale)return;
    const c=autoCost(),b=btn('gs-btn vs-hot',(P.auto?.hold===false?'🎥 그림 좋다 — 영상 찍기':P.auto?'▶ 이어서 만들기':hasDirty()?'🔁 고친 컷 다시 찍기':'🎞️ 바뀐 컷으로 다시 합치기')+(c.hi>0?' · '+R.money(c):' · 0원'),()=>autoGoOn());b.id='vsGoOn';w.append(b);return;}
  const n=P.scenes.length,k=AUTO.stage,done=P.scenes.filter(s=>k===1?!needStill(s):!needClip(s)).length,run=[...RUN.values()][0],msg=AUTO.msg||run&&CUTMSG.get(run.s.id)||'만드는 중';
  const l=mk('div','vs-stages');STAGES.forEach((x,i)=>l.append(mk('span',i<k?'done':i===k?'now':'',(i<k?'✓ ':'')+x+(i===k&&(k===1||k===2)&&n?` ${done}/${n}`:''))));
  const pct=[.04,.08+.17*done/(n||1),.25+.6*done/(n||1),.85+.15*AUTO.pct][k],b=mk('div','gs-prog'),i=mk('i');i.style.width=Math.round(pct*100)+'%';b.append(i);const m=mk('div','vs-st');m.append(mk('i','vs-spin'),` ${msg} · ${R.clock((Date.now()-AUTO.t0)/1000)}째`);w.append(l,b,m);const e=$('#vsAutoSt');if(e)e.textContent='';}
const CUTMSG=new Map();
setInterval(()=>{if(AUTO)paintAuto();},5000);
async function paintThumb(s){const c=clip(s),p=still(s),u=c?await urlOf(c.k):p?await urlOf(p.k):null,b=$(`#vsThumbs [data-id="${s.id}"]`);if(!b)return;let m;if(u&&c){m=mk('video');m.src=u+'#t=0.1';m.muted=m.playsInline=true;m.preload='metadata';}else if(u){m=mk('img');m.src=u;}else m=mk('span','vs-ph',s.dialogue_ko||s.narrator_ko||s.location||'');
  b.replaceChildren(m,mk('i','',P.scenes.indexOf(s)+1));if(p||c)b.append(mk('small','vs-tag',[p&&'🖼️ '+nameOf(p.engine),c&&'🎥 '+nameOf(c.engine)].filter(Boolean).join('\n')));b.classList.toggle('bad',!!(s.err||c?.black));b.title=s.err?.msg||(c?.black?'검정 프레임 의심':'눌러서 보기');}
// 컷 하나 보기: 재생, 이 컷만 다시
async function peek(s){const c=clip(s),p=still(s);if(!c&&!p)return s.err?toast('❌ '+s.err.msg):null;const u=await urlOf((c||p).k),w=mk('div','vs-peek');let m;if(c){m=mk('video');m.src=u;m.controls=m.loop=m.autoplay=m.playsInline=true;}else{m=mk('img');m.src=u;}w.append(m,mk('p','vs-made',madeBy([s])));const say=[s.dialogue_ko,s.narrator_ko].filter(Boolean).join('\n');if(say)w.append(mk('p','',say));if(s.err)w.append(mk('p','vs-st bad','❌ '+s.err.msg));
  const k=await modal(`${P.scenes.indexOf(s)+1}번 컷`,w,[['닫기',null],...(working()?[]:[...(p?.up?[]:[[`🖼️ 그림부터 다시 ${R.money(plus(costOf('still',[s]),costOf('video',[s])))}`,'still']]),...(p?[[`🔄 영상만 다시 ${R.money(costOf('video',[s]))}`,'clip']]:[])])]);if(!k||working())return;
  const was=[s.dirty,s.seed];if(k==='still')s.seed=D.newSeed();s.dirty={still:k==='still',clip:true};await autoGoOn('컷 다시 찍기');if(!AUTO&&!P.auto&&s.dirty&&!s.err){[s.dirty,s.seed]=was;save();paintAuto();}}
function syncCur(){const g=$('#gsCurator'),s=$('#vsCur');if(!g||!s)return;s.replaceChildren(...[...g.children].map(x=>x.cloneNode(true)));s.value=g.value;}
if(typeof gsCurators==='function'){const g=gsCurators;window.gsCurators=function(){const r=g.apply(this,arguments);syncCur();return r;};}

function charCard(x){
  const c=mk('div','vs-char'),h=mk('div','vs-row');const nm=mk('input','gs-in');nm.value=x.name;nm.style.width='90px';nm.oninput=()=>{x.name=nm.value.trim()||'인물';save();};
  const age=mk('input','gs-in');age.type='number';age.min=1;age.max=110;age.value=x.age;age.style.width='58px';age.title='나이';age.onchange=()=>{x.age=Math.max(1,Math.min(110,+age.value||30));age.value=x.age;save();bars();};
  const g=opts(mk('select','gs-in'),{f:'여',m:'남'},x.gender);g.onchange=()=>{x.gender=g.value;save();};
  const sd=btn('gs-btn','🎲 '+String(x.seed).slice(-4),()=>{x.seed=D.newSeed();sd.textContent='🎲 '+String(x.seed).slice(-4);save();},'이 인물의 고정 시드. 누르면 새로 뽑는다');
  h.append(nm,age,g,sd,btn('gs-btn','✕',()=>{P.chars=P.chars.filter(y=>y!==x);P.scenes.forEach(s=>s.characters=s.characters.filter(i=>i!==x.id));save();paint();}));
  const sh=mk('div','vs-sheet');sh.id='vsSheet_'+x.id;queueMicrotask(()=>paintSheet(x));
  c.append(h,area(x.look_en,'얼굴·체형 (영어가 잘 먹는다)',2,v=>x.look_en=v),area(x.hair_en,'머리',1,v=>x.hair_en=v),area(x.outfit_en,'옷',2,v=>x.outfit_en=v),sh);return c;}

// 🎬 감독 + 7항목 채점
function directorBox(){
  const w=mk('div','vs-dir'),t=mk('textarea','gs-in');t.rows=1;t.placeholder='감독에게 시킬 말 — 예: 3번은 더 가까이, 끝은 여운 있게. 비우면 채점하고 약한 곳만 고친다';t.id='vsOrder';
  const b=btn('gs-btn vs-hot','🎬 감독에게 맡기기',()=>director(t.value.trim()));b.id='vsDirect';const st=mk('div','vs-st');st.id='vsDirectSt';const g=mk('div','vs-rub');
  Object.entries(K.RUBRIC).forEach(([k,n])=>{const e=opts(mk('select','gs-in'),{0:'—',1:'1',2:'2',3:'3',4:'4',5:'5'},P.scores?.[k]||0),f=field(n,e);const tone=()=>f.className='vs-f '+(!+e.value?'':+e.value>=4?'good':'low');e.onchange=()=>{P.scores={...P.scores,[k]:+e.value};save();tone();};tone();g.append(f);});
  const r=mk('div','vs-row');r.append(t,b);w.append(r,st,g);if(P.notes)w.append(mk('p','vs-notes','🎬 '+P.notes));return w;}
const pickSel=(o,v,fn,title)=>{const e=opts(mk('select','gs-in'),o,v);e.title=title;e.onchange=()=>{fn(e.value);save();};return e;};
function axes(s){const w=mk('div','vs-axes');w.append(
    pickSel(G.SHOT_KO,s.shot,v=>{const auto=s.cam.end===G.defaultEnd(s.shot);s.shot=v;if(auto)s.cam.end=G.defaultEnd(v);},'샷 크기'),pickSel(G.ANGLE_KO,s.angle,v=>s.angle=v,'앵글'),pickSel(G.LENS_KO,s.lens,v=>s.lens=+v,'렌즈'),pickSel(G.MOVE_KO,s.cam.movement,v=>{s.cam.movement=v;s.cam.framing=G.defaultFraming(s.shot,v);},'카메라 움직임 — 한 컷에 하나'),
    pickSel({'':'연기 —',...Object.fromEntries(Object.entries(K.ACTING).map(([k,v])=>[k,v[0]]))},s.acting,v=>s.acting=v,'감정을 눈썹·입꼬리·호흡으로 바꿔 넣는다'));
  const n=btn('gs-chip'+(K.isNight(s,P)?' on':''),'🌙 밤',()=>{s.night=!K.isNight(s,P);n.classList.toggle('on',s.night);save();},'스틸은 밝게 뽑고 어둠은 영상과 편집에서 입힌다');w.append(n);return w;}
function camBox(s){const w=mk('div','vs-set');w.append(field('관계 샷',pickSel(G.REL_KO,s.rel,v=>s.rel=v,'')),field('카메라 속도',pickSel(G.SPEED_KO,s.cam.speed,v=>s.cam.speed=v,'')),field('컷 목적',pickSel({'':'—',...K.PURPOSE_KO},s.purpose,v=>{s.purpose=v;if(v){s.duration_sec=K.fitSec(s.duration_sec,v);const e=$('.vs-sec',CARDS.get(s.id)?.el);if(e)e.value=s.duration_sec;paintMedia(s);bars();}},'')),
    field('넘어오는 법',pickSel(D.TRANS,s.trans,v=>s.trans=v,'')));const kw=mk('input','gs-in');kw.value=s.keyword;kw.placeholder='비우면 알아서';kw.oninput=()=>{s.keyword=kw.value.trim();save();};const sl=mk('label','gs-chk'),si=mk('input');si.type='checkbox';si.checked=s.slow;si.onchange=()=>{s.slow=si.checked;save();};sl.append(si,' 편집에서 2배 느리게');w.append(field('금색 낱말',kw),sl);
  const o=mk('div');o.append(w,field('카메라 구도 (Framing)',area(s.cam.framing,'',1,v=>s.cam.framing=v)),field('어디서 멈추나 (End)',area(s.cam.end,'settles cleanly on ...',1,v=>s.cam.end=v)));return o;}

const CARDS=new Map();
function addScene(){const s=D.normScene({motion_prompt:'soft breathing, a small gaze shift, hair and fabric moving in a light breeze',camera_move:'slow push-in'});s.characters=P.chars.map(c=>c.id).slice(0,2);P.scenes.push(s);save();paint();CARDS.get(s.id)?.el.scrollIntoView({behavior:'smooth',block:'center'});}
function move(s,to){const i=P.scenes.indexOf(s);to=Math.max(0,Math.min(P.scenes.length-1,to));if(i===to)return;P.scenes.splice(i,1);P.scenes.splice(to,0,s);save();const g=$('#vsScenes');P.scenes.forEach((x,n)=>{const c=CARDS.get(x.id);c.no.textContent=n+1;g.append(c.el);});}
function sceneCard(s){
  const c=mk('article','vs-scene'),h=mk('div','vs-sh'),no=mk('b','vs-no',P.scenes.indexOf(s)+1);no.draggable=true;no.title='끌어서 순서 바꾸기';
  no.ondragstart=e=>{e.dataTransfer.setData('text/x-scene',s.id);e.dataTransfer.effectAllowed='move';};
  c.ondragover=e=>{if([...e.dataTransfer.types].includes('text/x-scene')){e.preventDefault();c.classList.add('over');}};c.ondragleave=()=>c.classList.remove('over');
  c.ondrop=e=>{c.classList.remove('over');const x=P.scenes.find(y=>y.id===e.dataTransfer.getData('text/x-scene'));if(x){e.preventDefault();move(x,P.scenes.indexOf(s));}};
  const loc=mk('input','gs-in');loc.value=s.location;loc.placeholder='장소';loc.oninput=()=>{s.location=loc.value;save();};
  const sec=opts(mk('select','gs-in vs-sec'),Object.fromEntries([3,4,5,6,7,8,9,10].map(n=>[n,n+'초'])),s.duration_sec);sec.onchange=()=>{s.duration_sec=+sec.value;if(s.purpose&&K.fitSec(s.duration_sec,s.purpose)!==s.duration_sec)s.purpose='';save();paintMedia(s);bars();};
  const del=btn('gs-btn','✕',()=>{if((s.stills.length||s.clips.length)&&!del.dataset.arm){del.dataset.arm=1;del.textContent='지울까?';setTimeout(()=>{delete del.dataset.arm;del.textContent='✕';},3000);return;}stopScene(s);P.scenes=P.scenes.filter(x=>x!==s);dropBlobs([...s.stills,...s.clips].map(x=>x.k));save();paint();},'장면 지우기');
  h.append(no,loc,sec,btn('gs-btn','▲',()=>move(s,P.scenes.indexOf(s)-1),'앞으로'),btn('gs-btn','▼',()=>move(s,P.scenes.indexOf(s)+1),'뒤로'),del);
  const media=mk('div','vs-media'),msg=mk('div','vs-st'),body=mk('div','vs-body');
  if(P.chars.length){const w=mk('div','gs-chips');P.chars.forEach(x=>{const b=btn('gs-chip'+(s.characters.includes(x.id)?' on':''),x.name,()=>{s.characters=s.characters.includes(x.id)?s.characters.filter(i=>i!==x.id):[...s.characters,x.id];b.classList.toggle('on');save();});w.append(b);});body.append(w);}
  const dlg=area(s.dialogue_ko,'대사 — 이름: 말',2,v=>s.dialogue_ko=v),hr=btn('gs-linkbtn','🔊 들어 보기',()=>hear(s,hr));body.append(dlg,area(s.narrator_ko,'내레이션',1,v=>s.narrator_ko=v),hr);
  const d=mk('details','vs-more');d.append(mk('summary','','✏️ 프롬프트'),field('시킨 동작 (그림과 영상이 꼭 보여 줄 것)',area(s.action_en,'예: she slaps the table with her right palm',2,v=>s.action_en=v)),field('첫 장면 (스틸)',area(s.still_prompt,'화면에 보이는 것 — 영어가 잘 먹는다',5,v=>s.still_prompt=v)),field('움직임',area(s.motion_prompt,'어떻게 움직이나',3,v=>s.motion_prompt=v)),camBox(s),field('소리·분위기',area(s.sfx_bgm_mood,'rain, distant traffic',1,v=>s.sfx_bgm_mood=v)),btn('gs-linkbtn','★ 창고에서 꺼내 넣기',()=>openSeeds(s)));if(!s.still_prompt)d.open=true;body.prepend(axes(s));body.append(d);
  c.append(h,media,msg,body);CARDS.set(s.id,{el:c,media,msg,no});paintMedia(s);return c;}
function note(s,m){m?CUTMSG.set(s.id,`${P.scenes.indexOf(s)+1}번 ${m}`):CUTMSG.delete(s.id);if(AUTO)paintAuto();const c=CARDS.get(s.id);if(!c)return;c.msg.className='vs-st';c.msg.replaceChildren();if(m){c.msg.append(mk('i','vs-spin'),' '+m+' ',btn('gs-linkbtn','멈추기',()=>stopScene(s)));}}
async function paintMedia(s){
  paintThumb(s);
  const c=CARDS.get(s.id);if(!c)return;const st=still(s),cl=clip(s),m=mk('div','vs-m '+P.ori),est=(k,e)=>R.money(R.estimate([estItem(k,s,e||cfg()[k==='still'?'still':'video'])],{cold:false}));
  const takes=(list,i,set)=>{const w=mk('span','vs-takes');if(list.length>1)w.append(btn('','◀',()=>set((i+list.length-1)%list.length)),`${i+1}/${list.length}`,btn('','▶',()=>set((i+1)%list.length)));return w;};
  const A=mk('div','vs-half'),B=mk('div','vs-half');
  if(st){const u=await urlOf(st.k),i=mk('img');if(u){i.src=u;i.onclick=()=>showModal(u,fname()+'_'+(P.scenes.indexOf(s)+1));A.append(i);}else A.append(mk('div','vs-ph','파일이 없다'));}else A.append(mk('div','vs-ph','스틸'));
  if(cl){const u=await urlOf(cl.k),v=mk('video');if(u){v.src=u;v.controls=v.loop=v.playsInline=true;v.preload='metadata';B.append(v);}else B.append(mk('div','vs-ph','파일이 없다'));if(cl.black)B.append(mk('em','vs-black','검정 프레임 의심 — 재시도'));}else B.append(mk('div','vs-ph','영상'));
  const ra=mk('div','vs-row'),rb=mk('div','vs-row');
  ra.append(btn('gs-btn'+(st?'':' vs-hot'),`${st?'🔄 다시':'🖼️ 스틸'} ${est('still')}`,()=>order('still',[s],{reseed:!!st}),st?'시드를 바꿔 한 장 더':''),takes(s.stills,s.si,i=>{s.si=i;save();paintMedia(s);}),btn('gs-btn','📎',()=>filePick('image/*',async f=>addStill(s,{blob:f,engine:'upload',seed:null},{up:true})),'내 그림 넣기'));
  rb.append(btn('gs-btn'+(st&&!cl?' vs-hot':''),`${cl?'🔄 다시':'🎬 영상'} ${est('video')}`,()=>order('video',[s])),takes(s.clips,s.ci,i=>{s.ci=i;save();paintMedia(s);}),btn('gs-btn','📎',()=>filePick('video/mp4,video/webm',async f=>addClip(s,{blob:f,engine:'upload',seed:null},{up:true})),'다른 데서 만든 영상 넣기 (Google Flow 등)'));
  if(cl)rb.append(btn('gs-btn'+(cl.star?' vs-hot':''),cl.star?'★':'☆',()=>star(s),'잘 나온 컷이면 눌러라 — 시드와 글을 창고에 넣는다'));
  if(cl)rb.append(btn('gs-btn','💾',async()=>dl(await getBlob(cl.k),`${fname()}_${P.scenes.indexOf(s)+1}.mp4`)));
  if(st)A.append(mk('small','vs-made','🖼️ '+nameOf(st.engine)));if(cl)B.append(mk('small','vs-made','🎥 '+nameOf(cl.engine)));A.append(ra);B.append(rb);m.append(A,B);
  if(CARDS.get(s.id)!==c)return;c.media.replaceChildren(m);
  if(cl?.strip?.length){const q=mk('div','vs-strip');cl.strip.forEach((f,i)=>{const b=mk('figure',f.luma<R.BLACK_LUMA?'bad':''),im=mk('img');im.src=f.src;im.alt=f.t+'초';im.onclick=()=>showModal(f.src,fname());b.append(im,mk('figcaption','',i===4?'끝':f.t+'초'));q.append(b);});q.title='얼굴이 바뀌거나 손이 뭉개졌으면 🔄 다시 — 이 컷만 새로 찍는다';c.media.append(q);}
  if(busy(s))return;c.msg.className='vs-st';c.msg.replaceChildren();
  if(s.err){c.msg.className='vs-st bad';c.msg.append('❌ '+s.err.msg);
    const alt=cfg().pay?(s.err.kind==='still'?SUBS.filter(subOn):[]):s.err.kind==='still'?['zimage','dirtymoss','nai',...(epOf('sana')?['sana']:[])]:['merge','prism','pvideo',...(epOf('sana')?['sanav']:[]),'gk','xai','ws'],now=cfg()[s.err.kind==='still'?'still':'video'],w=mk('div','vs-row');w.append(mk('small','','다른 엔진으로:'));
    alt.filter(e=>e!==now&&!(isRp(e)&&['credit','auth'].includes(s.err.why))).forEach(e=>w.append(btn('gs-btn',`${(s.err.kind==='still'?STILLS:VIDEOS)[e].split(' — ')[0]} ${est(s.err.kind,e)}`,()=>order(s.err.kind,[s],{engine:e}))));
    if(s.err.kind==='video'&&st)w.append(btn('gs-btn','🌐 Google Flow (손으로)',async()=>{dl(await getBlob(st.k),`still_${P.scenes.indexOf(s)+1}.png`);open('https://labs.google/flow','_blank','noopener');toast('받은 스틸을 Flow에 올려 만들고, 📎로 영상을 넣어라');}));c.msg.append(w);}
  if(s.job)c.msg.append(btn('gs-btn vs-hot','⏬ 돈 낸 결과 이어받기',()=>resume([s])));
}
function bars(){
  const b=$('#vsBar');if(!b||!P)return;b.replaceChildren();const free=P.scenes.filter(s=>!busy(s)),a=free.filter(s=>needStill(s)&&!s.job),v=free.filter(s=>!needStill(s)&&needClip(s)&&!s.job),j=free.filter(s=>s.job);
  const lab=(t,k,l)=>{const e=costOf(k,l);return `${t} ${l.length}개 · ${R.money(e)} · 약 ${R.clock(e.sec)}`;};
  if(a.length)b.append(btn('gs-btn vs-hot',lab('🖼️ 스틸 전부','still',a),()=>order('still',a)));if(v.length)b.append(btn('gs-btn'+(a.length?'':' vs-hot'),lab('🎬 영상 전부','video',v),()=>order('video',v)));
  if(j.length)b.append(btn('gs-btn vs-hot',`⏬ 돈 낸 결과 ${j.length}개 이어받기`,()=>resume(j)));
  if(RUN.size||Q.length)b.append(btn('gs-btn','⏹ 전부 멈추기',stopAll));
  if(Qtot){const p=mk('div','gs-prog'),i=mk('i');i.style.width=Math.round(Qdone/Qtot*100)+'%';p.append(i);b.append(mk('small','',`${Qdone}/${Qtot}`),p);}
  const x=mk('small','vs-spent');b.append(x);spentLine();}
function spentLine(){const e=$('.vs-spent');if(e){const g=guard();e.textContent=`이 창에서 쓴 돈 약 $${g.spent.toFixed(2)} / 상한 $${(+cfg().perSession).toFixed(2)}`;}}
function chk(label,k){const l=mk('label','gs-chk'),i=mk('input');i.type='checkbox';i.checked=!!(P.opt?.[k]??cfg()[k]);i.onchange=()=>{setCfg({[k]:i.checked});if(P.opt)delete P.opt[k];save();};l.append(i,' '+label);return l;}
function finishBox(){
  const w=mk('div'),r=mk('div','vs-row');
  const t=opts(mk('select','gs-in'),{auto:'알아서 (대사는 영상이, 내레이션은 Gemini가)',off:'영상에 붙은 소리만',gemini:'Gemini 목소리 입히기',eleven:'ElevenLabs 목소리 입히기',web:'브라우저 목소리 (들어 보기만 — 파일엔 안 들어간다)'},cfg().tts);t.onchange=()=>setCfg({tts:t.value});
  const bg=mk('span','vs-bgm');const pb=()=>{bg.replaceChildren();if(!P.bgm){bg.append(btn('gs-btn','🎵 배경음 올리기',()=>filePick('audio/*',async f=>{P.bgm={k:await putBlob(f),name:f.name};save();pb();})));return;}
    const v=mk('input');v.type='range';v.min=0;v.max=.8;v.step=.05;v.value=cfg().bgmVol;v.title='배경음 크기 (대사 나올 때는 저절로 줄어든다)';v.oninput=()=>setCfg({bgmVol:+v.value});bg.append('🎵 '+P.bgm.name.slice(0,22)+' ',v,btn('gs-btn','✕',()=>{const k=P.bgm.k;P.bgm=null;dropBlobs([k]);save();pb();}));};pb();
  r.append(field('목소리',t),bg);
  const {'':_,...TR}=D.TRANS,xf=opts(mk('select','gs-in'),TR,P.opt?.trans||cfg().trans);xf.onchange=()=>{setCfg({trans:xf.value});if(P.opt)delete P.opt.trans;save();};
  const dk=opts(mk('select','gs-in'),{15:'-15dB',18:'-18dB',24:'-24dB (기본)',30:'-30dB'},cfg().duck);dk.onchange=()=>setCfg({duck:+dk.value});r.append(field('말할 때 배경음',dk));
  const r2=mk('div','vs-row');r2.append(field('넘어가기 (기본)',xf),chk('자막 넣기','subs'),chk('현장음 살리기','native'),chk('말 사이 침묵 줄이기','tight'),chk('밤 장면 어둡게 마무리','grade'),btn('gs-linkbtn','📝 자막 파일만 받기',saveSrt));
  if(P.target){const h=area(P.hook,'첫 1.2초에 박을 제목 — 두 줄까지',2,v=>P.hook=v);h.id='vsHook';const r3=mk('div','vs-row');r3.append(field('여는 제목',h),chk('여는 제목 넣기','title'));w.append(r3);}
  const go=btn('gs-go','🎬 한 편으로 합치기',makeFilm);go.id='vsCut';const p=mk('div','gs-prog'),i=mk('i');i.id='vsCutBar';p.append(i);const st=mk('div','vs-st');st.id='vsCutSt';w.append(r,r2,go,p,st);return w;}
function setBox(c){
  const d=mk('details','gs-more');d.append(mk('summary','','⚙️ 세부 설정'));const g=mk('div','vs-set');
  const s=(k,o)=>{const e=opts(mk('select','gs-in'),o,rawCfg()[k]);e.onchange=()=>{setCfg({[k]:e.value});P.scenes.forEach(paintMedia);bars();};return e;};
  const n=(k)=>{const e=mk('input','gs-in');e.type='number';e.min=0;e.step=.1;e.value=cfg()[k];e.style.width='80px';e.onchange=()=>{setCfg({[k]:Math.max(0,+e.value||0)});spentLine();};return e;};
  g.append(field('스틸 엔진',s('still',STILLS)),field('영상 엔진',s('video',VIDEOS)),field('영상 크기',s('size',Object.fromEntries(Object.entries(R.SIZES).map(([k,v])=>[k,`${v.name} ${v.portrait.join('×')}`])))),field('동시에',s('lanes',{0:'알아서 (컷이 많으면 4개까지)',1:'1개씩',2:'2개씩',3:'3개씩',4:'4개씩'})),field('한 번 상한 $',n('perRun')),field('이 창 전체 상한 $',n('perSession')),chk('그림부터 보고 영상 찍기 (끄면 허락한 값 안에서 끝까지 간다)','hold'),chk('그림이 주문과 맞는지 AI가 보고 틀리면 다시 그리기','check'),chk('얌전한 동작만 (뛰기·춤·회전을 잔잔한 동작으로 바꾼다)','calm'),chk('NovelAI: 첫 얼굴 컷을 참조해 같은 얼굴로 (컷당 5 Anlas)','naiRef'),chk('인물 시트를 영상에도 참조 (H3, 아직 실전 시험 전)','sheetRef'),chk('PC 연결 창이 켜져 있으면 PC ffmpeg로 합치기','usePc'));d.append(g);return d;}

// 🔑 키 창 안의 RunPod 연결 칸
function rpBox(){
  const w=$('#rpBox');if(!w)return;w.replaceChildren();const d=mk('details','gs-more');d.append(mk('summary','','🏃 RunPod 연결 — 안 건드려도 된다'));const g=mk('div','vs-set');
  const inp=(v,ph,fn)=>{const i=mk('input','gs-in');i.value=v||'';i.placeholder=ph;i.spellcheck=false;i.autocomplete='off';i.name='rp_'+D.uid();i.onchange=()=>{try{fn(i.value.trim());toast('💾 저장');}catch(e){toast('⚠️ '+e.message);}};return i;};
  g.append(field('프록시 주소 (비우면 RunPod 직통)',inp(cfg().proxy,'https://내이름.workers.dev 또는 '+PB_RELAY,v=>setCfg({proxy:R.cleanProxy(v)}))));
  [['h3','H3 (스틸·영상)'],['zimage','Z-Image'],['sana','🟢 SANA 그림·영상 (직접 올려야 있다)']].forEach(([k,t])=>g.append(field(t+' 엔드포인트',inp(cfg().ep?.[k],R.DEFAULT_EP[k]||'비어 있음 = 백엔드 없음',v=>setCfg({ep:{...cfg().ep,[k]:v?R.RunpodClient.ep(v):undefined}})))));
  const p=mk('p','gs-mini');p.append('프록시 만드는 법: ');const a=mk('a','','3단계 안내');a.href='https://github.com/schockwave720/picbook/blob/main/relay/CLOUDFLARE_SETUP_KO.md';a.target='_blank';a.rel='noopener';p.append(a);g.append(p);d.append(g);w.append(d);}

// ── 켜기
async function autoResume(){const j=P.scenes.filter(s=>s.job);if(!j.length)return;const open=!vaultExists()||vaultOpen();if(open&&j.every(s=>s.job.engine==='gk'||getKey(isRp(s.job.engine)?'runpod':needKey[s.job.engine])))resume(j);else toast(`⏬ 못 받은 결과 ${j.length}개 — 이어받기를 눌러라`);}
let booted=null;
const boot=()=>booted||(booted=(async()=>{
  try{const id=localStorage.getItem('pb_vs_cur');P=(id&&await tx('proj','readonly',s=>s.get(id)))||blank();D.upgrade(P);navigator.storage?.persist?.();}catch(e){P=blank();toast('⚠️ 저장소를 못 열었다 — 이 창을 닫으면 사라진다');}
  paint();autoResume();})());
rpBox();podBadge();
if(pod.pod)toast('🖥️ 지난번에 켠 Pod 기록이 있다 — 위에서 꺼라');
addEventListener('pbmode',e=>{if(e.detail==='video')boot().then(()=>{syncCur();});});
if(document.body.classList.contains('mode-video'))boot();
window.VS={rp,epOf,newProj,ask,parse,pick,cfg,get AUTO(){return !!AUTO;},A,get P(){return P;},R,D,L,saveNow,
  refresh(){if(P)costLine();},
  async settingsBox(){await boot();const w=mk('div'),pay=opts(mk('select','gs-in'),PAY,rawCfg().pay||'');pay.id='vsPay';pay.onchange=()=>{if(AUTO||working()){pay.value=rawCfg().pay||'';return toast('만드는 중이다');}setCfg({pay:pay.value});paint();oneSettings('ai');};w.append(field('무엇으로 만들까 (구독만: API 값 0원)',pay),setBox(cfg()));return w;},
  // 다른 종류에서 넘어온 글과 자료. 이미 만든 작품은 안 건드린다
  async take({text,imgs=[],texts=[]}){await boot();if(AUTO||working()||planning)return;const same=!text.trim()||text===P.idea;if(P.scenes.length||P.film){if(same)return;const w=$('#vsAutoSt');if(w)w.replaceChildren(btn('gs-btn vs-hot','✨ 방금 적은 글로 새 비디오',async()=>{await saveNow();P=blank();P.idea=text;await saveNow();paint();await VS.take({text,imgs,texts});}));return;}
    if(!same)P.idea=text;const has=P.refs.imgs.length+P.refs.texts.length;await saveNow();paint();if(!has&&(imgs.length||texts.length))await addRefs([...await Promise.all(imgs.map(async i=>new File([await (await fetch(i.url)).blob()],i.name||'그림.png',{type:i.mimeType||'image/png'}))),...texts.map(t=>new File([t.text],t.name.replace(/\.\w+$/,'')+'.txt',{type:'text/plain'}))]);},
  async give(){if(!P)return [];const out=[];for(const x of P.refs.imgs){const b=await getBlob(x.k);if(b)out.push(new File([b],x.name,{type:b.type||'image/png'}));}for(const t of P.refs.texts)out.push(new File([t.text],t.name.replace(/\.\w+$/,'')+'.txt',{type:'text/plain'}));return out;}}; // 시험·점검용
