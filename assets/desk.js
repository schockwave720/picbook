/* 책상 정리 — 제일 중요한 셋을 맨 위에, 색깔로 갈라서:
   ① 큐레이터(글 쓰는 AI) ② 그림 모델 ③ 무엇을 원하나(주제 + 참고 그림·글) → 찍기
   나머지(수위·화풍·판형·만화·RunPod·Civitai·API 키)는 ⚙️ 세부 설정 안에 접어 둔다. */
const DESK_REC_ENG=['nai','nai5m']; // 기본은 NovelAI V5 Full과 V5 빠른(절약) 둘만 — 나머지는 '다른 그림 AI'
const DESK_DEF_CUR='openrouter|or-gem4h'; // OpenRouter의 Gemini 4 Hydrogen — 그림을 잘 보고(참조 그림), 한국어도 되고, 값도 낮은 편
const dk$=id=>document.getElementById(id);
function deskField(id){return dk$(id)?.closest('.gs-field');}
function deskStep(cls,num,title,sub){const s=document.createElement('div');s.className='gs-step '+cls;
  s.innerHTML=`<div class="gs-stephd"><b>${num}</b><span>${title}</span><small>${sub}</small></div>`;return s;}
function deskMarkRec(){
  document.querySelectorAll('#gsEngines .gs-chip').forEach(c=>c.classList.toggle('rec',DESK_REC_ENG.includes(c.dataset.v)||(typeof gmSubPaintOn==='function'&&gmSubPaintOn(c.dataset.v))));
  const t=dk$('deskAllEng');if(t){const hid=[...document.querySelectorAll('#gsEngines .gs-chip:not(.rec):not(.on)')].length;t.textContent=dk$('gsEngines').classList.contains('all')?'▲ 추천만 보기':`▼ 다른 그림 AI (${hid}개)`;}
}
function deskInit(){
  const desk=document.querySelector('.gs-desk');if(!desk||desk.dataset.deskd)return;desk.dataset.deskd='1';
  const go=dk$('gsGo');
  const s1=deskStep('s1','①','텍스트 AI','그림을 이해하고, 그림 AI에게 줄 프롬프트와 대사·글을 쓴다 · 실제로 응답하는 모델만 뜬다');
  const s2=deskStep('s2','②','그림 AI','텍스트 AI가 쓴 프롬프트로 그림을 그린다 · 링크나 모델명만 붙여도 된다');
  const s3=deskStep('s3','③','무엇을 그릴까','적은 지시와 어조 그대로 · 참조 그림·글을 올리면 그걸 따라간다');
  desk.insertBefore(s3,desk.firstChild);desk.insertBefore(s2,s3);desk.insertBefore(s1,s2);
  const up=document.createElement('button');up.type='button';up.className='gs-btn gs-upd';up.textContent='📡 연결 확인';up.title='OpenRouter·Cerebras 목록을 새로 읽고, 모델마다 한 마디씩 말을 걸어 대답하는 놈만 남긴다 (모델당 1토큰)';up.onclick=()=>deskRefresh(up);
  s1.querySelector('.gs-stephd').appendChild(up);
  s1.appendChild(dk$('gsCurator'));
  {const st=document.createElement('div');st.id='deskCurSt';st.className='gs-mini';s1.appendChild(st);}
  const ch=dk$('gsEngines');s2.appendChild(ch);
  const t=document.createElement('button');t.type='button';t.id='deskAllEng';t.className='gs-linkbtn';t.onclick=()=>{ch.classList.toggle('all');deskMarkRec();};s2.appendChild(t);
  // 🔗 링크·이름 한 줄로 그림 AI 들이기
  {const w=document.createElement('div');w.className='gs-engin';
   w.innerHTML='<input id="deskEngIn" class="gs-in" placeholder="🔗 그림 모델 링크나 이름 — 대충 붙여도 된다 (Civitai·fal·Replicate·HF·OpenRouter·NAI…)"><button type="button" class="gs-btn" id="deskEngGo">붙이기</button><div id="deskEngSt" class="gs-mini"></div>';
   s2.appendChild(w);const i=w.querySelector('input'),b=w.querySelector('button');
   const go2=async()=>{const st=dk$('deskEngSt');b.disabled=true;try{st.textContent='🔎 찾는 중…';st.textContent='✅ '+await deskAddEng(i.value);i.value='';}catch(e){st.textContent='❌ '+e.message;}b.disabled=false;};
   b.onclick=go2;i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go2();}});}
  s3.appendChild(dk$('seed2'));s3.appendChild(dk$('gsMat'));
  [deskField('bkPages'),deskField('gsMode')].forEach(f=>{if(f){f.classList.add('gs-inline');s3.appendChild(f);}});
  // ✍️ 어조 — 형이 적은 그대로. 예시·프리셋 없음
  {const f=document.createElement('div');f.className='gs-field gs-persona';const n=dk$('cInstr2');
   f.innerHTML='<label>✍️ 어조·페르소나 <small>— 논평은 이 말투 그대로. 한 번 적으면 계속 쓴다. 비우면 기본 문체</small></label>';
   if(n){n.placeholder='논평을 어떤 어조로 쓸지 적어라';n.rows=3;f.appendChild(n);}s3.appendChild(f);}
  // 🎨 화풍 — 입력란 하나 + 내가 이름 붙여 저장한 화풍
  {const f=document.createElement('div');f.className='gs-field gs-stylef';const n=dk$('styleText2');
   f.innerHTML='<label>🎨 화풍 <small>— 적으면 그게 이긴다. 비우면 AI가 고른다</small></label>';
   if(n){n.placeholder='화풍을 적어라 (NAI 작가 태그도 된다)';n.rows=2;f.appendChild(n);}
   const pr=document.createElement('div');pr.id='deskStyles';pr.className='gs-presets';f.appendChild(pr);s3.appendChild(f);
   const old=deskField('styleText2');if(old&&old!==f&&!old.querySelector('textarea,input'))old.remove();
   deskStyles();}
  // ⚙️ 세부 설정 — 꼭 필요한 것만
  const det=document.createElement('details');det.className='gs-more';det.innerHTML='<summary>⚙️ 세부 설정 <small>수위 · 다른 회사 AI · API 키</small></summary>';
  const box=document.createElement('div');box.className='gs-morebox';det.appendChild(box);
  const row=(label,...els)=>{const f=document.createElement('div');f.className='gs-field';f.innerHTML=`<label>${label}</label>`;els.filter(Boolean).forEach(e=>f.appendChild(e));box.appendChild(f);return f;};
  ['bkHeat','gsHeat'].forEach(id=>{const f=deskField(id);if(f)box.appendChild(f);});
  {const c=document.createElement('label');c.className='gs-chk';c.innerHTML='<input type="checkbox" id="deskAllProv"> OpenRouter·Cerebras 말고 다른 회사 텍스트 AI도 목록에 보이기 <small>(API 비용 주의)</small>';
    const cb=c.querySelector('input');cb.checked=localStorage.getItem('pb_cur_allprov')==='1';
    cb.onchange=()=>{localStorage.setItem('pb_cur_allprov',cb.checked?'1':'0');if(typeof gsCurators==='function')gsCurators();};row('텍스트 AI 목록',c);}
  document.body.classList.remove('bk-prompts');
  {const b=document.createElement('button');b.type='button';b.className='gs-btn';b.textContent='🔑 API 키';b.onclick=deskKeys;box.appendChild(b);}
  // 옛 엔진실은 어떤 길로도 안 열린다 — 키만 따로 창으로
  {const e=dk$('gsEngine');if(e){const k=document.createElement('button');k.className='gs-btn';k.id='deskKeyBtn';k.type='button';k.textContent='🔑 API 키';k.onclick=deskKeys;e.replaceWith(k);}
   const r=dk$('engineRoom');if(r)r.hidden=true;}
  // 화면에서 뺀 것 — 판형(AI가 그림마다 고른다), 체형, 장수, 두 번째 텍스트 AI, RunPod·Civitai 세부, 참조 그림 싣기
  const stash=document.createElement('div');stash.id='deskStash';stash.hidden=true;document.body.appendChild(stash);
  [deskField('gsOri'),deskField('gsBody'),dk$('gsCount')?.closest('.gs-row'),deskField('gsCurator2')||dk$('gsCurator2'),document.querySelector('.gs-rp'),document.querySelector('.gs-civ'),deskField('gsComic'),document.querySelector('.gs-matopt')].forEach(e=>{if(e&&!s1.contains(e))stash.appendChild(e);});
  dk$('gsOri')?.querySelector('[data-ori="auto"]')?.click();
  if(dk$('gsCount'))dk$('gsCount').value='1';
  const c2=dk$('gsCurator2');if(c2){c2.value='';try{localStorage.setItem('gm_st_curator2','""');}catch(e){}}
  const ss=dk$('styleSel');if(ss&&ss.querySelector('option[value="auto"]'))ss.value='auto';
  ['bkTone','bkLen'].forEach(id=>{const f=deskField(id);if(f)f.remove();});
  desk.querySelectorAll(':scope > .gs-field').forEach(f=>{if(!f.querySelector('input,select,textarea,button,.gs-chips'))f.remove();});
  const like=dk$('gsLikeCnt');desk.insertBefore(det,(like||go).nextSibling);
  // 책상 접기 — 그림을 화면 가득
  {const b=document.createElement('button');b.type='button';b.id='deskFold';b.className='gs-fold';b.title='책상 접기/펴기';b.textContent='◀';
   b.onclick=()=>{const on=document.body.classList.toggle('desk-folded');b.textContent=on?'▶':'◀';};document.body.appendChild(b);}
  if(typeof gsEngines==='function'&&!gsEngines._dk){const g=gsEngines;window.gsEngines=gsEngines=function(){g.apply(this,arguments);deskMarkRec();};gsEngines._dk=1;}
  deskMarkRec();
  deskDefaults();
  if(typeof gsCurators==='function')gsCurators();
  deskCurStatus();
  setTimeout(()=>deskAutoPing(),2500);
}
// 🔑 API 키 창 — 엔진실에서 키 카드만 떼어 온다
function deskKeys(){
  let m=dk$('deskKeyModal');
  if(!m){m=document.createElement('div');m.id='deskKeyModal';m.className='dk-modal';m.hidden=true;
    m.innerHTML='<div class="dk-box"><div class="dk-hd"><b>🔑 API 키</b><small>키는 이 브라우저 금고(PIN 암호화)에만 산다</small><button type="button" class="gs-btn" data-x="1">닫기</button></div></div>';
    document.body.appendChild(m);const card=dk$('vaultBar')?.closest('details');if(card){card.open=true;card.classList.add('dk-keys');m.querySelector('.dk-box').appendChild(card);}
    m.addEventListener('click',e=>{if(e.target===m||e.target.dataset.x){m.hidden=true;if(typeof gsEngines==='function')gsEngines();if(typeof gsCurators==='function')gsCurators();}});}
  m.hidden=false;
}
// 🎨 내 화풍 저장함 — 이름과 내용 모두 형이 적는다
function deskStyleList(){try{return JSON.parse(localStorage.getItem('pb_my_styles')||'[]');}catch(e){return [];}}
function deskStyles(){
  const w=dk$('deskStyles');if(!w)return;w.replaceChildren();const ta=dk$('styleText2');
  deskStyleList().forEach((x,i)=>{const c=document.createElement('span');c.className='gs-chip gs-pchip';c.textContent=x.n;c.title=x.t;
    c.onclick=()=>{ta.value=x.t;ta.dispatchEvent(new Event('input',{bubbles:true}));showToast('🎨 '+x.n);};
    const d=document.createElement('b');d.textContent='✕';d.title='두 번 누르면 지운다';
    d.onclick=e=>{e.stopPropagation();if(!d.dataset.arm){d.dataset.arm='1';d.textContent='지울까?';setTimeout(()=>{d.dataset.arm='';d.textContent='✕';},2500);return;}
      const a=deskStyleList();a.splice(i,1);localStorage.setItem('pb_my_styles',JSON.stringify(a));deskStyles();};
    c.appendChild(d);w.appendChild(c);});
  const nm=document.createElement('input');nm.className='gs-in gs-pname';nm.placeholder='화풍 이름';
  const sv=document.createElement('button');sv.type='button';sv.className='gs-btn';sv.textContent='💾 지금 화풍 저장';
  sv.onclick=()=>{const t=ta.value.trim(),n=nm.value.trim();if(!t){showToast('화풍 칸이 비었다');return;}if(!n){nm.focus();showToast('이름부터 적어라');return;}
    const a=deskStyleList().filter(x=>x.n!==n);a.push({n,t});localStorage.setItem('pb_my_styles',JSON.stringify(a));deskStyles();showToast('💾 '+n+' 저장');};
  const row=document.createElement('div');row.className='gs-psave';row.append(nm,sv);w.appendChild(row);
}
// 🔗 링크나 이름 → 그림 AI
function deskNorm(s){return String(s||'').toLowerCase().replace(/[^a-z0-9가-힣.]+/g,'');}
async function deskAddEng(raw){
  const v=String(raw||'').trim();if(!v)throw new Error('링크나 모델 이름을 붙여라');
  const on=id=>{const want=new Set(GSLS.get('engines',['nai']));want.add(id);GSLS.set('engines',[...want]);const cb=document.querySelector(`#engineRoom input[name="imgEng"][value="${id}"]`);if(cb){cb.checked=true;cb.closest('.opt')?.classList.add('sel');}if(typeof gsEngines==='function')gsEngines();if(typeof gsSaveEng==='function')gsSaveEng();};
  // 1) 이미 있는 그림 AI 이름이면 그걸 켠다
  if(!/^https?:|\//.test(v)){const q=deskNorm(v);let best=null;
    document.querySelectorAll('#engineRoom input[name="imgEng"]').forEach(inp=>{const lab=deskNorm(inp.parentElement.textContent)+deskNorm(inp.value);if(q.length>=3&&lab.includes(q)&&(!best||lab.length<best.l))best={id:inp.value,l:lab.length,t:inp.parentElement.textContent.trim()};});
    if(best){on(best.id);return best.t.replace(/✕$/,'').slice(0,60)+' 켰다';}}
  // 2) Civitai 링크·AIR
  if(/civitai\.com|urn:air:/i.test(v)&&typeof gmAddCivLink==='function'){if(typeof vaultEnsure==='function')await vaultEnsure('Civitai 키를 꺼내려면 금고를 열어라');const x=await gmAddCivLink(v,0.8);on(x.id);return x.label+' 붙여서 켰다'+(x.trigger?' · 트리거 '+x.trigger:'');}
  // 3) 나머지 — 회사·모델을 알아내서 화가로
  if(typeof modelParse!=='function')throw new Error('모델 해석기가 없다');
  const p=modelParse(v);if(!p||!p.model)throw new Error(p?.need||'어느 회사 모델인지 모르겠다 — 링크째 붙여라');
  p.role='img';const id='x_'+xHash(p.kind+'|'+(p.base||'')+'|'+p.model);
  if(xEngs().some(x=>x.id===id)){on(id);return p.label+' — 이미 있어서 켰다';}
  const msg=xAdopt(p,'');on(id);return msg.replace(/^🖌️ 화가로 장착: /,'')+' — 켰다';
}
// 기본값 (한 번만): 큐레이터 = OpenRouter 싼 모델, 그림 = NovelAI, 그림책 = 2장면 · 짧은 이야기
function deskDefaults(){
  if(localStorage.getItem('pb_deskdef2')==='1')return;localStorage.setItem('pb_deskdef2','1');
  try{localStorage.setItem('gm_st_curator',JSON.stringify(DESK_DEF_CUR));localStorage.setItem('gm_st_engines',JSON.stringify(['nai']));}catch(e){}
  const set=(n,v)=>{const r=document.querySelector(`#engineRoom input[name="${n}"][value="${v}"]`);if(r){r.checked=true;document.querySelectorAll(`#engineRoom input[name="${n}"]`).forEach(x=>x.closest('.opt')?.classList.toggle('sel',x.checked));}};
  set('cTone','custom');set('cLen','short');
  const pg=dk$('pages');if(pg)pg.value='2';
  if(typeof gsCurators==='function'){gsCurators();}
  if(typeof bkPull==='function'&&pbMode()==='book')bkPull();
}
// 🔄 최신 모델로
function deskHidden(){try{return new Set(JSON.parse(localStorage.getItem('pb_cur_hidden')||'[]'));}catch(e){return new Set();}}
// 📡 실제로 말이 오가는 텍스트 AI만 — OpenRouter·Cerebras(기본) 모델마다 1토큰짜리 인사
const DESK_PROV=['openrouter','cerebras'];
const DESK_ALIVE_V=2; // 판정법이 바뀌면 올린다 — 옛 방식이 억울하게 숨긴 모델을 풀어 준다
function deskAlive(){try{const a=JSON.parse(localStorage.getItem('pb_cur_alive')||'null');if(a?.v===DESK_ALIVE_V)return a;}catch(e){}return {ts:0,bad:[],ok:[]};}
function deskBad(){return new Set(deskAlive().bad||[]);}
function deskCurStatus(){const st=dk$('deskCurSt');if(!st)return;const a=deskAlive();
  st.textContent=a.ts?`📶 ${new Date(a.ts).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})} 확인 · 응답 ${a.ok.length} · 먹통 숨김 ${a.bad.length}`:'📶 아직 연결 확인 전 — 📡를 눌러라';}
function deskPing(quiet){if(deskPing._run)return deskPing._run;deskPing._run=deskPing0(quiet).finally(()=>{deskPing._run=null;});return deskPing._run;}
async function deskPing0(quiet){
  const allProv=localStorage.getItem('pb_cur_allprov')==='1';const jobs=[];
  for(const pid of Object.keys(PROVIDERS)){const P=PROVIDERS[pid];if(!(allProv||DESK_PROV.includes(pid)))continue;if(P.apiType!=='openai'||!P.baseUrl)continue;
    const key=getKey(P.keyId||pid);if(!key)continue;P.models.forEach(mm=>jobs.push({pid,m:mm.m,key,url:P.baseUrl}));}
  if(!jobs.length){if(!quiet)showToast('🔑 OpenRouter·Cerebras 키가 없거나 금고가 잠겼다');return null;}
  const res=[];let i=0;
  const one=async j=>{try{const r=await fetchWithTimeout(j.url+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+j.key},body:JSON.stringify({model:j.m,messages:[{role:'user',content:'hi'}],...(j.pid==='cerebras'?{max_completion_tokens:64,reasoning_effort:'low'}:{max_tokens:1})})},25000,undefined,0);
      let st=r.status;if(st===400){const d=await llmJson(r),m=String(d.error?.message||d.error||'');if(!/model/i.test(m)||!/not (a )?(valid|found|exist)|does not exist|invalid model|unknown model|no longer|deprecat/i.test(m)){st=299;console.warn('[연결 확인] '+j.m+': '+m.slice(0,200));}} // 400은 대개 인사말 모양 탓이지 모델이 죽은 게 아니다
      res.push({...j,st});}catch(e){res.push({...j,st:0});}};
  await Promise.all(Array.from({length:5},async()=>{while(i<jobs.length){await one(jobs[i++]);}}));
  const auth=r=>[401,402,403].includes(r.st);
  // 한 회사가 전부 키·잔액 문제면 모델 탓이 아니다 — 숨기지 않고 알려만 준다
  const keyBad=new Set();Object.keys(PROVIDERS).forEach(pid=>{const rs=res.filter(r=>r.pid===pid);if(rs.length&&rs.every(auth))keyBad.add(pid);});
  const ok=res.filter(r=>r.st>=200&&r.st<300).map(r=>r.pid+'|'+r.m);
  const bad=res.filter(r=>!(r.st>=200&&r.st<300)&&!keyBad.has(r.pid)).map(r=>r.pid+'|'+r.m);
  localStorage.setItem('pb_cur_alive',JSON.stringify({v:DESK_ALIVE_V,ts:Date.now(),ok,bad}));
  if(typeof gsCurators==='function')gsCurators();deskCurStatus();
  if(!quiet||keyBad.size)showToast(`📡 응답 ${ok.length} · 먹통 숨김 ${bad.length}`+(keyBad.size?` · ⚠️ ${[...keyBad].map(p=>PROVIDERS[p].name).join(', ')} 키·잔액 문제`:''));
  return {ok,bad,keyBad:[...keyBad]};
}
async function deskAutoPing(){ // 하루 한 번 저절로
  if(Date.now()-deskAlive().ts<20*3600e3)return;
  if(typeof vaultExists==='function'&&vaultExists()&&typeof vaultOpen==='function'&&!vaultOpen())return;
  try{await deskPing(true);}catch(e){}
}
async function deskRefresh(btn){
  btn.disabled=true;const t0=btn.textContent;btn.textContent='⏳ 목록 읽는 중…';
  try{
    const auto=dk$('hubAuto');const was=auto?.checked;if(auto)auto.checked=true;
    const rep=await hubCheck(true)||{};if(auto)auto.checked=was;
    const cat=typeof orCatalog==='function'?orCatalog():[];const now=Date.now()/1000;
    const txt=cat.filter(x=>!/image|vision-only|embed|tts|whisper|audio/i.test(x.m));
    const free=txt.filter(x=>x.i===0&&x.o===0&&x.c>=32000&&(now-(x.cr||0))/86400<120).sort((a,b)=>b.cr-a.cr).slice(0,3);
    const value=(rep.orValue||[]).slice(0,5).map(x=>({m:x.m,n:x.name}));
    const fresh=txt.filter(x=>x.cr&&(now-x.cr)/86400<45&&x.i>0&&x.i<=3&&x.c>=64000).sort((a,b)=>b.cr-a.cr).slice(0,3);
    const rec=[];[...free,...value,...fresh].forEach(x=>{const m=x.m,n=x.n||x.name||m;if(rec.some(r=>r.m===m))return;hubAdopt('openrouter',{m,name:n,vision:!!x.v});rec.push({m,n});});
    localStorage.setItem('pb_cur_rec',JSON.stringify(rec.map(r=>r.m)));
    // 숨김: 회사 목록에서 사라진 모델(유령) + OpenRouter에서 낡고 비싼 모델(1년 넘고 입력 $5/M 넘음)
    const hide=new Set((rep.ghost||[]).map(g=>g.pid+'|'+g.m));
    const byM=new Map(cat.map(x=>[x.m,x]));
    PROVIDERS.openrouter.models.forEach(mm=>{const x=byM.get(mm.m);if(x&&x.i>5&&x.cr&&(now-x.cr)/86400>365)hide.add('openrouter|'+mm.m);});
    localStorage.setItem('pb_cur_hidden',JSON.stringify([...hide]));
    if(typeof renderModels==='function')renderModels();if(typeof gsCurators==='function')gsCurators();
    btn.textContent='📡 말 거는 중…';await deskPing(false);
  }catch(e){showToast('❌ 연결 확인 실패: '+e.message);}
  btn.disabled=false;btn.textContent=t0;
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(deskInit,40)):setTimeout(deskInit,40);
