/* 🎲 와일드카드 — 한 줄에 하나씩 적힌 목록 파일에서 앱이 항목을 뽑는다.
   예전에는 목록 파일도 소설처럼 통째로 글 AI에 넘겨서, AI가 무엇을 골랐는지 아무도 몰랐다.
   이제는 앱이 뽑아서 먼저 보여 주고, 보여 준 원문 그대로만 지시문에 넣고, 넣은 것을 결과 밑에 적는다.
   '넣었다'까지만 안다. 그림 AI가 실제로 그렸는지는 확인하지 않으므로 그렇게 말하지 않는다. */
const WC_MAX_ITEM=2000,WC_LIST=200;
const WC_RUNS={};  // 만드는 동안 고정한 뽑기 {set, files}, 그림책·만화와 잡지 따로. 도중에 화면에서 바꿔도 지금 판은 안 흔들린다
const wcRun=()=>WC_RUNS[pbMode()];
let WC_SENT=null;  // 방금 만든 지시문에 실제로 들어간 줄
const wcStem=n=>String(n||'').replace(/\.[^.]+$/,'');
const wcTok=n=>wcStem(n).replace(/^_+|_+$/g,'').toLowerCase();

// 글 → 항목. 빈 줄과 # 설명 줄은 뺀다. JSON이면 글자 배열만 받는다
function wcParse(text){
  const t=String(text||'').replace(/^\uFEFF/,'').trim();let l;
  if(/^[\[{]/.test(t)){let j;try{j=JSON.parse(t);}catch(e){}if(j!==undefined){if(!Array.isArray(j)||j.some(x=>typeof x!=='string'))return {items:[],long:0};l=j;}}
  l=(l||t.split(/\r\n|\r|\n/)).map(x=>x.trim()).filter(x=>x&&!x.startsWith('#'));
  const items=[...new Set(l.filter(x=>x.length<=WC_MAX_ITEM))];return {items,long:l.filter(x=>x.length>WC_MAX_ITEM).length};
}
// sure = 알아서 와일드카드로. maybe = 목록처럼 생겼으니 권한다. no = 글로 읽는다 (시·대본·소설을 목록으로 잘못 읽지 않게 까다롭게 본다)
function wcGuess(name,text,seed=''){
  const {items}=wcParse(text);if(items.length<2)return 'no';
  if(/wild.?card|와일드.?카드/i.test(name)||/^__.+__$/.test(wcStem(name)))return 'sure';
  if([...String(seed).matchAll(/__([^\s]+?)__/g)].some(m=>m[1].toLowerCase()===wcTok(name)))return 'sure';
  if(!/\.txt$/i.test(name)||items.length<4)return 'no';
  const share=f=>items.filter(f).length/items.length;
  if(share(x=>/[.!?。…"”’]$/.test(x)||/^\S{1,12}\s*:\s/.test(x)||/^\d+$/.test(x)||x.length>600)>.15)return 'no';
  return share(x=>/^[\x20-\x7e]+$/.test(x)&&(x.includes(',')||x.split(/\s+/).length<=6))>.9?'sure':share(x=>x.length<=60)>.9?'maybe':'no';
}
function wcOn(t,auto){const {items,long}=wcParse(t.text);if(!items.length)return false;t.wc={items,long,mode:'each',picks:[],auto:!!auto};return true;}
// 안 쓴 항목부터 뽑는다. 다 쓰면 가장 적게 쓴 것 중에서
function wcDraw(w,skip,i){
  const cnt=new Map(w.items.map(x=>[x,0]));w.picks.forEach((p,k)=>{if(k!==i&&cnt.has(p))cnt.set(p,cnt.get(p)+1);});
  let l=w.items.filter(x=>x!==skip);if(!l.length)l=w.items;const m=Math.min(...l.map(x=>cnt.get(x)));l=l.filter(x=>cnt.get(x)===m);return l[Math.floor(Math.random()*l.length)];
}
function wcFill(w,n){for(let i=0;i<n;i++)if(w.picks[i]===undefined)w.picks[i]=wcDraw(w,undefined,i);}
function wcIssue(){return pbKind()==='mag'&&onePages().issue;}
function wcCount(){return wcIssue()?1:gmAsis()?gsMatN():onePages().n;}
const wcOneFor=w=>w.mode==='one'||wcIssue(); // 한 호 통째는 그림 자리가 제각각이라 전체에 하나만
// 올린 글마다 쓰임새를 정한다. 사람이 고른 것은 건드리지 않는다
function wcSync(){
  const seed=document.getElementById('seed2')?.value||'',n=wcCount();
  for(const t of GS.mat.texts){if(!t.wc&&!t.wcOwn){if(t._wcSeed!==seed){t._wcSeed=seed;t.wcHint=wcGuess(t.name,t.text,seed);}if(t.wcHint==='sure')wcOn(t,true);}if(t.wc)wcFill(t.wc,wcOneFor(t.wc)?1:n);}
}
function wcIsCard(t){const r=wcRun();return r?r.set.has(t):!!t.wc;}
function wcSnap(){wcSync();const l=GS.mat.texts.filter(t=>t.wc);return {set:new Set(l),files:l.map(t=>({name:t.name,one:wcOneFor(t.wc),picks:t.wc.picks.slice()}))};}

// ── 지시문 ── 지금 묶음에 해당하는 줄만 원문 그대로 넣고, 넣은 것을 적어 둔다
function wcBlock(){
  const S=wcRun()||wcSnap(),from=BT?BT.from:1,to=BT?BT.from+BT.n-1:wcCount(),comic=comicPanels(),rows=[];
  for(const f of S.files){if(f.one)rows.push({file:f.name,no:null,text:f.picks[0]});else for(let i=from;i<=to;i++)if(f.picks[i-1]!==undefined)rows.push({file:f.name,no:i,text:f.picks[i-1]});}
  WC_SENT={rows,from,to,comic};if(!rows.length)return '';const u=comic?'Comic page':'Picture';
  return `WILDCARD PICKS: the app already drew these entries from the owner's lists and the owner approved them. They are part of the instruction. Do not swap them for other entries and do not invent more.
${rows.map(r=>`- ${r.no===null?'EVERY '+u.toLowerCase():`${u} ${r.no}`} | ${wcStem(r.file)} | ${r.text}`).join('\n')}
How to use them: ${comic?'every panel of that page':'scene k of the set is picture k and'} must visibly show its entry. Copy an English entry word for word into both prompt_tags and prompt_natural; translate a Korean entry into exact English. If the instruction contains a token like __name__, it stands for the entry drawn from that list. Where an entry changes a person's look, it overrides the character_sheet for that picture only. List names are labels, never write them into the output. The HARD RULES still win.
`;
}
function wcTake(){const s=WC_SENT;WC_SENT=null;return s;}
// 답이 온 장면마다 그 장면 몫으로 넣었던 줄을 붙인다
function wcTag(plan,sent){
  if(!sent?.rows.length||!Array.isArray(plan?.scenes))return plan;
  plan.scenes.forEach((s,i)=>{if(!s||typeof s!=='object')return;const no=sent.comic?+s.page:sent.from+i,hit=no>=sent.from&&no<=sent.to;
    s._wc=sent.rows.filter(r=>r.no===null||!hit||r.no===no);}); // 쪽 번호를 못 맞추면 그 묶음에 넣은 것을 다 보여 준다
  return plan;
}

// ── 결과 ── 넣은 원문과, 그림 지시문에 같은 문구가 있는지까지만 말한다
const wcNorm=x=>String(x||'').toLowerCase().replace(/-?\d+(?:\.\d+)?::|::/g,' ').replace(/[{}\[\]]/g,' ').replace(/_/g,' ').replace(/\s+/g,' ').replace(/ ,/g,',').trim();
function wcSeen(item,s){
  const q=wcNorm(item);if(!q)return false;const esc=q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return [s.prompt_tags,s.prompt_natural,...(Array.isArray(s.characters)?s.characters:[]).map(c=>c?.tags)].some(x=>new RegExp(`(?<![a-z0-9])${esc}(?![a-z0-9])`).test(wcNorm(x)));
}
function wcNote(get){
  const first=get().flatMap(s=>s?._wc||[]);if(!first.length)return null;
  const d=el('details','wc-sent'),sm=el('summary','');d.appendChild(sm);
  const draw=()=>{d.replaceChildren(sm);const sc=get().filter(s=>s?._wc),rows=[...new Set(sc.flatMap(s=>s._wc))];sm.textContent=`🎲 지시에 넣은 와일드카드 ${rows.length}개`;
    for(const r of rows){const p=el('div','wc-line'),mine=sc.filter(s=>s._wc.includes(r)),k=mine.filter(s=>wcSeen(r.text,s)).length;
      p.append(el('b','',r.file),el('span','wc-txt',r.text),el('small','',k===0?'그림 지시문에 같은 문구는 없다. 글 AI가 번역했거나 바꿨거나 뺐다':k===mine.length?'그림 지시문에도 같은 문구가 있다':`칸 ${mine.length}개 중 ${k}개의 그림 지시문에 같은 문구가 있다`));d.appendChild(p);}
    d.appendChild(el('small','wc-foot','글 AI에게 보낸 원문이다. 그림에 실제로 나왔는지는 앱이 확인하지 않았다.'));};
  draw();d.addEventListener('toggle',()=>{if(d.open)draw();});return d;
}

// ── 만들기 전 미리보기 ──
function wcRender(force){
  const mat=document.getElementById('gsMat');if(!mat||typeof pbMode!=='function'||pbMode()==='video')return;wcSync();
  let box=document.getElementById('wcBox');if(!box){box=el('div','');box.id='wcBox';mat.appendChild(box);}
  const n=wcCount(),unit=oneUnit(pbKind()),T=GS.mat.texts,sig=JSON.stringify([n,unit,wcIssue(),!!wcRun(),T.map(t=>[t.name,t.text.length,t.wc?[t.wc.mode,t.wc.picks.slice(0,n)]:t.wcHint])]);
  if(!force&&box._sig===sig&&box._t?.length===T.length&&box._t.every((t,i)=>t===T[i]))return;box._sig=sig;box._t=T.slice();
  const keep=[...box.querySelectorAll('.wc-rows')].map(x=>x.scrollTop);box.replaceChildren();
  const btn=(t,tip,fn)=>{const b=el('button','btn-sm',t);b.type='button';b.title=tip;b.onclick=()=>{fn();wcRender(true);gsMatRender();};return b;};
  for(const t of T){
    if(!t.wc){
      const q=wcParse(t.text).items.length,bad=!q&&/wild.?card|와일드.?카드/i.test(t.name);if(q<2&&!bad)continue;
      const r=el('div','wc-ask');r.append(el('span','',bad?`📄 ${t.name} — 목록으로 못 읽었다. 글로 넘긴다`:t.wcHint==='maybe'?`📄 ${t.name} — 목록처럼 생겼다 (${q}줄). 지금은 이야기 글로 넘긴다`:`📄 ${t.name} — 이야기 글로 넘긴다`));
      if(!bad)r.append(btn('🎲 와일드카드로 쓰기','한 줄을 한 항목으로 보고, 앱이 뽑아서 보여 준다',()=>{t.wcOwn=true;if(!wcOn(t))showToast('⚠️ 뽑을 항목이 없다 — 글로 넘긴다');}));
      box.appendChild(r);continue;}
    const w=t.wc,one=wcOneFor(w),c=el('div','wc-card'),h=el('div','wc-hd');
    h.append(el('b','',`🎲 ${t.name}`),el('small','',`항목 ${w.items.length.toLocaleString()}개${w.long?` · 너무 긴 ${w.long}줄은 뺐다`:''}`));
    if(!wcIssue()&&n>1)h.append(btn(one?'전체에 하나':`${unit}마다 하나`,'누르면 바뀐다: 그림마다 다른 항목 / 전체에 같은 항목',()=>{w.mode=one?'each':'one';}));
    h.append(btn('🎲 다시 뽑기','이 파일을 처음부터 다시 뽑는다',()=>{const old=w.picks;w.picks=[];const m=one?1:n;for(let i=0;i<m;i++)w.picks[i]=wcDraw(w,old[i],i);}),
      btn('📄 글로 쓰기','목록이 아니라 이야기 글로 넘긴다',()=>{t.wc=null;t.wcOwn=true;}));
    const rows=el('div','wc-rows');c.append(h,rows);
    for(let i=0;i<(one?1:n);i++){const r=el('div','wc-row');r.append(el('i','',one?'전체':`${i+1}${unit}`),el('span','wc-txt',w.picks[i]),
      btn('🎲','이것만 다시 뽑기',()=>{w.picks[i]=wcDraw(w,w.picks[i],i);}),btn('고르기','목록에서 직접 고른다',()=>wcPick(t,i)));rows.appendChild(r);}
    box.appendChild(c);
  }
  if(T.some(t=>t.wc))box.appendChild(el('small','wc-foot',wcRun()?'지금 만드는 판은 시작할 때의 뽑기로 간다. 여기서 바꾸면 다음 판부터다.':'여기 보이는 원문이 그대로 글 AI의 지시문에 들어간다.'));
  box.querySelectorAll('.wc-rows').forEach((x,i)=>x.scrollTop=keep[i]||0);
}
function wcPick(t,i){
  document.getElementById('wcPick')?.remove();const w=t.wc,m=el('div','dk-modal'),b=el('div','dk-box'),hd=el('div','dk-hd'),x=el('button','gs-btn','닫기'),q=document.createElement('input'),l=el('div','wc-list');m.id='wcPick';
  const close=()=>{m.remove();document.removeEventListener('keydown',esc,true);},esc=e=>{if(e.key==='Escape'){e.stopPropagation();close();}};document.addEventListener('keydown',esc,true);x.onclick=close;m.onclick=e=>{if(e.target===m)close();};
  hd.append(el('b','',`🎲 ${t.name}에서 고르기`),x);q.className='gs-in';q.placeholder='찾을 말';
  const draw=()=>{const v=q.value.trim().toLowerCase(),f=w.items.filter(y=>y.toLowerCase().includes(v));l.replaceChildren();
    f.slice(0,WC_LIST).forEach(y=>{const o=el('button',y===w.picks[i]?'on':'',y);o.type='button';o.onclick=()=>{w.picks[i]=y;close();wcRender(true);};l.appendChild(o);});
    if(f.length>WC_LIST)l.appendChild(el('small','',`${(f.length-WC_LIST).toLocaleString()}개 더 있다. 찾을 말을 적어라`));if(!f.length)l.appendChild(el('small','','그런 항목이 없다'));};
  q.oninput=draw;draw();b.append(hd,q,l);m.appendChild(b);document.body.appendChild(m);q.focus();
}
// 만드는 동안 뽑기를 고정하고, 몇 장인지 바뀌면 미리보기를 맞춘다
{const hold=f=>async function(){const k=pbMode();if(WC_RUNS[k])return f.apply(this,arguments);WC_RUNS[k]=wcSnap();wcRender();try{return await f.apply(this,arguments);}finally{WC_RUNS[k]=null;wcRender();}};
  window.runAll=runAll=hold(runAll);window.gsRun=gsRun=hold(gsRun);
  const line=oneLine;window.oneLine=oneLine=function(){line();wcRender();};}
