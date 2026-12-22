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
  document.querySelectorAll('#gsEngines .gs-chip').forEach(c=>c.classList.toggle('rec',DESK_REC_ENG.includes(c.dataset.v)));
  const t=dk$('deskAllEng');if(t){const hid=[...document.querySelectorAll('#gsEngines .gs-chip:not(.rec):not(.on)')].length;t.textContent=dk$('gsEngines').classList.contains('all')?'▲ NovelAI만 보기':`▼ 다른 그림 AI (${hid}개)`;}
}
function deskInit(){
  const desk=document.querySelector('.gs-desk');if(!desk||desk.dataset.deskd)return;desk.dataset.deskd='1';
  const go=dk$('gsGo');
  const s1=deskStep('s1','①','텍스트 AI','그림을 이해하고, 그림 AI에게 줄 프롬프트와 대사·글을 쓴다');
  const s2=deskStep('s2','②','그림 AI','텍스트 AI가 쓴 프롬프트로 그림을 그린다');
  const s3=deskStep('s3','③','무엇을 그릴까','적은 지시를 그대로, 최대한 반영한다 · 참조 그림·글을 올리면 그걸 따라간다');
  desk.insertBefore(s3,desk.firstChild);desk.insertBefore(s2,s3);desk.insertBefore(s1,s2);
  const up=document.createElement('button');up.type='button';up.className='gs-btn gs-upd';up.textContent='🔄 최신 모델로';up.title='OpenRouter·각 회사 목록을 읽어 최신·싸고 쓸 만한·무료 모델을 위로, 사라진 모델과 낡고 비싼 모델은 숨긴다';up.onclick=()=>deskRefresh(up);
  s1.querySelector('.gs-stephd').appendChild(up);
  s1.appendChild(dk$('gsCurator'));
  const ch=dk$('gsEngines');s2.appendChild(ch);
  const t=document.createElement('button');t.type='button';t.id='deskAllEng';t.className='gs-linkbtn';t.onclick=()=>{ch.classList.toggle('all');deskMarkRec();};s2.appendChild(t);
  s3.appendChild(dk$('seed2'));s3.appendChild(dk$('gsMat'));
  // 장면 수 / 쪽 수: ③ 맨 아래에 작게
  [deskField('bkPages'),deskField('gsMode')].forEach(f=>{if(f){f.classList.add('gs-inline');s3.appendChild(f);}});
  // ✍️ 내 페르소나·문체 (선택) — 한 번 적어 두면 계속
  {const d=document.createElement('details');d.className='gs-persona';const n=dk$('cInstr2');
   d.innerHTML='<summary>✍️ 내 페르소나·문체 <small>— 선택. 한 번 적어 두면 계속 쓴다. 비우면 기본: 독특·찰지고·약간 음란·패러디·시적</small></summary>';
   if(n){n.placeholder='예) 위스키 바 옆자리 평론가처럼 반말로, 욕 한 번, 마지막 줄은 질문으로';d.appendChild(n);if(n.value.trim())d.open=true;}
   s3.appendChild(d);}
  // 나머지는 전부 ⚙️ 세부 설정 안으로
  const det=document.createElement('details');det.className='gs-more';det.innerHTML='<summary>⚙️ 세부 설정 <small>판형 · 수위 · 화풍 · 만화 · 장수 · 두 번째 텍스트 AI · RunPod · Civitai · API 키</small></summary>';
  const box=document.createElement('div');box.className='gs-morebox';det.appendChild(box);
  const row=(label,...els)=>{const f=document.createElement('div');f.className='gs-field';f.innerHTML=`<label>${label}</label>`;els.filter(Boolean).forEach(e=>f.appendChild(e));box.appendChild(f);return f;};
  ['gsOri','bkHeat','gsHeat','gsBody','styleText2','gsComic'].forEach(id=>{const f=deskField(id);if(f)box.appendChild(f);});
  const cntRow=dk$('gsCount')?.closest('.gs-row');row('그림 AI마다 몇 장',cntRow);
  row('두 번째 텍스트 AI <small>— 고르면 둘이 따로 판을 짠다</small>',dk$('gsCurator2'));
  const fe=deskField('gsEngines')||document.querySelector('.gs-rp')?.closest('.gs-field');
  row('그림 AI 추가 설정 <small>— RunPod 세부 · Civitai 링크로 모델·LoRA 들이기</small>',document.querySelector('.gs-rp'),document.querySelector('.gs-civ'));
  const mo=document.querySelector('.gs-matopt');if(mo)row('참조 그림 쓰는 법',mo);
  {const c=document.createElement('label');c.className='gs-chk';c.innerHTML='<input type="checkbox" id="deskShowPrompts"> 그림책 결과에 영문 프롬프트·도구도 보이기';
    const cb=c.querySelector('input');cb.checked=localStorage.getItem('pb_show_prompts')==='1';document.body.classList.toggle('bk-prompts',cb.checked);
    cb.onchange=()=>{localStorage.setItem('pb_show_prompts',cb.checked?'1':'0');document.body.classList.toggle('bk-prompts',cb.checked);};row('보기',c);}
  {const b=document.createElement('button');b.type='button';b.className='gs-btn';b.textContent='🔑 API 키 · 엔진실 열기';b.onclick=()=>dk$('gsEngine')?.click();box.appendChild(b);}
  // 빈 껍데기 필드·옛 말투 칸 정리
  ['bkTone','bkLen'].forEach(id=>{const f=deskField(id);if(f)f.remove();});
  desk.querySelectorAll(':scope > .gs-field').forEach(f=>{if(!f.querySelector('input,select,textarea,button,.gs-chips'))f.remove();});
  const like=dk$('gsLikeCnt');desk.insertBefore(det,(like||go).nextSibling);
  if(typeof gsEngines==='function'&&!gsEngines._dk){const g=gsEngines;window.gsEngines=gsEngines=function(){g.apply(this,arguments);deskMarkRec();};gsEngines._dk=1;}
  deskMarkRec();
  deskDefaults();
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
    showToast(`🔄 추천 ${rec.length}개 위로 · 숨김 ${hide.size}개`+(rep.skipped?.length?` · 키 없어 못 읽은 곳 ${rep.skipped.length}`:''));
  }catch(e){showToast('❌ 최신화 실패: '+e.message);}
  btn.disabled=false;btn.textContent=t0;
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(deskInit,40)):setTimeout(deskInit,40);
