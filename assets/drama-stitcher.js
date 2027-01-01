/* 🎞️ 드라마 조립 — 장면 mp4 + 목소리 + 배경음 + 자막 → 한 편의 mp4.
   소리는 브라우저가 섞고(WebAudio), 자막은 그림으로 구워 얹고, 영상은 FFmpeg.wasm(설치 0)이나 PC의 ffmpeg(중계 창)가 잇는다. */
import {FPS,buildPlan,fillLoud,outSize,overlap,timeline} from '../relay/stitch-plan.mjs?v=20270101a';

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
// span: 영상 속 진짜 말소리의 시작·끝(초). 있으면 자막을 거기 맞춘다
export function layoutCues(lines,sceneSec,LEAD=.25,span=null){
  if(!lines.length)return {cues:[],need:0};
  const GAP=.15,TAIL=.4; // 마지막 말 뒤 0.4초는 반응을 볼 시간
  if(lines.some(l=>l.dur>0)){let at=LEAD;const cues=lines.map(l=>{const d=l.dur>0?l.dur:Math.max(1,l.text.length*.13);const c={...l,from:at,to:at+d};at+=d+GAP;return c;});return {cues,need:at-GAP+TAIL};}
  if(span&&!(span.to-span.from>=Math.max(.4,lines.reduce((a,l)=>a+l.text.length,0)*.07)&&span.from<sceneSec))span=null;if(span)LEAD=span.from;
  const room=span?Math.max(.4,Math.min(sceneSec,span.to)-span.from-GAP*(lines.length-1)):Math.max(1,sceneSec-LEAD-TAIL-GAP*(lines.length-1)),sum=lines.reduce((a,l)=>a+Math.max(4,l.text.length),0);let at=LEAD;
  return {cues:lines.map(l=>{const d=room*Math.max(4,l.text.length)/sum,c={...l,from:at,to:at+d};at+=d+GAP;return c;}),need:0};
}
export function srtTime(s){const ms=Math.max(0,Math.round(s*1000)),p=(n,l=2)=>String(n).padStart(l,'0');return `${p(Math.floor(ms/3600000))}:${p(Math.floor(ms/60000)%60)}:${p(Math.floor(ms/1000)%60)},${p(ms%1000,3)}`;}
export function toSrt(cues){return cues.map((c,i)=>`${i+1}\n${srtTime(c.from)} --> ${srtTime(c.to)}\n${c.text}\n`).join('\n');}
// 긴 대사 → 짧은 자막 토막 (두 줄 안에 들어가게). 시간은 글자 수로 나눈다
export function chunkText(t,max=24){t=t.replace(/\s+/g,' ').trim();if(t.length<=max)return [t];
  const words=t.split(' ').flatMap(w=>w.length>max?w.match(new RegExp(`.{1,${max}}`,'gu')):[w]),aim=Math.min(max,Math.ceil(t.length/Math.ceil(t.length/max))+3),out=[];let row='';
  for(const w of words){if(row&&(row+' '+w).length>aim){out.push(row);row=w;}else row=row?row+' '+w:w;if(/[.!?…。]$/.test(row)&&row.length>=aim*.5){out.push(row);row='';}}
  if(row)out.push(row);return out;}
export const TITLE_SEC=1.2,JL=10; // 제목 1.2초, J·L컷은 0.4초(10프레임)
// 말소리가 어디서 시작해 어디서 끝나나: 사람 목소리 대역만 남기고 20ms마다 크기를 잰다. 말과 잡음이 안 갈리면 null
export function voiced(chans,rate){
  const n=chans[0].length,w=Math.round(rate*.02),hp=Math.exp(-2*Math.PI*250/rate),lp=1-Math.exp(-2*Math.PI*3400/rate),E=[];let px=0,h=0,l=0,s=0,k=0;
  for(let i=0;i<n;i++){let x=0;for(const c of chans)x+=c[i];x/=chans.length;h=hp*(h+x-px);px=x;l+=lp*(h-l);s+=l*l;if(++k===w){E.push(Math.sqrt(s/w));s=k=0;}}
  if(E.length<20)return null;const o=[...E].sort((a,b)=>a-b),floor=o[Math.floor(o.length*.1)],top=o[Math.floor(o.length*.92)];if(top<.004||top<floor*4)return null;
  const th=Math.max(floor*2.5,top*.15),on=E.map(e=>e>=th),ok=i=>{let c=0;for(let j=Math.max(0,i-4);j<=i+4&&j<on.length;j++)c+=on[j];return on[i]&&c>=5;};let a=0,b=on.length-1;while(a<b&&!ok(a))a++;while(b>a&&!ok(b))b--;
  return b-a<10?null:{from:Math.max(0,a*.02-.04),to:Math.min(n/rate,(b+1)*.02+.06)};}
// 장면 길이·시작 시각·소리·자막 시각을 한 번에. lead: 앞에서 버릴 시간(밤 장면이 어두워지는 첫 1초)
//  scenes: [{sec, lines:[{who,text,dur?}], trans, keyword}]
//   trans(이 장면으로 넘어올 때): cut 딱 · dissolve 0.3초 겹침 · smash 소리까지 뚝 · j 이 장면 소리가 먼저 · l 앞 장면 소리가 남는다
export function arrange(scenes,{title=false}={}){
  const lay=scenes.map((s,i)=>layoutCues(s.lines||[],s.sec,title&&i===0?TITLE_SEC:.25,s.span)),n=scenes.length;
  const full=scenes.map((s,i)=>Math.max(12,Math.round(Math.max(s.sec,lay[i].need,title&&i===0?TITLE_SEC+.8:0)*FPS)));
  const long=i=>full[i]>=JL*3,skip=scenes.map((s,i)=>i&&s.trans==='j'&&long(i)&&!s.still?JL:0),cut=scenes.map((s,i)=>i<n-1&&scenes[i+1].trans==='l'&&long(i)?JL:0);
  const lead=scenes.map(s=>Math.round((s.lead||0)*FPS)),frames=full.map((f,i)=>f-skip[i]-cut[i]),xf=scenes.map((s,i)=>i&&s.trans==='dissolve'?overlap(frames[i-1],frames[i],.3):0),{starts,total}=timeline(frames,xf);
  const audio=scenes.map((s,i)=>({at:(starts[i]-skip[i])/FPS,dur:full[i]/FPS}));
  const end=i=>frames[i]-(i<n-1?xf[i+1]:0);
  const cues=lay.flatMap((l,i)=>l.cues.map(c=>({...c,scene:i,from:audio[i].at+c.from,to:audio[i].at+c.to})));
  const subs=cues.flatMap(c=>{const P=chunkText(c.text),sum=P.reduce((a,x)=>a+x.length,0);let at=c.from;return P.map(text=>{const d=(c.to-c.from)*text.length/sum,x={scene:c.scene,text,from:at,to:at+d};at+=d;return x;});})
    .map(c=>{const lo=starts[c.scene]/FPS,hi=(starts[c.scene]+end(c.scene))/FPS;return {...c,from:Math.max(lo,c.from),to:Math.min(hi,c.to)};}).filter(c=>c.to-c.from>.08);
  // 컷마다 핵심 낱말 하나만 금색
  scenes.forEach((s,i)=>{const mine=subs.filter(c=>c.scene===i);if(!mine.length)return;const k=(s.keyword||'').trim(),hit=k&&mine.find(c=>c.text.includes(k));if(hit)hit.gold=k;
    else{const c=mine[mine.length-1],w=c.text.split(/\s+/).map(x=>x.replace(/[.,!?…"'“”]/g,'')).sort((a,b)=>b.length-a.length)[0];if(w?.length>1&&c.text.length>w.length+1)c.gold=w;}});
  return {frames,xf,skip:skip.map((k,i)=>k+lead[i]),starts,total,cues,subs,audio};
}
// 말소리 안의 빈틈: 0.35초 넘는 침묵을 짧게 줄이고 앞뒤 빈 곳도 턴다
export function squeeze(chans,rate,{db=-35,min=.35,keep=.12}={}){
  const w=Math.round(rate*.01),n=chans[0].length,th=10**(db/20),loud=[];
  for(let a=0;a<n;a+=w){let s=0,k=0;for(const c of chans)for(let i=a;i<Math.min(n,a+w);i++){s+=c[i]*c[i];k++;}loud.push(Math.sqrt(s/k)>=th);}
  const first=loud.indexOf(true),last=loud.lastIndexOf(true);if(first<0)return chans;const cutLen=Math.round(min/.01),hold=Math.round(keep/.01/2),spans=[];let from=Math.max(0,first-3),i=first;
  while(i<=last){if(loud[i]){i++;continue;}let j=i;while(!loud[j])j++;if(j-i>=cutLen){spans.push([from,i+hold]);from=j-hold;}i=j;}
  spans.push([from,Math.min(loud.length,last+6)]);
  const S=spans.map(([a,b])=>[a*w,Math.min(n,b*w)]),len=S.reduce((a,[x,y])=>a+y-x,0),f=Math.round(rate*.004);
  return chans.map(c=>{const o=new Float32Array(len);let at=0;S.forEach(([a,b],k)=>{o.set(c.subarray(a,b),at);if(k)for(let q=0;q<f&&at+q<len;q++)o[at+q]*=q/f;at+=b-a;if(k<S.length-1)for(let q=1;q<=f;q++)o[at-q]*=q/f;});return o;});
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
export async function ttsGemini(text,{key,voice,style='',signal}){
  if(!key)throw new Error('Gemini 키가 없다 — 🔑 API 키 칸에 넣어라');
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent',{method:'POST',signal,headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({contents:[{role:'user',parts:[{text,...(style?{speech_metadata:{style}}:{})}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{voice}}}})});
  if(!r.ok)throw await apiErr(r,'Gemini 목소리');
  const p=(await r.json()).candidates?.[0]?.content?.parts?.find(x=>x.inlineData)?.inlineData;if(!p)throw new Error('Gemini 목소리: 소리가 안 왔다 (내용 때문에 거절했을 수 있다)');
  const bin=atob(p.data),u=new Uint8Array(bin.length);for(let i=0;i<u.length;i++)u[i]=bin.charCodeAt(i);
  return bin.startsWith('RIFF')?new Blob([u],{type:'audio/wav'}):pcmToWav(u,+(/rate=(\d+)/.exec(p.mimeType||'')?.[1]||24000));
}
// 🎵 배경음악: Gemini Lyria (곡당 약 $0.08, 무료 등급 없음) 또는 ElevenLabs Music
export const MUSIC_USD=.08;
export async function musicGemini(prompt,{key,signal}){
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/lyria-3.5:generateContent',{method:'POST',signal,headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})});
  if(!r.ok)throw await apiErr(r,'Gemini 음악');const p=(await r.json()).candidates?.[0]?.content?.parts?.find(x=>x.inlineData?.data)?.inlineData;if(!p)throw new Error('Gemini 음악: 소리가 안 왔다');
  return new Blob([Uint8Array.from(atob(p.data),c=>c.charCodeAt(0))],{type:p.mimeType||'audio/mpeg'});}
export async function musicEleven(prompt,sec,{key,signal}){
  const r=await fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128',{method:'POST',signal,headers:{'Content-Type':'application/json','xi-api-key':key},body:JSON.stringify({prompt:prompt.slice(0,2000),music_length_ms:Math.round(Math.max(10,Math.min(300,sec))*1000),force_instrumental:true})});
  if(!r.ok)throw await apiErr(r,'ElevenLabs 음악');return new Blob([await r.arrayBuffer()],{type:'audio/mpeg'});}
export async function ttsEleven(text,{key,voice,signal}){
  if(!key)throw new Error('ElevenLabs 키가 없다 — 🔑 API 키 칸에 넣어라');if(!voice)throw new Error('ElevenLabs 목소리를 못 골랐다');
  const r=await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,{method:'POST',signal,headers:{'Content-Type':'application/json','xi-api-key':key},body:JSON.stringify({text:text.slice(0,2500),model_id:'eleven_multilingual_v2'})});
  if(!r.ok)throw await apiErr(r,'ElevenLabs');return new Blob([await r.arrayBuffer()],{type:'audio/mpeg'});
}

// ── 소리 섞기
const RATE=48000;let decoder=null;
export async function decode(blob){decoder=decoder||new OfflineAudioContext(2,RATE,RATE);return decoder.decodeAudioData(await blob.arrayBuffer());}
// items: [{buf, at, off(버릴 앞부분), gain, dur, fade}] · speech: [{from,to}] (이 동안 배경음과 현장음을 누른다)
const rms=b=>{let s=0,k=0;for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i+=8)if(Math.abs(d[i])>.004){s+=d[i]*d[i];k++;}}return k?Math.sqrt(s/k):0;};
// 배경음을 목소리보다 duckDb만큼 아래로: 두 소리의 실제 크기를 재서 정한다 (최소 15dB)
export function duckLevel(voice,bgm,vol,duckDb){const d=Math.max(15,+duckDb||24);return voice&&bgm?Math.min(vol,voice/bgm*10**(-d/20)):vol*10**(-d/20);}
export async function mixAudio({items,total,bgm,bgmVol=.25,speech=[],duckNative=null,duckDb=24}){
  const ctx=new OfflineAudioContext(2,Math.max(1,Math.ceil(total*RATE)),RATE),master=ctx.createGain();master.connect(ctx.destination);
  const duck=(g,level,low,speech)=>{g.gain.setValueAtTime(level,0);let end=-1; // 가까운 대사끼리는 붙여서 배경음이 출렁이지 않게
    const runs=[];speech.slice().sort((a,b)=>a.from-b.from).forEach(s=>{const l=runs[runs.length-1];if(l&&s.from-l.to<.8)l.to=Math.max(l.to,s.to);else runs.push({...s});});
    for(const s of runs){const a=Math.max(0,end,s.from-.15);g.gain.setValueAtTime(level,a);g.gain.linearRampToValueAtTime(level*low,a+.12);g.gain.setValueAtTime(level*low,Math.max(a+.12,s.to));end=Math.max(a+.12,s.to)+.6;g.gain.linearRampToValueAtTime(level,end);}};
  const native=ctx.createGain();native.connect(master);if(duckNative?.length)duck(native,1,.35,duckNative);else native.gain.value=1;
  for(const it of items){if(!it.buf)continue;const k=it.rate||1,s=ctx.createBufferSource(),g=ctx.createGain(),at=Math.max(0,it.at),off=(at-it.at)*k+(it.off||0),d=Math.min((it.dur??1e9)-(at-it.at),(it.buf.duration-off)/k),f=Math.min(it.fade||0,d/2);if(d<=0)continue;s.buffer=it.buf;s.playbackRate.value=k;
    const v=it.gain??1;if(it.hit){g.gain.setValueAtTime(v*1.25,at);g.gain.linearRampToValueAtTime(v,at+.3);}else if(f>0){g.gain.setValueAtTime(it.fadeIn?0:v,at);if(it.fadeIn)g.gain.linearRampToValueAtTime(v,at+f);g.gain.setValueAtTime(v,at+d-f);g.gain.linearRampToValueAtTime(0,at+d);}else g.gain.value=v;
    s.connect(g);g.connect(it.voice?master:native);s.start(at,off,d*k);}
  if(bgm&&bgmVol>0){const s=ctx.createBufferSource(),g=ctx.createGain(),out=ctx.createGain();s.buffer=bgm;s.loop=true;{const vo=items.filter(i=>i.voice&&i.buf),ref=vo.concat(items.filter(i=>i.talk&&i.buf)),lv=ref.map(i=>rms(i.buf)).filter(Boolean);duck(g,bgmVol,duckLevel(lv.length?lv.reduce((a,b)=>a+b)/lv.length:0,rms(bgm),bgmVol,duckDb)/bgmVol,speech);}out.gain.setValueAtTime(1,Math.max(0,total-1.5));out.gain.linearRampToValueAtTime(0,total);s.connect(g);g.connect(out);out.connect(master);s.start(0);}
  const r=await ctx.startRendering(),ch=[r.getChannelData(0),r.getChannelData(1)];
  let pk=0;for(const c of ch)for(let i=0;i<c.length;i++){const a=Math.abs(c[i]);if(a>pk)pk=a;}
  if(pk>.84)for(const c of ch)for(let i=0;i<c.length;i++)c[i]*=.84/pk; // 찢어지지 않게 (-1.5dB)
  return wavOf(ch,RATE);
}

// ── 자막·제목 그림: 투명 PNG
export const SUB={size:.05,mid:.695,white:'#F9F9F9',gold:'#EFC84A',edge:'rgba(8,8,10,.92)'}; // 1080 폭에서 54px, 화면 높이 0.66~0.73
const FONT='https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff2/Pretendard-Black.woff2',FAM='"PB Black","Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
let fontP=null;function needFont(text){return fontP||(fontP=(async()=>{try{const f=new FontFace('PB Black',`url(${window.PB_FONT||FONT})`,{weight:'900'});await Promise.race([f.load(),new Promise((_,no)=>setTimeout(no,6000))]);document.fonts.add(f);}catch(e){fontP=null;try{await Promise.race([document.fonts.load('700 40px "Noto Sans KR"',text),new Promise(r=>setTimeout(r,3000))]);}catch(x){}}})());}
export function wrapRows(text,max,width,limit=2){const rows=[];let row='';
  for(const tok of text.split(/(\s+)/)){const parts=width(tok)>max?[...tok]:[tok];for(const p of parts){if(row&&width(row+p)>max){rows.push(row.trim());row=p.trimStart();}else row+=p;}}if(row.trim())rows.push(row.trim());return rows.length<=limit?rows:null;}
const toPng=c=>new Promise(r=>c.toBlob(r,'image/png'));
export async function subtitlePng(text,w,h,{gold='',scale=1}={}){
  await needFont(text);const c=document.createElement('canvas'),x=c.getContext('2d');let size=Math.round(Math.min(w,h)*SUB.size),rows;
  for(;;size--){x.font=`900 ${size}px ${FAM}`;rows=wrapRows(text,w*.86,t=>x.measureText(t).width);if(rows||size<10)break;}rows=rows||[text];
  const font=x.font,lh=Math.round(size*1.32);c.width=w;c.height=Math.round((rows.length*lh+size*.5)/2)*2;
  x.font=font;x.textBaseline='middle';x.lineJoin='round';x.lineWidth=size*.26;x.strokeStyle=SUB.edge;x.translate(w/2,c.height/2);x.scale(scale,scale);x.translate(-w/2,-c.height/2);
  rows.forEach((r,i)=>{const y=size*.25+lh*(i+.5),at=(w-x.measureText(r).width)/2,k=gold?r.indexOf(gold):-1;x.strokeText(r,at,y);x.fillStyle=SUB.white;x.fillText(r,at,y);
    if(k>=0){x.fillStyle=SUB.gold;x.fillText(gold,at+x.measureText(r.slice(0,k)).width,y);gold='';}});
  return {png:await toPng(c),h:c.height,y:Math.round(Math.max(0,Math.min(h-c.height,h*SUB.mid-c.height/2)))};
}
export async function titlePng(text,w,h,alpha=1){
  await needFont(text);const c=document.createElement('canvas'),x=c.getContext('2d');let rows=text.split(/\n+/).map(t=>t.trim()).filter(Boolean).slice(0,2);if(rows.length===1&&rows[0].length>9){const t=chunkText(rows[0],Math.ceil(rows[0].length/2)+2);if(t.length===2)rows=t;}
  let size=Math.round(Math.min(w,h)*.105);for(;size>12;size--){x.font=`900 ${size}px ${FAM}`;if(rows.every(r=>x.measureText(r).width<w*.88))break;}
  const font=x.font,lh=Math.round(size*1.25);c.width=w;c.height=Math.round((rows.length*lh+size*.9)/2)*2;x.globalAlpha=alpha;x.fillStyle='rgba(8,8,10,.55)';x.fillRect(0,0,w,c.height);x.font=font;x.textAlign='center';x.textBaseline='middle';x.fillStyle=SUB.white;rows.forEach((r,i)=>x.fillText(r,w/2,size*.45+lh*(i+.5)));
  return {png:await toPng(c),h:c.height,y:Math.round((h-c.height)/2)};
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
  const f=new FFmpeg();f.log='';f.on('log',({message})=>f.log=(f.log+message+'\n').slice(-5000));await f.load({coreURL:js,wasmURL:wasm});core=f;return f;
}
function dropFfmpeg(){try{core?.terminate();}catch(e){}core=null;}
async function runWasm(plan,files,{signal,say}){
  const f=await loadFfmpeg(say),kill=()=>dropFfmpeg();signal?.addEventListener('abort',kill,{once:true});
  try{
    for(const [n,b] of Object.entries(files))await f.writeFile(n,new Uint8Array(await b.arrayBuffer()));
    let done=0,base=0,loud='';const enc=new TextEncoder();
    for(const s of plan.steps){if(signal?.aborted)throw new Error('멈췄다');
      const tick=({time})=>{const p=Math.min(1,(base+Math.min(s.frames,Math.max(0,time/1e6*FPS)))/plan.work);say&&say(s.label+' 굽는 중',p);};f.on('progress',tick);
      for(const [n,t] of Object.entries(s.files||{}))await f.writeFile(n,enc.encode(t));
      f.log='';const code=await f.exec(loud?fillLoud(s.args,loud):s.args);if(s.measure)loud=f.log||' ';f.off('progress',tick);if(code!==0)throw new Error(`${s.label} 실패: `+(f.log.match(/^.*(error|invalid|no such|failed).*$/gim)||[f.log.slice(-200)]).pop());
      base+=s.frames;done++;say&&say(s.label+' 완료',Math.min(1,base/plan.work));}
    const u=await f.readFile('out.mp4');return new Blob([u],{type:'video/mp4'});
  }catch(e){if(signal?.aborted)throw new Error('멈췄다');throw e;}
  finally{signal?.removeEventListener('abort',kill);if(core)for(const n of [...Object.keys(files),...plan.steps.map(s=>s.out).filter(Boolean),'list.txt'])try{await core.deleteFile(n);}catch(e){}}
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

/* 조립. scenes: [{blob, w, h, sec, still, slow, grade, trans, keyword, lines:[{who,text,audio?:Blob}]}] — still이면 blob은 PNG 한 장
   → {blob, srt, sec, via} */
export async function stitch({scenes,ori,title='',subs=true,keepNative=true,nativeVol=1,bgm=null,bgmVol=.25,duckDb=24,tight=true,loud=true,relay=null,signal,say}){
  if(!scenes.length)throw new Error('합칠 영상이 없다');
  say&&say('소리 듣는 중',0);
  for(const s of scenes)for(const l of s.lines||[])if(l.audio){let b=await decode(l.audio);
    if(tight){const ch=squeeze(Array.from({length:b.numberOfChannels},(_,i)=>b.getChannelData(i)),b.sampleRate);if(ch[0].length<b.length){const nb=new AudioBuffer({length:ch[0].length,numberOfChannels:ch.length,sampleRate:b.sampleRate});ch.forEach((c,i)=>nb.copyToChannel(c,i));b=nb;}}
    l.buf=b;l.dur=b.duration;}
  // 현장음: 브라우저가 못 풀면 FFmpeg에게 뽑아 달란다. 소리가 없는 영상이면 그냥 조용히
  for(const s of scenes){if(s.slow||s.still)s.lead=0;if(s.still||!keepNative)continue;try{s.snd=await decode(s.blob);}catch(e){s.snd=await pullAudio(s.blob,s.blob.type.includes('webm')?'webm':'mp4',say).catch(()=>null);}
    if(s.snd&&!s.slow&&s.lines?.length&&!s.lines.some(l=>l.buf)){const v=voiced(Array.from({length:s.snd.numberOfChannels},(_,i)=>s.snd.getChannelData(i)),s.snd.sampleRate);if(v){s.lead=Math.min(s.lead||0,Math.max(0,v.from-.1));s.span={from:v.from-s.lead,to:v.to-s.lead};}}}
  // 계획보다 길게 나온 꼬리는 자른다. 말이 남아 있으면 끝날 때까지 둔다
  for(const s of scenes)if(!s.still){s.sec-=s.lead||0;if(s.plan&&!s.slow)s.sec=Math.min(s.sec,Math.max(s.plan,(s.span?.to||0)+.5));}
  const ref=scenes.find(s=>!s.still)||scenes[0],A=arrange(scenes.map(s=>({...s,sec:s.slow&&!s.still?s.sec*2:s.sec})),{title:!!title}),[w,h]=outSize(ref.w,ref.h,ori),ext=s=>s.still?'png':s.blob.type.includes('webm')?'webm':'mp4';
  const spec={w,h,loud,clips:scenes.map((s,i)=>({file:`clip${i}.${ext(s)}`,frames:A.frames[i],xf:A.xf[i],skip:A.skip[i],still:!!s.still,slow:!!s.slow&&!s.still,grade:s.grade||null,fill:Math.abs(s.w/s.h/(w/h)-1)<.04})),subs:[],preset:'ultrafast',crf:20};
  const files=Object.fromEntries(scenes.map((s,i)=>[spec.clips[i].file,s.blob]));let nf=0;
  const lay=(r,clip,from,to)=>{if(to<=from)return;const f=`sub${nf++}.png`;files[f]=r.png;spec.subs.push({file:f,clip,from,to,y:r.y});};
  if(title){const T=Math.round(TITLE_SEC*FPS),z=[.75,.5,.25];lay(await titlePng(title,w,h),0,0,T-6);for(const [i,a] of z.entries())lay(await titlePng(title,w,h,a),0,T-6+i*2,T-4+i*2);}
  if(subs)for(const c of A.subs){const from=Math.round(c.from*FPS)-A.starts[c.scene],to=Math.round(c.to*FPS)-A.starts[c.scene],o={gold:c.gold};
    lay(await subtitlePng(c.text,w,h,{...o,scale:.88}),c.scene,from,Math.min(to,from+2));lay(await subtitlePng(c.text,w,h,{...o,scale:1.05}),c.scene,from+2,Math.min(to,from+4));lay(await subtitlePng(c.text,w,h,o),c.scene,from+4,to);}
  const items=[];
  if(keepNative)for(const [i,s] of scenes.entries()){const buf=s.snd;
    if(buf)items.push({buf,at:A.audio[i].at,off:s.lead||0,dur:Math.min(s.slow?s.sec*2:s.sec,A.audio[i].dur),rate:s.slow?.5:1,gain:nativeVol,talk:!!s.lines?.some(l=>!l.buf),hit:s.trans==='smash',fade:scenes[i+1]?.trans==='smash'?0:A.xf[i]?A.xf[i]/FPS:.04,fadeIn:i>0});}
  for(const c of A.cues)if(c.buf)items.push({buf:c.buf,at:c.from,voice:true});
  const over=A.cues.filter(c=>c.buf).map(c=>({from:c.from,to:c.from+c.dur})),speech=over.concat(keepNative?A.cues.filter(c=>!c.buf&&!scenes[c.scene].still).map(c=>({from:c.from,to:c.to})):[]);
  const bg=bgm?await decode(bgm).catch(()=>{throw new Error('배경음 파일을 못 읽었다 — mp3·wav·m4a로 넣어라');}):null;
  if(items.length||bg){say&&say('소리 섞는 중',0);files['mix.wav']=await mixAudio({items,total:A.total/FPS,bgm:bg,bgmVol,speech,duckNative:over,duckDb});spec.audio='mix.wav';}
  let blob,via='wasm';
  if(relay){try{blob=await runRelay(relay,spec,files,{signal,say});via='pc';}catch(e){if(signal?.aborted)throw e;say&&say('PC 합치기가 안 돼서 브라우저로: '+e.message,0);}}
  if(!blob)blob=await runWasm(buildPlan(spec),files,{signal,say});
  return {blob,via,srt:toSrt(A.subs),sec:A.total/FPS,w,h};
}
async function pullAudio(blob,ext,say){const f=await loadFfmpeg(say),i='probe.'+ext;await f.writeFile(i,new Uint8Array(await blob.arrayBuffer()));
  try{if(await f.exec(['-y','-i',i,'-vn','-ac','2','-ar',String(RATE),'probe.wav'])!==0)return null;return await decode(new Blob([await f.readFile('probe.wav')],{type:'audio/wav'}));}
  finally{for(const n of [i,'probe.wav'])try{await f.deleteFile(n);}catch(e){}}}
