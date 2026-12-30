/* 🚦 돈 나가기 전 검사 + 찍고 난 뒤 5장 검수. lint는 순수 함수, frameStrip만 브라우저가 필요하다. */
import * as R from './runpod-client.js?v=20261230d';
import * as G from './camera-grammar.js?v=20261230d';
import * as D from './drama-prompts.js?v=20261230d';
import {emotionsIn,showEmotion,splitNeg,isNight,darkIn,brighten,fitSec,PURPOSE} from './drama-director.js?v=20261230d';

export const CAM_KEYS=['movement','speed','framing','end'];
// kind: 'still' | 'video' | null(전부). only: 이 장면들만 (이어짐 규칙은 전체를 보고 이 장면들 것만 낸다)
export function lint(p,{kind=null,only=null,size=null,calm=true}={}){
  const out=[],n=p.scenes.length,want=s=>!only||only.includes(s),add=(i,code,msg)=>{if(want(p.scenes[i]))out.push({i,code,msg});};
  const st=kind!=='video',vd=kind!=='still';
  if(size&&vd&&size.some(x=>x%32))out.push({i:-1,code:'size',msg:`영상 크기 ${size.join('×')}가 32의 배수가 아니다`});
  p.scenes.forEach((s,i)=>{
    if(vd){
      if(s.frames!=null&&(s.frames-5)%17)add(i,'frames',`프레임 ${s.frames}장은 (n-5)%17 공식에 안 맞는다`);
      const miss=CAM_KEYS.filter(k=>!String(s.cam?.[k]||'').trim()||(k==='movement'&&!G.MOVES[s.cam[k]])||(k==='speed'&&!G.SPEEDS[s.cam[k]]));if(miss.length)add(i,'cam',`카메라 블록에 ${miss.join('·')}이 없다`);
      const mv=G.movesIn([s.motion_prompt,s.cam?.framing,s.cam?.end].join('. '));if(mv.length)add(i,'moves',`카메라 움직임이 둘 이상이다 (글 속에 ${mv.join('·')})`);
      const sc=s.cam&&G.steadyCam(s.cam,s.shot,s.motion_prompt);if(sc&&sc.movement!==s.cam.movement||sc&&sc.speed!==s.cam.speed)add(i,'steady',s.cam.movement==='track'?'따라가기인데 인물이 안 걷는다':'얼굴 컷은 고정이나 아주 느린 다가가기만');
      if(calm&&D.calmMotion(s.motion_prompt).hit.length)add(i,'wild',`영상이 녹는 동작이다: ${D.calmMotion(s.motion_prompt).hit.slice(0,3).join(', ')}`);
      const [a,b]=PURPOSE[s.purpose]||[3,10];if(s.duration_sec<a||s.duration_sec>b)add(i,'sec',`${s.duration_sec}초는 이 컷 목적(${a}~${b}초)에 안 맞는다`);
      const cast=D.castOf(s,p.chars);if(cast.length>1&&!D.motionPrompt(s,p).includes(`EXACTLY ${cast.length} PEOPLE`))add(i,'people','사람 수 잠금 문구가 없다');}
    if(st){
      if(!s.still_prompt.trim())add(i,'empty','장면 묘사가 비었다');
      const neg=splitNeg(s.still_prompt).neg;if(neg.length)add(i,'neg',`그림 글에 부정문: ${neg.slice(0,3).map(x=>'no '+x).join(', ')} — 그리라는 말로 읽힌다`);
      if(isNight(s,p)&&darkIn(s.still_prompt).length)add(i,'night',`밤 장면 스틸이 어둡다 (${darkIn(s.still_prompt).slice(0,3).join(', ')}) — 밝게 뽑고 어둠은 영상에서`);
      const cast=D.castOf(s,p.chars);if(cast.length>1&&!D.stillPrompt(s,p).includes(`EXACTLY ${cast.length} PEOPLE`))add(i,'people','사람 수 잠금 문구가 없다');}
    const emo=emotionsIn([st?s.still_prompt:'',vd?s.motion_prompt:''].join('\n'));if(emo.length)add(i,'emotion',`감정 낱말은 화면에 안 보인다: ${[...new Set(emo)].slice(0,3).join(', ')}`);
    const ban=G.fixBanned([st?s.still_prompt:'',vd?s.motion_prompt:''].join('\n')).hit;if(ban.length)add(i,'ban',`오염되는 앵글 말: ${ban.slice(0,2).join(', ')}`);
    if(st&&n>1){if(i===0&&!G.isWide(s))add(i,'first','첫 컷은 넓게 (공간 전체나 전신)');if(i===n-1&&G.badLast(s))add(i,'last','마지막 컷이 정면 얼굴이다');if(i&&G.same(p.scenes[i-1],s))add(i,'axis',`앞 컷과 샷·렌즈가 똑같다 (${G.SHOT_KO[s.shot]}·${s.lens}mm)`);}
  });
  return out;
}
// 자동 보정: 고친 장면 수
export function autofix(p,{only=null,kind=null,calm=true,seq=true}={}){
  const before=p.scenes.map(s=>JSON.stringify(s));
  p.scenes.forEach(s=>{if(only&&!only.includes(s))return;
    if(kind!=='video'){s.still_prompt=showEmotion(splitNeg(G.fixBanned(s.still_prompt).text).text).text;if(isNight(s,p))s.still_prompt=brighten(s.still_prompt);}
    if(kind==='still')return;
    const m=G.fixBanned(s.motion_prompt).text;s.motion_prompt=(x=>showEmotion(calm?D.calmMotion(x).text:x).text)(G.movesIn(m).length?G.dropCam(m):m);
    const c=s.cam||{};for(const k of ['framing','end'])if(G.movesIn(c[k]).length)c[k]='';s.cam=G.steadyCam(G.normCam(c,s.shot),s.shot,s.motion_prompt);
    if(PURPOSE[s.purpose])s.duration_sec=fitSec(s.duration_sec,s.purpose);if(s.frames!=null)s.frames=R.fixFrames(s.frames);});
  if(seq&&kind!=='video')G.sequence(p.scenes);
  return p.scenes.filter((s,i)=>JSON.stringify(s)!==before[i]).length;
}

// ── 찍은 뒤: 0·1·2·3초·끝 다섯 장
export function stripTimes(dur){const e=Math.max(0,dur-.06);return [0,1,2,3].map(t=>Math.min(t,e)).concat(e);}
export async function frameStrip(blob){
  const v=document.createElement('video'),u=URL.createObjectURL(blob);v.muted=true;v.playsInline=true;v.preload='auto';
  const ev=(n,go)=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('영상을 못 읽었다')),12000);v.addEventListener(n,()=>{clearTimeout(t);res();},{once:true});v.addEventListener('error',()=>{clearTimeout(t);rej(new Error('영상이 깨졌다'));},{once:true});go();});
  try{await ev('loadeddata',()=>{v.src=u;});const c=document.createElement('canvas'),h=160;c.height=h;c.width=Math.max(2,Math.round(h*v.videoWidth/v.videoHeight));const x=c.getContext('2d',{willReadFrequently:true}),out=[];
    for(const t of stripTimes(v.duration||1)){if(Math.abs(v.currentTime-t)>.01)await ev('seeked',()=>{v.currentTime=t;});x.drawImage(v,0,0,c.width,h);out.push({t:Math.round(t*10)/10,src:c.toDataURL('image/jpeg',.7),luma:Math.round(R.meanLuma(x.getImageData(0,0,c.width,h).data)*10)/10});}
    return out;}
  finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(u);}
}
