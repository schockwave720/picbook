/* 💬 만화 — 칸마다 그림을 따로 그리고, 한 쪽으로 짜는 일과 한글 말풍선은 앱이 한다.
   한 칸이 망하면 그 칸만 다시 그리고, 오타는 글만 고치면 된다. 말풍선 안의 한글이 깨질 일이 없다. */
const CP_W=1200,CP_M=26,CP_G=16,CP_R=1.75,CP_FONT='"Noto Sans KR",sans-serif';
function comicPanels(){return document.body.classList.contains('kind-comic')&&localStorage.getItem('pb_comic_way')!=='page';}
// 쪽마다 칸 네 개. 홀짝으로 짜임을 바꾼다. w=가로로 긴 칸, s=네모 칸(둘씩 짝)
function cpRows(n,p){return ({1:[1],2:[1,1],3:p%2?[2,1]:[1,2]})[n]||(p%2?[2,1,1]:[1,2,1]);}
function cpCells(n,p){const L=CP_W-CP_M*2,out=[];let y=CP_M;for(const k of cpRows(n,p)){const w=(L-CP_G*(k-1))/k,h=k===1?L/CP_R:w;for(let i=0;i<k;i++)out.push({x:CP_M+i*(w+CP_G),y,w,h,wide:k===1});y+=h+CP_G;}return {cells:out,h:Math.round(y-CP_G+CP_M+26)};}
function comicPanelBlock(){
  if(!comicPanels())return '';const pages=Math.max(1,Math.ceil((parseInt(document.getElementById('pages').value)||4)/4)),mono=naiCfg().comic==='mono';
  return `
=== COMIC MODE: ONE SCENE = ONE PANEL (overrides the orientation and page-text rules above) ===
The scenes are consecutive PANELS of one short Korean comic, 4 panels per page, ${pages} page${pages>1?'s':''}. The app draws each panel separately, lays out the page and letters it in Korean itself.
- Read left to right, top to bottom. Panel shapes: ${Array.from({length:pages},(_,p)=>`page ${p+1}: `+cpCells(4,p).cells.map(c=>c.wide?'wide':'square').join(', ')).join('; ')}. In wide panels keep heads and the key action in the middle band, because the top and bottom edges are trimmed.
- Tell it with pictures: every panel moves the story one beat (setup, push, turn, punch). Vary the shot: wide establishing, medium, close-up on a face or hands, an odd angle. Never the same framing twice in a row. The last panel of each page makes the reader want the next; the final panel lands the joke or the blow.
- Each prompt draws ONE moment in ONE frame: no panels, no borders, no speech bubbles, no letters. Repeat the character_sheet wording in every panel so faces and clothes stay the same. Leave some calm background beside or above the heads for a bubble.${mono?'\n- Black-and-white: put "monochrome, greyscale, screentones" in prompt_tags and "black-and-white ink manga art with screentone" in prompt_natural of every panel.':''}
- "talk": 0 to 2 lines spoken in the panel, in speaking order. "text" is natural spoken Korean, at most 22 characters. "side" is where that speaker stands in the picture you described ("left" or "right"). "kind" is "say", "think" or "shout". Silent panels are good; use them.
- "cap_ko": narration box, at most 28 characters, empty for most panels. Never describe what the picture already shows.
- negative: always include "text, speech bubble, comic panels, multiple views, border, watermark".
=== END COMIC MODE ===`;}

async function cpFonts(){try{await Promise.all([document.fonts.load(`700 30px ${CP_FONT}`,'가'),document.fonts.load(`500 30px ${CP_FONT}`,'가')]);}catch(e){}}
// 칸에 맞춰 자른 그림에서 붐비는 정도와 살결 지도 (말풍선이 얼굴을 덮지 않게)
function cpBusy(im,s,c){const W=48,H=Math.max(16,Math.round(48*c.h/c.w)),k=document.createElement('canvas');k.width=W;k.height=H;const g=k.getContext('2d',{willReadFrequently:true});g.drawImage(im,s.x,s.y,s.w,s.h,0,0,W,H);
  const d=g.getImageData(0,0,W,H).data,L=new Float32Array(W*H),B=new Float32Array(W*H);for(let i=0;i<W*H;i++){const r=d[i*4],a=d[i*4+1],b=d[i*4+2];L[i]=(.299*r+.587*a+.114*b)/255;if(r>95&&a>40&&b>20&&r>a&&a>b&&r-a>12&&r-b>25)B[i]=.5;}
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;B[i]+=Math.abs(L[i+1]-L[i-1])+Math.abs(L[i+W]-L[i-W]);}
  return (x,y,w,h)=>{let e=0,n=0;for(let j=Math.max(0,Math.floor(y/c.h*H));j<Math.min(H,Math.ceil((y+h)/c.h*H));j++)for(let i=Math.max(0,Math.floor(x/c.w*W));i<Math.min(W,Math.ceil((x+w)/c.w*W));i++){e+=B[j*W+i];n++;}return n?e/n:1;};}
function cpTalk(s){return (Array.isArray(s.talk)?s.talk:[]).filter(t=>t&&String(t.text||'').trim()).slice(0,2).map(t=>({text:pgClean(t.text),side:t.side==='right'?'right':'left',kind:['think','shout'].includes(t.kind)?t.kind:'say'}));}
function cpHit(a,b){return a.x<b.x+b.w+8&&b.x<a.x+a.w+8&&a.y<b.y+b.h+8&&b.y<a.y+a.h+8;}
// 말풍선 자리: 한산하고, 말하는 사람 쪽이고, 앞 말풍선보다 먼저 읽히지 않는 곳
function cpPlace(c,b,side,busy,used){let best=null;const m=14;for(let y=m;y<=c.h-b.h-m;y+=Math.max(12,c.h/16))for(let x=m;x<=c.w-b.w-m;x+=Math.max(12,c.w/16)){
    const r={x,y,w:b.w,h:b.h};if(used.some(u=>cpHit(r,u)))continue;const prev=used.filter(u=>u.talk).at(-1);if(prev&&(y<prev.y-6||y<prev.y+prev.h*.6&&x<prev.x))continue;
    const cx=(x+b.w/2)/c.w,want=side==='right'?.72:.28,s=busy(x,y,b.w,b.h)+Math.abs(cx-want)*.35+y/c.h*.22;if(!best||s<best.s)best={...r,s};}
  return best;}
function cpBubble(g,b,side,kind,c){
  const cx=b.x+b.w/2,tx=Math.max(b.x+b.w*.25,Math.min(b.x+b.w*.75,(side==='right'?.72:.28)*c.w)),low=b.y+b.h+46<c.h-6,by=low?b.y+b.h:b.y,dir=low?1:-1,tip={x:tx+(side==='right'?14:-14),y:by+dir*38};
  g.lineWidth=5;g.strokeStyle='#111';g.fillStyle='#fff';g.lineJoin='round';
  const body=()=>{g.beginPath();if(kind==='shout'){const n=22;for(let i=0;i<=n*2;i++){const a=Math.PI*i/n,k=i%2?1.16:.98,ex=Math.abs(Math.cos(a))**.7*Math.sign(Math.cos(a)),ey=Math.abs(Math.sin(a))**.7*Math.sign(Math.sin(a));g.lineTo(cx+ex*b.w/2*k,b.y+b.h/2+ey*b.h/2*k);}g.closePath();}else g.roundRect(b.x,b.y,b.w,b.h,Math.min(b.h/2,64));};
  const room=low||b.y>44;
  if(kind==='think'){body();g.fill();g.stroke();if(room)[[12,16],[7,34]].forEach(([r,d])=>{g.beginPath();g.arc(tx+(tip.x-tx)*d/38,by+dir*d,r,0,7);g.fill();g.stroke();});return;}
  const tail=()=>{g.beginPath();g.moveTo(tx-17,by-dir*7);g.lineTo(tip.x,tip.y);g.lineTo(tx+17,by-dir*7);};
  body();g.stroke();if(room){tail();g.closePath();g.stroke();}body();g.fill();if(room){tail();g.closePath();g.fill();}
}
// 한 쪽 짜기. panels: [{im,scene,st}] → PNG 주소
async function cpCompose(panels,{p=0,title='',no=1}={}){
  await cpFonts();const {cells,h}=cpCells(panels.length,p),k=document.createElement('canvas'),g=k.getContext('2d'),head=no===1&&title?74:0;k.width=CP_W;k.height=h+head;g.fillStyle='#fff';g.fillRect(0,0,k.width,k.height);
  if(head){g.fillStyle='#111';g.font=`700 38px ${CP_FONT}`;g.textAlign='left';g.fillText(pgClean(title).slice(0,28),CP_M+2,58);}
  for(const [i,q] of panels.entries()){const c=cells[i];g.save();g.translate(c.x,c.y+head);g.beginPath();g.rect(0,0,c.w,c.h);g.clip();let busy=()=>0;
    if(q.im){const a=c.w/c.h,iw=q.im.naturalWidth,ih=q.im.naturalHeight,w=Math.min(iw,ih*a),hh=w/a,s={x:(iw-w)/2,y:(ih-hh)*.4,w,h:hh};g.drawImage(q.im,s.x,s.y,s.w,s.h,0,0,c.w,c.h);try{busy=cpBusy(q.im,s,c);}catch(e){}}
    else{g.fillStyle='#e9e6e0';g.fillRect(0,0,c.w,c.h);g.fillStyle='#8a857c';g.font=`500 26px ${CP_FONT}`;g.textAlign='center';g.fillText(q.err?`${i+1}컷 실패 — 밑에서 다시 그려라`:'그리는 중',c.w/2,c.h/2);}
    const used=[],cap=pgClean(q.scene.cap_ko);
    if(cap){g.font=`500 29px ${CP_FONT}`;const l=pgWrap(g,cap,c.w*.72),w=Math.max(...l.map(x=>g.measureText(x).width))+36,hh=l.length*39+22;g.fillStyle='#fffbe9';g.strokeStyle='#111';g.lineWidth=4;g.fillRect(0,0,w,hh);g.strokeRect(-3,-3,w+3,hh+3);g.fillStyle='#111';g.textAlign='left';l.forEach((x,j)=>g.fillText(x,18,40+j*39));used.push({x:0,y:0,w,h:hh});}
    if(q.im)for(const t of cpTalk(q.scene)){let b=null,l,fs;for(const [f,mw] of [[37,.44],[34,.6],[30,.8]]){fs=f;g.font=`700 ${f}px ${CP_FONT}`;l=pgWrap(g,t.text,c.w*mw-60);const pad=t.kind==='shout'?44:32;b=cpPlace(c,{w:Math.max(...l.map(x=>g.measureText(x).width))+pad*2,h:l.length*f*1.32+pad*1.5},t.side,busy,used);if(b)break;}
      if(!b)continue;cpBubble(g,b,t.side,t.kind,c);g.fillStyle='#111';g.textAlign='center';g.font=`700 ${fs}px ${CP_FONT}`;l.forEach((x,j)=>g.fillText(x,b.x+b.w/2,b.y+b.h/2+(j-(l.length-1)/2)*fs*1.32+fs*.35));used.push({...b,talk:true});}
    g.restore();g.strokeStyle='#111';g.lineWidth=5;g.strokeRect(c.x,c.y+head,c.w,c.h);}
  g.fillStyle='#777';g.font=`500 19px ${CP_FONT}`;g.textAlign='right';g.fillText(String(no),CP_W-CP_M,k.height-13);
  const b=await new Promise((res,rej)=>{try{k.toBlob(x=>x?res(x):rej(new Error('쪽을 못 짰다')),'image/png');}catch(e){rej(e);}});return URL.createObjectURL(b);}

// runAll이 장면(=칸)을 하나씩 넘긴다. 네 칸이 한 쪽 카드가 된다
function comicScene(ctx,plan,scene,si,who){
  const p=Math.floor(si/4),n=Math.min(4,plan.scenes.length-p*4);ctx._cp=ctx._cp||new Map();
  for(const eng of ctx.engines){const key=(plan._cpid=plan._cpid||Math.random())+eng+p;let pg=ctx._cp.get(key);
    if(!pg){pg=cpPage(ctx,plan,p,n,eng,who);ctx._cp.set(key,pg);}
    const q=pg.panels[si%4];q.scene=scene;q.ori=pg.cells[si%4].wide?'landscape':'square';ctx.addJob();cpDraw(pg,q,ctx.signal).finally(()=>{if(ctx.isLive())ctx.tick();});}
}
function cpPage(ctx,plan,p,n,eng,who){
  const slot=el('div','img-card cp-page'),im=document.createElement('img'),lab=el('div','lab'),st=el('span','',''),row=el('div','cp-row');im.alt=`${plan.title||'만화'} ${p+1}쪽`;
  const pg={slot,im,st,eng,no:p+1,p,title:plan.title||'',sheet:plan.character_sheet||'',cells:cpCells(n,p).cells,panels:Array.from({length:n},()=>({scene:{},raw:null})),fname:safeName(`${plan.title||'만화'}_${String(p+1).padStart(2,'0')}`),live:ctx.isLive};
  st.textContent=`✍️ ${String(who||'').replace(/\s*\$[\d.].*$/,'')} · 🖼️ ${engLabel(eng)}`;im.onclick=()=>im.src&&showModal(im.src,pg.fname);
  pg.panels.forEach((q,i)=>{const b=el('button','btn-sm',`${i+1}컷 ✏️`);b.title='이 칸의 말풍선을 고치거나 그림만 다시 그린다';b.onclick=()=>cpEdit(pg,q,i);q.btn=b;row.appendChild(b);});
  const z=el('button','btn-sm','🔍'),d=el('button','btn-sm','💾');z.onclick=()=>im.onclick();d.onclick=()=>im.src&&askSave(im.src,pg.fname);row.append(z,d);lab.append(st,row);slot.append(im,lab);
  {const ref=!!((typeof gmRefList==='function'&&gmRefList().length)||(typeof mimic!=='undefined'&&mimic.b64));for(const q of pg.panels)(window.PB_PICS=window.PB_PICS||[]).push({slot:{get isConnected(){return slot.isConnected;},get _raw(){return q.raw;},querySelector:()=>q.raw?{src:q.raw}:null},c:{get scene(){return q.scene;},title:pg.title,eng,vidRef:ref}});} // 비디오로 가져갈 때는 칸 원본
  
  let box=ctx.gal.querySelector('.cp-pages');if(!box){box=el('div','cp-pages');ctx.gal.appendChild(box);}box.appendChild(slot);cpRender(pg);return pg;}
async function cpDraw(pg,q,signal){
  q.err='';q.busy=true;cpMark(q);
  try{const u=await genImage(pg.eng,q.scene,q.ori,signal),im=await pgImg(u);if(q.raw)q.old={raw:q.raw,im:q.im};q.raw=u;q.im=im;}
  catch(e){if(signal?.aborted)return;if(q.im)showToast('❌ '+e.message);else q.err=e.message;}
  finally{q.busy=false;cpMark(q);cpRender(pg);}}
function cpMark(q){if(q.btn){q.btn.classList.toggle('bad',!!q.err);q.btn.disabled=!!q.busy;q.btn.title=q.err||'이 칸의 말풍선을 고치거나 그림만 다시 그린다';}}
// 칸이 올 때마다 다시 짠다. 겹치면 마지막 것만
function cpRender(pg){pg.want=true;return pg.run=pg.run||(async()=>{while(pg.want){pg.want=false;await new Promise(r=>setTimeout(r,60));
    try{const u=await cpCompose(pg.panels,{p:pg.p,title:pg.title,no:pg.no}),was=pg.im.src;pg.im.src=u;const L=LIGHT.find(x=>x.src===was);if(L)L.src=u;else LIGHT.push({src:u,fname:pg.fname});if(was)setTimeout(()=>URL.revokeObjectURL(was),30000);}
    catch(e){showToast('⚠️ 쪽을 못 짰다: '+e.message);}}
  pg.run=null;const done=pg.panels.every(q=>q.im);if(done&&!pg.saved&&document.getElementById('autoSave')?.checked){pg.saved=true;saveImage(pg.im.src,pg.fname,false);}})();}
function cpEdit(pg,q,i){const t=cpTalk(q.scene);
  oneEdit({title:`${pg.no}쪽 ${i+1}컷`,pic:q.raw,err:q.err,fields:[['cap','해설 상자',q.scene.cap_ko||'',1],['a','말풍선 1',t[0]?.text||'',1],['b','말풍선 2',t[1]?.text||'',1]],
    text:v=>{q.scene.cap_ko=v.cap;q.scene.talk=[v.a,v.b].map((x,j)=>({side:j?'right':'left',kind:'say',...t[j],text:x})).filter(x=>x.text.trim());cpRender(pg);},
    draw:async note=>{const s=await oneRewrite(q.scene,note);q.scene=s;await cpDraw(pg,q);},
    undo:q.old&&(()=>{const o=q.old;q.old={raw:q.raw,im:q.im};q.raw=o.raw;q.im=o.im;cpRender(pg);})});}
