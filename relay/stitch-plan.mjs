// 장면 영상 여러 개 → 한 편. ffmpeg에게 줄 명령만 짠다 (브라우저의 FFmpeg.wasm과 PC의 ffmpeg가 이 파일을 같이 쓴다).
// 방법: 장면마다 한 조각씩 같은 규격으로 굽고(앞 장면 꼬리와 겹침·자막 포함) → 조각을 다시 굽지 않고 이어 붙인다.
//       한 번에 영상을 최대 둘만 열어서 60컷이어도 메모리가 안 터진다.
export const FPS=24;
const int=(v,lo,hi,n)=>{v=Math.round(Number(v));if(!Number.isFinite(v)||v<lo||v>hi)throw new Error('합치기 설정이 이상하다: '+n);return v;};
const FILE=/^[a-z0-9_]{1,40}\.(mp4|webm|png|wav)$/;
const name=f=>{if(!FILE.test(String(f)))throw new Error('합치기 파일 이름이 이상하다');return f;};

// 화면 크기: 9:16 / 16:9, 짝수. 원본 픽셀을 늘리지 않는다
export function outSize(clipW,clipH,ori){const e=x=>Math.round(x/2)*2;return ori==='landscape'?[e(clipH*16/9),e(clipH)]:[e(clipW),e(clipW*16/9)];}
// 겹침 프레임 수: 이웃한 두 장면 중 짧은 쪽의 1/3을 넘지 않는다
export function overlap(a,b,sec){return !(sec>0)?0:Math.max(0,Math.min(Math.round(sec*FPS),Math.floor(Math.min(a,b)/3)));}
// 장면 시작 시각(프레임)과 전체 길이. xf[i] = i번 장면이 앞 장면과 겹치는 프레임 (xf[0]=0)
export function timeline(frames,xf){let at=0;const starts=frames.map((f,i)=>{at-=i?xf[i]:0;const s=at;at+=f;return s;});return {starts,total:at};}

// 밤 마무리: 어둡게 + 가장자리 누르기. noir는 청록·호박색까지
export const GRADES={night:"curves=all='0/0 0.25/0.16 0.5/0.38 0.75/0.66 1/0.95',vignette=PI/5",noir:"curves=all='0/0 0.25/0.13 0.5/0.36 0.75/0.68 1/0.97':r='0/0 0.5/0.47 1/1':b='0/0.05 0.5/0.52 1/0.93',vignette=PI/4.5"};
export const LOUD={I:-14,TP:-2,LRA:11}; // AAC로 구우면 꼭대기가 살짝 넘친다 → -2로 잡아야 -1 밑에 남는다

// spec: {w,h, clips:[{file,frames,fill,xf,skip,still,slow,grade}], subs:[{file,clip,from,to,y}], audio, loud, preset, crf}
//   xf: 앞 장면과 겹침 · skip: 앞에서 버리는 프레임(J컷) · still: 그림 한 장(png) → 천천히 다가가기 · slow: 두 배 느리게 · y: 자막 그림의 위쪽 위치(픽셀)
export function checkSpec(s){
  const w=int(s.w,64,3840,'가로'),h=int(s.h,64,3840,'세로');if(w%2||h%2)throw new Error('합치기 크기는 짝수여야 한다');
  if(!Array.isArray(s.clips)||!s.clips.length||s.clips.length>200)throw new Error('합칠 장면이 없다');
  const clips=s.clips.map((c,i)=>{const file=name(c.file),still=!!c.still;if(still!==file.endsWith('.png'))throw new Error('합치기 파일 종류가 이상하다');
    return {file,still,slow:!still&&!!c.slow,frames:int(c.frames,6,FPS*60,'장면 길이'),fill:!!c.fill,xf:i?int(c.xf||0,0,48,'겹침'):0,skip:still?0:int(c.skip||0,0,48,'앞 자르기'),grade:Object.hasOwn(GRADES,c.grade||'')?c.grade:null};});
  clips.forEach((c,i)=>{if(c.xf&&(c.frames<c.xf*2||clips[i-1].frames<c.xf*2))throw new Error('겹침이 장면보다 길다');});
  const subs=(s.subs||[]).slice(0,4000).map(x=>({file:name(x.file),clip:int(x.clip,0,clips.length-1,'자막 장면'),from:int(x.from,0,FPS*60,'자막 시작'),to:int(x.to,0,FPS*60,'자막 끝'),y:int(x.y,0,h,'자막 위치')}));
  return {w,h,clips,subs,audio:s.audio?name(s.audio):null,loud:!!s.loud,
    preset:['ultrafast','superfast','veryfast','faster','medium'].includes(s.preset)?s.preset:'veryfast',crf:int(s.crf??20,10,35,'화질')};
}
// 뾰족한 소리를 먼저 눌러야 -14까지 올릴 자리가 생긴다 (잴 때와 구울 때 똑같이 건다)
const TAME='acompressor=threshold=-22dB:ratio=3:attack=1:release=120,alimiter=limit=0.35:attack=1:release=40:level=false';
// loudnorm 1회차 답(JSON) → 2회차 필터. 소리가 없으면 null
export function loudFilter(log){
  const m=/\{[^{}]*"input_i"[^{}]*\}/.exec(String(log||''));if(!m)return null;let j;try{j=JSON.parse(m[0]);}catch{return null;}
  const n=k=>{const v=parseFloat(j[k]);return Number.isFinite(v)?v:null;},I=n('input_i'),TP=n('input_tp'),LRA=n('input_lra'),TH=n('input_thresh'),O=n('target_offset');
  if([I,TP,LRA,TH,O].includes(null)||I<-69)return null;
  return `${TAME},loudnorm=I=${LOUD.I}:TP=${LOUD.TP}:LRA=${LOUD.LRA}:measured_I=${I}:measured_TP=${TP}:measured_LRA=${LRA}:measured_thresh=${TH}:offset=${O}:linear=true,alimiter=limit=${(10**(LOUD.TP/20)).toFixed(4)}:attack=2:release=50:level=false,aresample=48000`;
}
export function buildPlan(raw){
  const s=checkSpec(raw),{w,h}=s,n=s.clips.length,steps=[];
  const norm=(i,c,out)=>{ // 규격 맞추기. 비율이 다르면 흐린 배경 위에 원본을 통째로 얹는다 (머리 안 잘리게)
    const end=c.skip+c.frames,cut=`trim=start_frame=${c.skip}:end_frame=${end},setpts=PTS-STARTPTS${c.grade?','+GRADES[c.grade]:''}`;
    // 그림 한 장: 1.00 → 1.05. 두 배로 키워 놓고 움직여야 안 떨린다
    if(c.still)return `[${i}:v]scale=${w*2}:${h*2}:force_original_aspect_ratio=increase,crop=${w*2}:${h*2},zoompan=z='1+0.05*on/${c.frames}':d=${c.frames}:x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':s=${w}x${h}:fps=${FPS},setsar=1,${cut}[${out}]`;
    const tail=`fps=${FPS},tpad=stop_mode=clone:stop=${end},${cut}`;
    if(c.fill)return `[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,${tail}[${out}]`;
    const sw=Math.max(2,Math.round(w/32)*2),sh=Math.max(2,Math.round(h/32)*2);
    return `[${i}:v]split[${out}x][${out}y];[${out}x]scale=${sw}:${sh}:force_original_aspect_ratio=increase,crop=${sw}:${sh},boxblur=2:2,scale=${w}:${h}:flags=bicubic,eq=brightness=-0.12[${out}b];`
      +`[${out}y]scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2[${out}f];[${out}b][${out}f]overlay=(W-w)/2:(H-h)/2,setsar=1,${tail}[${out}]`;};
  s.clips.forEach((c,i)=>{if(!c.slow)return; // 느린 그림: 사이 장면을 만들어 넣어 두 배로. 한 번만 굽고 나눠 쓴다
    steps.push({label:`장면 ${i+1} 느리게`,frames:c.frames,out:`slow${i}.mp4`,args:['-y','-i',c.file,'-vf',`fps=${FPS},setpts=2*PTS,minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=obmc:me_mode=bidir:me=epzs:search_param=16`,'-an','-c:v','libx264','-preset',s.preset,'-crf','14','-pix_fmt','yuv420p',`slow${i}.mp4`]});c.file=`slow${i}.mp4`;});
  s.clips.forEach((c,i)=>{
    const last=i===n-1,len=c.frames-(last?0:s.clips[i+1].xf),T=c.xf,inp=['-i',c.file],f=[];
    f.push(norm(0,c,'a0'));
    let cur='a0',k=1;
    if(T){const p=s.clips[i-1];inp.push('-i',p.file);
      f.push(norm(1,p,'n1'),`[n1]trim=start_frame=${p.frames-T}:end_frame=${p.frames},setpts=PTS-STARTPTS,format=yuva420p,fade=t=out:s=0:n=${T}:alpha=1[p1]`,`[${cur}][p1]overlay=eof_action=pass[x1]`);cur='x1';k=2;}
    s.subs.filter(x=>x.clip===i&&x.to>x.from&&x.from<len).forEach((x,j)=>{inp.push('-i',x.file);
      f.push(`[${cur}][${k}:v]overlay=(W-w)/2:${x.y}:enable='between(n,${x.from},${x.to-1})'[s${j}]`);cur='s'+j;k++;});
    f.push(`[${cur}]trim=end_frame=${len},setpts=PTS-STARTPTS,format=yuv420p[v]`);
    steps.push({label:`장면 ${i+1}/${n}`,frames:len,out:`seg${i}.mp4`,args:['-y',...inp,'-filter_complex',f.join(';'),'-map','[v]','-an','-r',String(FPS),'-c:v','libx264','-preset',s.preset,'-crf',String(s.crf),'-video_track_timescale','12288',`seg${i}.mp4`]});
  });
  const total=s.clips.reduce((a,c)=>a+c.frames-c.xf,0),work=steps.reduce((a,x)=>a+x.frames,0);
  if(s.audio&&s.loud)steps.push({label:'소리 크기 재기',frames:0,measure:true,args:['-hide_banner','-i',s.audio,'-af',`${TAME},loudnorm=I=${LOUD.I}:TP=${LOUD.TP}:LRA=${LOUD.LRA}:print_format=json`,'-f','null','-']});
  steps.push({label:'이어 붙이기',frames:0,out:'out.mp4',files:{'list.txt':s.clips.map((_,i)=>`file 'seg${i}.mp4'\n`).join('')},
    args:['-y','-f','concat','-safe','0','-i','list.txt',...(s.audio?['-i',s.audio,'-map','0:v','-map','1:a',...(s.loud?['-af','{LOUD}']:[]),'-c:a','aac','-b:a','192k']:[]),'-c:v','copy','-t',(total/FPS).toFixed(3),'-movflags','+faststart','out.mp4']});
  return {steps,total,work};
}
// 재기 결과를 다음 명령에 끼운다
export function fillLoud(args,log){const f=loudFilter(log);return args.map(a=>a==='{LOUD}'?f||'anull':a);}
