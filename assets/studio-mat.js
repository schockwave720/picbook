/* 걸림 편집국 — 📎 재료 올리기
   그림을 올리면 그 그림이 한 쪽의 사진이 되고, 편집장이 그걸 보고 논평한다.
   글(txt·md·docx·pdf·html)을 올리면 그 글이 지면의 재료가 된다 — 인용·패러디·장면 뽑기. */
GS.mat={imgs:[],texts:[]};
const GM_MAT_MAX_IMG=8,GM_MAT_MAX_TXT=15000;

function gmRefList(){return GS.mat.imgs.length?GS.mat.imgs:(typeof refImage!=='undefined'&&refImage?[refImage]:[]);}
function gmAsis(){return pbMode()==='mag'&&!!document.getElementById('gsMatAsis')?.checked&&GS.mat.imgs.length>0;}
// 형의 주문(지시 + 참조 글·그림)을 텍스트 AI 지시문 맨 위에 박는다 — 그림책·잡지책 공통
const GM_NO_DRIFT='Do NOT add subjects the owner did not ask for. In particular: no courts, judges, trials, lawsuits, prosecutors, verdicts, sentencing, police lineups, government offices or news anchors — and no mock-institutional parody (court rulings, official notices, academic papers) — unless the owner\'s words ask for it.';
function pbRefLaw(seed){
  const t=typeof gsMatText==='function'?gsMatText():'',n=GS.mat?.imgs?.length||0;
  let s=`=== THE OWNER'S ORDER — this is the job. Obey it literally and completely BEFORE any style, voice or habit of yours ===\nINSTRUCTION (verbatim): ${seed||'(none — follow the references)'}\nEvery scene must visibly show what the instruction names: its people, actions, clothes, place, time, objects and mood. If the instruction gives dialogue, use it.\n`;
  if(t)s+=`REFERENCE TEXT (owner-uploaded — the story you must draw): follow ITS world, ITS named characters (as fictional adults 21+), places, objects and the ORDER of events. Split it into beats; scene k = beat k. Keep names and key lines; do not invent a different story.\n---\n${t}\n---\n`;
  if(n)s+=`REFERENCE PICTURES: ${n} attached. Reproduce them: the art style and rendering, each character's look (hair, face type, body, outfit — fictional adults 21+, never identify anyone), the colour palette, the light, the background and the mood. Write those concretely into EVERY prompt_tags and prompt_natural so the painter can copy the look.\n`;
  return s+GM_NO_DRIFT+'\n=== END OF THE OWNER\'S ORDER ===\n\n';
}
function gsMatN(){return gmAsis()?Math.min(GM_MAT_MAX_IMG,GS.mat.imgs.length):GS.n;}
// 참고 그림 → NovelAI V5 정밀 참조(인물+화풍). 형이 엔진실에서 직접 넣은 참조는 건드리지 않는다
function gmNaiRef(){
  if(typeof mimic==='undefined')return;const on=document.getElementById('gsMatNai')?.checked&&GS.mat.imgs.length&&!gmAsis();
  const mm=document.getElementById('mimicMode'),rk=document.getElementById('refKind');
  if(on&&(!mimic.b64||mimic._auto)){const u=GS.mat.imgs[0].url;mimic.dataUrl=u;mimic.b64=u.split(',')[1];mimic._auto=true;if(mm)mm.value='char';if(rk)rk.value='charstyle';}
  else if(!on&&mimic._auto){mimic.dataUrl=null;mimic.b64=null;mimic._auto=false;if(mm)mm.value='off';}
}
function gsMatHas(){return GS.mat.imgs.length>0||GS.mat.texts.length>0;}
function gsMatText(){
  let all='';for(const t of GS.mat.texts){all+=`\n--- ${t.name} ---\n${t.text.trim()}\n`;}
  if(all.length>GM_MAT_MAX_TXT)all=all.slice(0,GM_MAT_MAX_TXT)+'\n…(이하 생략)';
  return all;
}
function gsMatBlock(spread){
  if(!gsMatHas())return '';
  let s='=== OWNER\'S UPLOADED MATERIAL (build the pages FROM this — it outranks your own ideas; the TOPIC line, if any, tells you the angle) ===\n';
  const n=GS.mat.imgs.length;
  if(n&&spread&&gmAsis()){
    s+=`PICTURES: the owner uploaded ${n} picture${n>1?'s':''}, attached in order. Page k IS uploaded picture k — it will be printed as-is, so:
- Look hard. Write that page's headline, quote and 논평 about what is ACTUALLY visible in that picture: garment, fabric, pose, curves, gaze, light, setting, the one detail a dirty eye locks onto. Describe it so the reader sees it twice — once in the picture, once filthier in the words.
- Still give orientation (match the picture's real shape), prompt_tags and prompt_natural that recreate the same picture's vibe, so the owner can 🔄 reshoot it.
- Treat everyone in the pictures as fictional adult models: never name, identify or guess who they are. If a picture shows someone who looks under 21, do not sexualize it — headline "반려", body one line saying why.\n`;
  } else if(n){
    s+=`REFERENCE PICTURES: the owner uploaded ${n} reference picture${n>1?'s':''} (attached). Recreate what they show in YOUR new pictures: the art style / rendering, the people (hair, face type, body, outfit — as fictional adults 21+, never identify anyone), the colour palette, the light, the background and mood. Describe those concretely in prompt_tags and prompt_natural of EVERY page so any painter can reproduce the look.\n`;
  }
  const t=gsMatText();
  if(t)s+=`TEXT (document / novel / notes the owner uploaded — follow ITS world, ITS characters and ITS order of events; pages go in story order; mine it: lift its best lines as quotes, parody its voice, turn its hottest scenes into the pictures, keep its characters and setting; characters become fictional adults 21+):\n${t}\n`;
  return s+'=== END MATERIAL ===\n';
}

// ── 파일 읽기 ──
function gmReadAsDataURL(f){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(f);});}
async function gmShrink(dataUrl,max=1536){ // 편집장에게 보낼 사본만 줄인다 (원본은 지면용)
  try{const im=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=dataUrl;});
    const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));
    const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    return {base64:c.toDataURL('image/jpeg',0.9).split(',')[1],mimeType:'image/jpeg',w:im.naturalWidth,h:im.naturalHeight};
  }catch(e){return {base64:dataUrl.split(',')[1],mimeType:(dataUrl.match(/^data:([^;]+)/)||[])[1]||'image/png',w:0,h:0};}
}
function gmXmlText(xml){
  return xml.replace(/<w:tab\/>/g,'\t').replace(/<w:br\/>/g,'\n').replace(/<\/w:p>/g,'\n').replace(/<[^>]+>/g,'')
    .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
}
async function gmDocx(f){
  if(typeof JSZip==='undefined')throw new Error('docx 해독기(JSZip) 로드 실패');
  const z=await JSZip.loadAsync(await f.arrayBuffer());const x=z.file('word/document.xml');
  if(!x)throw new Error('docx 본문이 없다');return gmXmlText(await x.async('string'));
}
let gmPdfLib=null;
async function gmPdf(f){
  if(!gmPdfLib){
    await new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=res;s.onerror=()=>rej(new Error('PDF 해독기 로드 실패 — txt로 저장해서 올려라'));document.head.appendChild(s);});
    gmPdfLib=window.pdfjsLib;gmPdfLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  const doc=await gmPdfLib.getDocument({data:await f.arrayBuffer()}).promise;let out='';
  for(let p=1;p<=doc.numPages&&out.length<GM_MAT_MAX_TXT*1.2;p++){const c=await(await doc.getPage(p)).getTextContent();out+=c.items.map(i=>i.str+(i.hasEOL?'\n':' ')).join('')+'\n';}
  if(!out.trim())throw new Error('PDF에 글자가 없다 (스캔본?) — 그림으로 올려라');
  return out;
}
async function gsMatAdd(files){
  for(const f of files){
    try{
      const nm=f.name||'붙여넣기',ext=(nm.split('.').pop()||'').toLowerCase();
      if(f.type.startsWith('image/')){
        if(GS.mat.imgs.length>=GM_MAT_MAX_IMG){showToast(`⚠️ 그림은 ${GM_MAT_MAX_IMG}장까지`);continue;}
        const url=await gmReadAsDataURL(f);const sm=await gmShrink(url);
        GS.mat.imgs.push({name:nm,url,base64:sm.base64,mimeType:sm.mimeType,w:sm.w,h:sm.h});
      } else {
        let text;
        if(ext==='docx')text=await gmDocx(f);
        else if(ext==='pdf'||f.type==='application/pdf')text=await gmPdf(f);
        else if(/^(txt|md|markdown|csv|json|srt|html?|xml)$/.test(ext)||f.type.startsWith('text/')){text=await f.text();if(/^html?$/.test(ext))text=new DOMParser().parseFromString(text,'text/html').body.innerText;}
        else throw new Error('못 읽는 형식 — 그림, txt, md, docx, pdf, html만');
        text=text.replace(/\r/g,'').replace(/\n{3,}/g,'\n\n').trim();
        if(!text)throw new Error('빈 문서');
        GS.mat.texts.push({name:nm,text});
      }
    }catch(e){showToast('❌ '+(f.name||'파일')+': '+e.message);}
  }
  gsMatRender();
}
function gsMatRender(){
  const L=gs$('gsMatList');if(!L)return;L.replaceChildren();
  GS.mat.imgs.forEach((m,i)=>{const c=document.createElement('div');c.className='gs-matc img';
    c.innerHTML=`<img alt=""><span>${i+1}쪽</span><button title="빼기">✕</button>`;c.querySelector('img').src=m.url;
    c.querySelector('button').onclick=()=>{GS.mat.imgs.splice(i,1);gsMatRender();};L.appendChild(c);});
  GS.mat.texts.forEach((t,i)=>{const c=document.createElement('div');c.className='gs-matc txt';
    c.innerHTML=`<b>📄</b><span></span><small>${t.text.length.toLocaleString()}자</small><button title="빼기">✕</button>`;c.querySelector('span').textContent=t.name;
    c.querySelector('button').onclick=()=>{GS.mat.texts.splice(i,1);gsMatRender();};L.appendChild(c);});
  const n=GS.mat.imgs.length,tl=GS.mat.texts.reduce((a,t)=>a+t.text.length,0);
  const h=gs$('gsMatHint');if(h)h.textContent=n?(gmAsis()?`그림 ${n}장 → 지면 ${Math.min(n,GM_MAT_MAX_IMG)}쪽에 그대로 싣고 논평만`:`그림 ${n}장 → 화풍·인물·색감·배경을 닮게 새로 그린다`)+(tl?` · 글 ${tl.toLocaleString()}자 → 세계관·인물·순서대로`:''):tl?`글 ${tl.toLocaleString()}자 → 그 세계관·인물·이야기 순서대로 장면을 짠다`:'';
}
function gsMatInit(){
  document.getElementById('gsMatAsis')?.addEventListener('change',gsMatRender);
  const inp=gs$('gsMatIn'),box=gs$('gsMat');if(!inp||!box)return;
  inp.onchange=()=>{gsMatAdd([...inp.files]);inp.value='';};
  ['dragenter','dragover'].forEach(ev=>box.addEventListener(ev,e=>{e.preventDefault();box.classList.add('over');}));
  ['dragleave','drop'].forEach(ev=>box.addEventListener(ev,e=>{e.preventDefault();box.classList.remove('over');}));
  box.addEventListener('drop',e=>{if(e.dataTransfer?.files?.length)gsMatAdd([...e.dataTransfer.files]);});
  gs$('seed2')?.addEventListener('paste',e=>{const fs=[...(e.clipboardData?.files||[])];if(fs.length){e.preventDefault();gsMatAdd(fs);}});
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(gsMatInit,80)):setTimeout(gsMatInit,80);
