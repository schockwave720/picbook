/* ✨ 한 화면 스튜디오 — 적는 칸 하나, 만들 것 넷(그림책·만화·잡지·비디오), 설정 창 하나.
   화면만 새로 짠다. 만드는 일은 예전 엔진(bkGo·gsRun·video-studio)이 그대로 한다. */
const one$=id=>document.getElementById(id);
const ONE_DEF={book:4,comic:4,mag:4},ONE_NAME={book:'그림책',comic:'만화',mag:'잡지',video:'비디오'};
const ONE_PH={book:'어떤 그림책을 만들까? 이야기, 주인공, 분위기를 말하듯 적어라.\n예: 비 오는 밤, 등대지기 할아버지와 길 잃은 고래. 수채화, 6쪽.',
  comic:'어떤 만화를 그릴까? 누가 나와서 무슨 짓을 하는지 적어라.\n예: 야근하던 의사가 자판기와 말싸움을 한다. 흑백, 2쪽.',
  mag:'어떤 화보를 찍을까? 주제, 인물, 옷, 장소를 적어라.\n예: 새벽 수산시장에 나타난 이브닝드레스. 필름 사진 느낌, 3쪽.'};
const ONE_NUM={한:1,두:2,세:3,네:4,다섯:5,여섯:6,일곱:7,여덟:8};
function oneReadPages(t){const g=/그림\s*(?:을|은|만)?\s*(?<!\d)(\d{1,3})\s*개/.exec(String(t||''));if(g&&+g[1])return Math.min(BT_MAX,+g[1]);
  const m=/(?:(?<!\d)(\d{1,3})|(한|두|세|네|다섯|여섯|일곱|여덟))\s*(?:쪽|장면|페이지|장(?![가-힣])|장(?=짜리|으로|만|을|이|의|씩))/.exec(String(t||''));if(m&&+m[1]>BT_MAX&&/쪽|페이지/.test(m[0]))return null; // '300쪽짜리 책'은 그림 수가 아니다
  return m?Math.max(1,Math.min(BT_MAX,m[1]?+m[1]:ONE_NUM[m[2]])):null;}
const oneUnit=k=>k==='comic'?'쪽':'장';
// 몇 쪽: 고른 값 > 글에 적힌 값 > 기본
function onePages(){const v=one$('onePages')?.value||'auto',k=pbKind();if(v==='issue'&&k==='mag')return {n:7,issue:true};const own=v==='own'?Math.round(+one$('onePagesN')?.value)||0:+v||0,read=own||v==='own'?0:oneReadPages(one$('seed2')?.value)||0;return {n:Math.max(1,Math.min(BT_MAX,own||read||ONE_DEF[k]||2)),issue:false,read:read>0};}
function oneScenes(){const n=onePages().n;return comicPanels()?Math.round(n*2.2):n;} // 만화 칸 수는 감독이 정한다. 값과 일감은 쪽당 두 칸 남짓으로 어림한다
function oneStyleText(){const l=one$('oneLook')?.value;return l==='photo'?'실사':l==='drawn'?'그림체':(one$('seed2')?.value||'')+' '+(one$('styleText2')?.value||'');}
function oneLookLine(){const l=one$('oneLook')?.value;return l==='photo'?'\nTHE OWNER CHOSE: a real photograph of real-looking adults, never an illustration.':l==='drawn'?'\nTHE OWNER CHOSE: a drawn illustration, never a photograph.':'';}
function oneOri(){const t=one$('seed2')?.value||'';return /정사각|1:1/.test(t)?'square':/세로(?!등)|9:16/.test(t)?'portrait':/가로(?!등|수|막|질러)|16:9/.test(t)?'landscape':'auto';}

function oneInit(){
  const desk=document.querySelector('.gs-desk');if(!desk||document.body.classList.contains('one'))return;document.body.classList.add('one');
  // 머리: 만들 것 넷 + 설정
  const bar=document.querySelector('.gs-bar'),nav=one$('pbModes');bar.querySelector('.gs-logo')?.remove();bar.prepend(nav);one$('deskKeyBtn')?.remove();
  const set=document.createElement('button');set.type='button';set.className='gs-btn';set.id='oneSetBtn';set.textContent='⚙️ 설정';set.onclick=()=>oneSettings('keys');
  const neu=document.createElement('button');neu.type='button';neu.className='gs-btn vs-hot';neu.id='oneNew';neu.textContent='🆕 새 작품';neu.title='입력창을 비우고 처음부터 — 그림책·만화·잡지·비디오 어디서나';neu.onclick=oneNew;nav.after(neu);bar.appendChild(set);
  oneBuildSettings(desk);
  // 적는 칸 하나
  const box=document.createElement('section');box.className='vs-one';box.id='oneBox';const row=document.createElement('div');row.className='vs-row';
  const clip=document.createElement('button');clip.type='button';clip.className='gs-btn';clip.id='oneAttach';clip.textContent='📎 그림·문서';clip.title='그림은 인물·화풍으로, 문서는 이야기로 쓴다. 끌어다 놓거나 붙여 넣어도 된다';clip.onclick=()=>one$('gsMatIn').click();
  const pages=document.createElement('select');pages.id='onePages';pages.className='gs-in';pages.onchange=()=>{oneLine();if(pages.value==='own'){num.focus();num.select();}};
  const num=document.createElement('input');num.type='number';num.id='onePagesN';num.className='gs-in';num.min=1;num.max=BT_MAX;num.value=10;num.title='1부터 100까지';num.hidden=true;num.oninput=oneLine;
  const vary=document.createElement('select');vary.id='oneVary';vary.className='gs-in';vary.title='그림끼리 얼마나 다르게 할까';for(const k in BT_VARY)vary.append(new Option(BT_VARY[k],k));vary.onchange=oneLine;
  const look=document.createElement('select');look.id='oneLook';look.className='gs-in';look.append(new Option('그림체 알아서','auto'),new Option('그림','drawn'),new Option('실사','photo'));look.onchange=oneLine;
  const line=document.createElement('small');line.className='vs-cost';line.id='oneLine';const go=one$('gsGo');
  row.append(clip,pages,num,vary,look,line,go);box.append(one$('seed2'),one$('gsMat'),row,document.querySelector('.gs-desk .gs-prog'));
  one$('deskStash').append(...desk.children);desk.append(box); // 안 쓰는 칸도 버리지 않는다. 엔진이 값을 읽는다
one$('deskFold')?.remove();
  box.ondragover=e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();box.classList.add('over');}};box.ondragleave=e=>{if(!box.contains(e.relatedTarget))box.classList.remove('over');};
  box.ondrop=e=>{box.classList.remove('over');if(e.dataTransfer.files.length&&!e.defaultPrevented){e.preventDefault();gsMatAdd([...e.dataTransfer.files]);}};
  one$('seed2').addEventListener('input',oneLine);
  const base=go.onclick;go.onclick=async()=>{const run=pbMode()==='book'?isRunning:!!GS.run;if(run)return base();if(go._w)return;go._w=1;try{await oneGo(base);}finally{go._w=0;}};
  addEventListener('pbkind',e=>oneKind(e.detail));setInterval(()=>{if(pbMode()!=='video'&&!document.hidden)oneLine();},2500);
}
// 🆕 새 작품: 적는 칸과 올린 자료를 비운다. 나온 그림은 다음 것을 만들 때까지 남는다
function oneNew(){
  if(pbMode()==='video'){window.VS?.newProj?.();return;}
  if(pbMode()==='book'?isRunning:GS.run){showToast('⏳ 만드는 중이다 — 끝나거나 멈춘 뒤에 눌러라');return;}
  const ta=one$('seed2'),out=one$(pbMode()==='book'?'gallery':'gsOut');GS.mat.imgs.length=0;GS.mat.texts.length=0;gsMatRender();ta.value=one$('seed').value='';oneKind.text='';if('seed' in PB_SAVED)PB_SAVED.seed='';if('mag' in ta.dataset)ta.dataset.mag='';ta.dispatchEvent(new Event('input',{bubbles:true}));
  one$('onePages').value=one$('oneVary').value='auto';one$('oneLook').value='auto';oneLine();ta.focus();showToast(out?.querySelector('img')?'🆕 새 종이다 — 밑의 그림은 다음 것을 만들 때까지 남는다':'🆕 새 종이다');
}
async function oneGo(base){
  if(!one$('seed2').value.trim()&&!gsMatHas()){showToast('무엇을 만들지 적거나 📎 자료를 올려라');one$('seed2').focus();return;}
  if(!await vaultEnsure('만들려면 키 금고를 열어라'))showToast('🔒 금고 잠김 — 평문 키만 쓴다');
  const p=onePages(),k=pbKind();
  if(p.read&&p.n>12&&oneGo.ok!==p.n){oneGo.ok=p.n;showToast(`🔢 글에서 ${p.n}${oneUnit(k)}을 읽었다 — 맞으면 한 번 더 눌러라`);return;}oneGo.ok=0;
  if(dirIsAuto()&&!dirCur()){oneSettings('keys');showToast(gsMatHas()&&GS.mat.imgs.length&&dirPool().length?'👁️ 그림을 볼 줄 아는 글 AI가 없다 — Gemini나 OpenRouter 키를 넣어라':'🔑 글 쓰는 AI 키부터 하나 넣어라');return;}
  if(pntAuto()){const e=pntPick(k,oneStyleText()).eng;pbSetEngs([e]);}
  if(document.querySelector('#engineRoom input[name="imgEng"][value="sana"]')?.checked&&!sanaEp()){oneSettings('keys');showToast('🟢 '+SANA_NEED);return;} // 글 AI 값도 쓰기 전에 막는다
  if(k==='mag'){GS.mode=p.issue?'issue':'spread';GS.n=p.issue?2:p.n;}
  else{const s=one$('pages'),n=p.n;if(![...s.options].some(o=>o.value===String(n)))s.appendChild(new Option(n,n));s.value=String(n);s.dispatchEvent(new Event('change',{bubbles:true}));one$('orientation').value=oneOri();}
  base();
}
// 한 줄 요약: 몇 쪽, 누가 감독하고 누가 그리나, 왜
function oneLine(){
  const e=one$('oneLine');if(!e)return;const k=pbKind(),p=onePages(),n=oneScenes(),job=dirJob(),locked=vaultExists()&&!vaultOpen(),many=k!=='comic'&&!p.issue&&p.n>1,out=[p.issue?'한 호 통째':p.n+oneUnit(k)+(many&&p.n>BT_SIZE?` · ${BT_VARY[btVary(p.n)]} · ${BT_SIZE}장씩 나눠 짠다`:'')+(k==='comic'&&p.n>BT_COMIC?` · ${BT_COMIC}쪽씩 나눠 짠다`:'')+(comicPanels()?' · 칸은 감독이 짠다':'')];
  one$('onePagesN').hidden=one$('onePages').value!=='own';one$('oneVary').hidden=!many;
  {const a=one$('onePages').options[0],b=one$('oneLook').options[0],x=`알아서 · ${oneReadPages(one$('seed2').value)||ONE_DEF[k]}${oneUnit(k)}`,t=(one$('seed2').value||'')+' '+(one$('styleText2')?.value||''),y='알아서 · '+(PNT_PHOTO.test(t)&&!PNT_DRAWN.test(t)?'실사':'그림');if(a&&a.text!==x)a.text=x;if(b.text!==y)b.text=y;}
  const c=dirIsAuto()?dirCur():gsCurOf(one$('gsCurator').value);
  if(c)out.push(`🎬 감독 ${dirName(c)}${dirIsAuto()?` (${dirWhy(c,job)})`:''}`);else out.push(locked?'🔒 금고를 열면 감독을 뽑는다':'🔑 설정에 키를 넣으면 감독을 뽑는다');
  if(pntAuto()){const x=pntPick(k,oneStyleText());if(!locked)out.push(`🖌️ ${engLabel(x.eng).replace(/\s*\(.*$/,'')} (${x.why})`);oneCost(out,[x.eng],n);if(x.eng==='nai'&&n>BT_SIZE&&GS.mat.imgs.length)out.push('⚠️ 참고 그림을 쓰면 NovelAI가 장마다 Anlas를 뗀다');}
  else{const l=pbEngs();out.push(`🖌️ ${l.map(x=>engLabel(x).replace(/\s*\(.*$/,'')).join(', ')||'그림 AI를 골라라'}`);oneCost(out,l,n);}
  const t=out.join(' · ');if(e.textContent!==t)e.textContent=t;
}
function oneCost(out,engs,n){const R=window.VS?.R,m=engs.filter(x=>/^rp|^sana$/.test(x));if(!R||!m.length||m.length!==engs.length)return;const r=R.estimate(m.flatMap(x=>Array(n).fill({engine:x==='sana'?x:x.slice(2)})));if(r.hi)out.push(R.money(r));}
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
  ta.placeholder=ONE_PH[k];const s=one$('onePages'),v=s.value;s.replaceChildren(new Option('알아서','auto'),...[1,2,3,4,6,8,12,20,40,60,100].map(n=>new Option(n+oneUnit(k),n)),new Option('직접 적기…','own'),...(k==='mag'?[new Option('한 호 통째','issue')]:[]));s.value=[...s.options].some(o=>o.value===v)?v:'auto';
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
  const ta=pane('taste');[desk.querySelector('.gs-persona'),desk.querySelector('.gs-stylef'),one$('gsComic')?.closest('.gs-field')].forEach(e=>{if(e){e.removeAttribute('data-only');ta.appendChild(e);}});
  {const c=one$('gsComic')?.closest('.gs-field')?.querySelector('label');if(c)c.textContent='만화 — 칸과 말풍선';one$('gsComic')?.querySelector('[data-comic="off"]')?.remove();one$('gsComicOpts')?.classList.add('one-show');
    const w=document.createElement('select');w.className='gs-in';w.id='oneComicWay';w.append(new Option('칸마다 그리고 한글 말풍선은 앱이 단다','panel'),new Option('NovelAI가 한 쪽을 통째로 (일본어 말풍선)','page'));w.value=localStorage.getItem('pb_comic_way')==='page'?'page':'panel';
    const s=()=>one$('gsComicOpts')?.classList.toggle('one-off',w.value!=='page');w.onchange=()=>{localStorage.setItem('pb_comic_way',w.value);s();oneLine();};one$('gsComic')?.before(w);s();}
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

/* ✏️ 고치기: 글은 0원(그림을 다시 안 그린다), 그림은 고칠 말을 적으면 지시문을 새로 써서 그 장만 다시 그린다 */
function oneEdit({title,pic,err,fields,text,draw,undo}){
  document.getElementById('oneEd')?.remove();const m=el('div','dk-modal');m.id='oneEd';const b=el('div','dk-box one-ed'),hd=el('div','dk-hd'),x=el('button','gs-btn','닫기');hd.append(el('b','',`✏️ ${title}`),x);b.appendChild(hd);m.appendChild(b);
  const close=()=>{m.remove();document.removeEventListener('keydown',esc,true);},esc=e=>{if(e.key==='Escape'){e.stopPropagation();close();}};x.onclick=close;m.onclick=e=>{if(e.target===m)close();};document.addEventListener('keydown',esc,true);
  if(pic){const i=document.createElement('img');i.src=pic;i.alt='글 없는 원본 그림';b.appendChild(i);}if(err)b.appendChild(el('div','err-box','❌ '+err));
  const ins=fields.map(([k,l,v,r])=>{const f=el('label','one-f',l),t=document.createElement(Array.isArray(r)?'select':'textarea');t.className='gs-in';if(Array.isArray(r))r.forEach(([a,b])=>t.append(new Option(b,a)));else t.rows=r;t.value=v;t._v=t.value;t.dataset.k=k;f.appendChild(t);b.appendChild(f);return t;});
  const r1=el('div','vs-row'),ok=el('button','gs-btn vs-hot','그림은 두고 바꾸기 · 0원');ok.id='oneEdText';ok.onclick=()=>{text(Object.fromEntries(ins.map(t=>[t.dataset.k,t.value])));close();};r1.appendChild(ok);if(undo){const u=el('button','gs-btn','↩️ 전 그림으로');u.onclick=()=>{undo();close();};r1.appendChild(u);}
  const n=document.createElement('textarea');n.className='gs-in';n.rows=2;n.id='oneEdNote';n.placeholder='그림에서 고칠 점 — 예: 더 가까이, 오른손에 우산. 비우면 같은 지시로 새로 뽑는다';
  const go=el('button','gs-btn vs-hot','🔄 이 그림만 다시');go.id='oneEdDraw';go.onclick=async()=>{const v=Object.fromEntries(ins.map(t=>[t.dataset.k,t.value]));if(ins.some(t=>t.value!==t._v))text(v);close();try{if(n.value.trim())showToast('✍️ 지시문을 고쳐 쓰는 중');await draw(n.value.trim());}catch(e){showToast('❌ '+e.message);}};
  const r2=el('div','vs-row');r2.appendChild(go);b.append(r1,n,r2);document.body.appendChild(m);(ins[0]||n).focus();}
async function oneRewrite(scene,note){
  if(!note)return scene;if(!window.VS?.ask)throw new Error('아직 켜는 중이다 — 잠깐 뒤에 다시');
  const raw=await VS.ask('You edit one image prompt. Change exactly what the owner asks, at full strength so the difference is obvious at a glance, and keep everything else word for word: people, clothes, place, light, style. If the owner names an action, describe it happening, as body mechanics, first in prompt_natural. Everyone is a fictional adult; if the request sexualizes anyone who could read as a minor or a real named person, answer {"no":"이유"} instead. The text for the page is added later by the app, so no letters in the picture. Return JSON only: {"prompt_natural":"","prompt_tags":"","negative":"","characters":[]} with "characters" in the same shape as given.',
    'CURRENT:\n'+JSON.stringify({prompt_natural:scene.prompt_natural,prompt_tags:scene.prompt_tags,negative:scene.negative||'',characters:scene.characters||[]})+'\n\nOWNER WANTS:\n'+note,new AbortController().signal);
  const a=raw.indexOf('{'),z=raw.lastIndexOf('}');let j;try{j=JSON.parse(repairJSON(raw.slice(a,z+1)));}catch(e){throw new Error('글 AI가 형식을 깼다 — 다시 눌러라');}
  if(j.no)throw new Error(j.no);if(!j.prompt_natural&&!j.prompt_tags)throw new Error('글 AI가 지시문을 안 줬다 — 다시 눌러라');
  const o={...scene};for(const k of ['prompt_natural','prompt_tags','negative'])if(typeof j[k]==='string'&&(j[k]||k==='negative'))o[k]=j[k];if(Array.isArray(j.characters)&&j.characters.length===(scene.characters||[]).length)o.characters=j.characters;return o;}

/* 🖼️ 쪽 완성: 그림이 나오면 글을 얹어 한 장으로 바꾼다. 실패하면 원본 그림 그대로 둔다 */
async function onePage(slot,im,url,c){
  if(pbMode()==='mag'||!c?.scene)return;const s=c.scene,pg=s._pg||{};
  const kind=pbKind(),make=()=>pagePng(url,{kind,head:pg.no===1?pg.title:'',body:s.page_ko??s.scene_ko??'',no:pg.no}),put=u=>{const L=LIGHT.find(x=>x.src===im.src);im.src=u;if(L)L.src=u;};
  const ed=el('button','btn-sm','✏️');ed.title='글을 고치거나 이 그림만 다시 그린다';slot.querySelector('.lab>div')?.prepend(ed);
  ed.onclick=()=>oneEdit({title:`${pg.no||1}쪽`,pic:url,fields:[...(pg.no===1?[['head','제목',pg.title||'',1]]:[]),['body','글',s.page_ko??s.scene_ko??'',3]],
    text:v=>{if('head' in v)pg.title=v.head;s.page_ko=v.body;make().then(u=>{out=u;put(u);}).catch(e=>showToast('⚠️ '+e.message));},
    draw:async note=>{const sc=await oneRewrite(s,note),ns=el('div','img-loading'),n=(c.regen||0)+1;ns.appendChild(el('div','spinner'));slot.after(ns);
      try{mountImage(ns,await genImage(c.eng,sc,c.ori,null),{...c,scene:sc,fname:c.fname.replace(/_r\d+$/,'')+'_r'+n,label:c.label+' ✏️',regen:n});}catch(e){ns.className='img-err';ns.textContent='❌ '+c.label+': '+e.message;}}});
  let out;
  try{out=await make();if(out===url)return;put(out);
    const b=document.createElement('button');b.className='btn-sm';b.textContent='글 빼기';b.title='글 없는 원본 그림으로 바꿔 본다';b.onclick=()=>{const raw=im.src===url;put(raw?out:url);b.textContent=raw?'글 빼기':'글 넣기';};slot.querySelector('.lab>div')?.prepend(b);
  }catch(e){showToast('⚠️ 글을 못 얹었다 — 그림만 남긴다: '+e.message);}
}
const ONE_MAG=new Map();
async function onePageMag(pg,im,u,d,sc,i,ov){
  if(sc.layout)return;const sec=(d.plan.issue?.sections||[]).find(s=>s.img==='@'+sc.slot)||{},T=()=>sc._txt||{kick:sc.kicker||sec.kicker||'',head:sc.headline||sec.headline||sc.scene_ko||'',body:sc.body||sec.body||sec.comment||''};
  const tl=pg.pic.querySelector('.tools');if(tl&&!tl.querySelector('.one-edb')){const b=el('button','one-edb','✏️');b.type='button';b.title='글을 고치거나 이 그림만 다시 그린다';tl.prepend(b);
    b.onclick=()=>{const c=d.pick[sc.slot],t=T();oneEdit({title:`${i+1}쪽`,pic:c,fields:[['kick','작은 제목',t.kick,1],['head','큰 제목',t.head,1],['body','글',t.body,4]],
      text:v=>{sc._txt=v;const o=ONE_MAG.get(c);ONE_MAG.clear();const L=LIGHT.findIndex(x=>x.src===o);if(o&&L>=0)LIGHT.splice(L,1);pg.show(c);},
      draw:async note=>{Object.assign(sc,await oneRewrite(sc,note));const e=pg.engOf[c];await gsShoot(d,sc,e&&e!=='upload'?e:pbEngs()[0],pg,null,true);}});};}
  try{let out=ONE_MAG.get(u);if(!out){const t=T();out=await pagePng(u,{kind:'mag',...t,no:i+1});ONE_MAG.set(u,out);}
    if(d.pick[sc.slot]!==u||out===u)return;im.onload=null;im.src=out;ov.style.display='none';if(!LIGHT.some(x=>x.src===out))LIGHT.push({src:out,fname:safeName(`${d.plan.title||'magazine'}_${i+1}`)});
  }catch(e){}
}
// 다 나오면: 전부 저장, 비디오로
{const wrap=()=>{const f=mountScene;window.mountScene=mountScene=function(ctx,plan,scene,si,ori,prov,who){scene._reg=plan.register;if(comicPanels())return comicScene(ctx,plan,scene,si,who);scene._pg={title:plan.title||'',no:si+1};return f.apply(this,arguments);};
  const g=runAll;window.runAll=runAll=async function(){const r=await g.apply(this,arguments);oneAfter(one$('gallery'),'.img-card>img');return r;};
  const h=gsRun;window.gsRun=gsRun=async function(){const r=await h.apply(this,arguments);oneAfter(one$('gsOut'),'img.main');return r;};
  const b=bkBtn;window.bkBtn=bkBtn=function(){b();oneGoLabel();};const q=gsBusy;window.gsBusy=gsBusy=function(on,l){q(on,l);if(!on)oneGoLabel();};};setTimeout(wrap,130);}
// 많으면 한 장씩 내려받지 않고 zip 하나로
async function oneZip(l){const z=new JSZip(),k=ONE_NAME[pbKind()];for(const [i,im] of l.entries()){const b=await srcToBlob(im.src);z.file(`${k}_${String(i+1).padStart(3,'0')}.${b.type.includes('webp')?'webp':b.type.includes('jpeg')?'jpg':'png'}`,b);}
  const u=URL.createObjectURL(await z.generateAsync({type:'blob',compression:'STORE'})),a=document.createElement('a');a.href=u;a.download=`${k}_${l.length}장.zip`;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);showToast(`💾 ${l.length}장을 zip 하나로 저장`);}
function oneAfter(out,sel){
  if(!out||!out.querySelector(sel)||out.querySelector('.one-after'))return;const w=document.createElement('div');w.className='one-after vs-row';
  const mk=(t,fn)=>{const b=document.createElement('button');b.type='button';b.className='gs-btn vs-hot';b.textContent=t;b.onclick=fn;w.appendChild(b);return b;};
  const all=mk('💾 전부 저장',async()=>{all.disabled=true;const l=[...out.querySelectorAll(sel)];
    if(l.length>12&&saveTarget()==='download'&&typeof JSZip==='function')try{await oneZip(l);return;}catch(e){showToast('⚠️ 묶음 파일 실패 — 한 장씩 저장한다');}finally{all.disabled=false;}for(const [i,im] of l.entries()){await saveImage(im.src,safeName(`${ONE_NAME[pbKind()]}_${String(i+1).padStart(2,'0')}`));await new Promise(r=>setTimeout(r,250));}all.disabled=false;showToast(`💾 ${l.length}장 저장`);});
  out.classList.remove('one-grid');if(out.querySelectorAll(sel).length>BT_SIZE){const g=mk('🔲 한눈에 보기',()=>{g.textContent=out.classList.toggle('one-grid')?'🖼️ 크게 보기':'🔲 한눈에 보기';});g.id='oneGrid';}
  mk('🎬 이 이야기를 비디오로',()=>one$('pbModes').querySelector('[data-m=video]').click());out.prepend(w);
}
// 🔄 브라우저가 옛 화면을 붙들고 있으면: 막 열었을 때는 스스로 새로 고치고, 쓰던 중이면 단추만 띄운다
const ONE_VER=/v=(\w+)/.exec(document.currentScript?.src||'')?.[1];
async function oneFresh(first){
  if(!ONE_VER||!/^http/.test(location.protocol))return;let v;try{v=/one-studio\.js\?v=(\w+)/.exec(await (await fetch(location.pathname,{cache:'no-store'})).text())?.[1];}catch(e){return;}
  if(!v||v===ONE_VER)return;
  if(first&&sessionStorage.getItem('pb_fresh')!==v){sessionStorage.setItem('pb_fresh',v);location.reload();return;}
  if(one$('oneUp'))return;const b=el('button','gs-btn','🔄 새 버전');b.id='oneUp';b.type='button';b.title='새 버전이 나왔다. 누르면 새로 고친다. 저장 안 한 그림은 사라진다';b.onclick=()=>location.reload();one$('oneSetBtn')?.before(b);
}
if(!/nofresh/.test(location.search)){oneFresh(true);document.addEventListener('visibilitychange',()=>{if(!document.hidden)oneFresh(false);});}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(oneInit,140)):setTimeout(oneInit,140);
