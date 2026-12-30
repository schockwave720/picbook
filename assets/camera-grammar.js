/* 🎥 카메라 문법 — 샷 크기·앵글·렌즈 세 축, 카메라 블록 4요소(Movement/Speed/Framing/End), 이어지는 컷의 30° 규칙. 순수 모듈. */

// ① 샷 크기: 가까운 순
export const SHOTS={ecu:'extreme close-up',cu:'close-up',mcu:'medium close-up',upper:'upper body shot',ms:'medium shot',cowboy:'cowboy shot',mfs:'medium full shot',full:'full body shot, feet in frame',est:'establishing shot'};
export const SHOT_KO={ecu:'초근접',cu:'얼굴',mcu:'얼굴+어깨',upper:'상반신',ms:'허리 위',cowboy:'허벅지 위',mfs:'무릎 위',full:'전신',est:'공간 전체'};
export const RELS={'':'',single:'single',two:'two-shot',three:'three-shot',ots:'over-the-shoulder shot',insert:'insert shot of an object',cutaway:'cutaway',react:'reaction shot'};
export const REL_KO={'':'—',single:'한 사람',two:'두 사람',three:'세 사람',ots:'어깨 너머',insert:'사물 인서트',cutaway:'딴 곳 비추기',react:'반응 컷'};
// ② 앵글: 의상을 오염시키는 말(bird, worm, hero)은 아예 목록에 없다
export const ANGLES={straight:'straight on',front:'front view',side:'side view',behind:'from behind',above:'from above',high:'high angle',slight:'slightly above',overhead:'overhead shot',below:'from below',low:'low angle',wide:'wide angle view',pov:'POV'};
export const ANGLE_KO={straight:'눈높이 정면',front:'앞모습',side:'옆모습',behind:'뒷모습',above:'위에서',high:'높은 앵글',slight:'살짝 위',overhead:'머리 위',below:'아래에서',low:'낮은 앵글',wide:'넓게',pov:'1인칭'};
// ③ 렌즈
export const LENSES={24:'24mm lens, wide sense of space and tension',35:'35mm lens',50:'50mm lens',85:'85mm lens, shallow depth of field'};
export const LENS_KO={24:'24mm 공간',35:'35mm 영화',50:'50mm 인물',85:'85mm 감정'};
export const MOVES={static:'static, locked-off',push:'slow push-in (dolly in)',pull:'pull-back (dolly out)',panl:'pan left',panr:'pan right',tiltu:'tilt up',tiltd:'tilt down',track:'tracking shot',orbit:'orbit (arc)',craneu:'crane up',craned:'crane down',rack:'rack focus',whip:'whip pan'};
export const MOVE_KO={static:'고정',push:'다가가기',pull:'물러나기',panl:'왼쪽으로 훑기',panr:'오른쪽으로 훑기',tiltu:'위로 들기',tiltd:'아래로 내리기',track:'따라가기',orbit:'둘레 돌기',craneu:'위로 솟기',craned:'아래로 내려오기',rack:'초점 옮기기',whip:'휙 돌리기'};
export const SPEEDS={vslow:'very slow',slow:'slow',steady:'steady medium',fast:'fast'};
export const SPEED_KO={vslow:'아주 느리게',slow:'느리게',steady:'보통',fast:'빠르게'};
export const FACE=['ecu','cu','mcu'],WIDE=['full','est'],FRONT=['straight','front'];
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

// 금칙어 → 안전한 말. 진짜 새·벌레·히어로 의상이 튀어나오는 걸 막는다
const BAN=[[/\bbird'?s?[ -]?eye(?:s)?(?:[ -]view| shot| angle)?\b/gi,'overhead shot'],[/\bworm'?s?[ -]?eye(?:s)?(?:[ -]view| shot| angle)?\b/gi,'from below, low angle'],[/\bhero(?:ic)?[ -](?:view|shot|angle)\b/gi,'from below, low angle']];
export function fixBanned(t){let s=String(t||'').replace(/[’`]/g,"'");const hit=[];for(const [re,to] of BAN)s=s.replace(re,m=>{hit.push(m);return to;});return {text:hit.length?s:String(t||''),hit};}

// AI가 자유롭게 쓴 말 → 우리 목록의 열쇠
const find=(rules,t,d)=>{t=fixBanned(t).text.toLowerCase();for(const [re,k] of rules)if(re.test(t))return k;return d;};
export const asShot=(t,d='ms')=>has(SHOTS,t)?t:find([[/extreme close|\becu\b|macro/,'ecu'],[/medium close|\bmcu\b/,'mcu'],[/close.?up|\bcu\b/,'cu'],[/upper body|bust/,'upper'],[/cowboy/,'cowboy'],[/medium full|knee|three.?quarter/,'mfs'],[/establish|\bwide\b|\bls\b|long shot/,'est'],[/full/,'full'],[/medium|waist|\bms\b/,'ms']],t,d);
export const asAngle=(t,d='straight')=>has(ANGLES,t)?t:find([[/overhead|top.?down/,'overhead'],[/slightly above/,'slight'],[/high angle/,'high'],[/from above/,'above'],[/low angle/,'low'],[/from below/,'below'],[/behind|back view|rear/,'behind'],[/side|profile/,'side'],[/pov|point of view/,'pov'],[/wide angle/,'wide'],[/front/,'front'],[/straight|eye.?level/,'straight']],t,d);
export const asLens=(t,d=35)=>{const n=parseInt(t);if(!n)return d;return [24,35,50,85].reduce((a,b)=>Math.abs(b-n)<Math.abs(a-n)?b:a);};
export const asRel=t=>has(RELS,t||'')?t||'':find([[/over.?the.?shoulder|\bots\b/,'ots'],[/two.?shot/,'two'],[/three.?shot/,'three'],[/insert/,'insert'],[/cutaway/,'cutaway'],[/reaction/,'react'],[/single/,'single']],t,'');
const MOVE_RE=[[/whip/,'whip'],[/rack focus|focus pull|focus shift/,'rack'],[/crane down/,'craned'],[/crane|jib/,'craneu'],[/orbit|\barc\b|circl/,'orbit'],[/track|follow/,'track'],[/tilt(s|ing)? down/,'tiltd'],[/tilt/,'tiltu'],[/pan(s|ning)? right/,'panr'],[/\bpan(s|ning)?\b/,'panl'],[/pull.?back|dolly out|zoom out/,'pull'],[/push.?in|dolly in|zoom in|\bdolly\b/,'push'],[/static|locked|still camera|fixed/,'static']];
export const asMove=(t,d='push')=>has(MOVES,t)?t:find(MOVE_RE,t,d);
export const asSpeed=(t,d='slow')=>has(SPEEDS,t)?t:find([[/very slow/,'vslow'],[/fast|quick|rapid/,'fast'],[/medium|steady|moderate/,'steady'],[/slow/,'slow']],t,d);
// 글 속에 들어 있는 카메라 움직임이 몇 가지인가 (1클립 1움직임)
const COUNT_RE=[[/\bwhip[- ]pan/,'whip'],[/\brack focus|\bfocus pull/,'rack'],[/\bcrane (up|down)/,'crane'],[/\borbit(s|ing)?\b|\bcamera (arcs|circles)/,'orbit'],[/\btracking shot|\bcamera (tracks|follows)/,'track'],[/\btilt(s|ing)? (up|down)/,'tilt'],[/\bpan(s|ning)? (left|right)|\bcamera pans|\bgentle pan|\bslow pan/,'pan'],[/\bpull[- ]?back|\bdolly out|\bzoom(s|ing)? out/,'pull'],[/\bpush[- ]?in|\bdolly in|\bzoom(s|ing)? in/,'push']];
export function movesIn(t){t=String(t||'').toLowerCase();return COUNT_RE.filter(([re])=>re.test(t)).map(x=>x[1]);}
// 움직임 글에서 카메라 얘기를 걷어 낸다: 카메라는 카메라 블록만 말한다
const CAM_CLAUSE=/(?:^|(?<=[,.;]))\s*(?:the )?(?:camera|slow(?:ly)?|gentle|slight|very slow|steady)?\s*(?:whip[- ]pan|rack focus|crane (?:up|down)|orbit\w*|tracking shot|tilt\w* (?:up|down)|pan(?:s|ning)?(?: (?:left|right))?|pull[- ]?back|dolly (?:in|out)|push(?:es)?[- ]?in|zoom\w* (?:in|out)|handheld drift)\b[^,.;]*[,.;]?/gi;
export function dropCam(t){return String(t||'').replace(CAM_CLAUSE,' ').replace(/\b(?:the )?camera (?!never)[^,.;]*[,.;]?/gi,' ').replace(/\s{2,}/g,' ').replace(/^[\s,.;]+/,'').trim();}

// 어디서 멈추나 (End) — 비어 있으면 샷 크기에 맞춰 채운다
export function defaultEnd(shot){return FACE.includes(shot)?"settles cleanly on the subject's eyes, holding still for the final 1 second":WIDE.includes(shot)?'comes to rest on the full space with the subject in place, holding still for the final 1 second':'settles cleanly on the subject at chest height, holding still for the final 1 second';}
export function defaultFraming(shot,move){return FACE.includes(shot)?'the face keeps the same size and place in frame':move==='track'?'the subject stays the same size while walking':'the opening composition is kept, subject on the same third';}
export function normCam(c={},shot='ms',words=''){
  const o=typeof c==='string'?{movement:c}:c||{},movement=asMove(o.movement||words,FACE.includes(shot)?'static':'push');
  return {movement,speed:asSpeed(o.speed||(typeof c==='string'?c:''),FACE.includes(shot)?'vslow':'slow'),framing:String(o.framing||defaultFraming(shot,movement)).slice(0,200),end:String(o.end||defaultEnd(shot)).slice(0,240)};
}
// 얼굴 컷은 고정이나 아주 느린 다가가기만. 따라가기는 인물이 진짜 걸을 때만
const WALK=/\b(walk(s|ing)?|run(s|ning)?|danc(es|ing)|chas(es|ing)|stroll\w*|steps? (forward|toward)|rid(es|ing)|driv(es|ing)|climb\w*)\b|걷|걸어/i;
export function steadyCam(cam,shot,motion=''){const c={...cam};if(FACE.includes(shot)&&!(c.movement==='static'||c.movement==='push'&&c.speed==='vslow')&&c.movement!=='rack'){c.movement=c.movement==='push'?'push':'static';c.speed='vslow';c.framing=defaultFraming(shot,c.movement);}
  if(c.movement==='track'&&!WALK.test(motion)){c.movement='push';c.speed='slow';c.framing=defaultFraming(shot,'push');}if(c.movement==='whip')c.speed='fast';return c;}
export const VLOG='handheld vlog footage, natural slight micro-shake, camera never visible';
// 고정 카메라에는 손떨림 말을 안 붙인다: 두 지시가 싸우면 얼굴이 떨린다
export function cameraBlock(cam,{vlog=true}={}){return `Movement: ${MOVES[cam.movement]}. Speed: ${cam.movement==='static'?'still':SPEEDS[cam.speed]}. Framing: ${cam.framing.replace(/\.$/,'')}. End: ${cam.end.replace(/\.$/,'')}.${vlog&&cam.movement!=='static'?' '+VLOG[0].toUpperCase()+VLOG.slice(1)+'.':''}`;}
export function shotLine(s,{tags=false}={}){ // cowboy는 문장형 모델에서 카우보이 옷을 부른다 → 태그형(NovelAI)에서만 그대로
  const shot=s.shot==='cowboy'&&!tags?'medium full shot, framed from mid-thigh up':SHOTS[s.shot];
  return [shot,RELS[s.rel||''],ANGLES[s.angle],LENSES[s.lens]].filter(Boolean).join(', ');}
// 묘사 글에 남은 샷·앵글·렌즈 말은 지운다: 고른 값과 싸우면 안 된다
export function dropShot(t){return fixBanned(t).text.replace(/\b(?:an? )?(?:extreme close-?up|medium close-?up|close-?up|upper body shot|medium full shot|medium shot|cowboy shot|full[- ]body shot|establishing shot|wide shot|long shot|overhead shot|(?:high|low)[- ]angle(?: shot)?|(?:from )?eye[- ]level(?: shot)?)(?: of| on)?\b/gi,'').replace(/\b(?:shot (?:on|with) )?(?:an? )?\d{2,3} ?mm(?: lens)?\b/gi,'').replace(/\s+([,.])/g,'$1').replace(/([,.])(?:\s*,)+/g,'$1').replace(/\s{2,}/g,' ').replace(/^[\s,.]+/,'').trim();}

// ── 이어지는 컷: 첫 컷은 넓게, 마지막 컷은 정면 얼굴 금지, 옆 컷과 샷+렌즈가 겹치면 바꾼다
export const isWide=s=>WIDE.includes(s.shot);
export const badLast=s=>[...FACE,'upper'].includes(s.shot)&&FRONT.includes(s.angle)&&!['insert','cutaway'].includes(s.rel||'');
export const same=(a,b)=>a&&b&&a.shot===b.shot&&+a.lens===+b.lens;
const NEAR={ecu:['cu','mcu'],cu:['ecu','mcu'],mcu:['cu','upper'],upper:['ms','mcu'],ms:['upper','mfs'],cowboy:['ms','mfs'],mfs:['ms','full'],full:['mfs','est'],est:['full','mfs']};
export function sequence(list){ // 바꾼 장면 번호를 돌려준다. 원본을 고친다
  const hit=new Set(),n=list.length;if(n<2)return [];
  if(!isWide(list[0])){const a=list[0].action_en;list[0].shot=a?'full':'est';list[0].lens=a?35:24;hit.add(0);} // 시킨 동작이 있으면 전신으로: 풍경 속 점이 되면 안 보인다
  if(badLast(list[n-1])){Object.assign(list[n-1],{shot:'full',angle:list[n-1].action_en?'side':'behind',lens:35});hit.add(n-1);}
  for(let i=1;i<n;i++){if(!same(list[i-1],list[i]))continue;
    const k=i===n-1&&n>2?i-1:i,s=list[k],nb=[list[k-1],list[k+1]],shots=k===0?['full','est']:NEAR[s.shot],opt=[...shots.map(x=>({shot:x,lens:s.lens})),...[24,35,50,85].map(l=>({shot:s.shot,lens:l}))].find(o=>!nb.some(x=>same(x,o))&&!(k===n-1&&badLast({...s,...o})));
    if(opt){Object.assign(s,opt);hit.add(k);if(s.cam)s.cam={...s.cam,end:defaultEnd(s.shot),framing:defaultFraming(s.shot,s.cam.movement)};}}
  return [...hit].sort((a,b)=>a-b);
}
