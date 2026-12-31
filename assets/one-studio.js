/* ✨ 한 화면 스튜디오 — 적는 칸 하나, 만들 것 넷(그림책·만화·잡지·비디오), 설정 창 하나.
   화면만 새로 짠다. 만드는 일은 예전 엔진(bkGo·gsRun·video-studio)이 그대로 한다. */
const one$=id=>document.getElementById(id);
const ONE_DEF={book:4,comic:2,mag:2},ONE_NAME={book:'그림책',comic:'만화',mag:'잡지',video:'비디오'};
const ONE_PH={book:'어떤 그림책을 만들까? 이야기, 주인공, 분위기를 말하듯 적어라.\n예: 비 오는 밤, 등대지기 할아버지와 길 잃은 고래. 수채화, 6쪽.',
  comic:'어떤 만화를 그릴까? 누가 나와서 무슨 짓을 하는지 적어라.\n예: 야근하던 의사가 자판기와 말싸움을 한다. 흑백, 2쪽.',
  mag:'어떤 화보를 찍을까? 주제, 인물, 옷, 장소를 적어라.\n예: 새벽 수산시장에 나타난 이브닝드레스. 필름 사진 느낌, 3쪽.'};
const ONE_NUM={한:1,두:2,세:3,네:4,다섯:5,여섯:6,일곱:7,여덟:8};
function oneReadPages(t){const m=/(?:(\d{1,2})|(한|두|세|네|다섯|여섯|일곱|여덟))\s*(?:쪽|장면|페이지|장(?![가-힣])|장(?=짜리|으로|만|을|이))/.exec(String(t||''));return m?Math.max(1,Math.min(8,m[1]?+m[1]:ONE_NUM[m[2]])):null;}
// 몇 쪽: 고른 값 > 글에 적힌 값 > 기본
function onePages(){const v=one$('onePages')?.value||'auto',k=pbKind();if(v==='issue'&&k==='mag')return {n:7,issue:true};return {n:+v||oneReadPages(one$('seed2')?.value)||ONE_DEF[k]||2,issue:false};}
function oneStyleText(){return (one$('seed2')?.value||'')+' '+(one$('styleText2')?.value||'');}

function oneInit(){
  const desk=document.querySelector('.gs-desk');if(!desk||document.body.classList.contains('one'))return;document.body.classList.add('one');
  // 머리: 만들 것 넷 + 설정
  const bar=document.querySelector('.gs-bar'),nav=one$('pbModes');bar.querySelector('.gs-logo')?.remove();bar.prepend(nav);one$('deskKeyBtn')?.remove();
  const set=document.createElement('button');set.type='button';set.className='gs-btn';set.id='oneSetBtn';set.textContent='⚙️ 설정';set.onclick=()=>oneSettings('keys');bar.appendChild(set);
  oneBuildSettings(desk);
  // 적는 칸 하나
  const box=document.createElement('section');box.className='vs-one';box.id='oneBox';const row=document.createElement('div');row.className='vs-row';
  const clip=document.createElement('button');clip.type='button';clip.className='gs-btn';clip.id='oneAttach';clip.textContent='📎 그림·문서';clip.title='그림은 인물·화풍으로, 문서는 이야기로 쓴다. 끌어다 놓거나 붙여 넣어도 된다';clip.onclick=()=>one$('gsMatIn').click();
  const pages=document.createElement('select');pages.id='onePages';pages.className='gs-in';pages.onchange=oneLine;
  const line=document.createElement('small');line.className='vs-cost';line.id='oneLine';const go=one$('gsGo');
  row.append(clip,pages,line,go);box.append(one$('seed2'),one$('gsMat'),row,document.querySelector('.gs-desk .gs-prog'));
  one$('deskStash').append(...desk.children);desk.append(box); // 안 쓰는 칸도 버리지 않는다. 엔진이 값을 읽는다
one$('deskFold')?.remove();
  box.ondragover=e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();box.classList.add('over');}};box.ondragleave=e=>{if(!box.contains(e.relatedTarget))box.classList.remove('over');};
  box.ondrop=e=>{box.classList.remove('over');if(e.dataTransfer.files.length&&!e.defaultPrevented){e.preventDefault();gsMatAdd([...e.dataTransfer.files]);}};
  one$('seed2').addEventListener('input',oneLine);
  const base=go.onclick;go.onclick=async()=>{const run=pbMode()==='book'?isRunning:!!GS.run;if(run)return base();if(go._w)return;go._w=1;try{await oneGo(base);}finally{go._w=0;}};
  addEventListener('pbkind',e=>oneKind(e.detail));setInterval(()=>{if(pbMode()!=='video'&&!document.hidden)oneLine();},2500);
}
async function oneGo(base){
  if(!one$('seed2').value.trim()&&!gsMatHas()){showToast('무엇을 만들지 적거나 📎 자료를 올려라');one$('seed2').focus();return;}
  if(!await vaultEnsure('만들려면 키 금고를 열어라'))showToast('🔒 금고 잠김 — 평문 키만 쓴다');
  const p=onePages(),k=pbKind();
  if(dirIsAuto()&&!dirCur()){oneSettings('keys');showToast(gsMatHas()&&GS.mat.imgs.length&&dirPool().length?'👁️ 그림을 볼 줄 아는 글 AI가 없다 — Gemini나 OpenRouter 키를 넣어라':'🔑 글 쓰는 AI 키부터 하나 넣어라');return;}
  if(pntAuto()){const e=pntPick(k,oneStyleText()).eng;pbSetEngs([e]);}
  if(k==='mag'){GS.mode=p.issue?'issue':'spread';GS.n=p.issue?2:p.n;}
  else{const s=one$('pages');if(![...s.options].some(o=>o.value===String(p.n)))s.appendChild(new Option(p.n,p.n));s.value=String(p.n);s.dispatchEvent(new Event('change',{bubbles:true}));}
  base();
}
// 한 줄 요약: 몇 쪽, 누가 감독하고 누가 그리나, 왜
function oneLine(){
  const e=one$('oneLine');if(!e)return;const k=pbKind(),p=onePages(),job=dirJob(),locked=vaultExists()&&!vaultOpen(),out=[p.issue?'한 호 통째':p.n+'쪽'];
  const c=dirIsAuto()?dirCur():gsCurOf(one$('gsCurator').value);
  if(c)out.push(`🎬 감독 ${dirName(c)}${dirIsAuto()?` (${dirWhy(c,job)})`:''}`);else out.push(locked?'🔒 금고를 열면 감독을 뽑는다':'🔑 설정에 키를 넣으면 감독을 뽑는다');
  if(pntAuto()){const x=pntPick(k,oneStyleText());if(!locked)out.push(`🖌️ ${engLabel(x.eng).replace(/\s*\(.*$/,'')} (${x.why})`);oneCost(out,[x.eng],p.n);}
  else{const l=pbEngs();out.push(`🖌️ ${l.map(x=>engLabel(x).replace(/\s*\(.*$/,'')).join(', ')||'그림 AI를 골라라'}`);oneCost(out,l,p.n);}
  const t=out.join(' · ');if(e.textContent!==t)e.textContent=t;
}
function oneCost(out,engs,n){const R=window.VS?.R,m=engs.filter(x=>/^rp/.test(x));if(!R||!m.length||m.length!==engs.length)return;const r=R.estimate(m.flatMap(x=>Array(n).fill({engine:x.slice(2)==='zimage'?'zimage':x.slice(2)})));if(r.hi)out.push(R.money(r));}
// 종류를 바꾸면: 적은 글과 올린 자료가 따라온다
let ONE_AT=null;
function oneKind(k){
  const was=ONE_AT,ta=one$('seed2');ONE_AT=k;const V=window.VS;
  if(was&&was!==k){
    if(k==='video')V?.take?.({text:oneKind.text||'',imgs:GS.mat.imgs,texts:GS.mat.texts});
    else{const t=was==='video'?V?.P?.idea||'':oneKind.text||'';if(t.trim()&&t!==ta.value){ta.value=t;ta.dispatchEvent(new Event('input',{bubbles:true}));}
      if(was==='video')V?.give?.().then(f=>f.length&&!gsMatHas()&&gsMatAdd(f));}
  }
  if(k==='video')return;
  ta.placeholder=ONE_PH[k];const s=one$('onePages'),v=s.value;s.replaceChildren(new Option('쪽수 알아서','auto'),...[1,2,3,4,6,8].map(n=>new Option(n+'쪽',n)),...(k==='mag'?[new Option('한 호 통째','issue')]:[]));s.value=[...s.options].some(o=>o.value===v)?v:'auto';
  document.querySelector('#bkOut .gs-empty-m')?.replaceChildren(ONE_NAME[k]);oneLine();oneGoLabel();
}
function oneGoLabel(){const b=one$('gsGo');if(b&&!(pbMode()==='book'?isRunning:GS.run))b.textContent='✨ 만들기';}
// 떠나기 직전의 글을 기억한다 (모드 전환이 칸을 덮어쓰기 때문)
document.addEventListener('click',e=>{if(e.target.closest?.('#pbModes button')&&pbMode()!=='video')oneKind.text=one$('seed2')?.value||'';},true);

/* ⚙️ 설정 창 하나: 키 · AI · 취향 · 저장 */
const ONE_TABS={keys:'🔑 키',ai:'🤖 AI',taste:'🎨 취향',save:'💾 저장'};
function oneBuildSettings(desk){
  const m=document.createElement('div');m.id='oneSet';m.className='dk-modal';m.hidden=true;
  m.innerHTML='<div class="dk-box one-set"><div class="dk-hd"><b>⚙️ 설정</b><small>안 건드려도 된다. 키만 넣으면 나머지는 알아서 한다</small><button type="button" class="gs-btn" data-x="1">닫기</button></div><div class="gs-seg one-tabs"></div>'+Object.keys(ONE_TABS).map(k=>`<div class="one-pane" data-t="${k}" hidden></div>`).join('')+'</div>';
  document.body.appendChild(m);const pane=k=>m.querySelector(`[data-t="${k}"]`),tabs=m.querySelector('.one-tabs');
  for(const [k,t] of Object.entries(ONE_TABS)){const b=document.createElement('button');b.type='button';b.dataset.k=k;b.textContent=t;b.onclick=()=>oneSettings(k);tabs.appendChild(b);}
  m.onclick=e=>{if(e.target===m||e.target.dataset.x)oneClose();};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!m.hidden&&!document.querySelector('.modal'))oneClose();});
  const card=one$('vaultBar').closest('details');card.open=true;card.classList.add('dk-keys');pane('keys').appendChild(card);
  const h=(t,s)=>{const x=document.createElement('h4');x.textContent=t;if(s){const y=document.createElement('small');y.textContent=' '+s;x.appendChild(y);}return x;};
  // AI
  const ai=pane('ai'),s1=desk.querySelector('.gs-step.s1'),s2=desk.querySelector('.gs-step.s2');[s1,s2].forEach(s=>s.querySelector('.gs-stephd small')?.remove());
  ai.append(h('글과 감독','일감에 맞는 AI를 앉힌다. 하나로 못 박아도 된다'),s1);
  const allp=one$('deskAllProv')?.closest('.gs-field');if(allp)ai.appendChild(allp);
  const pa=document.createElement('label');pa.className='gs-chk';pa.innerHTML='<input type="checkbox" id="onePntAuto"> 알아서 — 그림체·만화는 NovelAI, 실사는 RunPod';const pi=pa.querySelector('input');pi.checked=pntAuto();
  const eng=one$('gsEngines'),sync=()=>eng.classList.toggle('idle',pi.checked);pi.onchange=()=>{localStorage.setItem('pb_auto_eng',pi.checked?'1':'0');if(!pi.checked)gsEngines();sync();oneLine();};
  eng.addEventListener('click',e=>{if(e.target.closest('.gs-chip')&&pi.checked){pi.checked=false;localStorage.setItem('pb_auto_eng','0');sync();}oneLine();});sync();
  s2.insertBefore(pa,eng);ai.append(h('그림'),s2,h('비디오'));const vid=document.createElement('div');vid.id='oneVid';ai.appendChild(vid);
  // 취향
  const ta=pane('taste');[desk.querySelector('.gs-persona'),desk.querySelector('.gs-stylef'),one$('bkHeat')?.closest('.gs-field'),one$('gsHeat')?.closest('.gs-field'),one$('gsComic')?.closest('.gs-field')].forEach(e=>{if(e){e.removeAttribute('data-only');ta.appendChild(e);}});
  {const a=one$('bkHeat')?.closest('.gs-field')?.querySelector('label'),b=one$('gsHeat')?.closest('.gs-field')?.querySelector('label'),c=one$('gsComic')?.closest('.gs-field')?.querySelector('label');if(a)a.textContent='수위 — 그림책·만화';if(b)b.textContent='수위 — 잡지';if(c)c.textContent='만화 — 칸과 말풍선';one$('gsComic')?.querySelector('[data-comic="off"]')?.remove();one$('gsComicOpts')?.classList.add('one-show');}
  const like=one$('gsLikeCnt');if(like)ta.appendChild(like);
  // 저장
  const sv=document.querySelector('input[name="saveTarget"]')?.closest('details');if(sv){sv.open=true;sv.classList.add('dk-keys');pane('save').appendChild(sv);}
  window.deskKeys=deskKeys=()=>oneSettings('keys');
}
function oneSettings(k){
  const m=one$('oneSet');m.hidden=false;m.querySelectorAll('.one-pane').forEach(p=>p.hidden=p.dataset.t!==k);m.querySelectorAll('.one-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.k===k));
  if(k==='ai')window.VS?.settingsBox?.().then(b=>one$('oneVid').replaceChildren(b));
}
function oneClose(){one$('oneSet').hidden=true;gsEngines();gsCurators();oneLine();window.VS?.refresh?.();}

/* 🖼️ 쪽 완성: 그림이 나오면 글을 얹어 한 장으로 바꾼다. 실패하면 원본 그림 그대로 둔다 */
async function onePage(slot,im,url,c){
  if(pbMode()==='mag'||!c?.scene)return;const s=c.scene,pg=s._pg||{};
  try{const out=await pagePng(url,{kind:pbKind(),head:pg.no===1?pg.title:'',body:s.page_ko||s.scene_ko||'',no:pg.no});if(out===url)return;
    im.src=out;const L=LIGHT.find(x=>x.src===url);if(L)L.src=out;
    const b=document.createElement('button');b.className='btn-sm';b.textContent='글 빼기';b.title='글 없는 원본 그림으로 바꿔 본다';b.onclick=()=>{const raw=im.src===url;im.src=raw?out:url;b.textContent=raw?'글 빼기':'글 넣기';};slot.querySelector('.lab>div')?.prepend(b);
  }catch(e){showToast('⚠️ 글을 못 얹었다 — 그림만 남긴다: '+e.message);}
}
const ONE_MAG=new Map();
async function onePageMag(pg,im,u,d,sc,i,ov){
  if(sc.layout)return;
  try{let out=ONE_MAG.get(u);if(!out){const sec=(d.plan.issue?.sections||[]).find(s=>s.img==='@'+sc.slot)||{};out=await pagePng(u,{kind:'mag',kick:sc.kicker||sec.kicker||'',head:sc.headline||sec.headline||sc.scene_ko||'',body:sc.body||sec.body||sec.comment||'',no:i+1});ONE_MAG.set(u,out);}
    if(d.pick[sc.slot]!==u||out===u)return;im.onload=null;im.src=out;ov.style.display='none';if(!LIGHT.some(x=>x.src===out))LIGHT.push({src:out,fname:safeName(`${d.plan.title||'magazine'}_${i+1}`)});
  }catch(e){}
}
// 다 나오면: 전부 저장, 비디오로
{const wrap=()=>{const f=mountScene;window.mountScene=mountScene=function(ctx,plan,scene,si){scene._pg={title:plan.title||'',no:si+1};return f.apply(this,arguments);};
  const g=runAll;window.runAll=runAll=async function(){const r=await g.apply(this,arguments);oneAfter(one$('gallery'),'.img-card>img');return r;};
  const h=gsRun;window.gsRun=gsRun=async function(){const r=await h.apply(this,arguments);oneAfter(one$('gsOut'),'img.main');return r;};
  const b=bkBtn;window.bkBtn=bkBtn=function(){b();oneGoLabel();};const q=gsBusy;window.gsBusy=gsBusy=function(on,l){q(on,l);if(!on)oneGoLabel();};};setTimeout(wrap,130);}
function oneAfter(out,sel){
  if(!out||!out.querySelector(sel)||out.querySelector('.one-after'))return;const w=document.createElement('div');w.className='one-after vs-row';
  const mk=(t,fn)=>{const b=document.createElement('button');b.type='button';b.className='gs-btn vs-hot';b.textContent=t;b.onclick=fn;w.appendChild(b);return b;};
  const all=mk('💾 전부 저장',async()=>{all.disabled=true;const l=[...out.querySelectorAll(sel)];for(const [i,im] of l.entries()){await saveImage(im.src,safeName(`${ONE_NAME[pbKind()]}_${String(i+1).padStart(2,'0')}`));await new Promise(r=>setTimeout(r,250));}all.disabled=false;showToast(`💾 ${l.length}쪽 저장`);});
  mk('🎬 이 이야기를 비디오로',()=>one$('pbModes').querySelector('[data-m=video]').click());out.prepend(w);
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(oneInit,140)):setTimeout(oneInit,140);
