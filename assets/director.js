/* 🎬 감독 뽑기 — 텍스트 AI마다 할 줄 아는 일이 다르다. 일감(그림을 봐야 하나, 몇 장면인가, 수위)을 보고 맞는 AI를 앉힌다.
   처음엔 이름으로 어림한 급(tier)으로 뽑고, 쓸수록 이 앱에서 실제로 해낸 기록(형식을 지켰나, 시킨 장수를 채웠나)이 이긴다. */
const DIR_LOG='pb_dir_log',DIR_AUTO='auto';
const DIR_STRONG=/neon|carbon|astra|sol\b|fable|opus|sonnet|grok-4\.7|fugu-max|3\.8-max/i,DIR_LIGHT=/lite|luna|haiku|mercury|glimmer|gpt-oss|flash|27b/i;
const DIR_DEAR=/carbon|astra|fable|opus|sol\b/i;
function dirKey(c){return c.pid==='sub'?'sub|'+c.cli:c.pid+'|'+(c.model?.m||c.model?.id);}
function dirLog(){try{return JSON.parse(localStorage.getItem(DIR_LOG)||'{}')||{};}catch(e){return {};}}
// 결과 적기: ok=형식을 지켜 답했나, want/got=시킨 장면 수와 받은 장면 수
function dirNote(c,{ok,want=0,got=0,ms=0}){const L=dirLog(),k=dirKey(c),r=L[k]||{n:0,ok:0,want:0,got:0,ms:0};
  if(r.n>=30)for(const x in r)r[x]=r[x]/2; // 옛 기록은 반으로 줄여 요즘 실력이 이기게
  r.n++;if(ok){r.ok++;r.ms+=ms;}r.want+=want;r.got+=Math.min(want,got);L[k]=r;localStorage.setItem(DIR_LOG,JSON.stringify(L));}
// 능력표: see=그림을 보나, tier 1~3, batch=한 번에 맡길 장면 수, rate=이 앱에서 해낸 비율(기록 없으면 null)
function dirCard(c){const id=c.pid==='sub'?({codex:'sol',claude:'opus',gemini:'neon',grok:'grok-4.7',meta:'muse-spark'})[c.cli]||'':String(c.model?.m||''),light=DIR_LIGHT.test(id);
  const tier=light?1:DIR_STRONG.test(id)?3:2,r=dirLog()[dirKey(c)],rate=r&&r.n>=1?(r.ok+1.7)/(r.n+2)*(r.want?.5+.5*r.got/r.want:1):null;
  return {see:!!(c.model?.vision??c.prov?.vision),tier,batch:tier===1||rate!==null&&r.n>=3&&rate<.7?6:12,dear:c.pid!=='sub'&&DIR_DEAR.test(id),rate,n:r?.n||0};}
function dirScore(c,job){const d=dirCard(c),big=job.scenes>=8||job.texts>0,skip=job.not?.includes(dirKey(c));
  if(skip||job.imgs>0&&!d.see)return -1;
  let s=big?[0,1,2.4,3.4][d.tier]:[0,2,3,2.6][d.tier];
  if(d.dear)s-=big?.7:1.2;                       // 비싼 AI는 큰일에만
  if(c.pid==='sub')s+=job.adult?-1.5:.8;         // 구독은 공짜지만 수위 있는 글은 거절이 잦다
  if(d.rate!==null)s*=.35+.75*d.rate;
  return Math.max(0,s);}
// 부를 수 있는 텍스트 AI 전부 (키가 있거나 연결된 구독)
function dirPool(){const all=localStorage.getItem('pb_cur_allprov')==='1',ok=['gemini',...(typeof DESK_PROV!=='undefined'?DESK_PROV:[])]; // 비싼 회사는 설정에서 허락한 때만
  const bad=typeof deskBad==='function'?deskBad():new Set(),hid=typeof deskHidden==='function'?deskHidden():new Set(),out=[];
  for(const [pid,prov] of Object.entries(PROVIDERS))if((all||ok.includes(pid))&&getKey(prov.keyId||pid))for(const model of prov.models){const k=pid+'|'+model.m;if(!bad.has(k)&&!hid.has(k)&&!model.ghost)out.push({pid,prov,model});}
  if(typeof gmSubAny==='function'&&gmSubAny())for(const k of GM_SUB_ORDER)if(GM_SUB.clis[k]?.ok)out.push(gmSubCur(k));
  return out;}
function dirPick(job){job={scenes:1,imgs:0,texts:0,...job};let pool=dirPool();if(job.sub)pool=pool.filter(c=>c.pid==='sub');
  const best=pool.map(c=>({c,s:dirScore(c,job)})).filter(x=>x.s>=0).sort((a,b)=>b.s-a.s)[0];return best?best.c:null;}
function dirName(c){return String(c?.model?.name||'').replace(/\s*[\$(].*$/,'').trim();}
function dirWhy(c,job){const d=dirCard(c),w=[];if(job.imgs)w.push('올린 그림을 볼 줄 안다');if(job.scenes>=8)w.push(d.tier===3?'긴 이야기를 끌고 간다':'나눠서 길게 쓴다');
  if(d.n>=3)w.push(`여기서 ${Math.round(d.n)}번 중 ${Math.round(d.rate*100)}% 해냈다`);else if(c.pid==='sub')w.push('구독이라 공짜');else if(!w.length)w.push(d.tier===1?'빠르고 싸다':'이 분량에 알맞다');return w.slice(0,2).join(', ');}
// 지금 화면의 일감
function dirJob(){const V=window.VS?.P;if(pbMode()==='video'&&V)return {scenes:window.VS.A.settle(V).cuts,imgs:V.refs.imgs.length,texts:V.refs.texts.length,sub:!!window.VS.cfg().pay,adult:false};
  const order=['seed2','cInstr2','cInstr'].map(id=>document.getElementById(id)?.value||'').join(' ');return {scenes:typeof oneScenes==='function'?oneScenes():1,imgs:window.GS?.mat?.imgs.length||(typeof GS!=='undefined'?GS.mat.imgs.length:0),texts:typeof GS!=='undefined'?GS.mat.texts.length:0,adult:pbMode()==='mag'||typeof PV_LEWD!=='undefined'&&PV_LEWD.test(order)};}
function dirIsAuto(){return document.getElementById('gsCurator')?.value===DIR_AUTO;}
function dirCur(not){return dirPick({...dirJob(),not});}
// 감독이 못 해내면(형식을 깨거나 거절하면) 다음 AI가 같은 주문을 그대로 이어받는다. 많아야 둘까지
{const wrap=()=>{if(typeof callCurator!=='function'||callCurator._dir)return;const f=callCurator;
  window.callCurator=callCurator=async function(pid,model,seed,signal,retry){const want=BT?BT.n:typeof oneScenes==='function'?oneScenes():0;
    const go=async c=>{const t=Date.now();try{const p=await f(c.pid,c.model,seed,signal,retry);dirNote(c,{ok:true,want,got:p?.scenes?.length||0,ms:Date.now()-t});return p;}
      catch(e){if(!signal?.aborted&&!gmCreditErr(e)&&!/fetch|network|키 없음/i.test(e.message))dirNote(c,{ok:false});throw e;}};
    const c={pid,prov:PROVIDERS[pid],model};try{return await go(c);}
    catch(e){if(signal?.aborted||!dirIsAuto()||retry)throw e;const not=[dirKey(c)];let last=e,who=dirName(c);
      for(let i=0;i<2;i++){const n=dirPool().filter(x=>x.pid!=='sub').map(x=>({c:x,s:dirScore(x,{scenes:1,imgs:0,texts:0,...dirJob(),not})})).filter(x=>x.s>=0).sort((a,b)=>b.s-a.s)[0]?.c;if(!n)break;
        showToast(`🎬 ${who} 실패 — ${dirName(n)}가 네 주문 그대로 이어받는다`);not.push(dirKey(n));who=dirName(n);
        try{const p=await go(n);if(p)p._by=who;return p;}catch(x){if(signal?.aborted)throw x;last=x;}}
      throw last;}};
  callCurator._dir=1;};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(wrap,160)):setTimeout(wrap,160);}

/* 🖌️ 그림 AI 알아서: 그림체는 NovelAI, 실사는 RunPod, 만화는 NovelAI */
const PNT_PHOTO=/실사|사진|포토|photo|realis|영화 ?(같|처럼|스틸)|cinematic|35mm|dslr/i,PNT_DRAWN=/그림체|애니|만화|웹툰|수채|유화|동화|일러스트|삽화|수묵|anime|illustration|watercolor|artist:/i;
function pntAuto(){return localStorage.getItem('pb_auto_eng')!=='0';}
function pntPick(kind,text){const t=String(text||''),photo=(kind!=='comic'||localStorage.getItem('pb_comic_way')!=='page')&&PNT_PHOTO.test(t)&&!PNT_DRAWN.test(t),rp=getKey('runpod'),nai=getKey('novelai');
  if(photo&&rp)return {eng:'rpdirtymoss',why:'실사라서'};if(nai)return {eng:'nai',why:photo?'RunPod 키가 없어서':'그림체라서'};
  if(rp)return {eng:'rpzimage',why:'NovelAI 키가 없어서'};
  for(const e of ['subgrok','subgemini','subgpt'])if(typeof gmSubPaintOn==='function'&&gmSubPaintOn(e))return {eng:e,why:'구독이라 공짜'};
  if(getKey('fal'))return {eng:'sana',why:'fal 키만 있어서'};
  return {eng:'nai',why:'키를 넣으면 그린다'};}
