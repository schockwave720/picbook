/* 📖 그림책 모드 — 잡지책과 같은 책상 화면.
   왼쪽 책상의 값을 엔진실(그림책 본체) 컨트롤에 옮겨 담고 runAll()을 부른다.
   결과(#gallery)는 오른쪽 #bkOut으로 옮겨 와서 보여 준다. */
const BK_VOICE='독특하고 독창적인 한국어. 찰지고, 약간 음란하고, 패러디가 살짝 묻고, 시적인 비유 한두 개. 장면마다 2~4문장으로 짧게, 그 그림에 실제로 보이는 것을 말한다.';
const BK={gal:null,galHome:null,galNext:null};
const bk$=id=>document.getElementById(id);
function bkRadio(name,v){const r=document.querySelector(`#engineRoom input[name="${name}"][value="${v}"]`);if(!r)return;r.checked=true;
  document.querySelectorAll(`#engineRoom input[name="${name}"]`).forEach(x=>x.closest('.opt')?.classList.toggle('sel',x.checked));r.dispatchEvent(new Event('change',{bubbles:true}));}
function bkSegOn(id,attr,v){bk$(id)?.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset[attr]===String(v)));}
function bkSeg(id,attr,fn){bk$(id)?.querySelectorAll('button').forEach(b=>b.onclick=()=>{bkSegOn(id,attr,b.dataset[attr]);fn(b.dataset[attr]);});}
// 책상 ← 엔진실 (현재 값 읽어 오기)
function bkPull(){
  const pg=bk$('pages')?.value||'1';bkSegOn('bkPages','n',pg);bk$('bkProgRow').hidden=+pg<2;if(bk$('bkProg'))bk$('bkProg').value=bk$('progression')?.value||'';
  bkSegOn('bkHeat','heat',heatMode());
  bkSegOn('bkLen','len',document.querySelector('#engineRoom input[name="cLen"]:checked')?.value||'normal');
  if(bk$('bkTone'))bk$('bkTone').value=document.querySelector('#engineRoom input[name="cTone"]:checked')?.value||'none';
  [['seed2','seed'],['cInstr2','cInstr'],['styleText2','styleText']].forEach(([a,b])=>{const A=bk$(a),B=bk$(b);if(A&&B){if(!A.dataset.mag)A.dataset.mag=A.value;A.value=B.value;}});
  const c=bk$('imgCount');if(c&&bk$('gsCount'))bk$('gsCount').value=c.value;
}
// 잡지책으로 갈 때 잡지 쪽 입력값 되돌리기
function bkRestoreMagInputs(){['seed2','cInstr2','styleText2'].forEach(a=>{const A=bk$(a);if(A&&'mag' in A.dataset){A.value=A.dataset.mag;delete A.dataset.mag;}});}
function bkTexts(book){
  document.querySelectorAll('[data-tbook]').forEach(e=>{if(!e.dataset.tmag)e.dataset.tmag=e.innerHTML;e.innerHTML=book?e.dataset.tbook:e.dataset.tmag;});
  document.querySelectorAll('[data-pbook]').forEach(e=>{if(!e.dataset.pmag)e.dataset.pmag=e.placeholder;e.placeholder=book?e.dataset.pbook:e.dataset.pmag;});
  document.querySelectorAll('[data-hbook]').forEach(e=>{if(!e.dataset.hmag)e.dataset.hmag=e.getAttribute('href');e.setAttribute('href',book?e.dataset.hbook:e.dataset.hmag);});
}
function bkMoveOut(book){
  const g=bk$('gallery'),ref=bk$('refBox');if(!g)return;
  if(!BK.galHome){BK.galHome=g.parentNode;BK.galNext=g.nextSibling;BK.refHome=ref?.parentNode;BK.refNext=ref?.nextSibling;}
  if(book)bk$('bkOut').appendChild(g);else BK.galHome.insertBefore(g,BK.galNext);
}
function bkMode(book){bkTexts(book);bkMoveOut(book);if(book)bkPull();bkBtn();}
// 그림책을 떠날 때: 책상 값을 엔진실에 남기고, 잡지 쪽 입력값을 돌려놓는다
function bkLeave(){[['seed2','seed'],['cInstr2','cInstr'],['styleText2','styleText']].forEach(([a,b])=>{const A=bk$(a),B=bk$(b);if(A&&B)B.value=A.value;});bkRestoreMagInputs();}
function bkBtn(){const b=bk$('gsGo');if(!b||pbMode()!=='book')return;b.textContent=isRunning?'⏹ 멈추기':'🖼️ 그린다';}
async function bkGo(){
  if(isRunning){if(runAbort)runAbort.abort();return;}
  let v=bk$('gsCurator')?.value||'';if(v==='auto'){const c=dirCur();if(!c){oneSettings('keys');showToast('🔑 글 쓰는 AI 키부터 하나 넣어라');return;}v=c.pid==='sub'?'sub|'+c.cli:c.pid+'|'+c.model.id;}
  window.BK_WEB=v==='web|web';window.BK_SUB=/^sub\|/.test(v)?v.slice(4):null;
  if(window.BK_SUB==='setup'){gmSubSetup();return;}
  if(typeof GM_FREE_CUR!=='undefined'&&v===GM_FREE_CUR&&!getKey('gemini')){gmFreeSetup();return;}
  [['seed2','seed'],['cInstr2','cInstr'],['styleText2','styleText']].forEach(([a,b])=>{const A=bk$(a),B=bk$(b);if(A&&B)B.value=A.value;});
  // 글: 페르소나를 적었으면 그것, 비우면 기본 목소리 — 말투 고르는 칸은 없앴다
  {const ci=bk$('cInstr');if(ci&&!ci.value.trim())ci.value=BK_VOICE;bkRadio('cTone','custom');bkRadio('cLen','short');}
  // 📎 참조 그림·글은 텍스트 AI 지시문 맨 위(pbRefLaw)로 들어간다. 그림은 NovelAI 정밀 참조로도
  if(typeof gmNaiRef==='function')gmNaiRef();
  if(GS.mat?.imgs?.length){const cur=gsCurOf(v);if(cur&&cur.pid!=='web'&&!(cur.model.vision||cur.prov.vision))showToast('⚠️ 이 텍스트 AI는 그림을 못 본다 — 참조 그림을 따르려면 Gemini·GPT·Claude 계열로');}
  if(!bk$('seed').value.trim()&&typeof gsMatHas==='function'&&gsMatHas())bk$('seed').value='(참조 자료를 따라서)';
  if(bk$('imgCount')&&bk$('gsCount'))bk$('imgCount').value=bk$('gsCount').value;
  const [pid,mid]=v.split('|');
  const labs=[...document.querySelectorAll('#engineRoom .model-cb')];const pick=labs.find(l=>l.dataset.pid===pid&&l.dataset.mid===mid);
  if(pick&&!window.BK_WEB&&!window.BK_SUB){labs.forEach(l=>{const i=l.querySelector('input');i.checked=l===pick;l.classList.toggle('sel',l===pick);});}
  if(!bk$('engineRoom').querySelector('input[name="imgEng"]:checked')){showToast('⚠️ 화가를 하나는 골라라');return;}
  bk$('bkOut').querySelector('.gs-empty')?.remove();
  const t=setInterval(()=>{bkBtn();if(!isRunning){clearInterval(t);bkBtn();}},400);
  try{await runAll();}catch(e){showToast('❌ '+e.message);}finally{bkBtn();}
}
function bkInit(){
  const tone=bk$('bkTone');if(tone){document.querySelectorAll('#engineRoom input[name="cTone"]').forEach(i=>tone.appendChild(new Option(i.closest('label').textContent.trim(),i.value)));
    tone.onchange=()=>bkRadio('cTone',tone.value);}
  const prog=bk$('bkProg'),src=bk$('progression');if(prog&&src){[...src.options].forEach(o=>prog.appendChild(new Option(o.text,o.value)));prog.onchange=()=>{src.value=prog.value;src.dispatchEvent(new Event('change',{bubbles:true}));};}
  bkSeg('bkPages','n',n=>{const p=bk$('pages');if(p){p.value=n;p.dispatchEvent(new Event('change',{bubbles:true}));}bk$('bkProgRow').hidden=+n<2;});
  bkSeg('bkHeat','heat',h=>bkRadio('heat',h));
  bkSeg('bkLen','len',l=>bkRadio('cLen',l));
  bk$('gsCount')?.addEventListener('change',e=>{if(pbMode()==='book'&&bk$('imgCount'))bk$('imgCount').value=e.target.value;});
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(bkInit,60)):setTimeout(bkInit,60);
