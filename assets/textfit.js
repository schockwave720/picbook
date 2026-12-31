/* 걸림 — 글씨를 그림의 빈틈에 녹인다.
   그림을 40px로 줄여 칸마다 '복잡도'(밝기 변화량)를 재고, 가장 한산한 자리(하늘·벽·바닥·옆 여백)를 고른다.
   그 자리가 밝으면 먹색 글씨, 어두우면 흰 글씨. 띠·진한 그라데이션 없이 옅은 그림자만. */
const GM_ZONES={ // [x0,y0,x1,y1] 그림 비율, v=세로쓰기
  bl:[.04,.66,.56,.96],br:[.44,.66,.96,.96],tl:[.04,.04,.56,.34],tr:[.44,.04,.96,.34],
  lv:[.03,.05,.24,.64,1],rv:[.76,.05,.97,.64,1]
};
function gmTextZone(img,flat){ // flat: 세로쓰기 자리는 빼고
  const W=40,H=Math.max(8,Math.round(40*img.naturalHeight/Math.max(1,img.naturalWidth)));
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(img,0,0,W,H);const d=g.getImageData(0,0,W,H).data;  // 교차 출처 그림이면 여기서 throw → 기본 자리
  const L=new Float32Array(W*H),S=new Uint8Array(W*H);
  for(let i=0;i<W*H;i++){const r=d[i*4],g=d[i*4+1],b=d[i*4+2];L[i]=(0.299*r+0.587*g+0.114*b)/255;
    S[i]=(r>95&&g>40&&b>20&&r>g&&g>b&&r-g>12&&r-b>25)?1:0;} // 살결 — 얼굴·몸은 매끈해서 '한산'해 보이니 따로 막는다
  const E=new Float32Array(W*H);
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;E[i]=Math.abs(L[i+1]-L[i-1])+Math.abs(L[i+W]-L[i-W]);}
  const land=img.naturalWidth>img.naturalHeight*1.15;let best=null;
  for(const [k,z] of Object.entries(GM_ZONES)){
    if(z[4]&&(land||flat))continue; // 가로 그림엔 세로 기둥 말고
    const x0=Math.floor(z[0]*W),x1=Math.ceil(z[2]*W),y0=Math.floor(z[1]*H),y1=Math.ceil(z[3]*H);
    let e=0,l=0,l2=0,sk=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*W+x;e+=E[i];l+=L[i];l2+=L[i]*L[i];sk+=S[i];n++;}
    const m=l/n,v=Math.max(0,l2/n-m*m);
    const s=e/n+Math.sqrt(v)*0.8+(sk/n)*2.5+(k==='bl'||k==='br'?-0.01:0); // 아래쪽을 살짝 편애 (화보 관례)
    if(!best||s<best.s)best={k,s,m};
  }
  return best?{zone:best.k,dark:best.m>0.58,s:best.s}:null;
}
function gmApplyZone(cap,img){
  if(cap._home&&cap.parentNode!==cap._home)cap._home.appendChild(cap); // 전에 아래로 뺐던 글씨는 제자리로
  let r=null;try{r=gmTextZone(img);}catch(e){}
  if(!r)r={zone:'bl',dark:false};
  // 빈 자리가 없다(어디 올려도 얼굴·몸·복잡한 무늬를 덮는다) → 그림을 훼손하지 말고 그림 밖 아래로
  if(r.s>0.8){r={zone:'below',dark:false};const pic=cap.closest('.gs-pic');if(pic&&pic.parentNode){cap._home=pic;pic.parentNode.insertBefore(cap,pic.nextSibling);}}
  cap.dataset.zone=r.zone;cap.classList.toggle('ink-dark',r.dark);cap.classList.add('zoned');
}
