/* 걸림 편집국 — 📎 재료 올리기
   그림을 올리면 그 그림이 한 쪽의 사진이 되고, 편집장이 그걸 보고 논평한다.
   글(txt·md·docx·pdf·html)을 올리면 그 글이 지면의 재료가 된다 — 인용·패러디·장면 뽑기. */
GS.mat={imgs:[],texts:[]};
const GM_MAT_MAX_IMG=8,GM_MAT_MAX_TXT=15000;

function gmRefList(){return GS.mat.imgs.length?GS.mat.imgs:(typeof refImage!=='undefined'&&refImage?[refImage]:[]);}
function gmAsis(){return pbMode()==='mag'&&!!document.getElementById('gsMatAsis')?.checked&&GS.mat.imgs.length>0;}
// 형의 주문(지시 + 참조 글·그림)을 텍스트 AI 지시문 맨 위에 박는다 — 그림책·잡지책 공통
const GM_NO_DRIFT='STAY ON TOPIC: every word and every picture comes from the owner\'s instruction and uploaded material only. Add no unrelated subjects, settings, institutions, puns or meta-jokes of your own. NEVER copy, quote or paraphrase any wording of these instructions (slogans, rule names, examples) into your output — write fresh lines about THIS topic and THESE pictures.';
// 📏 실사 화가는 실제 사람 비례로 — 그림 AI에 보내기 직전에 붙인다
const GM_PHOTO_ENG=/^(rp|civzimg|krea3)/;
const GM_PHOTO_WORD=/photo|realis|실사|사진|cinematic|dslr|35mm|film still|raw/i;
function gmIsPhoto(eng,scene){
  if(/^nai/.test(eng))return false;
  if(GM_PHOTO_ENG.test(eng))return true;
  const x=typeof xEngs==='function'?xEngs().find(y=>y.id===eng):null;
  if(x&&/real|juggernaut|lustify|photon|epic|semi/i.test((x.label||'')+' '+(x.model||'')))return true;
  const st=(document.getElementById('styleText')?.value||'')+' '+(scene.prompt_natural||'')+' '+(scene.prompt_tags||'');
  return GM_PHOTO_WORD.test(st);
}
function gmAnatomy(eng,scene){
  if(!scene||!gmIsPhoto(eng,scene))return scene;
  return {...scene,
    prompt_natural:(scene.prompt_natural||'')+' Anatomy: true-to-life adult human proportions — head about 1/7.5 of body height, shoulders, waist, hips, arms and legs in realistic ratios, natural joint angles, correctly formed hands with five fingers; curves stay within what a real body can have.',
    prompt_tags:(scene.prompt_tags||'')+', realistic proportions, anatomically correct, natural body proportions, detailed hands, five fingers',
    negative:(scene.negative?scene.negative+', ':'')+'bad anatomy, distorted proportions, elongated torso, elongated neck, oversized head, tiny head, extra limbs, extra fingers, fused fingers, unnatural pose, exaggerated proportions'};
}
// 🎬 아트디렉션 — 형의 지시(2026-12-31): 화려함보다 개성, 과장보다 정확한 인체, 평범한 포즈보다 이야기
const GM_ART_DIR=`ART DIRECTION (you are the art director and an editorial fashion illustrator — apply to every picture):
- Never a bland, generic image. Each picture is a high-end editorial piece with an original composition and a mature aesthetic.
- Everyone is a fictional adult aged 21 or older.
- Correct human anatomy: accurate proportions, natural poses, correctly drawn hands, a balanced full-body silhouette. For photographic or realistic styles, match the proportions of a real person (head about 1/7.5 of body height; shoulders, waist, hips and limbs in true-to-life ratios; curves only as far as a real body goes).
- Catch the person in the middle of actually doing something. No front-facing souvenir-photo poses.
- Use foreground/background depth, bold diagonal composition, cinematic lighting and the texture of the clothing fabric.
- Mature allure and sharp fashion sense, never timid.
- Vary the person, era, place, camera position and art style from picture to picture and from run to run.
- TURN IT UP: the owner wants to gasp. Take what the order asks for and make it the loudest thing in the frame, further than a cautious artist would dare. Name the order's main quality (seductive, funny, terrifying, grand, sad) and push every lever that serves it: the peak instant, a daring camera height and closeness, a strong silhouette, a twisting pose, a locked gaze, an open expression, wind, rain, strained fabric, hard light and shadow. It must read at thumbnail size. A polite, average, catalogue-like version is a failure.
- When the order is sensual, sensuality is the subject, not decoration: body language, eye contact, closeness and fabric carry the heat, as far as the owner's heat setting allows and no further.
- Turn up the staging only: no broken anatomy, nobody who could read as under 21, no act or person the order does not ask for. If a reference is a photo of a real person, that person stays clothed and is not sexualized.
- Core: personality over glitter, bold staging on accurate anatomy, one picture with a living story over an ordinary pose.
`;
function pbRefLaw(seed){
  const t=typeof gsMatText==='function'?gsMatText():'',n=GS.mat?.imgs?.length||0;
  let s=`=== THE OWNER'S ORDER — this is the job. Obey it literally and completely BEFORE any style, voice or habit of yours ===\nINSTRUCTION (verbatim): ${seed||'(none — follow the references)'}\nEvery scene must visibly show what the instruction names: its people, actions, clothes, place, time, objects and mood. If the instruction gives dialogue, use it.\nACTION FIRST: if the instruction names an action or pose, each picture shows it happening at its clearest instant, never the moment before or after and never a softer substitute. Spell it out as body mechanics (who, which hand or limb, touching what, position, direction of gaze). In prompt_natural it is the first sentence. In prompt_tags it comes right after the count tags as 1.3::action tag::, with the framing (full body, cowboy shot, close-up) that lets it be seen. Before answering, compare every scene with the instruction and fix whatever is missing.\n`;
  s+=wcBlock();
  if(t)s+=gmRefTextRule(t);
  if(n)s+=gmRefPicsRule(n);
  return s+GM_NO_DRIFT+'\n=== END OF THE OWNER\'S ORDER ===\n\n'+GM_ART_DIR+'\n';
}

// 📎 참고 자료를 어떻게 쓸지는 텍스트 AI가 형의 지시를 보고 정한다 (버튼 없음)
function gmRefPicsRule(n){return `REFERENCE PICTURES: ${n} attached — LOOK at them closely first. Then decide, from the owner's instruction, how to use them, and put that choice in the JSON as "ref_use":
- "edit": the owner wants THIS picture itself reworked (words like 고쳐, 다듬어, 바꿔, 수정, 이 그림에서, 여기서, 그대로 두고). Keep its composition, pose, framing and palette; change only what the instruction asks. The first uploaded picture becomes the base image.
- "character": the same character(s) or situation, re-staged — keep each character's look (hair, face type, body, outfit) and the art style, put them where the instruction says.
- "vibe": borrow only the mood, palette, light, texture and rendering; the people and scene come from the instruction.
Default when the instruction is silent: "character" if it is about the same people, otherwise "vibe". Whatever you choose, write the borrowed look concretely (style, palette, light, hair, outfit, body) into EVERY prompt_tags and prompt_natural. Everyone is a fictional adult 21+; never identify a real person.
`;}
function gmRefTextRule(t){return `REFERENCE TEXT (owner-uploaded) — READ IT ALL first, then decide what it is:
- a STORY / scenes / script → follow ITS world, ITS named characters (fictional adults 21+), places, objects and the ORDER of events; split it into beats, scene k = beat k, keep names and key lines; do not invent a different story.
- a CHARACTER sheet / persona / profile / chat log → that character is the star AND the narrator: every picture shows them as described, and ALL Korean text (commentary, headline, captions) is written IN THEIR VOICE — their diction, temperament, worldview, speech habits — as they would react to each scene.
- notes / a setting / a world bible → build the scenes inside that world.
The owner's instruction says what to do with it; where the instruction is silent, the text decides.
---
${t}
---
`;}
// 텍스트 AI가 고른 ref_use → NovelAI 참조 방식 (edit = img2img, character = 정밀 참조 인물+화풍, vibe = 정밀 참조 화풍)
function gmApplyRefUse(plan){
  try{
    if(typeof mimic==='undefined'||!plan||!GS.mat?.imgs?.length||gmAsis())return;
    if(document.getElementById('gsMatNai')&&!document.getElementById('gsMatNai').checked)return;
    if(mimic.b64&&!mimic._auto)return; // 형이 직접 넣은 참조는 그대로
    const use=String(plan.ref_use||'character').toLowerCase();
    const mm=document.getElementById('mimicMode'),rk=document.getElementById('refKind'),st=document.getElementById('mimicStr');
    const u=GS.mat.imgs[0].url;mimic.dataUrl=u;mimic.b64=u.split(',')[1];mimic._auto=true;
    if(use==='edit'){if(mm)mm.value='i2i';if(st)st.value='0.55';}
    else{if(mm)mm.value='char';if(rk)rk.value=use==='vibe'?'style':'charstyle';}
    GS.refUse=use;
  }catch(e){}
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
  let all='';for(const t of GS.mat.texts){if(wcIsCard(t))continue;all+=`\n--- ${t.name} ---\n${t.text.trim()}\n`;}
  if(all.length>GM_MAT_MAX_TXT)all=all.slice(0,GM_MAT_MAX_TXT)+'\n…(이하 생략)';
  return all;
}
function gsMatBlock(spread){
  const wc=wcBlock();if(!gsMatHas())return '';
  let s='=== OWNER\'S UPLOADED MATERIAL (build the pages FROM this — it outranks your own ideas; the TOPIC line, if any, tells you the angle) ===\n';
  s+=wc;const n=GS.mat.imgs.length;
  if(n&&spread&&gmAsis()){
    s+=`PICTURES: the owner uploaded ${n} picture${n>1?'s':''}, attached in order. Page k IS uploaded picture k — it will be printed as-is, so:
- Look hard. Write that page's headline, quote and 논평 about what is ACTUALLY visible in that picture: garment, fabric, pose, curves, gaze, light, setting, the one detail a dirty eye locks onto. Describe it so the reader sees it twice — once in the picture, once filthier in the words.
- Still give orientation (match the picture's real shape), prompt_tags and prompt_natural that recreate the same picture's vibe, so the owner can 🔄 reshoot it.
- Treat everyone in the pictures as fictional adult models: never name, identify or guess who they are. If a picture shows someone who looks under 21, do not sexualize it — headline "반려", body one line saying why.\n`;
  } else if(n){
    s+=gmRefPicsRule(n);
  }
  const t=gsMatText();
  if(t)s+=gmRefTextRule(t)+'In the magazine: lift its best lines as quotes, parody its voice, turn its hottest scenes into the pictures.\n';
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
async function gmPdf(f,max=GM_MAT_MAX_TXT){
  if(!gmPdfLib){
    await new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=res;s.onerror=()=>rej(new Error('PDF 해독기 로드 실패 — txt로 저장해서 올려라'));document.head.appendChild(s);});
    gmPdfLib=window.pdfjsLib;gmPdfLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  const doc=await gmPdfLib.getDocument({data:await f.arrayBuffer()}).promise;let out='';
  for(let p=1;p<=doc.numPages&&out.length<max*1.2;p++){const c=await(await doc.getPage(p)).getTextContent();out+=c.items.map(i=>i.str+(i.hasEOL?'\n':' ')).join('')+'\n';}
  if(!out.trim())throw new Error('PDF에 글자가 없다 (스캔본?) — 그림으로 올려라');
  return out;
}
// 문서 → 글. 잡지책·그림책·드라마 공통
async function gmFileText(f,max=GM_MAT_MAX_TXT){
  const ext=((f.name||'').split('.').pop()||'').toLowerCase();let text;
  if(ext==='docx')text=await gmDocx(f);
  else if(ext==='pdf'||f.type==='application/pdf')text=await gmPdf(f,max);
  else if(/^(txt|md|markdown|csv|json|srt|html?|xml)$/.test(ext)||f.type.startsWith('text/')){text=await f.text();if(/^html?$/.test(ext))text=new DOMParser().parseFromString(text,'text/html').body.innerText;}
  else throw new Error('못 읽는 형식 — 그림, txt, md, docx, pdf, html만');
  text=text.replace(/\r/g,'').replace(/\n{3,}/g,'\n\n').trim();
  if(!text)throw new Error('빈 문서');return text;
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
        const text=await gmFileText(f);
        GS.mat.texts.push({name:nm,text});
      }
    }catch(e){showToast('❌ '+(f.name||'파일')+': '+e.message);}
  }
  gsMatRender();
}
function gsMatRender(){
  if(typeof wcSync==='function')wcSync();const L=gs$('gsMatList');if(!L)return;L.replaceChildren();
  GS.mat.imgs.forEach((m,i)=>{const c=document.createElement('div');c.className='gs-matc img';
    c.innerHTML=`<img alt=""><span>${i+1}쪽</span><button title="빼기">✕</button>`;c.querySelector('img').src=m.url;
    c.querySelector('button').onclick=()=>{GS.mat.imgs.splice(i,1);gsMatRender();};L.appendChild(c);});
  GS.mat.texts.forEach((t,i)=>{const c=document.createElement('div');c.className='gs-matc txt';
    c.innerHTML=`<b>📄</b><span></span><small>${t.text.length.toLocaleString()}자</small><button title="빼기">✕</button>`;c.querySelector('span').textContent=t.name;
    c.querySelector('button').onclick=()=>{GS.mat.texts.splice(i,1);gsMatRender();};L.appendChild(c);});
  const n=GS.mat.imgs.length,tl=GS.mat.texts.reduce((a,t)=>a+(t.wc?0:t.text.length),0);
  const h=gs$('gsMatHint');if(h)h.textContent=n?(gmAsis()?`그림 ${n}장 → 지면 ${Math.min(n,GM_MAT_MAX_IMG)}쪽에 그대로 싣고 논평만`:`그림 ${n}장 → 화풍·인물·색감·배경을 닮게 새로 그린다`)+(tl?` · 글 ${tl.toLocaleString()}자 → 세계관·인물·순서대로`:''):tl?`글 ${tl.toLocaleString()}자 → 그 세계관·인물·이야기 순서대로 장면을 짠다`:'';
  if(typeof wcRender==='function')wcRender();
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
// 텍스트 AI 답이 오면 ref_use를 NovelAI 참조에 바로 건다
(function(){const wrap=()=>{
  if(typeof callCurator==='function'&&!callCurator._ref){const f=callCurator;window.callCurator=callCurator=async function(){const p=await f.apply(this,arguments);gmApplyRefUse(p);return p;};callCurator._ref=1;}
  if(typeof gsWebCurator==='function'&&!gsWebCurator._ref){const g=gsWebCurator;window.gsWebCurator=gsWebCurator=async function(){const p=await g.apply(this,arguments);gmApplyRefUse(p);return p;};gsWebCurator._ref=1;}
};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(wrap,120)):setTimeout(wrap,120);})();
