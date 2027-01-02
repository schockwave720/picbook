/* 💬 만화 — 칸마다 그림을 따로 그리고, 한 쪽으로 짜는 일과 한글 말풍선은 앱이 한다.
   한 칸이 망하면 그 칸만 다시 그리고, 오타는 글만 고치면 된다. 말풍선 안의 한글이 깨질 일이 없다. */
const CP_W=1200,CP_M=26,CP_G=16,CP_R=1.75,CP_FONT='"Noto Sans KR",sans-serif';
function comicPanels(){return document.body.classList.contains('kind-comic')&&localStorage.getItem('pb_comic_way')!=='page';}
// 칸 크기 넷. full=한 쪽 통째, big=쪽 폭 가득 네모, wide=가로로 긴 칸, small=작은 네모(둘이 나란히)
const CP_SIZE={full:['한 쪽 통째','portrait',832/1216],big:['크게','square',1],wide:['가로로 길게','landscape',CP_R],small:['작게','square',1]};
const cpOri=z=>CP_SIZE[z][1],cpFull=pg=>pg.some(q=>q.z==='full');
// 짝 없는 작은 칸은 가로로 긴 칸으로 키운다
function cpFix(z){const out=[...z];for(let i=0;i<out.length;i++)if(out[i]==='small'){if(out[i+1]==='small')i++;else out[i]='wide';}return out;}
function cpCells(sizes){const L=CP_W-CP_M*2,out=[],z=cpFix(sizes);let y=CP_M;for(let i=0;i<z.length;i++){const n=z[i]==='small'?2:1,w=(L-CP_G*(n-1))/n,h=w/CP_SIZE[z[i]][2];for(let k=0;k<n;k++)out.push({x:CP_M+k*(w+CP_G),y,w,h,size:z[i]});i+=n-1;y+=h+CP_G;}return {cells:out,h:Math.round(y-CP_G+CP_M+26)};}
// 감독이 정한 쪽과 크기를 정리한다. 큰 그림이 하나도 없는 쪽은 주인공 칸을 키운다
function cpPlan(scenes){
  const pages=[];let last=null;scenes.forEach((s,i)=>{const p=+s.page>0?+s.page:null,z=CP_SIZE[s.size]?s.size:i%3?'wide':'full';let pg=pages.at(-1);
    if(!pg||(p!==null?p!==last:pg.length>=2)||pg.length>=4||z==='full'||cpFull(pg))pages.push(pg=[]);pg.push({i,z,hero:s.hero===true});last=p;});
  return pages.map(cpLead);}
function cpLead(pg){if(!pg.some(q=>q.z==='full'||q.z==='big')){const h=pg.find(q=>q.hero)||pg.find(q=>q.z==='wide')||pg[0];h.z=pg.length===1?'full':'big';}cpFix(pg.map(q=>q.z)).forEach((z,k)=>pg[k].z=z);return pg;}
// 주문한 쪽수에 맞춘다. 넘치면 통째 그림이 적은 이웃끼리 합치고(그래도 넘치면 마지막 쪽 앞에서 뺀다), 모자라면 칸 많은 쪽을 가른다
function cpFit(pages,n){const P=pages.map(g=>g.map(q=>({...q})));
  while(P.length>n){let k=-1,best=99;for(let i=0;i<P.length-1;i++){const g=[...P[i],...P[i+1]],c=g.length+g.filter(q=>q.z==='full').length*3;if(g.length<=4&&c<best){best=c;k=i;}}
    if(k<0){P.splice(n-1,P.length-n);break;}P.splice(k,2,[...P[k],...P[k+1]].map(q=>({...q,z:q.z==='full'?'big':q.z})));}
  while(P.length<n){const k=P.reduce((b,g,i)=>g.length>(P[b]?.length||1)?i:b,-1);if(k<0)break;const g=P[k],h=Math.ceil(g.length/2);P.splice(k,1,g.slice(0,h),g.slice(h));}
  return P.map(cpLead);}
// 받은 칸들 → 꼭 n쪽. notes는 다음 묶음에 넘길 쪽별 줄거리
function cpSeat(scenes,n){const pages=cpFit(cpPlan(scenes),n),sc=pages.flat().map(q=>scenes[q.i]);let i=0;
  return {scenes:sc,pages:pages.map(g=>g.map(q=>({...q,i:i++}))),notes:pages.map(g=>g.map(q=>String(scenes[q.i].scene_ko||scenes[q.i].prompt_natural||'').slice(0,60)).join(' / ').slice(0,150))};}
function comicPages(){return Math.max(1,parseInt(document.getElementById('pages').value)||4);}
function comicSeries(){const n=comicPages();if(BT){const b=BT,to=b.from+b.n-1;return `SERIES: one continuous comic of ${b.total} pages, made in parts. Produce ONLY pages ${b.from} to ${to} of ${b.total} now. YOU decide the panels: between ${b.n} and ${b.n*3} scenes in this part, 1 to 4 per page, and every one of these ${b.n} pages has at least one.
${BT_RULE.story.replaceAll('picture','page')}
${b.sheet?`CHARACTER SHEET (already decided, repeat it verbatim inside EVERY scene prompt, and return it unchanged):\n${b.sheet}`:'First write a "character_sheet": a compact English description of the protagonist(s), wardrobe, palette and rendering style that must be repeated verbatim inside EVERY scene prompt so the panels stay consistent.'}${b.done.length?`\nTHE STORY SO FAR, page by page (continue from here, never retell it):\n${b.done.map((t,i)=>`${i+1}. ${t}`).join('\n')}`:''}`;}
  return `SERIES: ${n} comic page${n>1?'s':''}. YOU decide the panels: between ${n} and ${n*3} scenes in total, 1 to 4 per page. ${PROG_HINT.story}
First write a "character_sheet": a compact English description of the protagonist(s), wardrobe, palette and rendering style that must be repeated verbatim inside EVERY scene prompt so the panels stay consistent.`;}
function comicPanelBlock(){
  if(!comicPanels())return '';const mono=naiCfg().comic==='mono',n=comicPages(),from=BT?BT.from:1,to=BT?from+BT.n-1:n;
  return `
=== COMIC MODE: ONE SCENE = ONE PANEL (overrides the orientation and page-text rules above) ===
The scenes are consecutive PANELS of one ${n>BT_COMIC?'':'short '}Korean comic of ${n} page${n>1?'s':''}. The app draws each panel separately, lays out the page and letters it in Korean itself.
LAYOUT IS YOUR DIRECTION. The owner wants the best pictures BIG and is bored by even grids. Every scene has "page" (${from} to ${to}, never going back) and "size":
- "full": the whole page is this one picture (tall 2:3), always alone on its page. Use it for the picture the owner most wants to stare at: the most beautiful, seductive, shocking or funny moment.
- "big": a square across the full page width. "wide": a letterbox strip across the page, for places and movement; heads and the key action stay in its middle band. "small": a half-width square, always two in a row, for a quick reaction or a hand.
- At least half of the pages, rounded up, are "full". Every other page is built around one "big". Never the same layout twice, never a page of equal panels. Few strong panels beat many weak ones.
- "hero": true on the best panel of each page.
- If the owner's order names a layout or a number of panels, obey it instead of these rules.
Panels read left to right, top to bottom.
- Tell it with pictures: every panel moves the story one beat (setup, push, turn, punch). Vary the shot. Never the same framing twice in a row. ${to<n?'The last panel of this part pulls the reader on to the next page; the story does not end yet.':'The final panel lands the joke or the blow.'}
- Each prompt draws ONE moment in ONE frame: no panels, no borders, no speech bubbles, no letters. Repeat the character_sheet wording in every panel so faces and clothes stay the same. Leave some calm background beside or above the heads for a bubble.${mono?'\n- Black-and-white: put "monochrome, greyscale, screentones" in prompt_tags and "black-and-white ink manga art with screentone" in prompt_natural of every panel.':''}
- "talk": 0 to 2 lines spoken in the panel, in speaking order. "text" is natural spoken Korean, at most 22 characters. "side" is where that speaker stands in the picture you described ("left" or "right"). "kind" is "say", "think" or "shout". A "full" picture carries at most one line, or none.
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
async function cpCompose(panels,{title='',no=1}={}){
  await cpFonts();const {cells,h}=cpCells(panels.map(q=>q.size||'wide')),k=document.createElement('canvas'),g=k.getContext('2d'),head=no===1&&title?74:0;k.width=CP_W;k.height=h+head;g.fillStyle='#fff';g.fillRect(0,0,k.width,k.height);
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

// runAll이 장면(=칸)을 하나씩 넘긴다. 감독이 정한 대로 쪽 카드에 앉힌다
function comicScene(ctx,plan,scene,si,who){
  const L=plan._cpl=plan._cpl||cpPlan(plan.scenes),p=L.findIndex(g=>g.some(q=>q.i===si)),k=L[p].findIndex(q=>q.i===si);ctx._cp=ctx._cp||new Map();
  for(const eng of ctx.engines){const key=(plan._cpid=plan._cpid||Math.random())+eng+p;let pg=ctx._cp.get(key);
    if(!pg){pg=cpPage(ctx,plan,p,L[p].map(q=>q.z),eng,who);ctx._cp.set(key,pg);}
    const q=pg.panels[k];q.scene=scene;{const w=wcNote(()=>pg.panels.map(x=>x.scene)),o=pg.slot.querySelector('.wc-sent');if(w)o?o.replaceWith(w):pg.slot.append(w);}q.ori=cpOri(q.size);ctx.addJob();cpDraw(pg,q,ctx.signal).finally(()=>{pg.left--;if(ctx.isLive())ctx.tick(pg.left===0);});}
}
function cpPage(ctx,plan,p,sizes,eng,who){
  const slot=el('div','img-card cp-page'),im=document.createElement('img'),lab=el('div','lab'),st=el('span','',''),row=el('div','cp-row');im.alt=`${plan.title||'만화'} ${p+1}쪽`;
  const pg={slot,im,st,eng,no:p+1,left:sizes.length,title:plan.title||'',sheet:plan.character_sheet||'',panels:sizes.map(size=>({scene:{},raw:null,size})),fname:safeName(`${plan.title||'만화'}_${String(p+1).padStart(plan._total>99?3:2,'0')}`),live:ctx.isLive};
  st.textContent=`✍️ ${String(who||'').replace(/\s*\$[\d.].*$/,'')} · 🖼️ ${engLabel(eng)} · ${p+1}/${plan._total||plan._cpl.length}쪽`;const whole=()=>im.src&&showModal(im.src,pg.fname);im.style.cursor='zoom-in';im.title='칸을 누르면 그 그림만 크게 본다';
  im.onclick=e=>{const b=im.getBoundingClientRect(),k=im.naturalWidth/b.width,x=(e.clientX-b.left)*k,y=(e.clientY-b.top)*k-(pg.no===1&&pg.title?74:0),i=cpCells(pg.panels.map(q=>q.size)).cells.findIndex(c=>x>=c.x&&x<=c.x+c.w&&y>=c.y&&y<=c.y+c.h),q=pg.panels[i];q?.raw?showModal(q.raw,`${pg.fname}_${i+1}`):whole();};
  pg.panels.forEach((q,i)=>{const b=el('button','btn-sm',`${i+1}컷 ✏️`);b.title='이 칸의 말풍선을 고치거나 그림만 다시 그린다';b.onclick=()=>cpEdit(pg,q,i);q.btn=b;row.appendChild(b);});
  const z=el('button','btn-sm','🔍'),d=el('button','btn-sm','💾');z.onclick=whole;z.title='이 쪽 전체를 크게';d.onclick=()=>im.src&&askSave(im.src,pg.fname);row.append(z,d);lab.append(st,row);slot.append(im,lab);
  {const ref=!!((typeof gmRefList==='function'&&gmRefList().length)||(typeof mimic!=='undefined'&&mimic.b64));for(const q of pg.panels)(window.PB_PICS=window.PB_PICS||[]).push({slot:{get isConnected(){return slot.isConnected;},get _raw(){return q.raw;},querySelector:()=>q.raw?{src:q.raw}:null},c:{get scene(){return q.scene;},title:pg.title,eng,vidRef:ref}});} // 비디오로 가져갈 때는 칸 원본
  
  let box=ctx.gal.querySelector('.cp-pages');if(!box){box=el('div','cp-pages');ctx.gal.appendChild(box);}box.appendChild(slot);cpRender(pg);return pg;}
async function cpDraw(pg,q,signal){
  q.err='';q.busy=true;cpMark(q);
  try{const u=await genImage(pg.eng,q.scene,q.ori,signal),im=await pgImg(u);if(q.raw)q.old={raw:q.raw,im:q.im};q.raw=u;q.im=im;}
  catch(e){if(signal?.aborted){if(!q.im)q.err='멈췄다';return;}if(q.im)showToast('❌ '+e.message);else q.err=e.message;}
  finally{q.busy=false;cpMark(q);await cpRender(pg);}} // 쪽까지 짜여야 끝난 것이다. 덜 짠 쪽이 저장되지 않게
function cpMark(q){if(q.btn){q.btn.classList.toggle('bad',!!q.err);q.btn.disabled=!!q.busy;q.btn.title=q.err||'이 칸의 말풍선을 고치거나 그림만 다시 그린다';}}
// 칸이 올 때마다 다시 짠다. 겹치면 마지막 것만
function cpRender(pg){pg.want=true;return pg.run=pg.run||(async()=>{while(pg.want){pg.want=false;await new Promise(r=>setTimeout(r,60));
    try{const u=await cpCompose(pg.panels,{title:pg.title,no:pg.no}),was=pg.im.src;pg.im.src=u;const L=LIGHT.find(x=>x.src===was);if(L)L.src=u;else LIGHT.push({src:u,fname:pg.fname});if(was)setTimeout(()=>URL.revokeObjectURL(was),30000);}
    catch(e){showToast('⚠️ 쪽을 못 짰다: '+e.message);}}
  pg.run=null;const done=pg.panels.every(q=>q.im);if(done&&!pg.saved&&document.getElementById('autoSave')?.checked){pg.saved=true;saveImage(pg.im.src,pg.fname,false);}})();}
function cpEdit(pg,q,i){const t=cpTalk(q.scene);
  oneEdit({title:`${pg.no}쪽 ${i+1}컷`,pic:q.raw,err:q.err,fields:[['cap','해설 상자',q.scene.cap_ko||'',1],['a','말풍선 1',t[0]?.text||'',1],['b','말풍선 2',t[1]?.text||'',1],['size','칸 크기',q.size,Object.entries(CP_SIZE).map(([k,v])=>[k,v[0]])]],
    text:v=>{if(CP_SIZE[v.size]){q.size=v.size;q.ori=cpOri(v.size);}q.scene.cap_ko=v.cap;q.scene.talk=[v.a,v.b].map((x,j)=>({side:j?'right':'left',kind:'say',...t[j],text:x})).filter(x=>x.text.trim());cpRender(pg);},
    draw:async note=>{const s=await oneRewrite(q.scene,note);q.scene=s;await cpDraw(pg,q);},
    undo:q.old&&(()=>{const o=q.old;q.old={raw:q.raw,im:q.im};q.raw=o.raw;q.im=o.im;cpRender(pg);})});}
