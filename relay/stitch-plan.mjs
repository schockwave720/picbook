// 장면 영상 여러 개 → 한 편. ffmpeg에게 줄 명령만 짠다 (브라우저의 FFmpeg.wasm과 PC의 ffmpeg가 이 파일을 같이 쓴다).
// 방법: 장면마다 한 조각씩 같은 규격으로 굽고(앞 장면 꼬리와 겹침·자막 포함) → 조각을 다시 굽지 않고 이어 붙인다.
//       한 번에 영상을 최대 둘만 열어서 60컷이어도 메모리가 안 터진다.
export const FPS=24;
const int=(v,lo,hi,n)=>{v=Math.round(Number(v));if(!Number.isFinite(v)||v<lo||v>hi)throw new Error('합치기 설정이 이상하다: '+n);return v;};
const FILE=/^[a-z0-9_]{1,40}\.(mp4|webm|png|wav)$/;
const name=f=>{if(!FILE.test(String(f)))throw new Error('합치기 파일 이름이 이상하다');return f;};

// 화면 크기: 9:16 / 16:9, 짝수. 원본 픽셀을 늘리지 않는다
export function outSize(clipW,clipH,ori){const e=x=>Math.round(x/2)*2;return ori==='landscape'?[e(clipH*16/9),e(clipH)]:[e(clipW),e(clipW*16/9)];}
// 겹침 프레임 수: 제일 짧은 장면의 1/3을 넘지 않는다
export function overlap(frames,sec){return frames.length<2||!(sec>0)?0:Math.max(0,Math.min(Math.round(sec*FPS),Math.floor(Math.min(...frames)/3)));}
// 장면 시작 시각(프레임)과 전체 길이
export function timeline(frames,T){let at=0;const starts=frames.map((f,i)=>{const s=at;at+=f-(i<frames.length-1?T:0);return s;});return {starts,total:at};}

// spec: {w,h,xf(프레임), clips:[{file,frames,fill}], subs:[{file,clip,from,to}], audio, preset, crf}
export function checkSpec(s){
  const w=int(s.w,64,3840,'가로'),h=int(s.h,64,3840,'세로');if(w%2||h%2)throw new Error('합치기 크기는 짝수여야 한다');
  if(!Array.isArray(s.clips)||!s.clips.length||s.clips.length>200)throw new Error('합칠 장면이 없다');
  const clips=s.clips.map(c=>({file:name(c.file),frames:int(c.frames,6,FPS*60,'장면 길이'),fill:!!c.fill}));
  const xf=int(s.xf||0,0,48,'겹침');if(xf&&clips.some(c=>c.frames<xf*2))throw new Error('겹침이 장면보다 길다');
  const subs=(s.subs||[]).slice(0,2000).map(x=>({file:name(x.file),clip:int(x.clip,0,clips.length-1,'자막 장면'),from:int(x.from,0,FPS*60,'자막 시작'),to:int(x.to,0,FPS*60,'자막 끝')}));
  return {w,h,clips,xf:clips.length>1?xf:0,subs,audio:s.audio?name(s.audio):null,
    preset:['ultrafast','superfast','veryfast','faster','medium'].includes(s.preset)?s.preset:'veryfast',crf:int(s.crf??20,10,35,'화질')};
}
export function buildPlan(raw){
  const s=checkSpec(raw),{w,h,xf:T}=s,n=s.clips.length,steps=[];
  const norm=(i,c,out)=>{ // 규격 맞추기. 비율이 다르면 흐린 배경 위에 원본을 통째로 얹는다 (머리 안 잘리게)
    const tail=`fps=${FPS},tpad=stop_mode=clone:stop=${c.frames}`;
    if(c.fill)return `[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,${tail}[${out}]`;
    const sw=Math.max(2,Math.round(w/32)*2),sh=Math.max(2,Math.round(h/32)*2);
    return `[${i}:v]split[${out}x][${out}y];[${out}x]scale=${sw}:${sh}:force_original_aspect_ratio=increase,crop=${sw}:${sh},boxblur=2:2,scale=${w}:${h}:flags=bicubic,eq=brightness=-0.12[${out}b];`
      +`[${out}y]scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2[${out}f];[${out}b][${out}f]overlay=(W-w)/2:(H-h)/2,setsar=1,${tail}[${out}]`;};
  s.clips.forEach((c,i)=>{
    const last=i===n-1,len=c.frames-(last?0:T),inp=['-i',c.file],f=[];
    f.push(norm(0,c,'n0'),`[n0]trim=end_frame=${c.frames},setpts=PTS-STARTPTS[a0]`);
    let cur='a0',k=1;
    if(i&&T){const p=s.clips[i-1];inp.push('-i',p.file);
      f.push(norm(1,p,'n1'),`[n1]trim=start_frame=${p.frames-T}:end_frame=${p.frames},setpts=PTS-STARTPTS,format=yuva420p,fade=t=out:s=0:n=${T}:alpha=1[p1]`,`[${cur}][p1]overlay=eof_action=pass[x1]`);cur='x1';k=2;}
    s.subs.filter(x=>x.clip===i&&x.to>x.from&&x.from<len).forEach((x,j)=>{inp.push('-i',x.file);
      f.push(`[${cur}][${k}:v]overlay=(W-w)/2:H-h:enable='between(n,${x.from},${x.to-1})'[s${j}]`);cur='s'+j;k++;});
    f.push(`[${cur}]trim=end_frame=${len},setpts=PTS-STARTPTS,format=yuv420p[v]`);
    steps.push({label:`장면 ${i+1}/${n}`,frames:len,out:`seg${i}.mp4`,args:['-y',...inp,'-filter_complex',f.join(';'),'-map','[v]','-an','-r',String(FPS),'-c:v','libx264','-preset',s.preset,'-crf',String(s.crf),'-video_track_timescale','12288',`seg${i}.mp4`]});
  });
  const total=steps.reduce((a,x)=>a+x.frames,0);
  steps.push({label:'이어 붙이기',frames:0,out:'out.mp4',files:{'list.txt':s.clips.map((_,i)=>`file 'seg${i}.mp4'\n`).join('')},
    args:['-y','-f','concat','-safe','0','-i','list.txt',...(s.audio?['-i',s.audio,'-map','0:v','-map','1:a','-c:a','aac','-b:a','192k']:[]),'-c:v','copy','-t',(total/FPS).toFixed(3),'-movflags','+faststart','out.mp4']});
  return {steps,total};
}
