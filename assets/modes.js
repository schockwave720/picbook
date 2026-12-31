/* 📖 그림책 / 📰 잡지책 / 🎬 비디오·드라마 — 한 앱, 세 모드. 비디오 화면은 assets/video-studio.js가 #vsRoot에 그린다.
   같은 엔진(편집장·화가·키 금고)을 쓰고, 화면과 편집장 지시문만 바뀐다.
   잡지책 모드가 엔진실 설정(수위·말투·씨앗)을 빌려 쓰면, 그림책으로 돌아올 때 원래 값으로 돌려놓는다. */
const GM_SITE='../gitclaudeMag/'; // 걸림 잡지 리더·발행 호 (같은 origin)
const PB_MODE_KEY='pb_mode';
function pbKind(){return document.body.classList.contains('kind-comic')?'comic':pbMode();}
function pbMode(){const c=document.body.classList;return c.contains('mode-mag')?'mag':c.contains('mode-video')?'video':'book';}
const PB_SAVED={};
const pbEngs=()=>[...document.querySelectorAll('#engineRoom input[name="imgEng"]:checked')].map(i=>i.value);
function pbSetEngs(list){const w=new Set(list);document.querySelectorAll('#engineRoom input[name="imgEng"]').forEach(i=>{i.checked=w.has(i.value);i.closest('.opt')?.classList.toggle('sel',i.checked);});}
PB_SAVED.eng=pbEngs(); // 그림책이 고른 화가 (편집국 초기화가 덮기 전에)
function pbRadio(name){return document.querySelector(`#engineRoom input[name="${name}"]:checked`)?.value;}
function pbSetRadio(name,v){const r=document.querySelector(`#engineRoom input[name="${name}"][value="${v}"]`);if(!r)return;r.checked=true;
  r.closest('.optgrid,.opts,div')?.querySelectorAll(`input[name="${name}"]`).forEach(x=>x.closest('label')?.classList.toggle('sel',x.checked));}
function pbEnterMag(){
  PB_SAVED.eng=pbEngs();PB_SAVED.heat=pbRadio('heat');PB_SAVED.cTone=pbRadio('cTone');
  ['seed','cInstr','styleText'].forEach(id=>{const e=document.getElementById(id);if(e)PB_SAVED[id]=e.value;});
  pbSetRadio('heat','imply');pbSetRadio('cTone','custom'); // 노골 여부는 편집국 🔥 수위가 정한다
  [['seed2','seed'],['cInstr2','cInstr'],['styleText2','styleText']].forEach(([a,b])=>{const A=document.getElementById(a),B=document.getElementById(b);if(A&&B)B.value=A.value;});
  document.body.classList.toggle('gs-bare',typeof GS!=='undefined'&&GS.heat==='bare');
}
function pbLeaveMag(){
  if(PB_SAVED.eng)pbSetEngs(PB_SAVED.eng);
  if(PB_SAVED.heat)pbSetRadio('heat',PB_SAVED.heat);if(PB_SAVED.cTone)pbSetRadio('cTone',PB_SAVED.cTone);
  ['seed','cInstr','styleText'].forEach(id=>{const e=document.getElementById(id);if(e&&id in PB_SAVED)e.value=PB_SAVED[id];});
  document.body.classList.remove('gs-bare');
}
function pbSetMode(m,first){
  const kind=['comic','mag','video'].includes(m)?m:'book',wasKind=first?null:pbKind();if(wasKind===kind)return;
  m=kind==='comic'?'book':kind;const was=first?null:pbMode();
  document.body.classList.toggle('kind-comic',kind==='comic');document.getElementById('naiComic')?.dispatchEvent(new Event('change'));
  if(was===m){pbKindUi(kind);return;}
  if(was==='book'&&typeof bkLeave==='function')bkLeave();
  if(was==='mag')pbLeaveMag();
  document.body.classList.toggle('mode-mag',m==='mag');document.body.classList.toggle('mode-book',m==='book');document.body.classList.toggle('mode-video',m==='video');
  {const v=document.getElementById('vsRoot');if(v)v.hidden=m!=='video';}
  const er=document.getElementById('engineRoom');if(er)er.hidden=true;
  if(m==='mag')pbEnterMag();else if(first&&PB_SAVED.eng)pbSetEngs(PB_SAVED.eng);
  if(typeof bkMode==='function')bkMode(m==='book');
  if(typeof gsEngines==='function'){gsEngines();gsCurators();}
  dispatchEvent(new CustomEvent('pbmode',{detail:m}));pbKindUi(kind);scrollTo(0,0);
}
function pbKindUi(kind){
  document.title={book:'📖 그림책',comic:'💬 만화',mag:'📰 잡지',video:'🎬 비디오'}[kind];
  document.querySelectorAll('#pbModes button').forEach(b=>b.classList.toggle('on',b.dataset.m===kind));
  localStorage.setItem(PB_MODE_KEY,kind);
  const u=new URL(location.href);if(u.searchParams.get('mode')!==kind){u.searchParams.set('mode',kind);history.replaceState(null,'',u);}
  dispatchEvent(new CustomEvent('pbkind',{detail:kind}));
}
const PB_BOOK_TITLE=document.title;
function pbModesInit(){
  document.querySelectorAll('#pbModes button').forEach(b=>b.onclick=()=>pbSetMode(b.dataset.m));
  const q=new URLSearchParams(location.search).get('mode');
  pbSetMode(q||localStorage.getItem(PB_MODE_KEY)||'book',true);
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(pbModesInit,200)):setTimeout(pbModesInit,200);
