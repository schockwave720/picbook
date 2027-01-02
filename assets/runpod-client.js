/* 🏃 RunPod 클라이언트 — 서버리스 /run·/status·/cancel, H3 규격 보정, ComfyUI 작업표, 비용 추정·상한, 검정 프레임 검사.
   화면(DOM)을 모르는 순수 모듈이다. 키는 부를 때마다 밖에서 받아 헤더에만 싣는다 — 주소·로그·오류문에는 절대 안 남긴다. */

export const DEFAULT_EP={h3:'gm0bxfxd4tm84l',wan:'axy40p82tp0921',zimage:'yz8615vlq4z14c',pvideo:'p-video'}; // p-video = RunPod이 돌리는 공용 모델 (내 GPU를 안 깨운다)
export const RP_API='https://api.runpod.ai';

// ── H3 규격: 가로·세로 32의 배수, 프레임 수 (n-5)%17==0, 24fps
export const H3_FPS=24,WAN_FPS=16;
const H3_MIN=90,H3_MAX=362; // 3.75초 ~ 15.1초
export function snap32(x){return Math.max(256,Math.round((+x||0)/32)*32);}
export function fixSize(w,h){return [snap32(w),snap32(h)];}
export function fixFrames(n){const f=Math.round(((+n||0)-5)/17)*17+5;return Math.max(H3_MIN,Math.min(H3_MAX,f));}
export function framesFor(sec){return fixFrames((+sec||5)*H3_FPS);}
export function wanFrames(sec){return Math.round(Math.max(2,Math.min(5,+sec||5))*WAN_FPS/4)*4+1;} // Wan은 4n+1, 5초까지
export const SIZES={
  fast:{name:'빠른 시험',portrait:[416,736],landscape:[736,416]},
  base:{name:'기본 (9:16)',portrait:[544,960],landscape:[960,544]},
  full:{name:'크게 (9:16)',portrait:[608,1088],landscape:[1088,608]},
  tall:{name:'예전 기본 — 위아래가 흐리게 찬다',portrait:[608,896],landscape:[896,608]},
};
export function sizeOf(size,ori){return (SIZES[size]||SIZES.base)[ori==='landscape'?'landscape':'portrait'];}
// 모델이 실제로 내놓을 길이(초)
export function realSec(engine,sec){return isPV(engine)?pvSeconds(sec):engine==='sanav'?sanaFrames(sec)/16:engine==='wan'?wanFrames(sec)/WAN_FPS:engine==='prism'||engine==='merge'?framesFor(sec)/H3_FPS:+sec||5;}

// ── ComfyUI 작업표
export const STILL_MODELS={
  dirtymoss:{unet:'Dirty-MossV2-CONVROT8.safetensors',cfg:2.5},
  yogi:{unet:'yogi_moss_v2_int8_convrot.safetensors',cfg:3.5},
  primelust:{unet:'PrimeLustXL_v3_MOSS_NSFWmax_sft_fp16.safetensors',cfg:3.5},
};
export const NEG_BASE='lowres, bad anatomy, bad hands, extra fingers, worst quality, jpeg artifacts, watermark, text, caption, logo, signature';
export const NEG_NO_MINOR='child, loli, teen, underage';
export function buildMossStill({model='dirtymoss',prompt,negative='',w,h,seed}){
  const m=STILL_MODELS[model]||STILL_MODELS.dirtymoss;
  return {
    "1":{class_type:"UNETLoader",inputs:{unet_name:m.unet,weight_dtype:"default"}},
    "2":{class_type:"CLIPLoader",inputs:{clip_name:"qwen3.5_9b_int8_convrot.safetensors",type:"moss_image",device:"default"}},
    "3":{class_type:"VAELoader",inputs:{vae_name:"flux2-vae_small.safetensors"}},
    "5":{class_type:"CLIPTextEncode",inputs:{clip:["2",0],text:prompt}},
    "6":{class_type:"CLIPTextEncode",inputs:{clip:["2",0],text:[NEG_BASE,negative].filter(Boolean).join(', ')}},
    "7":{class_type:"EmptyFlux2LatentImage",inputs:{width:w,height:h,batch_size:1}},
    "8":{class_type:"KSampler",inputs:{model:["1",0],seed,steps:25,cfg:m.cfg,sampler_name:"er_sde",scheduler:"simple",positive:["5",0],negative:["6",0],latent_image:["7",0],denoise:1}},
    "9":{class_type:"VAEDecode",inputs:{samples:["8",0],vae:["3",0]}},
    "10":{class_type:"SaveImage",inputs:{images:["9",0],filename_prefix:"picbook"}}};
}
export function buildZImage({prompt,w,h,seed}){return {
    "1":{class_type:"UNETLoader",inputs:{unet_name:"z_image_turbo_bf16.safetensors",weight_dtype:"default"}},
    "2":{class_type:"CLIPLoader",inputs:{clip_name:"qwen_3_4b.safetensors",type:"lumina2",device:"default"}},
    "3":{class_type:"VAELoader",inputs:{vae_name:"ae.safetensors"}},
    "4":{class_type:"ModelSamplingAuraFlow",inputs:{model:["1",0],shift:3}},
    "5":{class_type:"CLIPTextEncode",inputs:{clip:["2",0],text:prompt+' Clean unmarked photograph.'}},
    "6":{class_type:"ConditioningZeroOut",inputs:{conditioning:["5",0]}},
    "7":{class_type:"EmptySD3LatentImage",inputs:{width:w,height:h,batch_size:1}},
    "8":{class_type:"KSampler",inputs:{model:["4",0],positive:["5",0],negative:["6",0],latent_image:["7",0],seed,steps:8,cfg:1,sampler_name:"res_multistep",scheduler:"simple",denoise:1}},
    "9":{class_type:"VAEDecode",inputs:{samples:["8",0],vae:["3",0]}},
    "10":{class_type:"SaveImage",inputs:{images:["9",0],filename_prefix:"picbook"}}};}
export const H3_MODELS={
  prism:{unet:'PRISM_DMAD_PDMD_int8.safetensors',sampler:'euler',scheduler:'beta',steps:8},
  merge:{unet:'Minimax-H3-Sulphur3-10Erosmax-Merge_int8_convrot.safetensors',sampler:'lcm',scheduler:'simple',steps:6},
};
// CFGGuider·네거티브·ModelSamplingSD3은 일부러 없다 (H3 증류 모델은 BasicGuider만)
export function buildH3({model='prism',prompt,w,h,frames,seed,image='src.png',sheet=null,sheetNote='is the reference sheet'}){
  const m=H3_MODELS[model]||H3_MODELS.prism;[w,h]=fixSize(w,h);
  return {
    "1":{class_type:"UNETLoader",inputs:{unet_name:m.unet,weight_dtype:"default"}},
    "2":{class_type:"CLIPLoader",inputs:{clip_name:"qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors",type:"minimax",device:"default"}},
    "3":{class_type:"VAELoader",inputs:{vae_name:"minimax_h3_video_vae_int8_convrot.safetensors"}},
    "4":{class_type:"VAELoader",inputs:{vae_name:"minimax_h3_audio_vae_fp32.safetensors"}},
    "5":{class_type:"LoadImage",inputs:{image}},
    ...(sheet?{"7":{class_type:"LoadImage",inputs:{image:sheet}}}:{}), // 인물 시트 = 둘째 참조 그림
    "6":{class_type:"MiniMaxH3ReferenceToVideo",inputs:{clip:["2",0],vae:["3",0],audio_vae:["4",0],"ref_images.ref_image_0":["5",0],...(sheet?{"ref_images.ref_image_1":["7",0]}:{}),prompt:'<Picture 1> as the exact first frame and character reference. '+(sheet?`<Picture 2> ${sheetNote}. `:'')+prompt,width:w,height:h,length:fixFrames(frames),ref_image_size:"match"}},
    "8":{class_type:"KSamplerSelect",inputs:{sampler_name:m.sampler}},
    "9":{class_type:"BasicScheduler",inputs:{model:["1",0],scheduler:m.scheduler,steps:m.steps,denoise:1}},
    "10":{class_type:"RandomNoise",inputs:{noise_seed:seed}},
    "11":{class_type:"BasicGuider",inputs:{model:["1",0],conditioning:["6",0]}},
    "12":{class_type:"SamplerCustomAdvanced",inputs:{noise:["10",0],guider:["11",0],sampler:["8",0],sigmas:["9",0],latent_image:["6",1]}},
    "13":{class_type:"VAEDecode",inputs:{samples:["12",0],vae:["3",0]}},
    "14":{class_type:"VAEDecodeAudio",inputs:{samples:["12",0],vae:["4",0]}},
    "15":{class_type:"CreateVideo",inputs:{images:["13",0],audio:["14",0],fps:H3_FPS}},
    "16":{class_type:"SaveVideo",inputs:{video:["15",0],filename_prefix:"video/picbook",format:"auto",codec:"auto"}}};
}
// ⚡ P-Video: 1~10초 정수, 720p, 소리 포함. 프롬프트를 제멋대로 부풀리면 자막을 박으니 끈다
export const isPV=e=>e==='pvideo'||e==='pdraft';
export function pvSeconds(sec){return Math.max(1,Math.min(10,Math.round(+sec||5)));}
export function buildPVideo({image,prompt,sec,seed,draft=false}){return {prompt,image,duration:pvSeconds(sec),resolution:'720p',fps:24,draft:!!draft,save_audio:true,prompt_upsampling:false,...(Number.isInteger(seed)?{seed}:{})};}
export function buildWanInput({imageB64,prompt,negative='',w,h,sec,seed}){ // gen2-wan22는 작업표가 아니라 전용 칸을 받는다. 소리 없음
  return {image_path:imageB64,prompt,negative_prompt:['text, watermark, static, blurry face, deformed hands, extra limbs',negative].filter(Boolean).join(', '),
    seed,cfg:2.0,width:snap32(w),height:snap32(h),length:wanFrames(sec),steps:10};
}

// 🟢 SANA — 내 RunPod에 올린 worker/sana 하나가 그림(Sprint 1.6B)과 영상(SANA-Video 2B 480p)을 다 받는다. 기본 엔드포인트는 없다
// 영상 공식 규격: 480×832, 16fps, 81프레임(5초), 50단계, CFG 6, motion 30. 소리 없음. 프레임은 4n+1, 여기서는 49~81
export const isMute=e=>isPV(e)||e==='sanav'; // 대사를 못 하는 영상 엔진
export function sanaSize(ori){return ori==='landscape'?[832,480]:[480,832];}
export function sanaFrames(sec){return Math.round(Math.max(3,Math.min(5,+sec||5))*4)*4+1;}
export function buildSanaImage({prompt,w,h,seed}){return {task:'t2i',prompt:String(prompt).slice(0,4000),width:w,height:h,steps:2,guidance:4.5,...(Number.isInteger(seed)?{seed}:{})};}
export function buildSanaVideo({image,prompt,ori,sec,seed}){const [width,height]=sanaSize(ori);return {task:'i2v',image,prompt:String(prompt).slice(0,4000),width,height,num_frames:sanaFrames(sec),steps:50,guidance:6,motion_score:30,...(Number.isInteger(seed)?{seed}:{})};}
// RunPod 쪽 안전장치: 한 작업이 도는 시간, 줄 선 시간까지 합친 수명(앱이 기다리는 20분과 같다). 창을 닫아도 이 뒤로는 작업이 안 돈다
export const SANA_POLICY={image:{executionTimeout:300e3,ttl:1200e3},video:{executionTimeout:900e3,ttl:1200e3}};

// ── 비용·시간 추정 (달러). lo~hi 범위로 보여 주고, 상한 검사는 비싼 쪽(hi)으로 한다
const AREA=608*896;
const RATE={ // 영상은 초당, 그림은 장당
  dirtymoss:{lo:.01,hi:.02,t:35},yogi:{lo:.01,hi:.02,t:35},primelust:{lo:.01,hi:.02,t:40},zimage:{lo:.004,hi:.01,t:12},
  nai:{lo:0,hi:0,t:15},sana:{lo:.0005,hi:.002,t:4}, // 실측 없음. 24GB 카드(초당 약 $0.00035)로 2~5초라고 잡은 어림
  sanav:{lo:.0034,hi:.0102,t:19}, // 실측 없음. 5초 480×832 한 컷에 40~110초($0.013~0.038)라고 잡은 어림. 근거: 공식 720p 5초가 RTX 5090에서 71초
  prism:{lo:.011,hi:.023,t:16},merge:{lo:.008,hi:.017,t:12},wan:{lo:.008,hi:.015,t:18},
  pvideo:{lo:.02,hi:.02,t:4,flat:1},pdraft:{lo:.005,hi:.005,t:3,flat:1},ws:{lo:.04,hi:.08,t:20,flat:1},xai:{lo:.02,hi:.05,t:15,flat:1},gk:{lo:0,hi:0,t:18,flat:1},
  subgrok:{lo:0,hi:0,t:40,flat:1},subgemini:{lo:0,hi:0,t:50,flat:1},subgpt:{lo:0,hi:0,t:70,flat:1},
};
const COLD=150; // 잠든 GPU 깨우는 시간(초)
export const VIDEO_ENGINES=['prism','merge','wan','pvideo','pdraft','sanav','ws','xai','gk'];
export function isVideo(engine){return VIDEO_ENGINES.includes(engine);}
export function estimate(items,{lanes=1,cold=true}={}){ // items: [{engine,sec,w,h}]
  let lo=0,hi=0,t=0,rp=false;
  for(const it of items){const r=RATE[it.engine];if(!r)continue;
    const k=isVideo(it.engine)?realSec(it.engine,it.sec)*(r.flat?1:Math.max(.5,(it.w||608)*(it.h||896)/AREA)):1;
    lo+=r.lo*k;hi+=r.hi*k;t+=r.t*k;if(!r.flat&&it.engine!=='nai')rp=true;}
  if(rp&&cold&&lanes>1){lo+=.03*(lanes-1);hi+=.1*(lanes-1);} // GPU를 하나 더 깨우는 값
  return {lo,hi,sec:Math.round(t/Math.max(1,lanes)+(rp&&cold&&items.length?COLD:0))};
}
// 동시에 몇 개: 0(알아서)이면 4컷부터 둘, 6컷부터 셋, 9컷부터 넷. 엔드포인트의 Max workers가 적으면 RunPod 줄에서 기다릴 뿐 더 내지 않는다
export function lanesFor(n,set=0){return Math.max(1,Math.min(4,+set||(n>=9?4:n>=6?3:n>=4?2:1)));}
export function money(e){if(!e.hi)return '$0';const f=x=>x<.1?x.toFixed(3).replace(/0$/,''):x.toFixed(2);return e.lo===e.hi?'$'+f(e.hi):`$${f(e.lo)}~${f(e.hi)}`;}
export function clock(s){s=Math.round(s);return s<60?s+'초':s<3600?Math.round(s/60)+'분':(s/3600).toFixed(1)+'시간';}
// 상한: 한 번 누를 때 / 이 창(세션) 전체
export class SpendGuard{
  constructor({perRun=.3,perSession=2,load=()=>0,save=()=>{}}={}){Object.assign(this,{perRun,perSession,load,save});}
  get spent(){return +this.load()||0;}
  check(hi){const over=[];if(hi>this.perRun+1e-9)over.push({kind:'run',limit:this.perRun});if(hi>0&&this.spent+hi>this.perSession+1e-9)over.push({kind:'session',limit:this.perSession,spent:this.spent});return over;}
  add(usd){this.save(this.spent+(+usd||0));}
}

// ── 통신
export class RpError extends Error{constructor(kind,msg){super(msg);this.kind=kind;}} // auth·credit·network·failed·gone·cancelled·timeout·http
export function scrub(s,...secrets){s=String(s??'');for(const k of secrets)if(k&&k.length>5)s=s.split(k).join('•••');return s.replace(/\b(rpa_|sk-|xai-|wsk_|pst-)[\w-]{6,}/g,'$1•••').replace(/([?&](?:api_?)?key=)[^&\s"]+/gi,'$1•••');}
export function cleanProxy(u){u=String(u||'').trim().replace(/\/+$/,'');if(!u)return '';
  let p;try{p=new URL(u);}catch(e){throw new RpError('http','프록시 주소가 이상하다 — https://… 로 시작하는 주소를 넣어라');}
  if(p.protocol!=='https:'&&!/^(127\.0\.0\.1|localhost)$/.test(p.hostname))throw new RpError('http','프록시는 https 주소여야 한다 (키가 지나간다)');
  if(p.username||p.search||p.hash)throw new RpError('http','프록시 주소에는 주소만 넣어라 (물음표·암호 없이)');
  return u;}
export class RunpodClient{
  // auth() → {key, pass}. proxy가 비면 RunPod에 바로 간다
  constructor({auth,proxy=()=>'',fetchImpl,pollMs=3000,maxWait=20*60e3}){this.auth=auth;this.proxy=proxy;this.fetch=fetchImpl||((...a)=>fetch(...a));this.pollMs=pollMs;this.maxWait=maxWait;}
  url(path){const p=cleanProxy(this.proxy());return p?p+'/runpod'+path:RP_API+path;}
  headers(json){const {key,pass}=this.auth(),h={};if(key)h.Authorization='Bearer '+key;if(pass&&cleanProxy(this.proxy()))h['X-PB-Auth']=pass;if(json)h['Content-Type']='application/json';return h;}
  async call(url,opts,secs=60){
    const {key,pass}=this.auth();if(!key&&!(pass&&cleanProxy(this.proxy())))throw new RpError('auth','RunPod 키가 없다 — 🔑 API 키 칸에 넣어라');
    let r;try{r=await this.fetch(url,{...opts,signal:AbortSignal.timeout(secs*1000)});}
    catch(e){throw new RpError('network',cleanProxy(this.proxy())?'프록시에 연결이 안 된다 — 주소를 확인하거나 비워라(직통)':'RunPod에 연결이 안 된다 — 인터넷이 끊겼거나 브라우저가 막았다');}
    const t=await r.text();let d=null;try{d=JSON.parse(t);}catch(e){}
    if(r.ok)return d;
    const why=scrub(d?.error?.message||d?.error||d?.detail||d?.title||t,key,pass).slice(0,160);
    if(r.status===401||r.status===403)throw new RpError('auth','RunPod 키(또는 프록시 패스코드)가 거절됐다: '+why);
    if(r.status===402||/insufficient|balance|credit|billing/i.test(why))throw new RpError('credit','RunPod 잔액 부족: '+why);
    if(r.status===404)throw new RpError('gone','RunPod에 없는 엔드포인트나 작업이다: '+why);
    throw new RpError('http','RunPod '+r.status+': '+why);
  }
  static ep(id){id=String(id||'').trim();if(!/^[a-z0-9-]{6,40}$/i.test(id))throw new RpError('http','RunPod 엔드포인트 번호가 이상하다');return id;}
  // 만들기 요청은 자동으로 다시 보내지 않는다 — 두 번 결제될 수 있다
  async run(ep,input,policy){const d=await this.call(this.url(`/v2/${RunpodClient.ep(ep)}/run`),{method:'POST',headers:this.headers(true),body:JSON.stringify({input,...(policy?{policy}:{})})},150);
    if(!d?.id)throw new RpError('http','RunPod: 작업 번호가 안 왔다');return d.id;}
  status(ep,id){return this.call(this.url(`/v2/${RunpodClient.ep(ep)}/status/${encodeURIComponent(id)}`),{headers:this.headers(),cache:'no-store'},120);}
  async cancel(ep,id){try{await this.call(this.url(`/v2/${RunpodClient.ep(ep)}/cancel/${encodeURIComponent(id)}`),{method:'POST',headers:this.headers()},30);return true;}catch(e){return false;}}
  // 끝날 때까지 3초마다. 멈춤 신호가 오면 바로 cancel
  async wait(ep,id,{signal,onTick,since=Date.now()}={}){
    let miss=0;
    const stop=async()=>{const ok=await this.cancel(ep,id);const e=new RpError('cancelled',ok?'멈췄다 (RunPod 작업도 취소)':'멈췄다 — 취소 신호가 안 갔다. RunPod에서 계속 돌 수 있다');e.sent=ok;throw e;};
    for(;;){
      if(signal?.aborted)await stop();
      let d=null;try{d=await this.status(ep,id);miss=0;}catch(e){if(e.kind==='auth'||e.kind==='gone'||++miss>=8)throw e;}
      if(d?.status==='COMPLETED')return d;
      if(d&&['FAILED','CANCELLED','TIMED_OUT'].includes(d.status))throw new RpError(d.status==='FAILED'?'failed':d.status==='CANCELLED'?'cancelled':'timeout','RunPod '+d.status+': '+scrub(typeof d.error==='string'?d.error:JSON.stringify(d.error||''),this.auth().key).slice(0,200));
      if(Date.now()-since>this.maxWait){await this.cancel(ep,id);throw new RpError('timeout','20분이 지나도 안 끝나서 취소했다');}
      onTick&&onTick({state:d?.status||'IN_PROGRESS',sec:Math.round((Date.now()-since)/1000),...(typeof d?.output?.note==='string'?{note:d.output.note.slice(0,40),pct:+d.output.pct||0}:{})}); // worker가 보낸 진행
      await new Promise(r=>{const t=setTimeout(done,this.pollMs);function done(){clearTimeout(t);signal?.removeEventListener('abort',done);r();}signal?.addEventListener('abort',done,{once:true});});
    }
  }
}
// 결과 꺼내기 — 핸들러마다 담는 칸이 다르다. kind: 'image' | 'video'
export function pickOutput(o,kind){
  if(!o)return null;
  if(typeof o==='string'){const s=o.trim();if(/^https:\/\//.test(s)||/^data:(image|video)\//.test(s))return s;return s.length>1000?`data:${kind==='video'?'video/mp4':'image/png'};base64,`+s:null;}
  const lists=kind==='video'?[o.videos,o.gifs,o.images]:[o.images];
  for(const v of [kind==='video'?o.video:o.image,o.result,o.video_url,o.image_url,o.url,o.data,...lists.flatMap(a=>Array.isArray(a)?a:[])]){const r=v&&pickOutput(v,kind);if(r)return r;}
  return null;
}
// P-Video 완성본은 브라우저가 바로 못 받는다(CORS) → 중계가 받아 줄 길. 다른 주소면 null
export function pvFile(url){const m=/^https:\/\/image\.runpod\.ai(\/p-video\/[\w-]{1,80}\/result\.mp4)(?:\?.*)?$/.exec(String(url||''));return m?'/rpfile'+m[1]:null;}
export async function toBlob(src,mime){const b=await (await fetch(src)).blob();
  const h=new Uint8Array(await b.slice(0,12).arrayBuffer());const mp4=String.fromCharCode(...h.slice(4,8))==='ftyp';
  if(mime==='video/mp4'&&!mp4&&!(h[0]===0x1a&&h[1]===0x45))throw new RpError('failed','받은 파일이 영상이 아니다');
  return new Blob([b],{type:mime||(h[0]===0xff?'image/jpeg':h[0]===0x52?'image/webp':'image/png')});}

// ── 검정 프레임: 평균 밝기 (0~255)
export const BLACK_LUMA=8;
export function meanLuma(rgba){let s=0,n=0;for(let i=0;i+2<rgba.length;i+=4){s+=.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2];n++;}return n?s/n:0;}
export async function videoInfo(blob){ // → {dur,w,h,luma} 가운데 장면의 밝기
  const v=document.createElement('video'),u=URL.createObjectURL(blob);v.muted=true;v.playsInline=true;v.preload='auto';
  const ev=(n,ms)=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('영상을 못 읽었다')),ms);v.addEventListener(n,()=>{clearTimeout(t);res();},{once:true});v.addEventListener('error',()=>{clearTimeout(t);rej(new Error('영상 파일이 깨졌다'));},{once:true});});
  try{const m=ev('loadeddata',20000);v.src=u;await m;const s=ev('seeked',20000);v.currentTime=Math.max(.05,(v.duration||1)/2);await s;
    const c=document.createElement('canvas');c.width=64;c.height=64;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(v,0,0,64,64);
    return {dur:v.duration,w:v.videoWidth,h:v.videoHeight,luma:meanLuma(x.getImageData(0,0,64,64).data)};}
  finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(u);}
}
