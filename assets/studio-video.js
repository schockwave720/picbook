/* 🎬 그림 → 영상 — 그림책의 그림마다 단추 하나. 누르면 그 그림이 첫 장면이 되어 소리까지 붙은 mp4로 움직인다.
   엔진 셋: 🏃 RunPod 서버리스 MiniMax H3 (기본) · 💻 Grok 구독 (API 0원, PC 중계 필요 — relay/pb-relay.mjs의 /video) · 🌊 WaveSpeed MiniMax H3 (앞의 둘이 안 될 때만)
   키는 다른 화가와 똑같이 이 브라우저의 금고에서만 꺼낸다. */
'use strict';
const PV_WS='https://api.wavespeed.ai/api/v3/';
const PV_WS_STD='wavespeed-ai/minimax-h3/image-to-video',PV_WS_ADULT='wavespeed-ai/minimax-h3/image-to-video-spicy';
const PV_WS_PER_SEC=0.04; // 768p 공식 문서 단가 (2026-12-25, 할인가) — 바뀌면 여기만
const PV_LS='pb_vid_cfg',PV_PEND='pb_vid_pending';
const PV_MAX_WAIT=20*60*1000;
const PV_SRC=window.PV_SRC=new Set(); // 저장할 때 mp4로 알아보게
const PV_ENG={
  pv:{key:'runpod',name:'⚡ P-Video',ttl:25*60e3,cost:s=>'$'+(s*0.02).toFixed(2)}, // RunPod 공용 모델. 5초 720p $0.10, 17~18초 실측
  gk:{name:'💻 Grok 구독',ttl:12*3600e3,cost:()=>'구독 한도로'}, // 키 없음. Grok 도구는 6초·10초만 된다
  ws:{key:'wavespeed',name:'🌊 WaveSpeed',ttl:24*3600e3,cost:s=>'$'+(s*PV_WS_PER_SEC).toFixed(2)},
  rp:{key:'runpod',name:'🏃 RunPod',ttl:25*60e3,cost:s=>'약 $'+(s*0.011).toFixed(2)}, // Merge 추정 — 실측은 PRISM 4~6.6초 $0.05~0.07, Pod에서 Merge가 40% 빨랐다
};
function pvCfg(){try{return JSON.parse(localStorage.getItem(PV_LS)||'{}')||{};}catch(e){return {};}}
function pvCfgSet(o){localStorage.setItem(PV_LS,JSON.stringify({...pvCfg(),...o}));}
function pvGrokOn(){return !!(window.GM_SUB?.ok&&GM_SUB.clis?.grok?.ok);}
function pvSec(eng,sec){return eng==='gk'&&sec<10?6:sec;}
// 기본은 RunPod. WaveSpeed는 맨 끝. 예전에 저장된 WaveSpeed 선택은 한 번만 지운다
if(!pvCfg().rpFirst)pvCfgSet({rpFirst:1,...(pvCfg().eng==='ws'?{eng:undefined}:{})});
function pvEngine(){const e=pvCfg().eng;if(PV_ENG[e])return e;return getKey('runpod')?'rp':pvGrokOn()?'gk':getKey('wavespeed')?'ws':'rp';}

// ── 이미 돈 낸 작업 장부: 새로고침하거나 새 그림책을 시작해도 결과를 잃지 않게
function pvPend(){try{return JSON.parse(localStorage.getItem(PV_PEND)||'[]').filter(p=>PV_ENG[p.eng]&&Date.now()-p.ts<PV_ENG[p.eng].ttl);}catch(e){return [];}}
function pvPendAdd(p){localStorage.setItem(PV_PEND,JSON.stringify([...pvPend().filter(x=>x.id!==p.id),p]));}
function pvPendDel(id){localStorage.setItem(PV_PEND,JSON.stringify(pvPend().filter(x=>x.id!==id)));}

// ── 안전선: 노골은 성인만. 올린 사진이 바탕이면 (실존 인물일 수 있으니) 야하거나 미성년으로 읽힐 때는 검열 있는 엔진으로만
const PV_LEWD=/\b(nude|naked|topless|nipples?|lingerie|erotic\w*|sex(ual|ually|y)?|nsfw|undress\w*|explicit)\b|알몸|나체|누드|노출|벗은|벗기|벗는|섹스|섹시|야한|에로|음란|속옷|란제리/i;
const PV_MINOR=/\b(child|children|kids?|toddler|baby|loli|shota|teen(ager|age)?s?|underage|minors?|schoolgirl|schoolboy|school uniform|little (girl|boy))\b|어린이|어린 ?아이|아동|유아|초등|중학|고등학|여고생|남고생|미성년|교복|로리|쇼타|(?<!\d)(\d|1[0-7])[- ]?(years?[- ]old|yo\b|살)/i;
function pvSceneText(c,motion){const s=c.scene||{};return [s.prompt_natural,s.prompt_tags,s.scene_ko,...(Array.isArray(s.characters)?s.characters.map(x=>x&&x.tags):[]),motion].filter(Boolean).join('\n');}
function pvPrompt(c,motion){
  const kept=c.vidRef?'Everyone keeps the same clothes on, exactly as in the picture.\n':'';
  const s=c.scene||{},ctx=String(s.prompt_natural||s.scene_ko||s.prompt_tags||'').slice(0,900);
  return 'Animate this exact picture. Keep the same art style, line work, colors, faces, hair and outfits from the first frame to the last. '
    +(motion?'The requested action, performed fully and clearly from start to finish: '+motion+'\n':'')
    +'Natural, clearly visible motion with natural anatomy: the characters act, hair and cloth move, the camera drifts slowly. One unbroken shot, a clean picture, the same people throughout.\n'
    +kept+'What the picture shows: '+ctx+'\nAudio: ambient sound and effects that fit the scene.';
}
function pvPlan(c,motion){ // 엔진·모델 결정 → {eng, model} 또는 오류
  const adult=c.scene?._reg==='explicit'||PV_LEWD.test(pvSceneText(c,motion)); // 감독의 판단이나 지시문의 말로 안다
  if((adult||c.scene?._reg==='sensual')&&PV_MINOR.test(pvSceneText(c,motion)))throw new Error('🔞 야한 장면은 성인 인물만 — 미성년으로 읽히는 말이 있어 영상으로 안 만든다');
  if(pvEngine()==='gk')return {eng:'gk',model:'grok'}; // Grok은 자체 검열이 있으니 올린 그림도 된다
  const eng=pvEngine(),t=pvSceneText(c,motion);
  if(c.vidRef){if((eng==='rp'||eng==='pv')&&!adult&&!PV_LEWD.test(t)&&!PV_MINOR.test(t))return {eng,model:eng==='pv'?'p-video':'merge'};
    if(pvGrokOn())return {eng:'gk',model:'grok'};if(getKey('wavespeed'))return {eng:'ws',model:PV_WS_STD};throw new Error('올린 그림이 바탕인데 야하거나 미성년으로 읽히는 장면이다 — 검열 있는 엔진(Grok 구독, WaveSpeed)으로만 만든다');}
  if(eng==='pv')return adult||PV_LEWD.test(t)?{eng:'rp',model:'merge'}:{eng,model:'p-video'}; // 야한 장면은 내 RunPod의 H3로
  return {eng,model:eng==='ws'?(adult?PV_WS_ADULT:PV_WS_STD):'merge'};
}

// ── 통신. 만들기 요청은 절대 자동 재시도하지 않는다 (두 번 결제될 수 있다)
async function pvPost(url,key,body,who){
  const form=body instanceof FormData;
  try{return await xJSON(await fetchWithTimeout(url,{method:'POST',headers:{Authorization:'Bearer '+key,...(form?{}:{'Content-Type':'application/json'})},body:form?body:JSON.stringify(body)},TIMEOUT.image,undefined,0),who);}
  catch(e){if(/Failed to fetch|NetworkError|Load failed/i.test(e.message))throw new Error(who+': 연결이 막혔다 (브라우저 직통 차단 또는 인터넷 끊김)');throw e;}
}
function pvB64(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(blob);});}
async function pvStartWS(img,model,prompt,sec,key){
  let image=img.src;
  if(!/^https:/.test(image)){ // 내 브라우저 안의 그림 → 먼저 올린다 (7일 뒤 자동 삭제되는 임시 보관소)
    const blob=await srcToBlob(image);const fd=new FormData();fd.append('file',blob,'page.'+(blob.type.includes('webp')?'webp':blob.type.includes('jpeg')?'jpg':'png'));
    const u=await pvPost(PV_WS+'media/upload/binary',key,fd,'WaveSpeed 업로드');image=u?.data?.download_url;
    if(!image)throw new Error('WaveSpeed 업로드: 주소가 안 왔다');}
  const d=await pvPost(PV_WS+model,key,{image,prompt,resolution:'768p',duration:sec,seed:Math.floor(Math.random()*2**31)},'WaveSpeed');
  const id=d?.data?.id;if(!id)throw new Error('WaveSpeed: 작업 번호가 안 왔다 '+String(d?.message||'').slice(0,100));return id;
}
// H3 규칙: 가로·세로 32의 배수, 프레임 수 (n-5)%17==0, 24fps
function pvSize(w,h){const r=Math.max(0.5,Math.min(2,(w/h)||1)),area=608*896,q=x=>Math.max(256,Math.round(x/32)*32);return [q(Math.sqrt(area*r)),q(Math.sqrt(area/r))];}
function pvFrames(sec){return Math.round((sec*24-5)/17)*17+5;}
function pvWorkflow(prompt,w,h,frames){return {
  "1":{class_type:"UNETLoader",inputs:{unet_name:"Minimax-H3-Sulphur3-10Erosmax-Merge_int8_convrot.safetensors",weight_dtype:"default"}},
  "2":{class_type:"CLIPLoader",inputs:{clip_name:"qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors",type:"minimax",device:"default"}},
  "3":{class_type:"VAELoader",inputs:{vae_name:"minimax_h3_video_vae_int8_convrot.safetensors"}},
  "4":{class_type:"VAELoader",inputs:{vae_name:"minimax_h3_audio_vae_fp32.safetensors"}},
  "5":{class_type:"LoadImage",inputs:{image:"src.png"}},
  "6":{class_type:"MiniMaxH3ReferenceToVideo",inputs:{clip:["2",0],vae:["3",0],audio_vae:["4",0],"ref_images.ref_image_0":["5",0],prompt:'<Picture 1> as the exact first frame and character reference. '+prompt,width:w,height:h,length:frames,ref_image_size:"match"}},
  "8":{class_type:"KSamplerSelect",inputs:{sampler_name:"lcm"}},
  "9":{class_type:"BasicScheduler",inputs:{model:["1",0],scheduler:"simple",steps:6,denoise:1}},
  "10":{class_type:"RandomNoise",inputs:{noise_seed:Math.floor(Math.random()*2**31)}},
  "11":{class_type:"BasicGuider",inputs:{model:["1",0],conditioning:["6",0]}},
  "12":{class_type:"SamplerCustomAdvanced",inputs:{noise:["10",0],guider:["11",0],sampler:["8",0],sigmas:["9",0],latent_image:["6",1]}},
  "13":{class_type:"VAEDecode",inputs:{samples:["12",0],vae:["3",0]}},
  "14":{class_type:"VAEDecodeAudio",inputs:{samples:["12",0],vae:["4",0]}},
  "15":{class_type:"CreateVideo",inputs:{images:["13",0],audio:["14",0],fps:24}},
  "16":{class_type:"SaveVideo",inputs:{video:["15",0],filename_prefix:"video/picbook",format:"auto",codec:"auto"}}};}
function pvRpEp(){return pvCfg().rpEp||(typeof RP_VOL_EP!=='undefined'?RP_VOL_EP:'');} // 그림용 볼륨 엔드포인트를 같이 쓴다. 따로 적으면 그게 이긴다
async function pvStartRP(img,prompt,sec,key,ep){
  if(!ep)throw new Error('RunPod 엔드포인트 번호가 없다');
  const [w,h]=pvSize(img.naturalWidth,img.naturalHeight);
  const b64=(await pvB64(await srcToBlob(img.src))).replace(/^data:[^,]+,/,'');
  const d=await pvPost('https://api.runpod.ai/v2/'+ep+'/run',key,{input:{workflow:pvWorkflow(prompt,w,h,pvFrames(sec)),images:[{name:'src.png',image:b64}]}},'RunPod');
  if(!d?.id)throw new Error('RunPod: 작업 번호가 안 왔다');return d.id;
}
async function pvStartPV(img,prompt,sec,key){
  const im=await createImageBitmap(await srcToBlob(img.src)),k=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close();
  const d=await pvPost('https://api.runpod.ai/v2/p-video/run',key,{input:{prompt,image:c.toDataURL('image/jpeg',.92),duration:sec,resolution:'720p',fps:24,save_audio:true,prompt_upsampling:false}},'P-Video');
  if(!d?.id)throw new Error('P-Video: 작업 번호가 안 왔다');return d.id;
}
async function pvStartGK(img,prompt,sec){
  const st=await gmSubStatus();
  if(!st.ok||!st.clis.grok?.ok){gmSubSetup();throw new Error(st.ok?'Grok 도구가 아직 없다 — 열린 창대로 한 번만 연결해라':'Grok 연결이 꺼져 있다 — PC에서 연결 파일을 더블클릭해라');}
  if(!st.video){gmSubSetup();throw new Error('켜져 있는 연결 창이 옛 버전이다 — 닫고 연결 파일을 다시 더블클릭해라');}
  const image=await pvB64(await srcToBlob(img.src));
  const d=await pvRelay('/video',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image,prompt,sec})});
  return d.id;
}
async function pvRelay(p,opts){let r;try{r=await fetch(PB_RELAY+p,opts);}catch(e){throw new Error('Grok 연결 창이 꺼졌다 — 켜면 이어서 받는다');}
  const d=await r.json().catch(()=>({}));if(r.status===404)throw new PvDead(d.error||'영상 기록이 없다');if(!d.ok)throw new Error(d.error||'Grok 연결 오류');return d;}
function pvRpOut(o){ // 핸들러마다 담는 칸이 달라서 다 뒤진다
  if(!o)return null;if(typeof o==='string')return /^https:|^data:video/.test(o)?o:o.length>1000?'data:video/mp4;base64,'+o:null;
  for(const v of [o.result,o.video,o.video_url,o.url,o.data,...[o.videos,o.images,o.gifs].flatMap(a=>Array.isArray(a)?a:[])]){const r=v&&(typeof v==='object'?pvRpOut(v):pvRpOut(String(v)));if(r)return r;}
  return null;
}
class PvDead extends Error{} // 회사가 "실패"라고 확정한 경우만 장부에서 지운다
async function pvOnce(p,key){ // → 영상 주소 또는 null(아직)
  if(p.eng==='gk'){const d=await pvRelay('/video/'+p.id,{cache:'no-store'});if(d.status==='failed')throw new PvDead(d.error||'실패');return d.status==='done'?PB_RELAY+'/video/'+p.id+'.mp4':null;}
  const url=p.eng==='ws'?PV_WS+'predictions/'+p.id+'/result':'https://api.runpod.ai/v2/'+p.ep+'/status/'+p.id;
  const r=await fetchWithTimeout(url,{headers:{Authorization:'Bearer '+key}},60000,undefined,0);
  if(r.status===404)throw new PvDead('작업 기록이 없다 (보관 기간이 지났다)');
  if(r.status===401||r.status===403){const e=new Error('키가 거절됐다');e.auth=1;throw e;}
  const d=await xJSON(r,PV_ENG[p.eng].name);
  if(p.eng==='ws'){const x=d?.data||{};
    if(x.status==='completed'){const u=(x.outputs||[]).map(o=>typeof o==='string'?o:o?.url).find(Boolean);if(!u)throw new PvDead('끝났다는데 영상이 없다');return u;}
    if(['failed','cancelled','timeout','deleted'].includes(x.status))throw new PvDead(String(x.error||x.status).slice(0,200));
    return null;}
  if(d.status==='COMPLETED'){const u=pvRpOut(d.output);if(!u)throw new PvDead('끝났다는데 영상이 없다: '+JSON.stringify(d.output||null).slice(0,140));return u;}
  if(['FAILED','CANCELLED','TIMED_OUT'].includes(d.status))throw new PvDead(String(d.error||d.status).slice(0,200));
  return null;
}
async function pvWait(p,key,onTick){
  const t0=Date.now();let miss=0;
  while(Date.now()-t0<PV_MAX_WAIT){
    let u=null;try{u=await pvOnce(p,key);miss=0;}catch(e){if(e instanceof PvDead||e.auth||++miss>=8)throw e;} // 잠깐 끊긴 건 참는다
    if(u)return u;onTick&&onTick(Math.round((Date.now()-t0)/1000));
    await new Promise(r=>setTimeout(r,window.PV_POLL_MS||4000));}
  throw new Error('20분이 지나도 안 끝났다');
}
async function pvLocal(url){ 
  const f=/^https:\/\/image\.runpod\.ai(\/p-video\/[\w-]{1,80}\/result\.mp4)/.exec(url);if(f){await gmSubStatus();if(!(GM_SUB.ok&&GM_SUB.v>=7))return url;url=PB_RELAY+'/rpfile'+f[1];try{const r=await fetch(url);if(!r.ok)throw 0;return URL.createObjectURL(new Blob([await r.blob()],{type:'video/mp4'}));}catch(e){return 'https://image.runpod.ai'+f[1];}}
  // 저장하기 쉽게 브라우저 안으로 가져온다. 막히면 원래 주소로 그냥 튼다
  try{const b=await (await fetch(url)).blob();if(b.size<1000)return url;return URL.createObjectURL(new Blob([b],{type:'video/mp4'}));}catch(e){return url;}
}

// ── 화면
function pvPlayer(src,p){
  const box=el('div','pv-done');const v=document.createElement('video');v.src=src;v.controls=true;v.loop=true;v.playsInline=true;v.autoplay=true;v.muted=true;
  PV_SRC.add(src);
  const bar=el('div','pv-bar');bar.appendChild(el('span','','🎥 '+({gk:'Grok Imagine (구독)',pv:'P-Video (RunPod)',rp:p.model==='merge'?'MiniMax H3 Merge (RunPod)':'MiniMax H3 PRISM (RunPod)',ws:'MiniMax H3 (WaveSpeed)'}[p.eng]||p.eng)+' · '+p.sec+'초'));
  const snd=el('button','btn-sm','🔊 소리 켜기');snd.addEventListener('click',()=>{v.muted=!v.muted;v.play().catch(()=>{});});
  v.addEventListener('volumechange',()=>{snd.textContent=v.muted?'🔊 소리 켜기':'🔇 소리 끄기';});
  const sv=el('button','btn-sm','💾 영상 저장');sv.addEventListener('click',()=>{if(/^https:/.test(src)){window.open(src,'_blank','noopener');showToast('새 창의 영상에서 오른쪽 클릭 → 저장');}else askSave(src,p.fname);});
  const x=el('button','btn-sm','✕');x.title='이 영상 치우기';x.addEventListener('click',()=>{PV_SRC.delete(src);if(src.startsWith('blob:'))URL.revokeObjectURL(src);const c=box.closest('.pv-lone');(c||box).remove();});
  bar.append(snd,sv,x);box.append(v,bar);return box;
}
function pvLone(title){const c=el('div','scene pv-lone');c.appendChild(el('div','scene-hdr')).appendChild(el('div','scene-title',title));const b=el('div','pv-out');c.appendChild(b);
  document.getElementById('gallery').appendChild(c);return b;}
async function pvFinish(p,key,out,st){ // 기다렸다가 → 그 자리에. 자리가 사라졌으면 갤러리 끝에 따로
  let u;try{u=await pvWait(p,key,s=>{st.textContent=`🎬 찍는 중 ${s}초 — 보통 1~4분`;});}
  catch(e){if(e instanceof PvDead)pvPendDel(p.id);throw e;}
  st.textContent='⬇️ 받는 중…';const src=await pvLocal(u);
  (out.isConnected?out:pvLone('🎬 '+p.title)).appendChild(pvPlayer(src,p));pvPendDel(p.id);showToast('🎬 영상 완성');
}
function pvMount(slot,c){
  const wrap=el('div','pv');const open=el('button','pv-open','🎬 이 그림을 영상으로');const panel=el('div','pv-panel');panel.hidden=true;const out=el('div','pv-out');
  open.addEventListener('click',()=>{panel.hidden=!panel.hidden;if(!panel.hidden)paint();});
  const inp=document.createElement('textarea');inp.rows=2;inp.className='gs-in';inp.placeholder='어떻게 움직일까 — 비우면 그림 보고 알아서';
  const row=el('div','pv-row');
  const len=document.createElement('select');len.className='gs-in';[[5,'5초'],[10,'10초']].forEach(([v,t])=>len.appendChild(new Option(t,v)));len.value=pvCfg().sec===10?'10':'5';
  const eng=document.createElement('select');eng.className='gs-in';eng.appendChild(new Option('🏃 RunPod MiniMax — 쌈, 첫 편 느림','rp'));eng.appendChild(new Option('⚡ P-Video — 20초면 나온다','pv'));eng.appendChild(new Option('💻 Grok 구독 — API 0원','gk'));eng.appendChild(new Option('🌊 WaveSpeed — 비상용','ws'));
  const go=el('button','pv-go');const st=el('div','pv-st');
  const paint=()=>{let e0=pvEngine();try{e0=pvPlan(c,inp.value).eng;}catch(e){}eng.value=e0;len.options[0].text=eng.value==='gk'?'6초':'5초';go.textContent='🎬 만들기 · '+PV_ENG[eng.value].cost(+len.value);};
  len.addEventListener('change',()=>{pvCfgSet({sec:+len.value});paint();});
  eng.addEventListener('change',()=>{pvCfgSet({eng:eng.value});paint();});
  go.addEventListener('click',async()=>{
    if(go.disabled)return;go.disabled=true;const im=slot._raw&&slot._raw!==slot.querySelector('img').src?await pgImg(slot._raw):slot.querySelector('img'),motion=inp.value.trim();st.className='pv-st';
    try{
      if(pvEngine()!=='gk'&&!await vaultEnsure('영상을 만들려면 키 금고를 열어라'))throw new Error('금고가 잠겨 있다');
      const plan=pvPlan(c,motion),E=PV_ENG[plan.eng],key=E.key?getKey(E.key):'',sec=pvSec(plan.eng,+len.value);
      if(E.key&&!key){deskKeys();throw new Error(E.name+' 키가 없다 — 열린 창에 넣고 다시 눌러라');}
      st.textContent='⏫ 그림 보내는 중…';
      const ep=plan.eng==='rp'?pvRpEp():plan.eng==='pv'?'p-video':undefined,prompt=pvPrompt(c,motion);
      const id=plan.eng==='pv'?await pvStartPV(im,prompt,sec,key):plan.eng==='gk'?await pvStartGK(im,prompt,sec):plan.eng==='ws'?await pvStartWS(im,plan.model,prompt,sec,key):await pvStartRP(im,prompt,sec,key,ep);
      const p={id,eng:plan.eng,model:plan.model,ep,sec,title:c.title||'영상',fname:safeName(c.fname+'_'+sec+'s_'+id.slice(-4)),ts:Date.now()};pvPendAdd(p);
      await pvFinish(p,key,out,st);st.textContent='';
    }catch(e){st.className='pv-st bad';st.textContent='❌ '+(pvEngine()!=='gk'&&gmCreditErr(e)?'잔액 부족 — 충전하거나 다른 엔진으로 ('+e.message.slice(0,80)+')':e.message);}
    go.disabled=false;
  });
  row.append(len,eng,go);panel.append(inp,row,st);wrap.append(open,panel,out);slot.appendChild(wrap);
}
// 그림이 걸릴 때마다 단추를 단다 (그림책 모드만)
{const base=mountImage;window.mountImage=mountImage=function(slot,url,c){
  if(!('vidRef' in c)){c.vidRef=!!((typeof gmRefList==='function'&&gmRefList().length)||(typeof mimic!=='undefined'&&mimic.b64));} // 그릴 때의 수위·참조를 기억
  const r=base.apply(this,arguments);if(pbMode()!=='mag'){pvMount(slot,c);(window.PB_PICS=window.PB_PICS||[]).push({slot,c,url});}return r;};} // PB_PICS: 드라마로 가져갈 그림 목록
// 새로고침 뒤: 돈은 냈는데 못 받은 영상이 있으면 알려 준다
function pvResume(){
  const list=pvPend();if(!list.length||pbMode()!=='book')return;
  const gal=document.getElementById('gallery');const c=el('div','scene pv-lone pv-resume');const b=el('button','pv-go',`🎬 못 받은 영상 ${list.length}편 받기`);const st=el('div','pv-st'),out=el('div','pv-out');
  b.addEventListener('click',async()=>{b.disabled=true;
    if(pvPend().some(p=>PV_ENG[p.eng].key)&&!await vaultEnsure('영상을 받으려면 키 금고를 열어라')){b.disabled=false;return;}
    const errs=[];for(const p of pvPend()){const K=PV_ENG[p.eng].key,key=K?getKey(K):'';if(K&&!key){errs.push(PV_ENG[p.eng].name+' 키 없음');continue;}try{await pvFinish(p,key,out,st);}catch(e){errs.push(e.message);}}
    st.className='pv-st'+(errs.length?' bad':'');st.textContent=errs.length?'❌ '+errs.join(' · '):'';if(!errs.length)b.remove();else b.disabled=false;});
  c.append(b,st,out);gal.appendChild(c);
}
setTimeout(pvResume,900);
