/* 🖼️ 한 쪽 = 그림 파일 하나. AI가 그린 그림에 한글을 앱이 직접 얹는다 (AI에게 한글을 쓰게 하면 깨진다).
   그림책·만화: 그림 아래 종이 띠에 글. 잡지: 그림의 빈자리에 글, 빈자리가 없으면 아래 띠. */
const PG_SERIF='"Noto Serif KR",serif',PG_RAW=new Map(); // 완성 쪽 → 글 없는 원본
function pgClean(t){return String(t||'').replace(/\(\(([\s\S]+?)\)\)/g,'($1)').replace(/\*\*([^*]+)\*\*/g,'$1').replace(/^#+\s*/gm,'').replace(/\n{2,}/g,'\n').trim();}
// 낱말 단위로 접고, 한 낱말이 칸보다 길면 글자에서 끊는다
function pgWrap(g,text,w){const out=[];for(const para of pgClean(text).split('\n')){let line='';for(const word of para.split(/\s+/)){const t=line?line+' '+word:word;if(g.measureText(t).width<=w){line=t;continue;}if(line)out.push(line);line='';for(const ch of word){if(g.measureText(line+ch).width>w){out.push(line);line='';}line+=ch;}}if(line)out.push(line);}return out;}
function pgImg(u){return new Promise((res,rej)=>{const i=new Image();if(/^https:/.test(u))i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=()=>rej(new Error('그림을 못 읽었다'));i.src=u;});}
// 글 덩어리 배치: [{t,font크기,굵기,간격}] → 줄 목록과 높이
function pgLay(g,blocks,w){let y=0;const lines=[];for(const b of blocks){if(!b.t)continue;g.font=`${b.w} ${b.s}px ${PG_SERIF}`;for(const l of pgWrap(g,b.t,w)){y+=b.s*b.lh;lines.push({l,y:y-b.s*(b.lh-1)*.6,b});}y+=b.s*b.gap;}return {lines,h:y};}
function pgDraw(g,lay,x,y,w,color,align,shadow){g.textAlign=align;g.fillStyle=color;for(const {l,y:dy,b} of lay.lines){g.font=`${b.w} ${b.s}px ${PG_SERIF}`;g.globalAlpha=b.a||1;if(shadow){g.shadowColor=shadow;g.shadowBlur=b.s*.45;}g.fillText(l,align==='right'?x+w:x,y+dy);}g.globalAlpha=1;g.shadowBlur=0;}
async function pagePng(url,{kind='book',kick='',head='',body='',no=0}={}){
  if(!pgClean(head+body+kick))return url;
  const im=await pgImg(url);try{await Promise.all([document.fonts.load(`700 30px ${PG_SERIF}`,'가'),document.fonts.load(`400 20px ${PG_SERIF}`,'가')]);}catch(e){}
  const k=Math.max(1,1000/im.naturalWidth),W=Math.round(im.naturalWidth*k),H=Math.round(im.naturalHeight*k),c=document.createElement('canvas'),g=c.getContext('2d'),u=Math.sqrt(W*H)/1000;
  const blocks=(s=1)=>[{t:kick,s:17*u*s,w:600,lh:1.5,gap:.5,a:.8},{t:head,s:(kind==='mag'?44:31)*u*s,w:700,lh:1.28,gap:.4},{t:body,s:(kind==='mag'?21:25)*u*s,w:400,lh:kind==='mag'?1.62:1.7,gap:.2,a:.94}];
  const strip=()=>{const p=Math.round(W*.065),lay=(g.canvas.width=W,pgLay(g,blocks(),W-p*2)),S=Math.round(lay.h+p*1.5);c.height=H+S;g.fillStyle=kind==='mag'?'#141114':'#f7f1e5';g.fillRect(0,0,W,H+S);g.drawImage(im,0,0,W,H);pgDraw(g,lay,p,H+p*.7,W-p*2,kind==='mag'?'#efe7dc':'#2a2124','left');if(no){g.font=`400 ${15*u}px ${PG_SERIF}`;g.textAlign='right';g.globalAlpha=.55;g.fillText(String(no),W-p,H+S-p*.35);g.globalAlpha=1;}};
  let zone=null;if(kind==='mag')try{zone=gmTextZone(im,true);}catch(e){}
  if(!zone||zone.s>.8)strip();
  else{c.width=W;c.height=H;const z=GM_ZONES[zone.zone],p=W*.05,w=(z[2]-z[0])*W-p*.4,max=(z[3]-z[1])*H;let lay=null;
    for(const s of [1,.9,.8,.7]){lay=pgLay(g,blocks(s),w);if(lay.h<=max)break;}
    if(lay.h>max*1.12)strip(); // 줄여도 넘치면 얼굴을 덮지 말고 아래로
    else{g.drawImage(im,0,0,W,H);const right=/r$/.test(zone.zone),top=/^t/.test(zone.zone);pgDraw(g,lay,right?W-p-w:p,top?p*.8:H-p*.9-lay.h,w,zone.dark?'#3b1722':'#fff',right?'right':'left',zone.dark?'rgba(255,255,255,.7)':'rgba(0,0,0,.65)');}}
  const blob=await new Promise((res,rej)=>{try{c.toBlob(b=>b?res(b):rej(new Error('쪽을 못 만들었다')),'image/png');}catch(e){rej(e);}});
  const out=URL.createObjectURL(blob);PG_RAW.set(out,url);return out;}
