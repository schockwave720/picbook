/* 💻 내 구독으로 자동 발송 — 형 PC의 중계 프로그램(relay/pb-relay.mjs)을 거쳐
   ChatGPT · Gemini · Claude · Grok · Meta의 공식 명령줄 도구에 지시문을 보내고 답(JSON)을 받아 바로 그린다.
   Claude만 빼고 그림도 구독으로 그린다 (그림 AI의 💻 칩).
   복사·붙여넣기 없음. API 키·요금 없음 — 각 구독의 사용 한도만 쓴다. */
const PB_RELAY='http://127.0.0.1:8787';
window.GM_SUB=window.GM_SUB||{ok:false,clis:{}};
const GM_SUB_ORDER=['codex','gemini','claude','grok','meta'];
const GM_SUB_NAMES={codex:'ChatGPT',claude:'Claude',grok:'Grok',gemini:'Gemini',meta:'Meta AI'};
function gmSubCur(cli){const c=GM_SUB.clis[cli]||{};return {pid:'sub',cli,prov:{name:'💻 내 구독',vision:!!c.vision},model:{name:(GM_SUB_NAMES[cli]||cli)+' (구독)',vision:!!c.vision}};}
async function gmSubStatus(){
  try{const ac=new AbortController();const t=setTimeout(()=>ac.abort(),1500);
    const r=await fetch(PB_RELAY+'/status',{signal:ac.signal,cache:'no-store'});clearTimeout(t);const d=await r.json();
    window.GM_SUB={ok:!!d.ok,v:d.v||1,video:!!d.video,clis:d.clis||{}};}catch(e){window.GM_SUB={ok:false,clis:{}};}
  return GM_SUB;
}
function gmSubAny(){return GM_SUB.ok&&GM_SUB_ORDER.some(k=>GM_SUB.clis[k]?.ok);}
function gmSubFirst(){return GM_SUB_ORDER.find(k=>GM_SUB.clis[k]?.ok)||null;}
// 텍스트 AI 목록에 붙일 옵션
function gmSubOptions(){
  const g=document.createElement('optgroup');g.label='💻 내 구독 — 자동 (API 0원)';
  const on=gmSubAny()?GM_SUB_ORDER.filter(k=>GM_SUB.clis[k]?.ok):[];
  on.forEach(k=>g.appendChild(new Option(`💻 ${GM_SUB_NAMES[k]} — 내 구독으로`,'sub|'+k)));
  if(on.length<GM_SUB_ORDER.length)g.appendChild(new Option(on.length?`➕ ${GM_SUB_ORDER.filter(k=>!on.includes(k)).map(k=>GM_SUB_NAMES[k]).join('·')} 구독도 연결…`:'💻 내 AI 구독 연결 (ChatGPT·Gemini·Claude·Grok·Meta)','sub|setup'));
  return g;
}
// 지시문 → 중계 → 구독 AI → JSON
async function gmSubCurator(cli,seed,box,signal){
  if(!gmSubAny())await gmSubStatus();
  if(!GM_SUB.ok){gmSubSetup();throw new Error('💻 구독 중계가 꺼져 있다 — PC에서 연결 파일을 더블클릭해 켜라');}
  if(!GM_SUB.clis[cli]?.ok){gmSubSetup();throw new Error(`💻 ${GM_SUB_NAMES[cli]||cli} 구독이 아직 연결 안 됐다`);};
  const MAG=pbMode()==='mag';
  const sys=MAG?buildMagPrompt():((typeof pbRefLaw==='function'?pbRefLaw(seed):'')+buildCuratorPrompt()),sent=wcTake();
  const full=`${sys}\n\n=== SEED (owner's topic) ===\n${seed||'(follow the references)'}\n\nAnswer directly. Do not run commands, do not create or edit files. Reply with the JSON object ONLY — no explanation, no markdown fences.`;
  let images=[];
  if(GM_SUB.clis[cli].vision&&GS.mat?.imgs?.length){for(const im of GS.mat.imgs.slice(0,4)){try{if(typeof gmShrink==='function'){const z=await gmShrink(im.url,1280);images.push(`data:${z.mimeType};base64,${z.base64}`);}else images.push(im.url);}catch(e){images.push(im.url);}}}
  const w=document.createElement('div');w.className='gs-subwait';
  w.innerHTML=`💻 <b>${GM_SUB_NAMES[cli]}</b>(내 구독)에게 보냈다 — 답을 기다린다… <small>보통 20초~2분</small>`;box?.appendChild(w);
  try{
    const r=await fetch(PB_RELAY+'/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cli,prompt:full,images}),signal});
    const d=await r.json().catch(()=>({ok:false,error:'중계 응답을 못 읽었다'}));
    if(!d.ok)throw new Error(`${GM_SUB_NAMES[cli]}: ${d.error||'실패'}`);
    const p=parseCuratorJSON(d.text);if(!p||!Array.isArray(p.scenes)||!p.scenes.length)throw new Error(`${GM_SUB_NAMES[cli]} 답에 장면이 없다 (거절했을 수 있다 — 수위를 낮추거나 다른 구독으로)`);
    if(typeof gmApplyRefUse==='function')gmApplyRefUse(p);
    return wcTag(p,sent);
  }catch(e){if(signal?.aborted)throw new Error('멈춤');if(e.name==='TypeError')throw new Error('💻 구독 중계와 연결이 끊겼다 — 중계 창이 켜져 있는지 봐라');throw e;}
  finally{w.remove();}
}
// API 잔액 부족 때: 구독이 있으면 구독으로
async function gmSubFallback(seed,box,signal,why){
  if(!gmSubAny())await gmSubStatus();const k=gmSubFirst();
  if(!k)throw new Error(why+' — API 잔액·한도 부족. 💻 내 구독 중계를 켜 두면 자동으로 넘어간다');
  showToast(`💸 API 잔액·한도 부족 — 💻 ${GM_SUB_NAMES[k]}(내 구독)으로 넘긴다`);const p=await gmSubCurator(k,seed,box,signal);p._by=GM_SUB_NAMES[k]+' (구독)';return p;
}
// 🆓 무료 Gemini 키 — 설치 0, 결제 0 (Google AI Studio 무료 등급, 결제 안 붙인 프로젝트의 키)
const GM_FREE_CUR='gemini|gem4h';
function gmFreeOptions(){const g=document.createElement('optgroup');g.label='🆓 무료 — 설치 0 · 결제 0';
  g.appendChild(new Option((getKey('gemini')?'🆓 ':'🆓 (키 넣기) ')+'Gemini 4 Hydrogen — 무료 키',GM_FREE_CUR));return g;}
function gmFreeSetup(){
  let m=document.getElementById('gmFreeModal');
  if(!m){m=document.createElement('div');m.id='gmFreeModal';m.className='dk-modal';document.body.appendChild(m);
    m.addEventListener('click',e=>{if(e.target===m||e.target.dataset.x)m.hidden=true;});}
  m.innerHTML=`<div class="dk-box gm-sub"><div class="dk-hd"><b>🆓 무료 Gemini 키 넣기</b><small>${getKey('gemini')?'✅ 키 있음':'❌ 키 없음'}</small><button type="button" class="gs-btn" data-x="1">닫기</button></div>
   <ol class="gm-steps">
    <li><a class="gs-btn gs-go-big" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">🔑 Google AI Studio 열기</a> — 구글 계정으로 로그인.</li>
    <li><b>Create API key</b>(API 키 만들기)를 누르고, 나온 키를 복사한다. <b>결제(카드)는 등록하지 마라</b> — 등록하면 무료가 아니다.</li>
    <li>여기 붙여넣고 저장: <input id="gmFreeKey" class="inp" autocomplete="off" spellcheck="false" placeholder="AIza…" style="-webkit-text-security:disc;width:260px"> <button type="button" class="gs-btn" data-a="save">💾 저장</button></li>
   </ol>
   <p class="gs-mini">키는 이 브라우저 금고에만 산다. 무료 등급은 하루 사용 한도가 있고, 구글이 무료 사용 내용을 제품 개선에 쓸 수 있다. 예전에 결제를 붙인 프로젝트의 키라면 무료가 아니니 새 프로젝트에서 새 키를 만들어라.</p></div>`;
  m.querySelector('[data-a=save]').onclick=async()=>{const v=m.querySelector('#gmFreeKey').value.trim();if(v.length<20)return showToast('키가 너무 짧다');
    try{await keySet('gemini',v);}catch(e){return showToast('❌ '+e.message);}
    m.hidden=true;if(typeof gsCurators==='function')gsCurators();const s=gs$('gsCurator');if(s){s.value=GM_FREE_CUR;GSLS.set('curator',GM_FREE_CUR);s.dispatchEvent(new Event('change'));}
    if(typeof keyTest==='function')keyTest('gemini');};
  m.hidden=false;setTimeout(()=>m.querySelector('#gmFreeKey')?.focus(),50);
}
// 🖼️ 구독으로 그림 한 장 — 중계에 맡기고 번호표로 기다린다
const GM_SUB_PAINT={subgpt:'codex',subgemini:'gemini',subgrok:'grok',submeta:'meta'};
function gmSubPaintOn(eng){const c=GM_SUB.clis[GM_SUB_PAINT[eng]];return !!(GM_SUB.ok&&c?.ok&&c.image);}
async function gmSubPaint(eng,scene,ori,signal,ref){
  const cli=GM_SUB_PAINT[eng],name=GM_SUB_NAMES[cli];
  if(!gmSubPaintOn(eng))await gmSubStatus();
  if(!gmSubPaintOn(eng)){gmSubSetup();throw new Error(GM_SUB.ok?`💻 ${name} 구독이 아직 연결 안 됐다`:'💻 구독 연결이 꺼져 있다 — PC에서 연결 파일을 더블클릭해라');}
  const call=async(p,o)=>{let r;try{r=await fetch(PB_RELAY+p,o);}catch(e){throw new Error('💻 구독 연결이 끊겼다 — 검은 창이 켜져 있는지 봐라');}
    const d=await r.json().catch(()=>({}));if(!d.ok)throw new Error(`${name}: ${d.error||'실패'}`);return d;};
  const {id}=await call('/image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cli,prompt:scene.prompt_natural,ori,...(ref?{ref}:{})})});
  for(;;){
    await new Promise(r=>setTimeout(r,window.GM_SUB_POLL_MS||3000));
    if(signal?.aborted){call('/image/'+id+'/stop',{method:'POST'}).catch(()=>{});throw new Error('멈춤');}
    const d=await call('/image/'+id,{cache:'no-store'});
    if(d.status==='done')return d.image;if(d.status==='failed')throw new Error(`${name}: ${d.error||'그림 실패'}`);
  }
}
// 연결 안내 + AI별 연결 상태
function gmSubSetup(){
  let m=document.getElementById('gmSubModal');const mac=/Mac/i.test(navigator.platform||navigator.userAgent);
  if(!m){m=document.createElement('div');m.id='gmSubModal';m.className='dk-modal';document.body.appendChild(m);
    m.addEventListener('click',e=>{if(e.target===m||e.target.dataset.x)m.hidden=true;});}
  const n=GM_SUB_ORDER.filter(k=>GM_SUB.ok&&GM_SUB.clis[k]?.ok).length;
  const row=k=>{const c=GM_SUB.clis[k]||{};return `<li>${GM_SUB.ok&&c.ok?'✅':'—'} <b>${GM_SUB_NAMES[k]}</b> · ${k==='claude'?'글':'글 + 그림'}${GM_SUB.ok&&c.installed&&!c.ok?' · 로그인 필요':''}${k==='meta'?' · <small>Muse Code 요금제(월 $5부터)가 따로 있어야 한다</small>':''}</li>`;};
  m.innerHTML=`<div class="dk-box gm-sub"><div class="dk-hd"><b>💻 내 AI 구독 연결</b><small>${n?`✅ ${n}개 연결됨`:'❌ 아직 연결 안 됨'}</small><button type="button" class="gs-btn" data-x="1">닫기</button></div>
   ${GM_SUB.ok&&GM_SUB.v<7?'<p><b>⚠️ 옛 연결 창이 켜져 있다.</b> 새 AI나 P-Video 영상이 안 넘어온다. 검은 창을 전부 닫고 연결 파일을 다시 더블클릭해라.</p>':''}
   <ul class="gm-subs">${GM_SUB_ORDER.map(row).join('')}</ul>
   <ol class="gm-steps">
    <li><a class="gs-btn gs-go-big" href="relay/${mac?'picbook-ai-mac.command':'picbook-ai-windows.bat'}" download>⬇ 연결 파일 받기</a></li>
    <li>전에 켜 둔 검은 창이 있으면 닫고, 받은 파일을 <b>더블클릭</b>한다.${mac?' (처음엔 <b>우클릭 → 열기</b>)':' "Windows의 PC 보호" 창이 뜨면 <b>추가 정보 → 실행</b>.'}</li>
    <li>AI마다 연결할지 묻는다. <b>Enter</b> 치고, 브라우저가 열리면 <b>평소 계정으로 로그인</b>. 구독 없는 건 n.</li>
    <li>검은 창은 <b>켜 둔 채로</b> 이 페이지로 돌아온다. 끝.</li>
   </ol>
   <p>다음부터는 그 파일만 더블클릭하면 된다. <button type="button" class="gs-btn" data-a="re">🔄 연결 확인</button></p>
   <p class="gs-mini">브라우저가 "로컬 네트워크 접근"을 물으면 허용. 연결 파일은 형 PC 안에서만 돌고, 이 페이지의 요청만 받는다. 노골적인 글·그림은 구독 AI가 거절할 수 있다.</p></div>`;
  m.querySelector('[data-a=re]').onclick=async()=>{await gmSubRefresh();gmSubSetup();showToast(gmSubAny()?'✅ 구독 연결됨':'❌ 아직 안 보인다 — 검은 창이 켜져 있는지 봐라');};
  m.hidden=false;
}
// 켜질 때 · 창으로 돌아올 때 중계 확인
async function gmSubRefresh(){const was=JSON.stringify(GM_SUB);await gmSubStatus();if(JSON.stringify(GM_SUB)!==was){if(typeof gsCurators==='function')gsCurators();if(typeof gsEngines==='function'&&gs$('gsEngines'))gsEngines();}gmSubOffNote();}
// 구독 AI를 골라 뒀는데 중계가 꺼져 있으면, 다른 AI로 바뀐 걸 말없이 넘기지 않는다
function gmSubOffNote(){const k=/^sub\|(\w+)$/.exec(GSLS.get('curator','')||'')?.[1],sel=gs$('gsCurator');if(!k||k==='setup'||!sel)return;
  if(GM_SUB.clis[k]?.ok){gmSubOffNote.said=0;return;}if(gmSubOffNote.said)return;gmSubOffNote.said=1;
  showToast(`💻 ${GM_SUB_NAMES[k]||k} 구독 연결이 꺼져 있다 — 지금은 ${sel.selectedOptions[0]?.textContent.trim()||'다른 AI'}가 쓴다. 구독으로 쓰려면 PC에서 연결 파일을 켜라`);}
(function(){const go=()=>{gmSubRefresh();window.addEventListener('focus',()=>gmSubRefresh());};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(go,200)):setTimeout(go,200);})();
