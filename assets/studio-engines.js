/* 걸림 편집국 — 추가 화가 (RunPod Z-Image · Poe · Gemini 3.1 Flash Image)
   picbook 본체의 xFetch / xJSON / findImg / getKey 를 그대로 쓴다. 키는 금고에서만 꺼낸다. */
'use strict';
// RunPod 서버리스 Z-Image Turbo (ComfyUI) — /run 넣고 /status 4초마다. 성인 가능
async function genRunpodZImage(scene,ori,signal){
  const key=getKey('runpod');if(!key)throw new Error('RunPod 키 필요 — ⚙️ 엔진실 🔑 칸');
  const EP='yz8615vlq4z14c',H={'Content-Type':'application/json',Authorization:'Bearer '+key};
  const [w,h]=ori==='portrait'?[832,1216]:ori==='square'?[1024,1024]:[1216,832];
  const prompt=(scene.prompt_natural||scene.prompt_tags||'')+' Clean image: no watermark, no signature, no logo, no text in any corner.';
  const seed=Math.floor(Math.random()*2**31);
  const workflow={
    "1":{class_type:"UNETLoader",inputs:{unet_name:"z_image_turbo_bf16.safetensors",weight_dtype:"default"}},
    "2":{class_type:"CLIPLoader",inputs:{clip_name:"qwen_3_4b.safetensors",type:"lumina2",device:"default"}},
    "3":{class_type:"VAELoader",inputs:{vae_name:"ae.safetensors"}},
    "4":{class_type:"ModelSamplingAuraFlow",inputs:{model:["1",0],shift:3}},
    "5":{class_type:"CLIPTextEncode",inputs:{clip:["2",0],text:prompt}},
    "6":{class_type:"ConditioningZeroOut",inputs:{conditioning:["5",0]}},
    "7":{class_type:"EmptySD3LatentImage",inputs:{width:w,height:h,batch_size:1}},
    "8":{class_type:"KSampler",inputs:{model:["4",0],positive:["5",0],negative:["6",0],latent_image:["7",0],seed,steps:8,cfg:1,sampler_name:"res_multistep",scheduler:"simple",denoise:1}},
    "9":{class_type:"VAEDecode",inputs:{samples:["8",0],vae:["3",0]}},
    "10":{class_type:"SaveImage",inputs:{images:["9",0],filename_prefix:"geollim"}}};
  return rpRun(EP,workflow,key,signal);
}

/* RunPod 서버리스 공통: 작업 던지고 4초마다 확인, 10분 넘으면 취소 */
async function rpRun(EP,workflow,key,signal){
  const H={'Content-Type':'application/json',Authorization:'Bearer '+key},base='https://api.runpod.ai/v2/'+EP;
  let st=await xJSON(await xFetch(base+'/run',{method:'POST',headers:H,body:JSON.stringify({input:{workflow}})},'RunPod',signal),'RunPod');
  const id=st.id;if(!id)throw new Error('RunPod: 작업 id 없음');
  const t0=Date.now();
  while(!['COMPLETED','FAILED','CANCELLED','TIMED_OUT'].includes(st.status)){
    if(signal?.aborted){fetch(base+'/cancel/'+id,{method:'POST',headers:H}).catch(()=>{});throw new Error('취소됨');}
    if(Date.now()-t0>10*60*1000){fetch(base+'/cancel/'+id,{method:'POST',headers:H}).catch(()=>{});throw new Error('RunPod: 10분 초과 (콜드스타트+큰 모델 로드)');}
    await new Promise(r=>setTimeout(r,4000));
    st=await xJSON(await xFetch(base+'/status/'+id,{headers:{Authorization:'Bearer '+key}},'RunPod',signal),'RunPod');
  }
  if(st.status!=='COMPLETED')throw new Error('RunPod '+st.status+': '+String(st.error||'').slice(0,140));
  const im=st.output?.images?.[0];if(!im?.data)throw new Error('RunPod: 이미지 없음');
  return 'data:image/png;base64,'+im.data.replace(/^data:[^,]+,/,'');
}

/* RunPod 볼륨 화가 4종 — 엔드포인트 gm0bxfxd4tm84l (볼륨 painter-models 마운트, 워커 1대라 여럿 고르면 줄 선다)
   SemiRealMM은 태그 프롬프트, MOSS 3종(PrimeLust·Yogi·Dirty-Moss)은 자연어. */
const RP_VOL_EP='gm0bxfxd4tm84l';
const RP_VOL_DEF={rpsemireal:{steps:28,cfg:5.5},rpprimelust:{steps:25,cfg:3.5},rpyogi:{steps:25,cfg:3.5},rpdirtymoss:{steps:25,cfg:2.5,detailer:0.8}};
const RP_NEG_MIN='child, loli, teen, underage, lowres, bad anatomy, bad hands, worst quality, jpeg artifacts, watermark, text, signature';
function rpVolCfg(){try{return JSON.parse(localStorage.getItem('gm_rp_cfg')||'{}')||{};}catch(e){return {};}}
async function genRunpodVol(modelId,scene,ori,signal){
  const key=getKey('runpod');if(!key)throw new Error('RunPod 키 필요 — ⚙️ 엔진실 🔑 칸');
  if(typeof RP_VOL_WF==='undefined'||!RP_VOL_WF[modelId])throw new Error('RunPod 볼륨: 워크플로 없음 ('+modelId+')');
  const wf=JSON.parse(JSON.stringify(RP_VOL_WF[modelId])),def=RP_VOL_DEF[modelId]||{},c=rpVolCfg();
  const [w,h]=ori==='portrait'?[832,1216]:ori==='square'?[1024,1024]:[1216,832];
  wf['7'].inputs.width=w;wf['7'].inputs.height=h;
  const nat=scene.prompt_natural||scene.prompt_tags||'',tags=scene.prompt_tags||nat;
  wf['5'].inputs.text=modelId==='rpsemireal'?('masterpiece, best quality, '+tags):(nat+' No text, no watermark.');
  if(wf['6'])wf['6'].inputs.text=RP_NEG_MIN+(scene.negative?', '+scene.negative:'');
  const steps=+c.steps||def.steps,cfg=+c.cfg||def.cfg;
  wf['8'].inputs.steps=Math.max(10,Math.min(40,steps));wf['8'].inputs.cfg=Math.max(1,Math.min(9,cfg));
  wf['8'].inputs.seed=Math.floor(Math.random()*2**31);
  if(wf.lora){const d=c.detailer===''||c.detailer==null?def.detailer:+c.detailer;wf.lora.inputs.strength_model=Math.max(0,Math.min(1,isNaN(d)?0.8:d));}
  return rpRun(RP_VOL_EP,wf,key,signal);
}

// Poe — 채팅 응답 속 그림 주소를 뽑는다. SFW 전용
async function genPoe(scene,model,signal){
  const key=getKey('poe');if(!key)throw new Error('Poe 키 필요 — ⚙️ 엔진실 🔑 칸');
  const d=await xJSON(await xFetch('https://api.poe.com/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({model,messages:[{role:'user',content:(scene.prompt_natural||scene.prompt_tags||'').slice(0,4000)}],stream:false})},'Poe',signal),'Poe');
  const c=d?.choices?.[0]?.message?.content;const txt=Array.isArray(c)?c.map(p=>p.text||p.image_url?.url||'').join(' '):String(c||'');
  const m=/(https?:\/\/[^\s)"'\]]+\.(?:png|jpe?g|webp)[^\s)"'\]]*)|(https?:\/\/[^\s)"'\]]+)|(data:image\/[^\s)"']+)/i.exec(txt);
  const u=findImg(d)||(m&&(m[1]||m[3]||m[2]));if(!u)throw new Error('Poe: 응답에 그림이 없다 '+txt.slice(0,100));return u;
}
// 🔞 노골(상반신 노출)일 때는 성인 가능 화가로만 보낸다. 나머지는 그 카드만 건너뜀
const GM_ADULT_OK=new Set(['nai','nai5c','nai45','nai45c','rpzimage','rpsemireal','rpprimelust','rpyogi','rpdirtymoss']); // 성인 = NovelAI·RunPod만
function gmAdultOk(eng){if(GM_ADULT_OK.has(eng))return true;const x=(typeof xEngs==='function'?xEngs():[]).find(y=>y.id===eng);return !!(x&&x.kind==='nai');}
function gmBare(){if(typeof pbMode==='function'&&pbMode()!=='mag')return false;return (typeof GS!=='undefined'&&GS.heat==='bare')||(typeof heatMode==='function'&&heatMode()==='raw');} // 편집국 🔥🔥🔥 노골 또는 화가 카드 🔞 노골

/* Civitai AIR 조립: 공개 API가 air 필드를 안 주거나 성인 모델을 숨길 때.
   번호만 아는 프리셋은 검증된 버전 번호로 바로 간다. */
const GM_CIV_FALLBACK={'257749':'urn:air:sdxl:checkpoint:civitai:257749@290640','827184':'urn:air:sdxl:checkpoint:civitai:827184@2514310'}; // Pony V6 XL · WAI-NSFW Illustrious (Civitai 문서 예시)
function gmCivAir(mid,ver,x){
  if(ver&&ver.id){const b=String(ver.baseModel||'').toLowerCase();
    const eco=/flux/.test(b)?'flux1':/sd ?1\.5|sd1/.test(b)?'sd1':/sd ?3/.test(b)?'sd3':'sdxl'; // Pony·Illustrious·SDXL 계열은 sdxl
    return `urn:air:${eco}:checkpoint:civitai:${mid}@${ver.id}`;}
  return GM_CIV_FALLBACK[String(mid)]||'';
}
