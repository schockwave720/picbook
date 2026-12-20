/* 책상 정리 — 제일 중요한 셋을 맨 위에, 색깔로 갈라서:
   ① 큐레이터(글 쓰는 AI) ② 그림 모델 ③ 무엇을 원하나(주제 + 참고 그림·글) → 찍기
   나머지(수위·화풍·판형·만화·RunPod·Civitai·API 키)는 ⚙️ 세부 설정 안에 접어 둔다. */
const DESK_REC_ENG=['nai','nai5m','nanobana3','gpt','grok','muse2','rpzimage','rpprimelust','webpaint'];
const DESK_DEF_CUR='openrouter|or-dsv41f'; // OpenRouter에서 싸고 쓸 만한 기본 (DeepSeek V4.1 Flash, $0.15/0.6)
const dk$=id=>document.getElementById(id);
function deskField(id){return dk$(id)?.closest('.gs-field');}
function deskStep(cls,num,title,sub){const s=document.createElement('div');s.className='gs-step '+cls;
  s.innerHTML=`<div class="gs-stephd"><b>${num}</b><span>${title}</span><small>${sub}</small></div>`;return s;}
function deskMarkRec(){
  document.querySelectorAll('#gsEngines .gs-chip').forEach(c=>c.classList.toggle('rec',DESK_REC_ENG.includes(c.dataset.v)));
  const t=dk$('deskAllEng');if(t){const hid=[...document.querySelectorAll('#gsEngines .gs-chip:not(.rec):not(.on)')].length;t.textContent=dk$('gsEngines').classList.contains('all')?'▲ 추천만 보기':`▼ 화가 전체 보기 (+${hid})`;}
}
function deskInit(){
  const desk=document.querySelector('.gs-desk');if(!desk||desk.dataset.deskd)return;desk.dataset.deskd='1';
  const go=dk$('gsGo');
  const s1=deskStep('s1','①','큐레이터','글을 쓰고 장면을 짜는 AI');
  const s2=deskStep('s2','②','그림 모델','그림을 그리는 AI — 여럿 고르면 각자 한 장씩');
  const s3=deskStep('s3','③','무엇을 원하나','주제 한 줄 · 참고 그림(화풍·인물·색감) · 참고 글(세계관·인물·순서)');
  const up=document.createElement('button');up.type='button';up.className='gs-btn gs-upd';up.textContent='🔄 최신 모델로';up.title='OpenRouter·각 회사 목록을 읽어 최신·싸고 쓸 만한·무료 모델을 위로, 사라진 모델과 낡고 비싼 모델은 숨긴다';up.onclick=()=>deskRefresh(up);
  s1.querySelector('.gs-stephd').appendChild(up);
  desk.insertBefore(s3,desk.firstChild);desk.insertBefore(s2,s3);desk.insertBefore(s1,s2);
  [deskField('gsCurator')].forEach(f=>f&&s1.appendChild(f));
  const fe=deskField('gsEngines');if(fe){s2.appendChild(fe);const t=document.createElement('button');t.type='button';t.id='deskAllEng';t.className='gs-linkbtn';
    t.onclick=()=>{dk$('gsEngines').classList.toggle('all');deskMarkRec();};fe.insertBefore(t,dk$('gsEngines').nextSibling);}
  const fs=deskField('seed2');if(fs)s3.appendChild(fs);
  // 분량(장면 수 / 판 짜기)은 찍기 바로 위
  [deskField('bkPages'),deskField('gsMode')].forEach(f=>f&&desk.insertBefore(f,go));
  // 세부 설정
  const det=document.createElement('details');det.className='gs-more';det.innerHTML='<summary>⚙️ 세부 설정 <small>수위 · 논평 말투 · 화풍 · 판형 · 만화 · RunPod · Civitai · API 키</small></summary>';
  const box=document.createElement('div');box.className='gs-morebox';det.appendChild(box);
  ['bkHeat','gsHeat','gsBody','bkTone','cInstr2','styleText2','gsOri','gsComic'].forEach(id=>{const f=deskField(id);if(f)box.appendChild(f);});
  const rp=fe?.querySelector('.gs-rp'),cv=fe?.querySelector('.gs-civ');
  if(rp||cv){const f=document.createElement('div');f.className='gs-field';f.innerHTML='<label>화가 추가 설정 <small>— RunPod 세부 · Civitai 링크로 모델·LoRA 들이기</small></label>';if(rp)f.appendChild(rp);if(cv)f.appendChild(cv);box.appendChild(f);}
  {const f=document.createElement('div');f.className='gs-field';f.innerHTML='<label>보기 <small>— 그림책 결과에 영문 프롬프트·도구도 보이기</small></label>';
    const c=document.createElement('label');c.className='gs-chk';c.innerHTML='<input type="checkbox" id="deskShowPrompts"> 프롬프트·도구 보이기';f.appendChild(c);box.appendChild(f);
    const cb=c.querySelector('input');cb.checked=localStorage.getItem('pb_show_prompts')==='1';document.body.classList.toggle('bk-prompts',cb.checked);
    cb.onchange=()=>{localStorage.setItem('pb_show_prompts',cb.checked?'1':'0');document.body.classList.toggle('bk-prompts',cb.checked);};}
  {const b=document.createElement('button');b.type='button';b.className='gs-btn';b.textContent='🔑 API 키 · 엔진실 열기';b.onclick=()=>dk$('gsEngine')?.click();box.appendChild(b);}
  const like=dk$('gsLikeCnt');desk.insertBefore(det,(like||go).nextSibling);
  // 엔진 칩 다시 그릴 때마다 추천 표시
  if(typeof gsEngines==='function'&&!gsEngines._dk){const g=gsEngines;window.gsEngines=gsEngines=function(){g.apply(this,arguments);deskMarkRec();};gsEngines._dk=1;}
  deskMarkRec();
  deskDefaults();
}
// 기본값 (한 번만): 큐레이터 = OpenRouter 싼 모델, 그림 = NovelAI, 그림책 = 2장면 · 짧은 이야기
function deskDefaults(){
  if(localStorage.getItem('pb_deskdef')==='1')return;localStorage.setItem('pb_deskdef','1');
  try{localStorage.setItem('gm_st_curator',JSON.stringify(DESK_DEF_CUR));localStorage.setItem('gm_st_engines',JSON.stringify(['nai']));}catch(e){}
  const set=(n,v)=>{const r=document.querySelector(`#engineRoom input[name="${n}"][value="${v}"]`);if(r){r.checked=true;document.querySelectorAll(`#engineRoom input[name="${n}"]`).forEach(x=>x.closest('.opt')?.classList.toggle('sel',x.checked));}};
  set('cTone','kid');set('cLen','short');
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
