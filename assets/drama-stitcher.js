/* 🎞️ 드라마 조립 — 장면 mp4 + 목소리 + 배경음 + 자막 → 한 편의 mp4.
   소리는 브라우저가 섞고(WebAudio), 자막은 그림으로 구워 얹고, 영상은 FFmpeg.wasm(설치 0)이나 PC의 ffmpeg(중계 창)가 잇는다. */
import {FPS,buildPlan,outSize,overlap,timeline} from '../relay/stitch-plan.mjs?v=20261230a';

// ── 대사 → 줄. "민수: 가자" 꼴이면 누가 말하는지도 안다
export function speechLines(sc,chars=[]){
  const out=[];
  const cut=(t,who)=>String(t||'').split(/\n+/).map(x=>x.trim()).filter(Boolean).forEach(x=>{
    const m=/^([^:：]{1,20})[:：]\s*(.+)$/.exec(x),c=m&&chars.find(c=>c.name===m[1].trim());
    if(who!=='narrator'&&c)out.push({who:c.id,text:m[2]});else out.push({who,text:x});});
  cut(sc.narrator_ko,'narrator');cut(sc.dialogue_ko,sc.characters?.length===1?sc.characters[0]:null);
  return out.map(l=>({...l,text:l.text.replace(/^["“'‘]+|["”'’]+$/g,'').trim()})).filter(l=>l.text);
}
// 줄마다 언제 뜨고 지나. dur(목소리 길이)를 알면 거기 맞추고, 모르면 글자 수로 나눈다 → need = 장면이 최소 이만큼은 길어야 한다
export function layoutCues(lines,sceneSec){
  if(!lines.length)return {cues:[],need:0};
  const LEAD=.25,GAP=.15,TAIL=.35;
  if(lines.some(l=>l.dur>0)){let at=LEAD;const cues=lines.map(l=>{const d=l.dur>0?l.dur:Math.max(1,l.text.length*.13);const c={...l,from:at,to:at+d};at+=d+GAP;return c;});return {cues,need:at-GAP+TAIL};}
  const room=Math.max(1,sceneSec-LEAD-TAIL-GAP*(lines.length-1)),sum=lines.reduce((a,l)=>a+Math.max(4,l.text.length),0);let at=LEAD;
  return {cues:lines.map(l=>{const d=room*Math.max(4,l.text.length)/sum,c={...l,from:at,to:at+d};at+=d+GAP;return c;}),need:0};
}
export function srtTime(s){const ms=Math.max(0,Math.round(s*1000)),p=(n,l=2)=>String(n).padStart(l,'0');return `${p(Math.floor(ms/3600000))}:${p(Math.floor(ms/60000)%60)}:${p(Math.floor(ms/1000)%60)},${p(ms%1000,3)}`;}
export function toSrt(cues){return cues.map((c,i)=>`${i+1}\n${srtTime(c.from)} --> ${srtTime(c.to)}\n${c.text}\n`).join('\n');}
// 장면 길이·시작 시각·자막 시각을 한 번에. scenes: [{sec, lines:[{who,text,dur?}]}]
export function arrange(scenes,xfSec=.3){
  const lay=scenes.map(s=>layoutCues(s.lines||[],s.sec));
  const frames=scenes.map((s,i)=>Math.max(12,Math.round(Math.max(s.sec,lay[i].need)*FPS)));
  const T=overlap(frames,xfSec),{starts,total}=timeline(frames,T);
  const cues=lay.flatMap((l,i)=>l.cues.map(c=>({...c,scene:i,rel:c.from,relTo:Math.min(c.to,frames[i]/FPS),from:starts[i]/FPS+c.from,to:starts[i]/FPS+Math.min(c.to,(frames[i]-(i<frames.length-1?T:0))/FPS)}))).filter(c=>c.to>c.from);
  return {frames,T,starts,total,cues};
}

// ── 목소리
export const VOICES={f:['Kore','Leda','Aoede','Despina'],m:['Puck','Orus','Fenrir','Algenib'],narrator:'Charon'};
export function voiceFor(who,chars){if(who==='narrator')return VOICES.narrator;const c=chars.find(x=>x.id===who);if(!c)return VOICES.f[0];if(c.voice)return c.voice;
  const g=/^(m|남)/i.test(c.gender||'')?'m':'f',same=chars.filter(x=>(/^(m|남)/i.test(x.gender||'')?'m':'f')===g);return VOICES[g][Math.max(0,same.indexOf(c))%VOICES[g].length];}
export function wavOf(chans,rate){const n=chans[0].length,k=chans.length,b=new ArrayBuffer(44+n*k*2),v=new DataView(b),s=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i));};
  s(0,'RIFF');v.setUint32(4,36+n*k*2,true);s(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,k,true);v.setUint32(24,rate,true);v.setUint32(28,rate*k*2,true);v.setUint16(32,k*2,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,n*k*2,true);
  const a=new Int16Array(b,44);for(let i=0;i<n;i++)for(let c=0;c<k;c++)a[i*k+c]=Math.max(-1,Math.min(1,chans[c][i]))*32767;return new Blob([b],{type:'audio/wav'});}
export function pcmToWav(bytes,rate=24000){const n=bytes.length>>1,v=new DataView(bytes.buffer,bytes.byteOffset),f=new Float32Array(n);for(let i=0;i<n;i++)f[i]=v.getInt16(i*2,true)/32768;return wavOf([f],rate);}
async function apiErr(r,who){const t=await r.text();let m=t;try{const d=JSON.parse(t);m=d.error?.message||d.detail?.message||d.detail?.status||t;}catch(e){}return new Error(`${who} ${r.status}: ${String(m).slice(0,140)}`);}
export async function ttsGemini(text,{key,voice,signal}){
  if(!key)throw new Error('Gemini 키가 없다 — 🔑 API 키 칸에 넣어라');
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent',{method:'POST',signal,headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({contents:[{role:'user',parts:[{text}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{voice}}}})});
  if(!r.ok)throw await apiErr(r,'Gemini 목소리');
  const p=(await r.json()).candidates?.[0]?.content?.parts?.find(x=>x.inlineData)?.inlineData;if(!p)throw new Error('Gemini 목소리: 소리가 안 왔다 (내용 때문에 거절했을 수 있다)');
  const bin=atob(p.data),u=new Uint8Array(bin.length);for(let i=0;i<u.length;i++)u[i]=bin.charCodeAt(i);
  return bin.startsWith('RIFF')?new Blob([u],{type:'audio/wav'}):pcmToWav(u,+(/rate=(\d+)/.exec(p.mimeType||'')?.[1]||24000));
}
export async function ttsEleven(text,{key,voice,signal}){
  if(!key)throw new Error('ElevenLabs 키가 없다 — 🔑 API 키 칸에 넣어라');if(!voice)throw new Error('ElevenLabs 목소리를 못 골랐다');
  const r=await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,{method:'POST',signal,headers:{'Content-Type':'application/json','xi-api-key':key},body:JSON.stringify({text:text.slice(0,2500),model_id:'eleven_multilingual_v2'})});
  if(!r.ok)throw await apiErr(r,'ElevenLabs');return new Blob([await r.arrayBuffer()],{type:'audio/mpeg'});
}

// ── 소리 섞기
const RATE=48000;let decoder=null;
export async function decode(blob){decoder=decoder||new OfflineAudioContext(2,RATE,RATE);return decoder.decodeAudioData(await blob.arrayBuffer());}
// items: [{buf, at, gain, dur, fade}] · speech: [{from,to}] (이 동안 배경음과 현장음을 누른다)
export async function mixAudio({items,total,bgm,bgmVol=.25,speech=[],duckNative=false}){
  const ctx=new OfflineAudioContext(2,Math.max(1,Math.ceil(total*RATE)),RATE),master=ctx.createGain();master.connect(ctx.destination);
  const duck=(g,level,low)=>{g.gain.setValueAtTime(level,0);let end=-1; // 가까운 대사끼리는 붙여서 배경음이 출렁이지 않게
    const runs=[];speech.slice().sort((a,b)=>a.from-b.from).forEach(s=>{const l=runs[runs.length-1];if(l&&s.from-l.to<.8)l.to=Math.max(l.to,s.to);else runs.push({...s});});
    for(const s of runs){const a=Math.max(0,end,s.from-.15);g.gain.setValueAtTime(level,a);g.gain.linearRampToValueAtTime(level*low,a+.12);g.gain.setValueAtTime(level*low,Math.max(a+.12,s.to));end=Math.max(a+.12,s.to)+.35;g.gain.linearRampToValueAtTime(level,end);}};
  const native=ctx.createGain();native.connect(master);if(duckNative)duck(native,1,.35);else native.gain.value=1;
  for(const it of items){if(!it.buf)continue;const s=ctx.createBufferSource(),g=ctx.createGain(),d=Math.min(it.dur??it.buf.duration,it.buf.duration),f=Math.min(it.fade||0,d/2);s.buffer=it.buf;
    const v=it.gain??1;if(f>0){g.gain.setValueAtTime(it.fadeIn?0:v,it.at);if(it.fadeIn)g.gain.linearRampToValueAtTime(v,it.at+f);g.gain.setValueAtTime(v,it.at+d-f);g.gain.linearRampToValueAtTime(0,it.at+d);}else g.gain.value=v;
    s.connect(g);g.connect(it.voice?master:native);s.start(it.at,0,d);}
  if(bgm){const s=ctx.createBufferSource(),g=ctx.createGain(),out=ctx.createGain();s.buffer=bgm;s.loop=true;duck(g,bgmVol,.3);out.gain.setValueAtTime(1,Math.max(0,total-1.5));out.gain.linearRampToValueAtTime(0,total);s.connect(g);g.connect(out);out.connect(master);s.start(0);}
  const r=await ctx.startRendering(),ch=[r.getChannelData(0),r.getChannelData(1)];
  let pk=0;for(const c of ch)for(let i=0;i<c.length;i++){const a=Math.abs(c[i]);if(a>pk)pk=a;}
  if(pk>.84)for(const c of ch)for(let i=0;i<c.length;i++)c[i]*=.84/pk; // 찢어지지 않게 (-1.5dB)
  return wavOf(ch,RATE);
}

// ── 자막 그림: 화면 폭 투명 PNG, 두 줄까지 자동 줄바꿈
export async function subtitlePng(text,w,h){
  const c=document.createElement('canvas'),x=c.getContext('2d'),size=Math.round(Math.min(w,h)*.058),font=`700 ${size}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
  x.font=font;const max=w*.88,rows=[];let row='';
  for(const tok of text.split(/(\s+)/)){const parts=x.measureText(tok).width>max?[...tok]:[tok];for(const p of parts){if(row&&x.measureText(row+p).width>max){rows.push(row.trim());row=p.trimStart();}else row+=p;}}
  if(row.trim())rows.push(row.trim());
  const lh=Math.round(size*1.35),pad=Math.round(h*.055);c.width=w;c.height=Math.round((rows.length*lh+pad+size*.3)/2)*2;
  x.font=font;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=size*.22;x.strokeStyle='rgba(0,0,0,.88)';x.fillStyle='#fff';
  rows.forEach((r,i)=>{const y=lh*(i+.5)+size*.15;x.strokeText(r,w/2,y);x.fillText(r,w/2,y);});
  return new Promise(r=>c.toBlob(r,'image/png'));
}

// ── FFmpeg.wasm: 껍데기는 우리 저장소에, 31MB 본체는 CDN에서. 지문(SHA-256)이 다르면 안 쓴다
const CORE='@ffmpeg/core@0.13.0/dist/esm/',CDN=['https://cdn.jsdelivr.net/npm/','https://unpkg.com/'];
const SUM={'ffmpeg-core.js':'3768cf6956aed622263e073851e8fbda70fc18edf6b4daa66d04ae55ed262b5f','ffmpeg-core.wasm':'835a6df221f059011db44c2d3a77bdfc3028518e505e9deb05c380ccc6fd5996'};
async function coreFile(f,mime){
  let why='';for(const base of window.PB_FFMPEG_CDN||CDN){try{const r=await fetch(base+CORE+f);if(!r.ok)throw new Error(r.status);const b=await r.arrayBuffer();
      const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');if(h!==SUM[f])throw new Error('지문이 다르다');
      return URL.createObjectURL(new Blob([b],{type:mime}));}catch(e){why=e.message;}}
  throw new Error('합치기 도구를 못 받았다 ('+why+') — 인터넷을 확인해라');
}
let core=null;
export async function loadFfmpeg(say){
  if(core)return core;say&&say('합치기 도구 받는 중 (처음 한 번 31MB)…',0);
  const {FFmpeg}=await import('./vendor/ffmpeg/classes.js');const [js,wasm]=await Promise.all([coreFile('ffmpeg-core.js','text/javascript'),coreFile('ffmpeg-core.wasm','application/wasm')]);
  const f=new FFmpeg();f.log='';f.on('log',({message})=>f.log=(f.log+message+'\n').slice(-3000));await f.load({coreURL:js,wasmURL:wasm});core=f;return f;
}
function dropFfmpeg(){try{core?.terminate();}catch(e){}core=null;}
async function runWasm(plan,files,{signal,say}){
  const f=await loadFfmpeg(say),kill=()=>dropFfmpeg();signal?.addEventListener('abort',kill,{once:true});
  try{
    for(const [n,b] of Object.entries(files))await f.writeFile(n,new Uint8Array(await b.arrayBuffer()));
    let done=0,base=0;const enc=new TextEncoder();
    for(const s of plan.steps){if(signal?.aborted)throw new Error('멈췄다');
      const tick=({time})=>{const p=Math.min(1,(base+Math.min(s.frames,Math.max(0,time/1e6*FPS)))/plan.total);say&&say(s.label+' 굽는 중',p);};f.on('progress',tick);
      for(const [n,t] of Object.entries(s.files||{}))await f.writeFile(n,enc.encode(t));
      f.log='';const code=await f.exec(s.args);f.off('progress',tick);if(code!==0)throw new Error(`${s.label} 실패: `+(f.log.match(/^.*(error|invalid|no such|failed).*$/gim)||[f.log.slice(-200)]).pop());
      base+=s.frames;done++;say&&say(s.label+' 완료',Math.min(1,base/plan.total));}
    const u=await f.readFile('out.mp4');return new Blob([u],{type:'video/mp4'});
  }catch(e){if(signal?.aborted)throw new Error('멈췄다');throw e;}
  finally{signal?.removeEventListener('abort',kill);if(core)for(const n of [...Object.keys(files),...plan.steps.map(s=>s.out),'list.txt'])try{await core.deleteFile(n);}catch(e){}}
}
async function runRelay(base,spec,files,{signal,say}){
  const go=async(p,o={})=>{let r;try{r=await fetch(base+p,{...o,signal});}catch(e){throw new Error(signal?.aborted?'멈췄다':'PC 연결 창이 꺼졌다');}const d=await r.json().catch(()=>({}));if(!d.ok)throw new Error(d.error||'PC 합치기 오류');return d;};
  const {id}=await go('/stitch',{method:'POST'});const at='/stitch/'+id;
  try{const L=Object.entries(files);let i=0;for(const [n,b] of L){say&&say('PC로 보내는 중',.3*i++/L.length);await go(`${at}/file/${n}`,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:b});}
    await go(at+'/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(spec)});
    for(;;){await new Promise(r=>setTimeout(r,500));const d=await go(at,{cache:'no-store'});if(d.status==='failed')throw new Error(d.error);if(d.status==='done')break;say&&say((d.label||'')+' (PC ffmpeg)',.3+.7*d.pct);}
    const r=await fetch(base+at+'/out.mp4');if(!r.ok)throw new Error('PC에서 완성본을 못 받았다');return new Blob([await r.arrayBuffer()],{type:'video/mp4'});
  }finally{fetch(base+at+'/stop',{method:'POST'}).catch(()=>{});}
}

/* 조립. scenes: [{blob, w, h, sec, lines:[{who,text,audio?:Blob}]}]
   → {blob, srt, sec, via} */
export async function stitch({scenes,ori,xf=.3,subs=true,keepNative=true,nativeVol=1,bgm=null,bgmVol=.25,relay=null,signal,say}){
  if(!scenes.length)throw new Error('합칠 영상이 없다');
  say&&say('소리 듣는 중',0);
  const voices=[];for(const [i,s] of scenes.entries())for(const l of s.lines||[])if(l.audio){l.buf=await decode(l.audio);l.dur=l.buf.duration;voices.push(i);}
  const A=arrange(scenes,xf),[w,h]=outSize(scenes[0].w,scenes[0].h,ori),ext=b=>b.type.includes('webm')?'webm':'mp4';
  const spec={w,h,xf:A.T,clips:scenes.map((s,i)=>({file:`clip${i}.${ext(s.blob)}`,frames:A.frames[i],fill:Math.abs(s.w/s.h/(w/h)-1)<.04})),subs:[],preset:'ultrafast',crf:20};
  const files=Object.fromEntries(scenes.map((s,i)=>[spec.clips[i].file,s.blob]));
  if(subs)for(const [k,c] of A.cues.entries()){const f=`sub${k}.png`;files[f]=await subtitlePng(c.text,w,h);spec.subs.push({file:f,clip:c.scene,from:Math.round(c.rel*FPS),to:Math.round(c.relTo*FPS)});}
  // 현장음: 브라우저가 못 풀면 FFmpeg에게 뽑아 달란다. 소리가 없는 영상이면 그냥 조용히
  const items=[];
  if(keepNative)for(const [i,s] of scenes.entries()){let buf=null;try{buf=await decode(s.blob);}catch(e){buf=await pullAudio(s.blob,ext(s.blob),say).catch(()=>null);}
    if(buf)items.push({buf,at:A.starts[i]/FPS,dur:Math.min(s.sec,A.frames[i]/FPS),gain:nativeVol,fade:A.T/FPS||.03,fadeIn:i>0});}
  for(const c of A.cues)if(c.buf)items.push({buf:c.buf,at:c.from,voice:true});
  const speech=A.cues.filter(c=>c.buf).map(c=>({from:c.from,to:c.from+c.dur}));
  const bg=bgm?await decode(bgm).catch(()=>{throw new Error('배경음 파일을 못 읽었다 — mp3·wav·m4a로 넣어라');}):null;
  if(items.length||bg){say&&say('소리 섞는 중',0);files['mix.wav']=await mixAudio({items,total:A.total/FPS,bgm:bg,bgmVol,speech,duckNative:speech.length>0});spec.audio='mix.wav';}
  let blob,via='wasm';
  if(relay){try{blob=await runRelay(relay,spec,files,{signal,say});via='pc';}catch(e){if(signal?.aborted)throw e;say&&say('PC 합치기가 안 돼서 브라우저로: '+e.message,0);}}
  if(!blob)blob=await runWasm(buildPlan(spec),files,{signal,say});
  return {blob,via,srt:toSrt(A.cues),sec:A.total/FPS,w,h};
}
async function pullAudio(blob,ext,say){const f=await loadFfmpeg(say),i='probe.'+ext;await f.writeFile(i,new Uint8Array(await blob.arrayBuffer()));
  try{if(await f.exec(['-y','-i',i,'-vn','-ac','2','-ar',String(RATE),'probe.wav'])!==0)return null;return await decode(new Blob([await f.readFile('probe.wav')],{type:'audio/wav'}));}
  finally{for(const n of [i,'probe.wav'])try{await f.deleteFile(n);}catch(e){}}}
