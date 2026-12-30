/* 🎬 감독 — 4비트 구조, 보이는 근육 연기, 인물 시트, 밤 장면 보호, 룩, 7항목 채점. 순수 모듈. */

export const BEATS={hook:'훅',conflict:'갈등',escalation:'고조',close:'반전·여운'};
export const asBeat=t=>/hook/i.test(t)?'hook':/conflict/i.test(t)?'conflict':/escal/i.test(t)?'escalation':/revers|close|linger|end/i.test(t)?'close':'';
// 목적별 컷 길이(초). 한 컷은 10초를 넘지 않는다
export const PURPOSE={insert:[3,4],action:[5,7],talk:[7,10],setup:[5,8]};
export const PURPOSE_KO={insert:'사물·인서트',action:'이동·행동',talk:'표정·대사',setup:'공간 설정'};
export const asPurpose=(t,sc={})=>PURPOSE[t]?t:sc.dialogue_ko?'talk':sc.shot==='est'?'setup':sc.shot==='ecu'||sc.rel==='insert'?'insert':'action';
export function fitSec(sec,purpose){const [a,b]=PURPOSE[purpose]||[4,8];return Math.max(a,Math.min(b,Math.round(+sec||(a+b)/2)));}

// ── 감정 → 눈에 보이는 근육
export const ACTING={
  sad:['슬픔','inner brows lift and draw together, upper eyelids droop, lip corners sink, chin trembles once, a slow shaky exhale'],
  tears:['울음 참기','eyes glisten and fill, lips press tight, throat swallows hard, breath catches in the chest, shoulders tremble slightly'],
  angry:['분노','brows pull down hard, lower eyelids tighten, nostrils flare, jaw clenches until the cheek muscle twitches, slow heavy breath through the nose'],
  rage:['터지기 직전','neck tendons stand out, jaw locks, fingers curl into a fist, chest heaves, eyes fixed without a blink'],
  happy:['기쁨','cheeks lift, eyes narrow into soft crescents, lip corners rise, shoulders loosen, a light breath out through the nose'],
  smile:['억지 웃음','lip corners rise while the eyes stay flat, a short blink, jaw stays tight, the smile fades within a second'],
  fear:['두려움','eyes widen showing white above the iris, brows lift and tense, lips part, breath turns shallow, shoulders rise toward the ears'],
  surprise:['놀람','brows shoot up, eyelids open wide, jaw drops slightly, breath stops for a beat, head draws back a little'],
  nervous:['초조','gaze flicks aside and back, tongue wets the lips, throat swallows, fingers rub the edge of the sleeve'],
  shame:['부끄러움','gaze drops, chin tucks, cheeks flush, lips press inward, shoulders fold forward'],
  disgust:['역겨움','nose wrinkles, upper lip lifts on one side, eyes narrow, head turns slightly away'],
  contempt:['비웃음','one lip corner tightens and lifts, eyelids lower halfway, chin rises slightly'],
  love:['사랑','eyelids soften, pupils stay on the other face, lips part slightly, head tilts, breathing slows'],
  longing:['그리움','gaze rests far away, blink comes slowly, lips part as if to speak and close again, a long exhale'],
  relief:['안도','eyes close for a beat, shoulders drop, a long breath leaves the open mouth, brows smooth out'],
  guilt:['죄책감','gaze slides down and to the side, brows pinch, lower lip is caught by the teeth, hands go still'],
  suspicion:['의심','eyes narrow, one brow lifts, head turns a few degrees while the gaze stays fixed, lips close firmly'],
  resolve:['결심','breath fills the chest, jaw sets, brows level, gaze lifts and locks forward'],
  exhausted:['탈진','eyelids sag, blink is slow and heavy, mouth hangs slightly open, shoulders slump, head dips and recovers'],
  pain:['고통','eyes squeeze shut, brows knot, teeth show through a tight grimace, breath hisses in, one hand grips the cloth'],
  shock:['충격','face goes slack, eyes stay fixed and unblinking, lips part, breathing stops for two seconds, a hand slowly lowers'],
  calm:['차분','brows rest level, slow even breath, soft regular blink, lips closed and relaxed'],
  curious:['호기심','head tilts, brows rise slightly, eyes follow the object, lips part a little, body leans in'],
  jealous:['질투','eyes track sideways, smile stiffens, jaw shifts once, fingers tighten around the glass'],
};
export const EMO_WORDS=[
  [/\b(sad(ly|ness)?|sorrowful(ly)?|unhappy|melancholy|depressed)\b|슬프게|슬픈|슬퍼(하는|서)?|우울하게/gi,'sad'],[/\b(angry|angrily|anger|mad|furious(ly)?)\b|화나게|화난|화가 나|분노한/gi,'angry'],[/\b(happy|happily|happiness|joyful(ly)?|cheerful(ly)?)\b|행복하게|행복한|기쁘게|기쁜/gi,'happy'],
  [/\b(scared|afraid|fearful(ly)?|terrified|frightened)\b|무섭게|두려운|겁먹은/gi,'fear'],[/\b(surprised|astonished|amazed)\b|놀란|놀라서/gi,'surprise'],[/\b(nervous(ly)?|anxious(ly)?|worried)\b|초조하게|초조한|불안하게|불안한/gi,'nervous'],
  [/\b(ashamed|embarrassed|shy(ly)?)\b|부끄럽게|부끄러운/gi,'shame'],[/\b(disgusted)\b/gi,'disgust'],[/\b(relieved)\b|안도한/gi,'relief'],[/\b(guilty)\b/gi,'guilt'],[/\b(exhausted|tired)\b|지친/gi,'exhausted'],[/\b(shocked)\b|충격받은/gi,'shock'],[/\b(jealous(ly)?)\b/gi,'jealous'],[/\b(lonely|longing(ly)?)\b|외로운|그리운/gi,'longing'],[/\b(emotional(ly)?|dramatic(ally)?)\b/gi,'calm']];
export function emotionsIn(t){const out=[];for(const [re] of EMO_WORDS){const m=String(t||'').match(re);if(m)out.push(...m);}return out;}
// "she looks sad" → 감정 낱말은 빼고, 근육 동작을 뒤에 문장으로 붙인다
export function showEmotion(t){let s=String(t||'');const hit=[],keys=new Set();for(const [re,k] of EMO_WORDS){
    const wrap=new RegExp(`(\\b(?:looks?|looking|feels?|feeling|seems?|appears?|becomes?|is|are)\\s+)?(?:\\b(?:very|so|deeply|slightly)\\s+)?(?:${re.source})(?:\\s+(?:expression|look)\\b)?`,'gi');
    s=s.replace(wrap,(m,verb)=>{hit.push(m.trim());keys.add(k);return verb?'reacts':'';});}
  if(!hit.length)return {text:s,hit};
  return {text:tidy(s).replace(/\.?$/,'.')+' Visible acting: '+[...keys].slice(0,2).map(k=>ACTING[k][1]).join('; then ')+'.',hit};}
export const tidy=s=>s.replace(/\s{2,}/g,' ').replace(/\s+([,.;])/g,'$1').replace(/([,;])(?:\s*[,;])+/g,'$1').replace(/[,;]\s*\./g,'.').replace(/\.(?:\s*[.,;])+/g,'.').replace(/^[\s,.;]+/,'').trim();
export const asActing=t=>{t=String(t||'').trim().toLowerCase();if(ACTING[t])return t;for(const [re,k] of EMO_WORDS){re.lastIndex=0;if(re.test(t)){re.lastIndex=0;return k;}}return '';};
export const ACTING_MENU=Object.keys(ACTING).join(', ');
// 인물표에는 표정을 안 넣는다
export function dropExpression(t){return String(t||'').split(/[,;]/).filter(x=>!/\b(smil\w*|frown\w*|grin\w*|expression|crying|tearful|scowl\w*|laugh\w*)\b|표정|미소|웃/i.test(x)).filter(x=>!emotionsIn(x).length).map(x=>x.trim()).filter(Boolean).join(', ');}

// ── 그림 프롬프트는 긍정문만. "no X / without Y"는 떼어서 네거티브로
export function splitNeg(t){const neg=[];const text=String(t||'').replace(/(?:^|(?<=[\s,.;(]))(?:with no|without(?: any)?|no|not?(?= (?:people|person|text|one)\b)|free of|avoid(?:ing)?)\s+([a-z][a-z' -]{1,40}?)(?=\s*(?:[,.;)]|$|\bor\b|\band\b|\bin\b|\bon\b|\bat\b))/gi,(m,x)=>{if(/^(longer|matter|doubt)\b/i.test(x))return m;if(/^one else/i.test(x)){neg.push('extra people');return '';}neg.push(x.trim());return '';});
  return {text:neg.length?tidy(text):String(t||''),neg};}

// ── 사람 수·손 잠금
export function peopleLock(n){return n>=2?`EXACTLY ${n} PEOPLE AND NO ONE ELSE, exactly ${n*2} hands. Only what is written happens in this take.`:n===1?'Exactly one person.':'';}
export const SHEET_LOCK='Reference sheet controls face and outfit only, not pose, framing or background. Exactly one person.';
export function sheetPrompt(c,look){return `Character reference sheet on a plain light grey background, three separate panels side by side in one row, even studio light. Left panel: full-body front view of the outfit on a body cropped at the neck, showing body shape, clothes and shoes. Middle panel: full-body back view of the same person, back of the head and hair. Right panel: one large close-up of the face, neutral relaxed features. The face appears once, in the right panel only. ${look}`;}

// ── 밤: 스틸은 밝고 고르게, 어둠은 영상에서, 마무리는 편집에서
const NIGHT=/\b(night(?:time|fall)?|midnight|nocturnal|cave|cavern|noir|dungeon|catacomb|pitch[- ]black|moonlit|torchlit|neon[- ]lit|blackout)\b|한밤|밤거리|(?:^|[\s,])밤(?:$|[\s,.에의이은])|야간|심야|동굴|느와르|지하 ?감옥|정전|어두운|어두컴컴|깜깜|캄캄/i;
export function isNight(sc,p={}){if(sc.night===true||sc.night===false)return sc.night;return NIGHT.test([sc.location,sc.still_prompt,sc.motion_prompt].join('\n'))||(p.look==='noir');}
const KEEP='(?!\\s*-?(?:hair|haired|brown|blue|green|red|grey|gray|navy|eyes?|eyed|skin|suit|coat|jacket|dress|shirt|denim|wood|chocolate|circles))';
const DARK=[/\b(?:at|in the|late at|deep in the) (?:night|dark|darkness)\b/gi,/\b(?:in|into|under) (?:the )?(?:shadows?|gloom|moonlight|candlelight|torchlight)\b/gi,/\b(?:dimly|barely|poorly|softly) lit\b/gi,/\b(?:moonlit|candlelit|torchlit|neon[- ]lit|low[- ]key(?: light(?:ing)?)?|chiaroscuro|pitch[- ]black|gloomy|murky|shadowy|silhouetted?|in silhouette|underexposed|night(?:time)?|midnight|darkness)\b/gi,new RegExp('\\b(?:very |deep )?(?:dark|dim)\\b'+KEEP,'gi'),/\b(?:deep|heavy|harsh|hard) shadows?\b/gi,/(?:^|(?<=\s))밤(?=\s|$)|어두컴컴한|어두운|깜깜한|캄캄한|한밤중?|심야|야간/g];
export function darkIn(t){const o=[];for(const re of DARK){const m=String(t||'').match(re);if(m)o.push(...m);}return o;}
export function brighten(t){let s=String(t||'');for(const re of DARK)s=s.replace(re,'');return s===String(t||'')?s:tidy(s.replace(/\b(?:by|with|from) (?=[,.])/gi,''));}
export const BRIGHT='Flat, bright, even light across the whole frame, every face fully lit and clearly visible.';
export function nightFall(sc){const t=[sc.location,sc.still_prompt].join(' ');const src=/cave|cavern|dungeon|torch|동굴|횃불/i.test(t)?'warm torch light':/neon|city|street|alley|네온|거리|골목|도시/i.test(t)?'warm practical and neon light':'warm practical light';
  return `In the first second night falls and the ambient light dims; ${src} illuminates the face, which stays readable to the last frame. Movement and speech begin after the light has settled.`;}

// ── 룩
export const LOOKS={
  modern:{ko:'모던 시네마틱',still:'Modern cinematic film still: golden-hour backlight, volumetric rays, warm gold and teal-brown grade, shallow depth of field, fine film grain, natural skin texture.',video:'warm gold and teal-brown cinematic grade, soft volumetric light, fine film grain'},
  noir:{ko:'네온 느와르',still:'Cinematic film still, ARRI Alexa Mini LF with 2x anamorphic lens character, oval bokeh, wet asphalt reflections, cyan and amber accents.',video:'ARRI Alexa Mini LF, 2x anamorphic look, oval bokeh, horizontal flares, saturated cyan and amber, wet asphalt reflections, strong night contrast'},
  warm:{ko:'따뜻한 그림책',still:'Warm storybook editorial look: soft window light, gentle warm film tones, cosy muted palette.',video:'soft warm film tones, gentle light'},
  none:{ko:'화풍 칸 그대로',still:'',video:''}};
export function lookOf(p){return LOOKS[p.look]?p.look:p.style?.trim()?'none':'modern';} // 화풍을 직접 적었으면 그게 이긴다

// ── 7항목 채점 (1~5, 목표 4)
export const RUBRIC={hook:'훅',tone:'비주얼 톤',story:'서사 구조',subs:'자막',pacing:'페이싱',sound:'사운드',consistency:'일관성'};
export function normScores(o){const r={};for(const k of Object.keys(RUBRIC)){const n=Math.round(+o?.[k]);if(n>=1&&n<=5)r[k]=n;}return r;}
