/* 💻 내 구독으로 자동 발송 — 형 PC의 중계 프로그램(relay/pb-relay.mjs)을 거쳐
   ChatGPT(Codex CLI) · Claude(Claude Code) · Grok(Grok Build) · Gemini(Gemini CLI)에 지시문을 보내고 답(JSON)을 받아 바로 그린다.
   복사·붙여넣기 없음. API 키·요금 없음 — 각 구독의 사용 한도만 쓴다. */
const PB_RELAY='http://127.0.0.1:8787';
window.GM_SUB=window.GM_SUB||{ok:false,clis:{}};
const GM_SUB_ORDER=['codex','claude','grok','gemini'];
const GM_SUB_NAMES={codex:'ChatGPT',claude:'Claude',grok:'Grok',gemini:'Gemini'};
function gmSubCur(cli){const c=GM_SUB.clis[cli]||{};return {pid:'sub',cli,prov:{name:'💻 내 구독',vision:!!c.vision},model:{name:(GM_SUB_NAMES[cli]||cli)+' (구독)',vision:!!c.vision}};}
async function gmSubStatus(){
  try{const ac=new AbortController();const t=setTimeout(()=>ac.abort(),1500);
    const r=await fetch(PB_RELAY+'/status',{signal:ac.signal,cache:'no-store'});clearTimeout(t);const d=await r.json();
    window.GM_SUB={ok:!!d.ok,clis:d.clis||{}};}catch(e){window.GM_SUB={ok:false,clis:{}};}
  return GM_SUB;
}
function gmSubAny(){return GM_SUB.ok&&GM_SUB_ORDER.some(k=>GM_SUB.clis[k]?.ok);}
function gmSubFirst(){return GM_SUB_ORDER.find(k=>GM_SUB.clis[k]?.ok)||null;}
// 텍스트 AI 목록에 붙일 옵션
function gmSubOptions(){
  const g=document.createElement('optgroup');g.label='💻 내 구독 — 자동 (API 0원)';
  if(gmSubAny())GM_SUB_ORDER.filter(k=>GM_SUB.clis[k]?.ok).forEach(k=>g.appendChild(new Option(`💻 ${GM_SUB_NAMES[k]} — 내 구독으로`,'sub|'+k)));
  else g.appendChild(new Option('💻 내 구독 (ChatGPT·Claude·Grok) — 처음 한 번 설치','sub|setup'));
  return g;
}
// 지시문 → 중계 → 구독 AI → JSON
async function gmSubCurator(cli,seed,box,signal){
  if(!gmSubAny())await gmSubStatus();
  if(!GM_SUB.ok){gmSubSetup();throw new Error('💻 구독 중계가 꺼져 있다 — PC에서 picbook-relay 를 더블클릭해 켜라');}
  if(!GM_SUB.clis[cli]?.ok)throw new Error(`💻 ${GM_SUB_NAMES[cli]||cli} 명령줄 도구가 이 PC에 없다 — 설치 안내를 봐라`);
  const MAG=pbMode()==='mag';
  const sys=MAG?buildMagPrompt():((typeof pbRefLaw==='function'?pbRefLaw(seed):'')+buildCuratorPrompt());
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
    return p;
  }catch(e){if(signal?.aborted)throw new Error('멈춤');if(e.name==='TypeError')throw new Error('💻 구독 중계와 연결이 끊겼다 — 중계 창이 켜져 있는지 봐라');throw e;}
  finally{w.remove();}
}
// API 잔액 부족 때: 구독이 있으면 구독으로
async function gmSubFallback(seed,box,signal,why){
  if(!gmSubAny())await gmSubStatus();const k=gmSubFirst();
  if(!k)throw new Error(why+' — API 잔액·한도 부족. 💻 내 구독 중계를 켜 두면 자동으로 넘어간다');
  showToast(`💸 API 잔액·한도 부족 — 💻 ${GM_SUB_NAMES[k]}(내 구독)으로 넘긴다`);return gmSubCurator(k,seed,box,signal);
}
// 처음 한 번 설치 안내
function gmSubSetup(){
  let m=document.getElementById('gmSubModal');const mac=/Mac/i.test(navigator.platform||navigator.userAgent);
  if(!m){m=document.createElement('div');m.id='gmSubModal';m.className='dk-modal';document.body.appendChild(m);
    m.addEventListener('click',e=>{if(e.target===m||e.target.dataset.x)m.hidden=true;});}
  const cmd=(t)=>`<code>${t}</code><button type="button" class="gs-btn gs-cp" data-c="${t.replace(/"/g,'&quot;')}">복사</button>`;
  const tools=mac?[
    ['ChatGPT','npm i -g @openai/codex','codex'],['Claude','curl -fsSL https://claude.ai/install.sh | bash','claude'],['Grok','curl -fsSL https://x.ai/cli/unified/install.sh | bash','grok']]:[
    ['ChatGPT','npm i -g @openai/codex','codex'],['Claude','irm https://claude.ai/install.ps1 | iex','claude'],['Grok','irm https://x.ai/cli/unified/install.ps1 | iex','grok']];
  const st=GM_SUB.ok?GM_SUB_ORDER.map(k=>`${GM_SUB.clis[k]?.ok?'✅':'—'} ${GM_SUB_NAMES[k]}`).join(' · '):'❌ 중계 꺼짐';
  m.innerHTML=`<div class="dk-box gm-sub"><div class="dk-hd"><b>💻 내 구독으로 자동 발송</b><small>지금: ${st}</small><button type="button" class="gs-btn" data-x="1">닫기</button></div>
   <p>형이 지시를 쓰고 <b>그린다</b>를 누르면, 형 PC의 작은 중계 프로그램이 ChatGPT·Claude·Grok <b>구독</b>에 보내고 답을 받아 바로 그린다. 처음 한 번만 아래를 하면 된다.</p>
   <ol>
    <li><b>Node.js</b>가 없으면 <a href="https://nodejs.org/" target="_blank" rel="noopener">nodejs.org</a>에서 LTS 설치.</li>
    <li>쓰고 싶은 구독 도구를 깔고, 한 번 실행해서 <b>구독 계정으로 로그인</b>한다 (${mac?'터미널':'PowerShell'}에 붙여넣기):
     <div class="gm-cmds">${tools.map(([n,i,r])=>`<div><b>${n}</b> ${cmd(i)} → ${cmd(r)} <small>로그인 후 창 닫기</small></div>`).join('')}</div></li>
    <li><a class="gs-btn" href="relay/${mac?'picbook-relay-mac.command':'picbook-relay-windows.bat'}" download>⬇ 중계 프로그램 받기</a> → 더블클릭해서 켜 두기. 검은 창이 떠 있는 동안 작동한다.</li>
    <li>여기서 <button type="button" class="gs-btn" data-a="re">🔄 다시 확인</button> → 텍스트 AI 목록에 <b>💻 ChatGPT — 내 구독으로</b> 같은 줄이 생긴다. 브라우저가 "로컬 네트워크 접근"을 물으면 <b>허용</b>.</li>
   </ol>
   <p class="gs-mini">중계는 형 PC(127.0.0.1)에서만 듣고, 이 그림책 페이지에서 온 요청만 받는다. 키를 쓰지 않고 각 구독의 사용 한도만 쓴다. Meta AI는 공식 명령줄 도구가 없어 못 붙인다. 구독 AI는 아주 노골적인 글은 거절할 수 있다.</p></div>`;
  m.querySelectorAll('.gs-cp').forEach(b=>b.onclick=()=>{navigator.clipboard.writeText(b.dataset.c).then(()=>showToast('📋 복사 — 붙여넣고 엔터'));});
  m.querySelector('[data-a=re]').onclick=async()=>{await gmSubStatus();if(typeof gsCurators==='function')gsCurators();gmSubSetup();showToast(gmSubAny()?'✅ 구독 연결됨':'❌ 아직 안 보인다 — 중계 창이 켜져 있는지 봐라');};
  m.hidden=false;
}
// 켜질 때 · 창으로 돌아올 때 중계 확인
async function gmSubRefresh(){const was=JSON.stringify(GM_SUB);await gmSubStatus();if(JSON.stringify(GM_SUB)!==was&&typeof gsCurators==='function')gsCurators();}
(function(){const go=()=>{gmSubRefresh();window.addEventListener('focus',()=>gmSubRefresh());};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(go,200)):setTimeout(go,200);})();
