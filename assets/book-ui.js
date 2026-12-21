/* 📖 그림책 모드 — 잡지책과 같은 책상 화면.
   왼쪽 책상의 값을 엔진실(그림책 본체) 컨트롤에 옮겨 담고 runAll()을 부른다.
   결과(#gallery)는 오른쪽 #bkOut으로 옮겨 와서 보여 준다. */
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
  const v=bk$('gsCurator')?.value||'';
  window.BK_WEB=v==='web|web';
  [['seed2','seed'],['cInstr2','cInstr'],['styleText2','styleText']].forEach(([a,b])=>{const A=bk$(a),B=bk$(b);if(A&&B)B.value=A.value;});
  // 📎 참고 자료: 글은 씨앗 뒤에 붙이고(세계관·인물·순서), 그림은 큐레이터에게 + NAI 정밀 참조
  {const t=typeof gsMatText==='function'?gsMatText():'';const sd=bk$('seed');
   if(t)sd.value=(sd.value?sd.value+'\n\n':'')+'[참고 글 — 이 글의 세계관·등장인물(모두 21세 이상 가상 성인)·사건 순서를 그대로 따라 장면을 나눠라]\n'+t;
   const im=GS.mat?.imgs||[];if(im.length){if(!sd.value.trim())sd.value='올린 참고 그림의 분위기·화풍·인물·색감을 닮은 장면';
     sd.value+='\n\n[참고 그림 '+im.length+'장 첨부 — 그 화풍·인물·색감·배경·분위기를 닮게 재현하고, 영문 프롬프트에 구체적으로 적어라]';}
   if(typeof gmNaiRef==='function')gmNaiRef();}
  if(bk$('imgCount')&&bk$('gsCount'))bk$('imgCount').value=bk$('gsCount').value;
  const [pid,mid]=v.split('|');
  const labs=[...document.querySelectorAll('#engineRoom .model-cb')];const pick=labs.find(l=>l.dataset.pid===pid&&l.dataset.mid===mid);
  if(pick&&!window.BK_WEB){labs.forEach(l=>{const i=l.querySelector('input');i.checked=l===pick;l.classList.toggle('sel',l===pick);});}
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
