/* 🎬 감독 노트 — 콘티 지시문, 스틸·모션 프롬프트 조립, 움직임 안정화, 안전선. DOM을 모르는 순수 모듈. */

export const TARGETS={0:'한 컷',30:'30초',60:'1분',180:'3분',300:'5분'};
export const BATCH=12; // 한 번에 시키는 장면 수. 길면 AI 답이 중간에 잘린다
export function sceneCount(target){return target?Math.max(3,Math.round(target/5.4)):1;}

const CAMERA_RULES=`STILL PROMPT — think like a director of photography. Every still_prompt (English, 70-120 words, one flowing paragraph) must state all ten:
1 camera height, 2 angle, 3 lens (35mm, 50mm or 85mm), 4 subject distance, 5 placement in the frame, 6 foreground / midground / background, 7 pose and gaze, 8 light source and its direction, 9 shadows or reflections, 10 depth of field.
Describe ONE frozen instant: the first frame of the shot. Do not describe character looks (hair, clothes, face) in still_prompt, only their names; the app injects the character sheet. No text, captions, logos or split screens in the picture.`;
const MOTION_RULES=`MOTION PROMPT — for an image-to-video model that breaks on violent motion. motion_prompt (English, 25-50 words) describes one continuous 4-8 second take that starts from the still.
Use only stable motion: slow push-in, gentle pan or slight handheld drift; plus gaze shift, blinking, breathing, small head turn, hair, fabric, light flicker, steam, rain.
Never: crossing or tangled limbs, spinning, jumping, running, fighting, fast turns, hands passing over the face, people entering or leaving, cuts, zoom bursts. If the story needs action, show the moment just before or just after it.`;
export function storyboardSys({ori,target}){
  return `You are a Korean short-drama director and storyboard artist. You turn the owner's idea or script into a shootable storyboard.
The owner's text is the law: keep its story, names, tone, setting and lines. If it is already a script, split it, do not rewrite the dialogue.
FORMAT: ${ori==='landscape'?'16:9 landscape drama':'9:16 vertical short drama — compose for a tall frame, faces and upper bodies'}.${target?'':' This is a SINGLE shot, exactly one scene.'}
${CAMERA_RULES}
${MOTION_RULES}
STORY CRAFT: hook in the first scene, a turn in the middle, a last image that lands. Vary shot size and angle between neighbouring scenes. Each scene is one shot in one place.
CHARACTERS: 1 to 4. For each: name (as the owner writes it), gender ("f" or "m"), age (number), look_en (face, build, skin; concrete), hair_en, outfit_en (one outfit, with colours; it stays the same in every scene). Everyone is an adult unless the owner clearly says otherwise.
SPEECH: dialogue_ko is Korean spoken by people on screen, one line each as "이름: 대사". narrator_ko is Korean narration. Either may be "". Keep the total under 7 Korean syllables per second of duration_sec, or it will not fit.
Answer with one valid JSON object and nothing else.`;
}
const SHAPE=`{"scene_no":1,"duration_sec":5,"characters":["이름"],"location":"장소(한글)","still_prompt":"...","motion_prompt":"...","dialogue_ko":"이름: 대사","narrator_ko":"","sfx_bgm_mood":"short English: ambience, effects, music mood","camera_move":"slow push-in"}`;
export function storyboardAsk({idea,style,target,from,to,total,chars,done}){
  const secs=target?`The whole film is about ${target} seconds in ${total} scenes; duration_sec is 4 to 8.`:'duration_sec is 4 to 8.';
  if(from===1)return `OWNER'S IDEA OR SCRIPT:\n${idea}\n${style?`\nVISUAL STYLE (owner, verbatim):\n${style}\n`:''}\n${secs} Now write scenes ${from} to ${to}${to<total?` of ${total} (the rest comes later; do not end the story yet)`:''}.\nJSON shape:\n{"title":"한글 제목","synopsis":"전체 줄거리 한글 3-5문장, 결말까지","style_en":"one English sentence: medium, palette, light, film look${style?', faithful to the owner\'s style':''}","characters":[{"name":"","gender":"f","age":30,"look_en":"","hair_en":"","outfit_en":""}],"scenes":[${SHAPE}]}`;
  return `OWNER'S IDEA OR SCRIPT:\n${idea}\n\nSYNOPSIS: ${done.synopsis||''}\nCHARACTERS (fixed, use these names): ${chars.map(c=>c.name).join(', ')}\nSCENES SO FAR:\n${done.scenes.map(s=>`${s.scene_no}. [${s.location}] ${s.camera_move} | ${(s.dialogue_ko||s.narrator_ko||s.still_prompt||'').replace(/\s+/g,' ').slice(0,110)}`).join('\n')}\n\n${secs} Continue without repeating. Write scenes ${from} to ${to} of ${total}${to===total?' and end the story':''}.\nJSON shape:\n{"scenes":[${SHAPE}]}`;
}

const str=(v,n)=>(Array.isArray(v)?v.join('\n'):v==null?'':String(v)).trim().slice(0,n);
export const uid=()=>Math.random().toString(36).slice(2,10);
export const newSeed=()=>Math.floor(Math.random()*2**31);
export function normChar(c){return {id:uid(),name:str(c.name,20)||'인물',gender:/^(m|남)/i.test(c.gender||'')?'m':'f',age:Math.max(1,Math.min(110,parseInt(c.age)||30)),look_en:str(c.look_en,500),hair_en:str(c.hair_en,300),outfit_en:str(c.outfit_en,500),seed:newSeed(),voice:''};}
export function normScene(s,chars=[]){
  const names=(Array.isArray(s.characters)?s.characters:[]).map(x=>String(x?.name||x).trim());
  return {id:uid(),duration_sec:Math.max(4,Math.min(8,Math.round(+s.duration_sec||5))),characters:chars.filter(c=>names.includes(c.name)||names.includes(c.id)).map(c=>c.id),location:str(s.location,120),
    still_prompt:str(s.still_prompt,2500),motion_prompt:str(s.motion_prompt,1200),dialogue_ko:str(s.dialogue_ko,800),narrator_ko:str(s.narrator_ko,800),sfx_bgm_mood:str(s.sfx_bgm_mood,300),camera_move:str(s.camera_move,120),
    seed:null,stills:[],si:0,clips:[],ci:0,job:null,err:null};
}

// ── 스틸 = 화풍 + 장면 + 인물표(매 장면 똑같은 글) → 컷마다 얼굴·옷이 안 바뀌게
export function charLine(c){return `${c.name} (${c.age}-year-old ${c.gender==='m'?(c.age<19?'boy':'man'):(c.age<19?'girl':'woman')}): ${[c.look_en,c.hair_en&&'hair: '+c.hair_en,c.outfit_en&&'wearing '+c.outfit_en].filter(Boolean).join('; ')}`;}
export function castOf(sc,chars){return sc.characters.map(id=>chars.find(c=>c.id===id)).filter(Boolean);}
export function stillPrompt(sc,p,{minor=false}={}){
  const cast=castOf(sc,p.chars);
  return [p.style_en&&p.style_en.replace(/\.?$/,'.'),sc.still_prompt.replace(/\.?$/,'.'),sc.location&&`Location: ${sc.location}.`,
    cast.length?`CHARACTERS, identical in every shot (same face, hair and clothes): ${cast.map(charLine).join(' | ')}. Exactly ${cast.length} ${cast.length>1?'people':'person'} in frame.`:'',
    minor?'Family-friendly, everyone fully clothed, wholesome.':''].filter(Boolean).join(' ');
}
// 시드: 다시 그리기로 정한 값 > 첫 인물의 고정 시드 > 작품 시드
export function sceneSeed(sc,p){return Number.isInteger(sc.seed)?sc.seed:(castOf(sc,p.chars)[0]?.seed??p.seed);}

// ── 움직임 안정화: 관절이 꼬이거나 얼굴이 녹는 동작을 잔잔한 동작으로 바꾼다
const CALM=[
  [/\b(quickly|rapidly|suddenly|violently|frantically|abruptly|fast)\b/gi,'slowly'],
  [/\b(spin(s|ning)?|twirl(s|ing)?|pirouett\w*|whirl(s|ing)?|turn(s|ing)? around)\b/gi,'turns the head slightly'],
  [/\b(jump(s|ing)?|leap(s|ing)?|somersault\w*|cartwheel\w*|backflip\w*)\b/gi,'shifts weight gently'],
  [/\b(run(s|ning)?|sprint(s|ing)?|dash(es|ing)?|chas(e|es|ing))\b(?! (?:water|down|through (?:the )?hair))/gi,'leans forward slightly'],
  [/\b(fight(s|ing)?|punch(es|ing)?|kick(s|ing)?|wrestl\w*|slap(s|ping)?)\b/gi,'tenses the shoulders'],
  [/\b(danc(e|es|ing))\b/gi,'sways gently'],
  [/\bcross(es|ing)? (his|her|their|the) (arms|legs)\b/gi,'keeps still arms'],
  [/\b(whip[- ]?pan|crash zoom|zoom burst|fast zoom|shaky cam)\b/gi,'slow push-in'],
  [/빙글빙글|빠르게 돌|휙 돌|회전하/g,'고개를 살짝 돌리'],[/뛰어다니|달려가|달리|질주하/g,'몸을 살짝 기울이'],[/점프하|뛰어오르/g,'숨을 고르'],[/격렬하게|갑자기|재빨리|빠르게/g,'천천히'],
];
export function calmMotion(t){let s=String(t||'');const hit=[];for(const [re,to] of CALM)s=s.replace(re,m=>{hit.push(m);return to;});return {text:s.replace(/\bslowly slowly\b/gi,'slowly'),hit};}
export function motionPrompt(sc,p,{calm=true,speak=true,minor=false}={}){
  const m=(calm?calmMotion(sc.motion_prompt).text:sc.motion_prompt)||'soft breathing, a small gaze shift, hair and fabric moving in a light breeze',cam=calm?calmMotion(sc.camera_move).text:sc.camera_move;
  const say=speak&&sc.dialogue_ko?` The person on screen says in Korean: "${sc.dialogue_ko.replace(/^[^:：\n]{1,20}[:：]\s*/gm,'').replace(/\s+/g,' ').slice(0,160)}".`:' Nobody speaks, mouths stay closed.';
  return `Animate this exact picture in one continuous take. Same faces, hair, outfits, art style and lighting from the first frame to the last. ${m.replace(/\.?$/,'.')} Camera: ${(cam||'slow push-in').replace(/\.?$/,'.')} `
    +(calm?'Slow, small, natural movement; limbs keep their shape; hands stay simple and away from the face. ':'')
    +`No cuts, no captions, no extra people or limbs.${minor?' Family-friendly.':''}${say} Audio: ${sc.sfx_bgm_mood||'natural ambient sound that fits the scene'}.`;
}

// ── 안전선: 미성년이 나오는 장면은 성인물 불가 + 검열 있는 엔진으로만
const MINOR=/\b(child|children|kids?|toddler|infant|loli|shota|teen(ager|age)?s?|underage|minors?|schoolgirls?|schoolboys?|school uniform|little (girl|boy)|(?:[1-9]|1[0-8])[- ]years?[- ]old)\b|어린이|어린 ?아이|꼬마|아동|유아|초등학?생|중학생|고등학생|여중생|남중생|여고생|남고생|미성년|교복|로리|쇼타|(?<!\d)(\d|1[0-8]) ?살/i;
const ADULT=/\b(nude|naked|topless|bare breasts?|nipples?|lingerie|erotic\w*|sex(ual|ually|y)?|orgasm\w*|genital\w*|penis|vagina|explicit|nsfw|undress\w*|seduc\w*|moan\w*|fetish)\b|알몸|나체|누드|노출|벗은|벗기|벗는|섹스|섹시|야한|에로|음란|정사|성관계|애무|신음|유혹|가슴골|속옷|란제리/i;
export function safety(sc,p){
  const cast=castOf(sc,p.chars),text=[sc.still_prompt,sc.motion_prompt,sc.dialogue_ko,sc.narrator_ko,sc.location,p.style_en,...cast.flatMap(c=>[c.name,c.look_en,c.hair_en,c.outfit_en])].join('\n');
  const young=cast.find(c=>c.age<19),m=young?`${young.name} ${young.age}살`:MINOR.exec(text)?.[0],a=ADULT.exec(text)?.[0];
  return {minor:!!m,block:!!(m&&a),why:m&&a?`미성년으로 읽히는 말("${m}")과 성인 표현("${a}")이 한 장면에 있다 — 이건 안 만든다`:'',word:m||''};
}
