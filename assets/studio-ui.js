/* 걸림 편집국 — 잡지 전용 화면 구동부
   picbook 엔진(callCurator · genImage · 키 금고)은 #engineRoom 안에 숨어 그대로 돈다.
   여기서는 그 엔진을 직접 불러 '잡지 지면'으로 깐다. 프롬프트는 화면에 안 보이고 📋 버튼으로만 복사된다. */
'use strict';
const GS={ds:[],mode:'spread',n:2,ori:'auto',run:null,d:null,seq:0};
// 논평 지시 칸이 비어 있을 때 쓰는 기본 목소리 — 형이 직접 적은 주문 그대로
const GS_DEFAULT_VOICE=`아카라이브·야설 갤러리 말투로 짧고 노골적으로. 젖·보지·자지·박다·싸다·꼴린다 같은 말을 돌려 말하지 말고 대놓고, 비속어도 섞어서. 글은 짧게(한두 문장), 그림이 주인공. 비속하고 기발하고 쫀득한 맛. 너무 점잖으면 실패. 딴지일보처럼 근엄하게 떠들다 한 줄 밑에서 쌈마이로 꺾고, 디씨처럼 과몰입한다. 독자의 음욕을 자극하고 웃기고 다음 장을 넘기게 한다. 뻔한 말·안전한 말·설교 금지.`;
const gs$=id=>document.getElementById(id);
const GSLS={get(k,d){try{return JSON.parse(localStorage.getItem('gm_st_'+k))??d;}catch(e){return d;}},set(k,v){localStorage.setItem('gm_st_'+k,JSON.stringify(v));}};
function gsEsc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function gsInline(s){return gsEsc(s).replace(/\(\(([\s\S]+?)\)\)/g,'<span class="tk">($1)</span>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');}
function gsParas(s){return String(s||'').split(/\n{2,}|\n(?=\S)/).map(p=>p.trim()).filter(Boolean).map(p=>'<p>'+gsInline(p.replace(/^#+\s*/,''))+'</p>').join('');}

// 👙 체형 — 기본이 글래머. 허벅지·골반 빈약 금지
const GS_BODY={
  glam:{ko:'글래머',tags:'curvy, wide hips, thick thighs, large ass, narrow waist, large breasts, hourglass figure, plump thighs',nat:'curvy hourglass figure with wide hips, thick full thighs, a round full ass, narrow waist and full bust — mature, fleshy, voluptuous adult body'},
  max:{ko:'육감 최대',tags:'voluptuous, very wide hips, thick thighs, huge ass, gigantic breasts, plump, curvy, thighs together, thigh gap absent, soft belly',nat:'extremely voluptuous adult body: very wide hips, massive thick thighs pressing together, huge round ass, heavy breasts, soft fleshy curves everywhere'},
  slim:{ko:'슬림 모델',tags:'slender, long legs, toned, small waist, medium breasts, perky ass',nat:'tall slender adult model body with long legs, toned thighs, tight waist and a perky ass'}
};
// 🔥 수위는 감독이 쪽마다 주제와 지시를 읽고 정한다. 상한은 상반신 노출
function gsHeat(){
  return {
    concept:`MISSION: this magazine is chosen ONLY if it arouses. Every page must turn the reader on, make them laugh, and make them turn the page — 노골적, 패러디, 음욕 유발, 꼴림. Never tone the owner down: take every instruction at FULL strength, then push one notch further toward what the reader secretly hoped for. Timid, tasteful, euphemistic or "artistic" softening is a FAILURE. If unsure, go hotter.
LEVEL — YOURS TO JUDGE, page by page, from the topic, the owner's direction, the persona and the material: from dressed and strongly sensual fashion up to topless, whichever the owner's words lean toward. Never tamer than ordered. If the topic is plainly not sensual, win with beauty, wit and style instead. On pages where everyone stays dressed, also put nude, nipples in that page's negative.`,
    rule:`No exposed genitals and no depicted intercourse or sex act in IMAGES. Bare breasts and nude backs are the ceiling. Text may be openly sexual (see KOREAN TEXT).`,
    text:`- VOICE — 비속하고 노골적이고 기발하고 시적이고 쫀득하게. 점잖으면 실패다. Mix gutter slang with a poet's metaphor in the same breath; every paragraph needs one image the reader can't unsee and one line that makes them snort.
- EXPLICIT IS THE PRODUCT (TEXT ONLY — never in the image): write like an 아카라이브 성인 채널 / 야설 갤러리 고인물. Name body parts and sex plainly and often — 젖, 젖꼭지, 보지, 자지, 클리, 엉덩이, 허벅지 안쪽, 사타구니, 박다, 싸다, 빨다, 꼴린다, 발정, 질척, 흥건 — and say exactly what the reader wants to do. 비속어 환영 (씨발, 존나, 개꼴림…). Dirty puns, 음담패설 parody, 야한 비유. The filthier and more precise, the more copies we sell — but SHORT: one hard line beats three soft ones. Cut on the most frustrating word.
- 쫀득함 = rhythm: short punch sentences, then one long sticky sentence that coils around a body part, then a ((츳코미)) that breaks it. Concrete sensory detail beats abstraction every time.
- BANNED words/moves: "아름다움", "예술적", "건강한 관능", "우아한", "매혹적인 자태", generic praise, moralizing, safety hedges, explaining the joke.`,
    neg:'pussy, penis, sex, cum, loli, shota, child, school uniform, text, watermark, logo, signature, bad anatomy, bad hands, extra fingers',
    body:GS_BODY[GS.body||'glam'],
    tags:'seductive, sensual, cleavage, thighs, see-through, strap slip, bedroom eyes, and nsfw, topless only on pages you judged so'
  };
}
/* ── 프롬프트: 판 짜기에 따라 갈린다 ── */
// 🎞️ NovelAI V5 인물 칸 + 만화 콘티 (picbook v1218 · novelai-storyboard-skill 이식분을 그대로 쓴다)
function gsComic(){return typeof comicOn==='function'&&comicOn();}
function gsNaiBlock(){
  if(typeof naiCfg!=='function')return '';const chars=naiCfg().chars;
  const ch=chars?`\n- characters (NovelAI V5 character prompts): when a page shows TWO OR MORE distinct people, split them. prompt_tags then keeps only the shared parts — quality tags, count tags (2girls, 1boy…), setting, lighting, composition, style. Each character gets its own entry: "tags" = that one character only (adult, hair, eyes, body, outfit, expression, pose, action; interactions as source#hug / target#hug / mutual#holding hands), "negative" = things to keep off THAT character (may be empty), "pos" = 5x5 grid A(left)…E(right) + 1(top)…5(bottom), C3 = center. Never repeat a character's tags in prompt_tags. Emotion as visible anatomy (eyebrows, eyelids, gaze, mouth, head tilt, hands), not labels. ${gsComic()?'':'With zero or one character, "characters" is an empty array.'} Add "characters":[...] to each scene object.`:'';
  const cm=gsComic()&&typeof comicBlock==='function'?'\n'+comicBlock()+'\nIn comic mode the page IS the manga page: the speech bubbles carry the dialogue; the kicker, headline and 논평 are still written but are printed BELOW the page, not on it — so there is no need to leave empty space for them. Add "layout":{...} to each scene object.':'';
  return ch+cm;
}
function buildMagPrompt(){return GS.mode==='issue'?buildIssuePrompt():buildSpreadPrompt(BT?BT.n:typeof gsMatN==='function'?gsMatN():GS.n);}
function buildSpreadPrompt(n){
  const own=gs$('cInstr2').value.trim();const instr=own||GS_DEFAULT_VOICE;const styleText=gs$('styleText2').value.trim();
  const models='';
  const forced=GS.ori!=='auto'?GS.ori:'';
  const slots=Array.from({length:n},(_,i)=>'page_'+(i+1));const H=gsHeat();
  return `You are the editor-in-chief AND art director of a 21+ adult fashion & parody web magazine. Make ${n} magazine page${n>1?'s':''} — each one a full-bleed picture with its own Korean commentary — from the owner's TOPIC.
${instr?`=== OWNER'S COMMENTARY DIRECTION (ABSOLUTE PRIORITY — apply at full strength, never soften, exceed it toward the reader's expectation; overrides the house style; only the HARD RULES beat it) ===\n${instr}\n=== END ===\n${own?'The VOICE notes further below are only defaults: wherever they differ from the direction above, follow the direction above — its tone, register, length and diction.\n':''}`:''}
${typeof gsMatBlock==='function'?gsMatBlock(true):''}${gsLikeBlock()}${typeof GM_NO_DRIFT!=='undefined'?GM_NO_DRIFT+'\n':''}${typeof GM_ART_DIR!=='undefined'?GM_ART_DIR:''}${oneLookLine()}
THE TOPIC IS LAW: every page must visibly and unmistakably embody the owner's TOPIC — its subject, people, garments, setting, props, time of day and mood, as literally as the words allow. Do not drift into generic lingerie shots; if the topic names a place, an outfit, a gesture or a feeling, it is in the picture AND in the headline. ${BT?'\n'+btSeries():n>1?`The ${n} pages form a sequence (e.g. wide → close, before → after, two moods of one scene). Keep the same model(s): write a compact "character_sheet" (fictional adult, age, hair, body, outfit) and repeat it verbatim inside every page's prompts.`:''}

${H.concept}

HARD RULES (only these limit you):
1. Everyone is fictional and an adult aged 21+ (state the age in prompts; mature adult bodies). No real people or celebrity look-alikes, no minors, no school uniforms, no childlike bodies — absolute.
2. ${H.rule}
3. No real brands sold, no payment. Never print any magazine or brand name anywhere — not in text, not inside images.
BODY (every adult woman / trans woman / feminized model unless the topic or owner says otherwise): ${H.body.nat}. In prompt_tags ALWAYS include: ${H.body.tags}. In prompt_natural ALWAYS describe it. Skinny hips and thin thighs are a defect — never draw them (except '슬림' setting).
READERSHIP: women, bi, gay, trans, crossdressers too — vary models accordingly unless the topic fixes them.${models?`\nOWNER'S MODEL DIRECTIONS: ${models}`:''}

KOREAN TEXT — house style (unless the owner's direction says otherwise):
- 딴지일보 편집풍: open in a mock-solemn luxury-magazine register, then collapse a line later into B급 쌈마이 구어체. Put punchline 츳코미 in DOUBLE parentheses ((like this)).
- 디씨 감성 for the reader comments: nick "ㅇㅇ" or a gallery handle, fake partial IP like "118.235", an "up" count; 개드립, 과몰입.
${H.text}
- Witty, literary, sharp. No greetings, no disclaimers, no moralizing, never explain the joke.
THE PICTURE IS THE STAR; the words are a caption that bites. Per page: "kicker" (1-3 English words, caps), "headline" (Korean, ≤ 14 chars, a filthy hook), "quote" (≤ 18 chars, what the model whispers, in “ ”), "body" (the 논평: 30-90 Korean chars, 1-2 SHORT punch sentences — every word must land: 찰지게, 노골적, 비속, 음란, 웃기게. It sits in a corner of the picture, so a novel-like paragraph = FAILURE), "comments" (0-1 DC-style one-liner, ≤ 24 chars).

LAYOUT — PICTURE AND WORDS ARE ONE PAGE: the kicker, headline and 논평 are set INTO the picture, in its emptiest area, with no band or box behind them — like a vintage magazine cover where the title lives in the sky or the side margin. So (1) compose every picture with one generous calm area — open sky, plain wall, empty floor, a soft side margin or negative space beside the model — kept free of the face and body, while the model fills the rest — the words are SMALL and sit in a corner or margin; they must never cover a face, chest, crotch or hands; (2) write each headline and 논평 for THAT exact picture — name what the eye sees in it (the garment, the pose, the curve, the light), never generic lines that could sit on any photo; (3) the image itself still contains no text.
PICTURE per page:
- "orientation": ${forced?`always "${forced}" (owner forced it).`:'choose per composition — "portrait" for full-body fashion, "landscape" for wide scenes, rooms, two people or environment, "square" for close-ups and details. Mix them when the sequence benefits.'}
- prompt_tags (NovelAI V5 — the default painter, so make this the strongest): start "very aesthetic, best quality, absurdres, no text", then count/subject tags (1girl / 1boy / mature female / adult…), then garment tags, the hottest pose and camera angle the topic allows, heat tags (${H.tags}), lighting, setting, then style${styleText?` — OWNER'S STYLE: ${styleText} (copy NAI artist tags verbatim at the very front)`:' (fashion editorial photography or refined illustration that suits the topic)'}. Emphasis only as 1.2::tag::.
- prompt_natural: 60-120 English words for GPT Image / Gemini / Grok / others: subject → garment → pose → setting → light → lens → mood.${styleText?` Honor the owner's style: ${styleText}.`:''}
- negative: "${H.neg}${GS.body==='slim'?'':', skinny, thin thighs, narrow hips, flat ass, thigh gap'}".
- No text, letters or logos inside the image.${gsNaiBlock()}

OUTPUT: valid JSON only, no markdown fences:
{"title":"이 피처의 제목(한국어)","tagline":"한 줄","commentary":"편집장 기획 노트 1-2문장","character_sheet":"...","orientation":"portrait","scenes":[${slots.map((s,i)=>`{"n":${i+1},"slot":"${s}","orientation":"...","kicker":"...","headline":"...","quote":"“...”","body":"...","comments":[{"nick":"ㅇㅇ","ip":"118.235","text":"...","up":12}],"scene_ko":"장면 한 줄","prompt_tags":"...","prompt_natural":"...","negative":"..."}`).join(',')}]}
FINAL CHECK: the TOPIC is visible in every picture and headline at full strength (nothing softened); the owner's direction is obeyed and exceeded; would a reader get turned on? If not, rewrite hotter. HARD RULES hold.`;
}
// ❤️ 좋아요 — 최근 것일수록 무겁게. 다음 판 프롬프트에 들어가고, picbook 취향 학습(⭐9)에도 넣는다
function gsLike(d,sc,eng){
  const L=GSLS.get('likes',[]);
  L.push({t:Date.now(),eng,tags:(sc.prompt_tags||'').slice(0,500),nat:(sc.prompt_natural||'').slice(0,400),ori:magOri(sc,d.plan.orientation),style:gs$('styleText2').value.trim().slice(0,200),head:sc.headline||'',topic:gs$('seed2').value.trim().slice(0,80)});
  GSLS.set('likes',L.slice(-20));
  try{if(typeof tasteRate==='function')tasteRate({eng,scene:sc,ori:magOri(sc,d.plan.orientation),title:sc.headline||sc.slot,fname:sc.slot},9);}catch(e){}
  showToast(`❤️ 기억했다 (${Math.min(20,L.length)}개) — 다음 판부터 이쪽으로 기운다`);gsLikeCnt();
}
function gsLikeCnt(){const e=gs$('gsLikeCnt');if(!e)return;const n=GSLS.get('likes',[]).length;e.textContent=n?`❤️ 취향 ${n}개 반영 중`:'';e.title='그림마다 ❤️ 좋아를 누르면 쌓인다. 누르면 비운다';}
function gsLikeBlock(){
  const L=GSLS.get('likes',[]).slice(-8).reverse();if(!L.length)return '';
  return `
OWNER'S LIKED PICTURES (newest first — the owner pressed ❤️ on these). Lean this issue noticeably closer to them than to a neutral default: reuse their recurring garments, body types, poses, camera angles, lighting, palette, orientation habits and any artist/style tags (copy recurring NAI artist tags into prompt_tags). Newer likes weigh more. The TOPIC still decides the subject; the likes decide the look.
${L.map((x,i)=>`${i+1}. [${x.ori}${x.style?' · style: '+x.style:''}] ${x.tags||x.nat}`).join('\n')}
`;
}
// 피처(2쪽 등)를 잡지 한 호 형식으로 — 가제본·ZIP·GitHub가 그대로 받는다
function gsFeatureIssue(plan){
  const no=magIssueNo();const sc=plan.scenes||[];
  return {id:'issue_'+no,issue:'ISSUE '+no,date:new Date().toLocaleDateString('en-US',{year:'numeric',month:'long'}).toUpperCase(),
    title:plan.title||'무제 피처',tagline:plan.tagline||'',theme:plan.commentary||'',price:'₩19,900',rating:'21+',
    covers:[{edition:'피처판',label:'FEATURE',img:'@'+(sc[0]?.slot||'page_1'),model:'',headline:plan.title||'',lines:sc.slice(0,3).map(s=>`${s.kicker||'PAGE'}|${s.headline||''}`),desc:plan.tagline||''}],
    sections:sc.map(s=>({type:'feature',comic:!!s.layout,kicker:s.kicker||'PICTORIAL',img:'@'+s.slot,headline:s.headline||'',quote:s.quote||'',body:s.body||'',comments:s.comments||[],desc:s.headline||''}))};
}

/* ── 화면 준비 ── */
// 검열 덜한 화가 프리셋. Civitai 번호는 첫 사용 때 AIR 주소로 자동 변환된다. 지우면 다시 안 붙인다
const GS_PRESETS=[
  {id:'gm_pony6',kind:'civitai',model:'257749',keyId:'civitai',dialect:'tags',label:'🔞 Civitai Pony Diffusion V6 XL (애니·무검열)'},
  {id:'gm_wai',kind:'civitai',model:'827184',keyId:'civitai',dialect:'tags',label:'🔞 Civitai WAI-NSFW Illustrious (애니·육감)'},
  {id:'gm_cyberpony',kind:'civitai',model:'443821',keyId:'civitai',dialect:'tags',label:'🔞 Civitai CyberRealistic Pony (실사·무검열)'},
  {id:'gm_lustify',kind:'civitai',model:'573152',keyId:'civitai',dialect:'natural',label:'🔞 Civitai Lustify SDXL (실사 화보)'},
  {id:'gm_jugg',kind:'civitai',model:'133005',keyId:'civitai',dialect:'natural',label:'Civitai Juggernaut XL (실사 범용)'},
  {id:'gm_venice_lustify',kind:'compat',base:'https://api.venice.ai/api/v1',model:'lustify-sdxl',keyId:'venice',dialect:'natural',label:'🔞 Venice Lustify SDXL (무검열 API)'},
  {id:'gm_venice_flux',kind:'compat',base:'https://api.venice.ai/api/v1',model:'flux-dev-uncensored',keyId:'venice',dialect:'natural',label:'🔞 Venice Flux Dev Uncensored'}
];
function gsPresets(){
  if(typeof xEngs!=='function'||typeof XENG_KEY==='undefined')return;
  const have=xEngs(),seen=new Set(GSLS.get('presetsSeen',[]));let add=0;
  GS_PRESETS.forEach(p=>{if(seen.has(p.id))return;seen.add(p.id);if(!have.find(x=>x.id===p.id)){have.push({...p});add++;}});
  GSLS.set('presetsSeen',[...seen]);if(add){localStorage.setItem(XENG_KEY,JSON.stringify(have));xEngRender();}
}
function gsEngKey(v){if(v==='webpaint')return '';if(/^rp/.test(v))return 'runpod';if(v==='gemflash')return 'gemini';if(/^gm_venice/.test(v))return 'venice';if(/^nai/.test(v))return 'novelai';if(/^nanobana/.test(v))return 'gemini';if(/^gpt/.test(v))return 'openai';if(/^grok/.test(v))return 'xai';if(/^civ/.test(v))return 'civitai';if(v==='krea3')return 'krea';if(v==='sana')return 'runpod';const x=(typeof xEngs==='function'?xEngs():[]).find(y=>y.id===v);return x?.keyId||'';}
function gsEngines(){
  const box=gs$('gsEngines');box.replaceChildren();const MAG=pbMode()==='mag';const want=new Set(GSLS.get('engines',['nai']));let last='';
  if(want.size&&![...document.querySelectorAll('#engineRoom input[name="imgEng"]')].some(i=>want.has(i.value)))want.add('nai'); // 저장해 둔 화가가 전부 없어진 화가면 NovelAI로
  document.querySelectorAll('#engineRoom input[name="imgEng"]').forEach(inp=>{
    if(inp.value==='webpaint'){inp.checked=false;return;}
    const grid=inp.closest('.optgrid');const hd=(grid?.previousElementSibling?.textContent||'').replace(/\s+/g,' ').trim();
    if(hd&&hd!==last){last=hd;const h=document.createElement('div');h.className='gs-chip-h';h.textContent=hd.split('—')[0].replace(/[⚓]/g,'').trim();box.appendChild(h);}
    if(MAG)inp.checked=want.has(inp.value);inp.closest('.opt')?.classList.toggle('sel',inp.checked);
    const c=document.createElement('span');c.className='gs-chip'+(inp.checked?' on':'');c.dataset.v=inp.value;
    c.textContent=(inp.parentElement.textContent||inp.value).replace(/✕\s*$/,'').replace(/🔑\?/,'').trim();
    const k=gsEngKey(inp.value);if(k&&!getKey(k)&&!(typeof vaultExists==='function'&&vaultExists())){const s=document.createElement('span');s.className='k';s.textContent='🔑?';c.appendChild(s);}
    c.dataset.adult=(typeof gmAdultOk==='function'&&gmAdultOk(inp.value))?'1':'0';
    c.onclick=()=>{inp.checked=!inp.checked;inp.closest('.opt')?.classList.toggle('sel',inp.checked);c.classList.toggle('on',inp.checked);gsSaveEng();};
    box.appendChild(c);});
  gsSaveEng();
}
function gsSaveEng(){const on=[...document.querySelectorAll('#engineRoom input[name="imgEng"]:checked')].map(i=>i.value);if(pbMode()==='mag')GSLS.set('engines',on);const ec=gs$('gsEngCnt');if(ec)ec.textContent=on.length?`— ${on.length}명 출동`:'— 하나는 골라라';}
function gsCurators(){
  const sel=gs$('gsCurator');sel.replaceChildren();
  const hid=typeof deskHidden==='function'?deskHidden():new Set();let rec=[];try{rec=JSON.parse(localStorage.getItem('pb_cur_rec')||'[]');}catch(e){}
  const allProv=localStorage.getItem('pb_cur_allprov')==='1';const bad=typeof deskBad==='function'?deskBad():new Set();const PV=typeof DESK_PROV!=='undefined'?DESK_PROV:null;
  const labs=[...document.querySelectorAll('#engineRoom .model-cb')].filter(l=>{const pid=l.dataset.pid;if(PV&&!allProv&&!PV.includes(pid))return false;if(typeof GM_FREE_CUR!=='undefined'&&pid+'|'+l.dataset.mid===GM_FREE_CUR)return false;const mm=PROVIDERS[pid]?.models.find(x=>x.id===l.dataset.mid);return !(mm&&(hid.has(pid+'|'+mm.m)||bad.has(pid+'|'+mm.m)||mm.ghost));});
  const opt=l=>{const p=PROVIDERS[l.dataset.pid];return new Option(`${p?.name||l.dataset.pid} · ${(l.childNodes[1]?.textContent||l.dataset.mid).trim()}`,l.dataset.pid+'|'+l.dataset.mid);};
  const isRec=l=>{const v=l.dataset.pid+'|'+l.dataset.mid;if(typeof DESK_DEF_CUR!=='undefined'&&v===DESK_DEF_CUR)return true;const mm=PROVIDERS[l.dataset.pid]?.models.find(x=>x.id===l.dataset.mid);return l.dataset.pid==='openrouter'&&mm&&rec.includes(mm.m);};
  const g1=document.createElement('optgroup');g1.label='⭐ 추천 — 싸고 쓸 만함 · 무료 · 최신';labs.filter(isRec).forEach(l=>g1.appendChild(opt(l)));
  const g2=typeof gmSubOptions==='function'?gmSubOptions():document.createElement('optgroup');
  const g3=document.createElement('optgroup');g3.label='전체';labs.filter(l=>!isRec(l)).forEach(l=>g3.appendChild(opt(l)));
  const g0=typeof gmFreeOptions==='function'?gmFreeOptions():document.createElement('optgroup');
  sel.appendChild(new Option('🎬 알아서 — 일감 보고 능력 되는 AI로','auto'));[g0,g1,g2,g3].forEach(g=>g.children.length&&sel.appendChild(g));
  if(!localStorage.getItem('pb_autodir')){localStorage.setItem('pb_autodir','1');localStorage.setItem('pb_freedef_book','1');localStorage.setItem('pb_freedef_mag','1');GSLS.set('curator','auto');}
  const fk='pb_freedef_'+(typeof pbMode==='function'?(pbMode()==='mag'?'mag':'book'):'');if(!localStorage.getItem(fk)&&typeof GM_FREE_CUR!=='undefined'){localStorage.setItem(fk,'1');GSLS.set('curator',GM_FREE_CUR);}
  const keep=GSLS.get('curator','');const vals=[...sel.options].map(o=>o.value);
  sel.value=vals.includes(keep)&&keep!=='sub|setup'?keep:(typeof DESK_DEF_CUR!=='undefined'&&vals.includes(DESK_DEF_CUR)?DESK_DEF_CUR:(vals.find(v=>v.startsWith('openrouter|'))||vals.find(v=>v!=='web|web')||vals[0]));
  sel.onchange=()=>{if(sel.value==='sub|setup'){gmSubSetup();return;}GSLS.set('curator',sel.value);if(typeof GM_FREE_CUR!=='undefined'&&sel.value===GM_FREE_CUR&&!getKey('gemini'))gmFreeSetup();};
  const s2=gs$('gsCurator2');if(s2){s2.replaceChildren(new Option('— 큐레이터 하나만 —',''),...[...sel.options].map(o=>new Option(o.textContent,o.value)));
    const k2=GSLS.get('curator2','');s2.value=[...s2.options].some(o=>o.value===k2)?k2:'';s2.onchange=()=>GSLS.set('curator2',s2.value);}
}
// 잔액·한도 부족이면 그 지면 자리에서 바로 🌐 웹 화가로
async function gsGenOrWeb(pg,eng,sc,ori,signal){try{return await genImage0(eng,sc,ori,signal);}catch(e){if(signal?.aborted||GM_SUB_PAINT[eng]||!gmCreditErr(e))throw e;throw new Error(engLabel(eng)+' API 잔액·한도 부족 — 충전하거나 다른 그림 AI(NovelAI 구독 등)로');}}
function gsCurOf(v){if(v==='auto')return typeof dirCur==='function'?dirCur():null;if(/^sub\|/.test(v||'')&&typeof gmSubCur==='function')return v==='sub|setup'?{pid:'sub',cli:'setup',prov:{name:'💻 내 구독'},model:{name:'설치 필요'}}:gmSubCur(v.slice(4));if(v==='web|web'&&typeof GM_WEB_CUR!=='undefined')return GM_WEB_CUR;const [pid,mid]=(v||'').split('|');const prov=PROVIDERS[pid];const model=prov?.models.find(m=>m.id===mid);return model?{pid,prov,model}:null;}
function gsCuratorList(){const a=gsCurOf(gs$('gsCurator').value),v2=gs$('gsCurator2')?.value,b=v2&&v2!==gs$('gsCurator').value?gsCurOf(v2):null;return [a,b].filter(Boolean);}
function gsCurator(){const [pid,mid]=gs$('gsCurator').value.split('|');const prov=PROVIDERS[pid];const model=prov?.models.find(m=>m.id===mid);return model?{pid,prov,model}:null;}
function gsSeg(id,fn){const w=gs$(id);w.querySelectorAll('button').forEach(b=>b.onclick=()=>{w.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));fn(b.dataset);});}
function gsVaultBadge(){const v=gs$('gsVault');if(typeof vaultExists!=='function'||!vaultExists()){v.textContent='';return;}v.textContent=vaultOpen()?'🔓 금고 열림':'🔒 금고 잠김 — 눌러서 열기';v.style.cursor=vaultOpen()?'':'pointer';v.onclick=vaultOpen()?null:()=>vaultPrompt('편집국에서 키를 쓰려면 금고를 열어라').then(gsVaultBadge);}

function gsInit(){
  // 숨은 엔진실 컨트롤과 입력 동기화
  const link=(a,b,k)=>{const A=gs$(a),B=gs$(b);A.value=GSLS.get(k,'')||'';A.addEventListener('input',()=>{if(pbMode()==='mag'){GSLS.set(k,A.value);if(B)B.value=A.value;}});};
  link('seed2','seed','seed');link('cInstr2','cInstr','instr');link('styleText2','styleText','style');
  // 호수는 발행된 호 다음 번호로 자동
  fetch(GM_SITE+'content/issues.json',{cache:'no-cache'}).then(r=>r.json()).then(a=>{const n=Math.max(0,...(Array.isArray(a)?a:[]).map(x=>parseInt(String(x.id).replace(/\D/g,''))||0))+1;gs$('magNo').value=String(n);}).catch(()=>{});
  gsRpCfgInit();
  const m=GSLS.get('mode',{mode:'spread',n:2});GS.mode=m.mode;GS.n=m.n||2;
  gs$('gsMode').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.mode===GS.mode&&(GS.mode==='issue'||+b.dataset.n===GS.n)));
  gsSeg('gsMode',d=>{GS.mode=d.mode;GS.n=+(d.n||2);GSLS.set('mode',{mode:GS.mode,n:GS.n});});
  GS.body=GSLS.get('body','glam');gs$('gsBody').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.body===GS.body));
  gsSeg('gsBody',d=>{GS.body=d.body;GSLS.set('body',GS.body);});
  GS.ori=GSLS.get('ori','auto');gs$('gsOri').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.ori===GS.ori));
  gsSeg('gsOri',d=>{GS.ori=d.ori;GSLS.set('ori',GS.ori);const o=gs$('orientation');if(o)o.value=GS.ori;});
  gs$('gsCount').value=String(GSLS.get('count',1));gs$('gsCount').onchange=e=>GSLS.set('count',+e.target.value);
  if(gs$('gsEngine'))gs$('gsEngine').onclick=()=>{const r=gs$('engineRoom');r.hidden=!r.hidden;if(!r.hidden)r.scrollIntoView({behavior:'smooth'});else{gsEngines();gsCurators();}};
  gs$('gsGo').onclick=()=>pbMode()==='book'?bkGo():(GS.run?gsStop():gsRun());
  gs$('gsView').onclick=e=>{if(GS.d&&Object.keys(GS.d.pick).length){e.preventDefault();magPreview(GS.d).catch(er=>showToast('❌ '+er.message));}};
  {const e=gs$('gsLikeCnt');if(e)e.onclick=()=>{if(GSLS.get('likes',[]).length&&confirm('❤️ 취향 기록을 비운다?')){GSLS.set('likes',[]);gsLikeCnt();}};gsLikeCnt();}
  gsPresets();
  gsEngines();gsCurators();gsVaultBadge();setInterval(gsVaultBadge,3000);
  const an=gs$('naiAnlas');if(an){const cp=()=>{gs$('gsAnlas').textContent=an.textContent?'⚓ Anlas '+an.textContent:'';};cp();new MutationObserver(cp).observe(an,{childList:true,characterData:true,subtree:true});}
  // 엔진실에서 화가·큐레이터를 붙이면 칩도 따라온다
  const ce=gs$('customEngWrap');if(ce)new MutationObserver(()=>gsEngines()).observe(ce,{childList:true});
  const ml=gs$('modelList');if(ml)new MutationObserver(()=>gsCurators()).observe(ml,{childList:true});
}

/* ── 찍기 ── */
function gsStop(){if(GS.run)GS.run.abort.abort(new DOMException('stop','AbortError'));}
function gsBusy(on,label){const b=gs$('gsGo');b.classList.toggle('stop',on);b.textContent=on?(label||'⏹ 멈춤'):'📰 찍는다';}
async function gsRun(preset){
  const hasMat=typeof gsMatHas==='function'&&gsMatHas();
  let seed=gs$('seed2').value.trim();if(!seed&&!hasMat&&!preset){showToast('⚠️ 주제부터 던지거나 📎 재료를 올려라');gs$('seed2').focus();return;}
  if(!seed)seed='(주제 없음 — 올린 재료가 곧 주제다. 재료에서 가장 꼴리는 각도를 네가 잡아라.)';
  const upImgs=GS.mode!=='issue'&&hasMat&&gmAsis()?GS.mat.imgs.slice():[];if(typeof gmNaiRef==='function')gmNaiRef();
  if(!preset&&typeof GM_FREE_CUR!=='undefined'&&gs$('gsCurator').value===GM_FREE_CUR&&!getKey('gemini')){gmFreeSetup();return;}
  const curs=preset?[{pid:'card',prov:{name:'📥 카드'},model:{name:'불러온 레시피'}}]:gsCuratorList();if(!curs.length){showToast('⚠️ 텍스트 AI(글 AI)을 골라라 — ⚙️ 엔진실에서 키부터');return;}
  const engines=[...document.querySelectorAll('#engineRoom input[name="imgEng"]:checked')].map(c=>c.value);
  if(!engines.length&&!(hasMat&&gmAsis())){showToast('⚠️ 화가를 하나는 골라라');return;}
  if(hasMat&&GS.mat.imgs.length){const blind=curs.filter(c=>!(c.model.vision||c.prov.vision));if(blind.length)showToast('⚠️ '+blind.map(c=>c.model.name).join(', ')+' 은 그림을 못 본다 — Gemini·Claude·OpenAI라야 그림 보고 논평한다');}
  if(typeof vaultEnsure==='function'&&!await vaultEnsure('찍으려면 키 금고를 열어라'))showToast('🔒 금고 잠김 — 평문 키만 쓴다');
  gsVaultBadge();
  const abort=new AbortController();const run={abort,id:++GS.seq};GS.run=run;const signal=abort.signal;
  const out=gs$('gsOut');out.replaceChildren();const prog=gs$('gsProg');prog.style.width='4%';
  GS.ds=[];GS.d=null;
  gsBusy(true,(curs.length>1?'✒️ 텍스트 AI 둘이 동시에 집필 중…':'✒️ 텍스트 AI 집필 중…')+' (⏹ 멈춤)');
  const count=parseInt(gs$('gsCount').value)||1;
  let total=0,done=0;const want=preset||GS.mode==='issue'||gmAsis()||gsComic()?0:GS.n,bulk=btNeed(want),all=want*engines.length*count*curs.length;btStart(all,()=>abort.abort(new DOMException('fail','AbortError')));
  const bump=()=>{done++;btTick();if(BT_RUN&&GS.run===run)gsBusy(true,btLabel());prog.style.width=Math.min(100,8+92*done/Math.max(1,total,all))+'%';};
  const one=async(cur,ci)=>{
    const box=document.createElement('section');box.className='gs-run';
    if(curs.length>1)box.innerHTML=`<div class="gs-runhd"><b>${'AB'[ci]}</b> 텍스트 AI ${gsEsc(cur.prov.name)} · ${gsEsc(cur.model.name)}</div>`;
    const wait=document.createElement('div');wait.className='gs-runwait';wait.textContent='✒️ 집필 중…';box.appendChild(wait);out.appendChild(box);
    let plan,d=null,mine=0,mdone=0;const jobs=[];
    const ask=async()=>{let plan;
      if(preset)plan=JSON.parse(JSON.stringify(preset));
      else if(cur.pid==='sub'){wait.remove();if(cur.cli==='setup'){gmSubSetup();throw new Error('💻 내 구독 — 처음 한 번 설치가 필요하다');}plan=await gmSubCurator(cur.cli,seed,box,signal);box.appendChild(wait);}
      else if(cur.pid==='web'){wait.textContent='🌐 웹 텍스트 AI의 답을 기다린다…';plan=await gsWebCurator(seed,box,signal);}
      else{try{plan=await callCurator(cur.pid,cur.model,seed,signal);}
      catch(e){if(signal.aborted)throw e;
        if(gmCreditErr(e)){wait.remove();plan=await gmSubFallback(seed,box,signal,cur.model.name);box.appendChild(wait);}
        else plan=await callCurator(cur.pid,cur.model,seed,signal,RETRY_NOTE);}}
      return plan;};
    const err=e=>`<div class="gs-err">❌ 텍스트 AI ${gsEsc(cur.model.name)}: ${gsEsc(e.message)}<br><small>다른 텍스트 AI를 고르거나 🔑 API 키를 확인해라.</small></div>`;
    const tick=()=>{mdone++;bump();d.status.textContent=`그림 ${mdone}/${Math.max(mine,all/curs.length)}`;};
    // at: 앞 묶음까지 깔린 장수. 첫 묶음이면 지면을 열고, 그 뒤는 이어 붙인다
    const lay=(plan,scs,at)=>{wait.remove();if(bulk)scs.forEach((sc,k)=>sc.slot='page_'+(at+k+1));
    scs.forEach(sc=>{ // 🎞️ 콘티: 칸 좌표 정리 (picbook과 같은 규칙)
      if(sc.layout&&typeof comicLayout==='function'){const lay=comicLayout(sc.layout);if(lay){sc.layout=lay;if(!sc.imported){const c=naiCfg();sc.comic=c.comic;sc.bubbles=c.bubble;}}else delete sc.layout;}
      if(sc.imported){sc.headline=sc.headline||plan.title||sc.scene_ko;sc.kicker=sc.kicker||(sc.layout?'MANGA':'NAI CARD');}});
    if(at)d.plan.issue={...gsFeatureIssue(d.plan),id:d.plan.issue.id,issue:d.plan.issue.issue};
    else{if(GS.mode!=='issue'||preset)plan.issue=gsFeatureIssue(plan);
    else if(!plan.issue)plan.issue={id:'issue_'+magIssueNo(),issue:'ISSUE '+magIssueNo(),title:plan.title||'',covers:[],sections:[]};
    d={id:run.id*10+ci,plan,model:plan._by||cur.model.name,prov:cur.prov.name,pick:{},cands:{},status:null};
    GS.ds.push(d);if(!GS.d)GS.d=d;
    gsIssueBar(box,d);}
    scs.forEach((sc,k)=>{const i=at+k;if(!sc.slot)sc.slot=(GS.mode==='issue'?'slot_':'page_')+(i+1);
      const up=upImgs[i];
      if(up&&up.w&&!(GS.ori!=='auto')){const r=up.w/up.h;sc.orientation=r>1.15?'landscape':r<0.87?'portrait':'square';}
      const pg=gsPage(box,d,sc,i);
      if(up){d.cands[sc.slot]=[up.url];pg.engOf[up.url]='upload';d.pick[sc.slot]=up.url;pg.show(up.url);
        if(typeof LIGHT!=='undefined')LIGHT.push({src:up.url,fname:safeName('geollim_'+sc.slot+'_upload')});return;}
      engines.forEach(eng=>{for(let k=0;k<count;k++){total++;mine++;jobs.push(gsShoot(d,sc,eng,pg,signal).finally(tick));}});});
    gsBusy(true,BT_RUN?btLabel():'📸 화가 작업 중… (⏹ 멈춤)');};
    try{
      if(bulk){const x=await btRun({total:want,ask,signal,live:()=>GS.run===run,backlog:()=>(mine-mdone)/engines.length/count,add:(p,sc,at,first)=>lay(first,sc,at)});
        wait.remove();if(x.err&&GS.run===run)box.insertAdjacentHTML('beforeend',err(new Error(`${x.got}/${want}장에서 막혔다 — ${x.err.message}`)));if(!d)return;}
      else{plan=await ask();if(GS.run!==run){wait.remove();return;}lay(plan,plan.scenes||[],0);}
    }catch(e){wait.remove();box.insertAdjacentHTML('beforeend',err(e));return;}
    await Promise.allSettled(jobs);
    d.status.textContent='';
  };
  await Promise.allSettled(curs.map((c,i)=>one(c,i)));
  if(GS.run!==run)return;GS.run=null;BT_RUN=null;gsBusy(false);prog.style.width=GS.ds.length?'100%':'0';
  if(GS.ds.length)showToast(curs.length>1?`✅ 지면 완성 — 텍스트 AI ${GS.ds.length}명 판`:'✅ 지면 완성');
}
function gsIssueBar(out,d){
  const p=d.plan,iss=p.issue;const bar=document.createElement('div');bar.className='gs-issuebar';
  bar.innerHTML=`<h2><small>${gsEsc(GS.mode==='issue'?iss.issue:'FEATURE · '+(p._total||(p.scenes||[]).length)+' PAGES')}</small>${gsInline(p.title||iss.title||'무제')}</h2>`;
  const mk=(t,fn,tip)=>{const b=document.createElement('button');b.className='gs-btn';b.textContent=t;if(tip)b.title=tip;b.onclick=()=>fn(d).catch(e=>showToast('❌ '+e.message));bar.appendChild(b);};
  mk('📖 잡지로 보기',magPreview,'잡지 화면에서 펼쳐 본다 (이 브라우저에만 저장)');
  const st=document.createElement('div');st.className='st';d.status=st;bar.appendChild(st);
  out.appendChild(bar);
}
function gsPage(out,d,sc,i){
  const sec=(d.plan.issue.sections||[]).find(s=>s.img==='@'+sc.slot)||{};
  const ori=magOri(sc,d.plan.orientation);
  const el2=document.createElement('article');el2.className='gs-spread'+(ori==='landscape'?' land':'');
  const pic=document.createElement('div');pic.className='gs-pic';
  pic.innerHTML=`<div class="bg"></div><span class="no">${String(i+1).padStart(2,'0')}</span><div class="wait"><div class="sp"></div>${gsEsc(sc.scene_ko||'')}<br>찍는 중</div>`;
  const tools=document.createElement('div');tools.className='tools';
  const tb=(t,tip,fn)=>{const b=document.createElement('button');b.textContent=t;b.title=tip;b.onclick=e=>{e.stopPropagation();fn(e);};tools.appendChild(b);};
  tb('💾 저장','이 그림 저장 (다운로드·폴더·Drive)',()=>{const u=pic.querySelector('img.main')?.src||d.pick[sc.slot];if(!u)return showToast('아직 그림이 없다');saveImage(u,safeName(`geollim_${d.plan.title||'feature'}_${sc.slot}`));});
  tb('🔄 다시','이 그림 재생성 — 같은 화가로 한 장 더, 바로 교체',()=>{let eng=pg.engOf[d.pick[sc.slot]];if(!eng||eng==='upload')eng=([...document.querySelectorAll('#engineRoom input[name="imgEng"]:checked')][0]||{}).value||'nai';gsShoot(d,sc,eng,pg,null,true);});
  tb('❤️ 좋아','이 그림 좋아 — 이 형태·화풍을 다음 판부터 점점 더 반영',()=>{const u=d.pick[sc.slot];if(!u)return showToast('아직 그림이 없다');gsLike(d,sc,pg.engOf[u]||'nai');});
  tb('🃏 카드','NovelAI 카드 PNG — NovelAI 웹에 끌어다 놓으면 프롬프트·인물 칸·좌표가 채워진다 (Shift+클릭: 콘티 JSON)',async e=>{
    if(typeof storyCard!=='function')return showToast('카드 기능 없음');const ori=magOri(sc,d.plan.orientation),t=d.plan.title||'geollim',fn=safeName(`geollim_${t}_${sc.slot}`);
    const card=storyCard(sc,ori,t);
    if(e&&e.shiftKey){dlBlob(new Blob([JSON.stringify(card,null,2)],{type:'application/json'}),fn+'_storyboard.json');return;}
    dlBlob(await naiCardPng(card),fn+'_naicard.png');showToast('🃏 카드 저장 — NovelAI 웹에 끌어다 놓아라');});
  tb('📋 프롬프트','이 그림 프롬프트 복사',()=>{const eng=pg.engOf[d.pick[sc.slot]]||'nai';const nai=/^nai|civanima/.test(eng);const t=(d.plan.character_sheet&&!nai?d.plan.character_sheet+'\n':'')+(nai?sc.prompt_tags+(sc.negative?'\n\nNegative: '+sc.negative:''):sc.prompt_natural);navigator.clipboard.writeText(t||'').then(()=>showToast('📋 프롬프트 복사됨'));});
  pic.appendChild(tools);
  const th=document.createElement('div');th.className='gs-thumbs';th.hidden=true;pic.appendChild(th);
  // 화보 지면: 글은 그림 위 아래쪽에 앉힌다 (킥커·제목·논평). 인용과 댓글은 그림 밑 띠로.
  const head=sc.headline||sec.headline||sc.scene_ko||sc.slot;
  const fr=document.createElement('div');fr.className='frame';
  const ov=document.createElement('div');ov.className='gs-ov';
  ov.innerHTML=`<div class="kick">${gsEsc(sc.kicker||sec.kicker||(GS.mode==='issue'?sc.slot.toUpperCase():'PICTORIAL'))}</div><h3>${gsInline(head)}</h3><div class="body">${gsParas(sc.body||sec.body||sec.comment||'')}</div>`;
  const pno=document.createElement('span');pno.className='gs-pno';pno.textContent=String(i+2).padStart(3,'0');
  fr.append(ov,pno);pic.insertBefore(fr,tools);
  if(sc.layout){ov.hidden=true;el2.classList.add('comic');}
  const tx=document.createElement('div');tx.className='gs-under';
  tx.innerHTML=`${sc.layout?`<div class="gs-ctitle"><b>${gsEsc(sc.kicker||'MANGA')}</b> ${gsInline(head)}</div><div class="gs-cbody">${gsParas(sc.body||'')}</div>`:''}${(sc.quote||sec.quote)?`<q>${gsInline(sc.quote||sec.quote)}</q>`:''}${(sc.comments||[]).length?`<div class="cm">${sc.comments.map(c=>`<div><b>${gsEsc(c.nick||'ㅇㅇ')}</b><i>(${gsEsc(c.ip||'')})</i> ${gsInline(c.text)}<em>▲${c.up|0}</em></div>`).join('')}</div>`:''}`;
  el2.append(pic);if(tx.innerHTML)el2.append(tx);{const w=wcNote(()=>[sc]);if(w)el2.append(w);}out.appendChild(el2);
  const pg={el:el2,pic,th,engOf:{},show(u){const im=pic.querySelector('img.main')||(()=>{pic.querySelector('.wait')?.remove();pic.querySelector('.err')?.remove();const m=document.createElement('img');m.className='main';m.onclick=()=>showModal(m.src,safeName(`geollim_${sc.slot}`));fr.insertBefore(m,ov);fr.classList.add('has');return m;})();im.onload=()=>{if(typeof gmApplyZone==='function')gmApplyZone(ov,im);};im.src=u;if(typeof onePageMag==='function')onePageMag(pg,im,u,d,sc,i,ov);{const m=pic.querySelector('.gs-made')||pic.appendChild(Object.assign(document.createElement('small'),{className:'gs-made'}));m.textContent=`✍️ ${String(d.model).replace(/\s*\$[\d.].*$/,'')} · 🖼️ ${pg.engOf[u]==='upload'?'직접 올림':engLabel(pg.engOf[u]||'')}`;};pic.querySelector('.bg').style.backgroundImage=`url("${u}")`;
    th.querySelectorAll('.t').forEach(t=>t.classList.toggle('on',t._u===u));}};
  return pg;
}
async function gsShoot(d,sc,eng,pg,signal,adopt){
  const lbl=engLabel(eng);
  if(adopt){pg.pic.querySelector('.tools').style.opacity='.5';showToast('🔄 '+lbl+' 다시 찍는 중');}
  try{
    const url=eng==='webpaint'?await gsWebPaint({...sc,orientation:magOri(sc,d.plan.orientation)},pg,signal):await gsGenOrWeb(pg,eng,sc,magOri(sc,d.plan.orientation),signal||new AbortController().signal);
    if(!(GS.ds||[GS.d]).includes(d))return;
    (d.cands[sc.slot]=d.cands[sc.slot]||[]).push(url);pg.engOf[url]=eng;
    if(typeof LIGHT!=='undefined')LIGHT.push({src:url,fname:safeName(`geollim_${sc.slot}_${eng}`)});
    const t=document.createElement('img');t.className='t';t.src=url;t._u=url;t.title=lbl;t.onclick=()=>{d.pick[sc.slot]=url;pg.show(url);};
    pg.th.appendChild(t);pg.th.hidden=d.cands[sc.slot].length<2;
    if(adopt||!d.pick[sc.slot]){d.pick[sc.slot]=url;pg.show(url);}else pg.show(d.pick[sc.slot]);
  }catch(e){
    if(signal?.aborted)return;
    if(!d.pick[sc.slot]){const w=pg.pic.querySelector('.wait');const er=document.createElement('div');er.className='err';er.textContent='❌ '+lbl+': '+e.message;if(w)w.replaceWith(er);else if(!pg.pic.querySelector('.err'))pg.pic.insertBefore(er,pg.pic.querySelector('.tools'));}
    else showToast('❌ '+lbl+': '+e.message);
  }finally{if(adopt)pg.pic.querySelector('.tools').style.opacity='';}
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(gsInit,50)):setTimeout(gsInit,50);

// RunPod 볼륨 화가 세부 (비우면 모델 기본값)
function gsRpCfgInit(){
  const ids=['gsRpSteps','gsRpCfg','gsRpDet'],keys=['steps','cfg','detailer'];
  let c={};try{c=JSON.parse(localStorage.getItem('gm_rp_cfg')||'{}')||{};}catch(e){}
  ids.forEach((id,i)=>{const el=gs$(id);if(!el)return;el.value=c[keys[i]]??'';el.oninput=()=>{c[keys[i]]=el.value;localStorage.setItem('gm_rp_cfg',JSON.stringify(c));};});
}

// 📥 카드 불러오기 — 콘티 JSON · 🃏 카드 PNG · NovelAI가 만든 PNG → 편집장 건너뛰고 그 레시피 그대로 지면
async function gsCardImport(file){
  try{
    let obj;
    if(/\.png$/i.test(file.name)||file.type==='image/png'){const t=pngReadText(await file.arrayBuffer());
      if(t.rk_storyboard_card)obj=JSON.parse(t.rk_storyboard_card);else if(t.Comment)obj=JSON.parse(t.Comment);else throw new Error('이 PNG엔 NAI 메타데이터가 없다 (스크린샷·재저장본은 지워진다)');}
    else{const s=await file.text();obj=JSON.parse((s.match(/```(?:json)?\s*([\s\S]*?)```/)||[0,s])[1].replace(/,\s*([}\]])/g,'$1'));}
    const plan=cardToScene(obj);
    if(plan.scenes[0].characters.length&&!naiCfg().chars){const c=naiCfg();c.chars=true;naiCfgSave(c);const cb=document.getElementById('naiChars');if(cb)cb.checked=true;}
    plan.scenes.forEach((sc,i)=>{sc.slot='page_'+(i+1);if(sc.wh&&!sc.orientation)sc.orientation=plan.orientation;});
    showToast('📥 카드 레시피로 바로 찍는다 — 화가 칩에서 NovelAI를 켜 둬라');
    gsRun(plan);
  }catch(e){showToast('⚠️ 카드 불러오기 실패: '+e.message);}
}
// 🎞️ 만화 콘티 컨트롤 — 엔진실 NAI 설정과 같은 값을 쓴다
function gsComicInit(){
  const box=gs$('gsComic');if(!box||typeof naiCfg!=='function')return;
  const pick=(id,v)=>{const e=document.getElementById(id);if(e&&e.value!==v){e.value=v;e.dispatchEvent(new Event('change'));}};
  const lay=gs$('gsComicLayout'),src=document.getElementById('naiLayout');if(lay&&src){lay.replaceChildren(...[...src.options].map(o=>new Option(o.textContent,o.value)));}
  const paint=()=>{const c=naiCfg();box.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.comic===(c.comic==='off'?'color':c.comic)));
    gs$('gsComicOpts').hidden=!gsComic();if(lay)lay.value=c.layout;gs$('gsComicBubble').value=c.bubble;gs$('gsComicOrder').value=c.order;};
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>{pick('naiComic',b.dataset.comic);paint();});
  if(lay)lay.onchange=()=>pick('naiLayout',lay.value);
  gs$('gsComicBubble').onchange=e=>pick('naiBubble',e.target.value);gs$('gsComicOrder').onchange=e=>pick('naiOrder',e.target.value);
  const f=gs$('gsCardFile');gs$('gsCardBtn').onclick=()=>f.click();f.onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)gsCardImport(file);};
  paint();
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(gsComicInit,120)):setTimeout(gsComicInit,120);
