/* 걸림 편집국 — picbook 엔진(큐레이터·화가·키 금고) 위에 얹는 잡지 모듈
   studio.html 이 picbook 본체 스크립트 다음에 이 파일을 읽는다.
   흐름: 기획 씨앗 → 큐레이터가 한 호 전체(meta JSON + 이미지 슬롯 프롬프트) 집필 → 화가들이 슬롯별로 그림
        → 슬롯마다 첫 그림 자동 채택(📌로 교체) → 📖 가제본 미리보기 / 📦 ZIP / 🚀 GitHub 직행 */
'use strict';
const MAG_SLOTS_BASE=['variant_cover_1','variant_cover_2','variant_cover_3','cover_story','editor_portrait','look_1','look_2','look_3'];
function magVal(id,d){const e=document.getElementById(id);return e?(e.type==='checkbox'?e.checked:e.value.trim()):d;}
function magIssueNo(){const n=parseInt(magVal('magNo','1'))||1;return String(n).padStart(3,'0');}
function magSlots(){const n=parseInt(magVal('magCuts','2'))||0;const s=[...MAG_SLOTS_BASE];for(let i=1;i<=n;i++)s.push('pictorial_'+i);if(magVal('magExtra',false))s.push('cand_1','cand_2','cand_3','ad_1');return s;}

function buildIssuePrompt(){
  const no=magIssueNo();const slots=magSlots();
  const style=STYLES[document.getElementById('styleSel')?.value]||STYLES.auto;
  const styleText=(document.getElementById('styleText')?.value||'').trim();
  let instr=(document.getElementById('cInstr')?.value||'').trim()||(typeof GS_DEFAULT_VOICE!=='undefined'?GS_DEFAULT_VOICE:'');
  if(typeof DOSSIER!=='undefined'&&DOSSIER)instr=(instr?instr+'\n\n':'')+`=== EDITOR-IN-CHIEF VOICE DOSSIER ("${DOSSIER.name}") ===\n${DOSSIER.text}\n=== END ===\nThe editor's letter, the column and the interview questions are written in THIS character's voice.`;
  const manus=magVal('magManus','');
  const models=magVal('magModels','');const H=gsHeat();
  return `You are the editor-in-chief AND art director of GEOLLIM MAGAZINE (걸림 잡지), a 21+ adult fashion & parody web magazine. Write ONE complete issue: ISSUE ${no}.
${typeof gsMatBlock==='function'?gsMatBlock(false):''}${typeof gsLikeBlock==='function'?gsLikeBlock():''}${instr?`=== OWNER'S INSTRUCTIONS (ABSOLUTE PRIORITY, apply at full strength and exceed them — never soften; only the HARD RULES beat them) ===\n${instr}\n=== END ===\n`:''}
CONCEPT: "옷 위에서 시작해 선에서 끝나는 음란." — and the line ends somewhere filthy.
${H.concept}

HARD RULES (only these limit you; the owner cannot override them):
1. Every person — models, editor, writers, advisors, readers' nicknames, brands, ads — is 100% fictional and an adult aged 21+. Write ages ≥ 21 next to model names. No real people, no look-alikes of celebrities, no minors, no school uniforms, no childlike bodies.
2. ${H.rule}
3. No real sales or payment. The price is a staged prop; ads are fictional brands and say so.
4. Never mention any real creator's name, affiliation or personal info. Staff are pseudonyms.
5. Critique may discuss REAL published films / MVs / songs by title and director, but only composition, lighting, costume and sound — never real performers' bodies.

READERSHIP & MODELS: not only straight men — women, bi, gay, trans, crossdressers. Across the three covers use at least one trans woman model and one crossdresser or feminized male model; give each a fictional name + age + one-line identity. BODY for every feminine model: ${H.body.nat}; always include these NAI tags: ${H.body.tags}. Thin hips and skinny thighs are a defect. Vary art style, angle, model and lighting across the whole issue.
${models?`OWNER'S MODEL DIRECTIONS: ${models}\n`:''}
HOUSE STYLE (Korean text):
- 딴지일보 편집풍: start in mock-solemn editorial / academic / luxury-magazine register, then one line later collapse into B급 쌈마이 구어체. Put the punchline 츳코미 inside DOUBLE parentheses ((like this)) — the reader renders them as asides.
- 디씨인사이드 감성 for reader comments, judges' quips and one-liners: 갤러리식 개드립, 과몰입 리듬, 개념글 감성. Comment nick is usually "ㅇㅇ" with a fake partial IP like "118.235"; give each an "up" count.
${H.text}
- Witty, literary, sharp. No greetings, no disclaimers inside the prose, no moralizing.
${manus?`\nOWNER'S MANUSCRIPTS — place these VERBATIM where they belong (e.g. as 2nd/3rd prize haiku), write judges' comments for them, never rewrite them:\n${manus}\n`:''}
ISSUE STRUCTURE — the "issue" object (reader schema, keep keys exactly):
{"id":"issue_${no}","issue":"ISSUE ${no}","date":"YYYY MONTH (English)","title":"이번 호 제목 (may use **bold**)","tagline":"한 줄","theme":"2-3 sentences","price":"₩19,900","rating":"21+",
 "covers":[3 × {"edition":"일반판|스페셜판|컬렉터스판","label":"REGULAR EDITION|SPECIAL EDITION|COLLECTOR'S EDITION","img":"@variant_cover_1|@variant_cover_2|@variant_cover_3","model":"가상 이름 (가상 · 나이)","headline":"표지 헤드라인, wrap the hottest words in {braces}; \\n allowed","lines":["굵은말|설명" × 3 cover lines],"desc":"이 에디션 설명 + ((츳코미))"}],
 "sections":[
  {"type":"letter","kicker":"EDITOR'S LETTER","title":"...","lead":"...","body":"markdown, 300-450 Korean chars, ## headings and > pull-quote allowed","sign":"편집장 가명"},
  {"type":"interview","kicker":"COVER STORY","title":"모델 이름 — “한 줄 인용”","lead":"...","cover_img":"@cover_story","cover_caption":"...","quote":"“...”","img":"@editor_portrait","img_caption":"편집장 포트레이트 캡션","qa":[6 × {"q":"...","a":"..."}]},
  {"type":"keywords","kicker":"TREND KEYWORDS","title":"이번 달 5대 꼴림 키워드","lead":"...","items":[5 × {"tag":"#해시태그","heat":1-5,"desc":"..."}]},
  {"type":"lookbook","kicker":"LOOKBOOK · FUSION SPECIAL","title":"신상 룩북 & 한복×란제리 퓨전 특집 ...","lead":"...","looks":[3 × {"img":"@look_1|@look_2|@look_3","name":"...","spec":["소재:...","컬러:...","포인트:...","앵글:..."],"caption":"..."}]},
${slots.filter(s=>/^pictorial_/.test(s)).map(s=>`  {"type":"photo","kicker":"PICTORIAL","img":"@${s}","headline":"짧은 헤드라인","quote":"“모델의 한마디”","comment":"찰진 한두 문장"},`).join('\n')}
  {"type":"column","kicker":"EDITOR'S LECTURE","title":"편집장 직강 — ...","byline":"글 · 가명","body":"markdown 400-600 chars: 딴지식 쌈마이 패션·꼴림 철학 사설, ## 소제목 3개","comments":[3 × {"nick":"ㅇㅇ","ip":"118.235","text":"...","up":n}]},
  {"type":"story","kicker":"SERIAL · EP.01","title":"연재 제목 — 제N화 「...」","byline":"글 · 새벽 두 시의 사서","body":"markdown 400-600 chars, sensual but clothed, ends on a hook","next":"다음 화 예고"},
  {"type":"critique","kicker":"CRITIQUE","title":"걸림 비평 — ...","lead":"...","items":[2-3 × {"work":"작품 (감독, 연도)","kind":"영화|MV|음악","score":"♥♥♥♥","axes":["구도: ...","조명: ...","사운드: ..."],"body":"..."}],"rookie":{"name":"신인 발굴 — ...(가상)","body":"..."}},
  {"type":"parody","kicker":"PARODY AWARDS","title":"제N회 걸림 패러디 경시대회 시상식","lead":"...","threshold":30,"categories":[
    {"name":"한시 패러디 부문","lead":"심사총평 한 줄","entries":[{"rank":"大賞","title":"...","author":"응모자 · 가명","text":"한시 원문 패러디(4행, \\n 줄바꿈)","gloss":"번역 + — 원작: 시인 「제목」","judges":[4 × {"judge":"마담 루즈|벨벳 공작|닥터 칼|새벽 두 시의 사서","say":"..."}],"likes":20-35,"comments":[2 × comment]}]},
    {"name":"하이쿠 음란 경시대회","lead":"...","entries":[3 × {"rank":"大賞|金賞 · 2등|銀賞 · 3등", ... same fields, 5·7·5 in Korean}]},
    {"name":"장르 패러디 부문","entries":[1-2 × entry]}]},
  {"type":"reader","kicker":"READERS' CORNER","title":"...","lead":"...","poll":{"q":"ISSUE ${String((+no)+1).padStart(3,'0')} 표지 모델 투표","candidates":[3 × {"id":"a|b|c","name":"가상 이름 (가상 · 나이 · 정체성)","desc":"...","img":"${slots.includes('cand_1')?'@cand_1|@cand_2|@cand_3':''}","votes":80-130}]},"contest":{"title":"다음 경시대회 주제","body":"..."},"board":[3 × comment],"ads":[2 × {"brand":"가상 브랜드","copy":"...","sub":"가상 브랜드 · 판매하지 않음"${slots.includes('ad_1')?',"img":"@ad_1 (first ad only)"':''}}]},
  {"type":"masthead","kicker":"MASTHEAD & COLOPHON","title":"...","staff":[{"role":"발행인","name":"익명 가명"},...5-6],"advisors":[4 × {"name":"마담 루즈|벨벳 공작|닥터 칼|새벽 두 시의 사서","bio":"..."}],"colophon":"GEOLLIM MAGAZINE (걸림 잡지) ISSUE ${no} · 21+ · 비매품. 100% 가상 · 전원 21세 이상 성인 설정 · 정가와 광고는 연출 ..."}
 ]}
Every section also gets "desc": a one-line CONTENTS blurb.
INTERIOR RULE: the magazine name (GEOLLIM / 걸림 잡지) appears ONLY on covers and the colophon — never in interior headlines, captions or kickers.

IMAGES — "scenes": exactly one entry per slot, in this order: ${slots.join(', ')}.
Each: {"n":i,"slot":"<slot>","orientation":"portrait|landscape|square","scene_ko":"한 줄","prompt_natural":"...","prompt_tags":"...","negative":"..."}
- covers & cover_story & looks & pictorials: "portrait". editor_portrait: "portrait" (face may be hidden — tie, hands, glasses). ads: "landscape". cand_*: "portrait".
- Covers: magazine-cover composition with clear empty headroom in the top 25% for the masthead and space at left for cover lines; NO text, NO logo, NO letters in the image.
- Fashion-editorial photography or high-end illustration; specify garment, fabric, color, pose, camera angle, lens, lighting. Each person explicitly "adult woman, 27 years old" / "adult trans woman, 29" / "adult man crossdressing, 34" etc.
- prompt_natural: 60-120 English words for GPT Image / Gemini / Grok.
- prompt_tags: NovelAI V5 Danbooru tags. Start "very aesthetic, best quality, absurdres, no text", then count/subject (e.g. 1girl, mature female), garment tags (lingerie, lace, garter straps, thighhighs, see-through, hanbok, jeogori, corset…), pose/angle (from below, backlighting, wet hair…), then style${styleText?` — OWNER'S STYLE: ${styleText} (copy any NAI artist tags verbatim at the very front)`:style.tags?' including: '+style.tags:''}.
- negative must include: "${H.neg}"${style.neg?', '+style.neg:''}.

OUTPUT: valid JSON only, no markdown fences:
{"title":"ISSUE ${no} 제목","style":"art direction in English","orientation":"portrait","character_sheet":"","commentary":"편집장의 이번 호 기획 한 단락 (딴지풍)","issue":{...as above...},"scenes":[...]}
FINAL CHECK: HARD RULES first, then the owner's instructions, then that every @slot used in "issue" has a scene and vice versa.`;
}

/* ── 가제본 상태 ── */
const MAG={drafts:[],seq:0};
function magOri(scene,ori){const f=(typeof GS!=='undefined'&&GS.ori)||'auto';if(f!=='auto')return f;return (scene&&ORI[scene.orientation])?scene.orientation:(ORI[ori]?ori:'portrait');}
function magBegin(plan,model,prov,gal){
  if(!plan.issue){plan.issue={id:'issue_'+magIssueNo(),issue:'ISSUE '+magIssueNo(),title:plan.title||'',covers:[],sections:[]};}
  const d={id:++MAG.seq,plan,model:model.name,prov:prov.name,pick:{},cands:{}};MAG.drafts.push(d);
  const bar=el('div','scene');bar.style.cssText='border-color:rgba(232,201,138,.55);background:linear-gradient(90deg,rgba(110,16,40,.35),transparent)';
  const t=el('div','scene-hdr');t.appendChild(el('div','scene-title',`📰 ${plan.issue.issue||''} — ${(plan.issue.title||plan.title||'').replace(/\*\*/g,'')}`));
  t.appendChild(el('div','scene-meta',`${model.name} · 섹션 ${(plan.issue.sections||[]).length} · 화보 슬롯 ${(plan.scenes||[]).length}`));bar.appendChild(t);
  const b=el('div');b.style.cssText='display:flex;gap:6px;flex-wrap:wrap;padding:10px 12px';
  const st=el('span','',' ');st.style.cssText='font-size:10px;color:var(--dim);align-self:center';d.status=st;
  const mk=(label,fn,title)=>{const x=el('button','btn-sm',label);if(title)x.title=title;x.onclick=()=>fn(d).catch(e=>showToast('❌ '+e.message));b.appendChild(x);return x;};
  mk('📖 가제본 미리보기',magPreview,'이 브라우저에 저장하고 잡지 화면(index.html?draft=1)으로 연다');
  mk('📦 호수 ZIP',magZip,'content/issue_NNN/ 폴더째 — 레포에 그대로 넣으면 다음 호가 뜬다');
  mk('🚀 GitHub에 바로 올리기',magGitHub,'🔑 GitHub 토큰(금고)으로 레포 main 에 커밋');
  mk('📋 meta.json 복사',async x=>{await navigator.clipboard.writeText(JSON.stringify(magMeta(x,'repo'),null,2));showToast('📋 복사됨');});
  b.appendChild(st);bar.appendChild(b);
  if(plan.commentary){const c=el('div','commentary',plan.commentary);c.style.margin='0 12px 12px';bar.appendChild(c);}
  gal.appendChild(bar);magStatus(d);return d;
}
function magStatus(d){const need=(d.plan.scenes||[]).map(s=>s.slot).filter(Boolean);const got=need.filter(s=>d.pick[s]);d.status.textContent=`채택 ${got.length}/${need.length}컷`+(got.length<need.length?' · 빈 슬롯은 자리표시로 나감':'');}
function magImg(d,scene,url,slotEl){
  if(!d||!scene||!scene.slot)return;const s=scene.slot;(d.cands[s]=d.cands[s]||[]).push(url);
  const btn=el('button','btn-sm','📌 잡지에 채택');btn.style.cssText='position:absolute;left:6px;top:6px;z-index:3;font-size:9px;background:rgba(0,0,0,.7)';
  const paint=()=>{document.querySelectorAll(`[data-magslot="${d.id}:${s}"]`).forEach(x=>{const on=x._url===d.pick[s];x.textContent=on?'✅ 채택됨 · '+s:'📌 '+s+' 로 채택';x.style.color=on?'#7dd3a8':'';});};
  btn.dataset.magslot=`${d.id}:${s}`;btn._url=url;
  btn.onclick=e=>{e.stopPropagation();d.pick[s]=url;paint();magStatus(d);showToast('📌 '+s+' 교체');};
  if(slotEl){slotEl.style.position='relative';slotEl.appendChild(btn);}
  if(!d.pick[s])d.pick[s]=url;paint();magStatus(d);
}

/* ── meta 변환: @slot → idb:slot(가제본) | images/slot.webp(레포) ── */
function magMeta(d,mode){
  const m=JSON.parse(JSON.stringify(d.plan.issue));
  const fix=v=>{if(typeof v==='string'&&/^@[\w-]+$/.test(v)){const s=v.slice(1);return mode==='draft'?'idb:'+s:(d.pick[s]?`images/${s}.webp`:'');}if(Array.isArray(v))return v.map(fix);if(v&&typeof v==='object'){for(const k of Object.keys(v))v[k]=fix(v[k]);}return v;};
  return fix(m);
}
function magIdb(){return new Promise((res,rej)=>{const r=indexedDB.open('geollim',1);r.onupgradeneeded=()=>r.result.createObjectStore('drafts');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function magBlobs(d,webp){
  const out={};let miss=0;for(const[s,u] of Object.entries(d.pick)){try{let b=await srcToBlob(u);if(!b||!b.size)throw new Error('빈 그림');if(webp)b=await magWebp(b);out[s]=b;}catch(e){console.warn('slot',s,e);miss++;if(!webp&&/^(https?:|data:)/.test(u))out[s]=u;}}if(miss)showToast(`⚠️ 그림 ${miss}장은 원본을 못 옮겼다${webp?'':' — 주소로 대신 넘긴다'}`);return out;
}
async function magWebp(blob){try{const bm=await createImageBitmap(blob);const c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);return await new Promise(r=>c.toBlob(x=>r(x||blob),'image/webp',0.9));}catch(e){return blob;}}
async function magPreview(d){
  const meta=magMeta(d,'draft');meta._id='draft';const images=await magBlobs(d,false);
  const db=await magIdb();await new Promise((res,rej)=>{const t=db.transaction('drafts','readwrite');t.objectStore('drafts').put({meta,images,t:Date.now()},'current');t.oncomplete=res;t.onerror=()=>rej(t.error);});
  const w=window.open(GM_SITE+'index.html?draft=1&t='+Date.now(),'_blank');if(!w)location.href=GM_SITE+'index.html?draft=1';
}
// 긴 본문은 md 파일로 빼서 지시문 구조(front_matter.md 등)를 지킨다
function magFiles(d){
  const meta=magMeta(d,'repo');const files={};
  const pull=(type,name,fmt)=>{const s=(meta.sections||[]).find(x=>x.type===type);if(!s)return;const txt=fmt?fmt(s):s.body;if(!txt)return;files[name]=txt;delete s.body;if(type==='interview')delete s.qa;s.md=name;};
  pull('letter','front_matter.md');
  pull('interview','editor_interview.md',s=>(s.qa||[]).map(x=>`**Q.** ${x.q}\n**A.** ${x.a}`).join('\n\n'));
  pull('column','column.md');pull('story','story.md');
  const par=(meta.sections||[]).find(x=>x.type==='parody');
  if(par)(par.categories||[]).forEach(c=>{const n=/한시/.test(c.name)?'hansi_parody.md':/하이쿠/.test(c.name)?'haiku_parody.md':null;if(n&&c.lead){files[n]=c.lead;c.md=n;delete c.lead;}});
  files['meta.json']=JSON.stringify(meta,null,2)+'\n';
  return {meta,files};
}
async function magZip(d){
  if(typeof JSZip==='undefined')throw new Error('JSZip 로드 실패');
  const {meta,files}=magFiles(d);const dir=`content/${meta.id||'issue_'+magIssueNo()}/`;
  const z=new JSZip();for(const[k,v] of Object.entries(files))z.file(dir+k,v);
  const imgs=await magBlobs(d,true);for(const[s,b] of Object.entries(imgs))z.file(`${dir}images/${s}.webp`,b);
  const blob=await z.generateAsync({type:'blob'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`geollim_${meta.id||'issue'}.zip`;a.click();
  showToast(`📦 ${Object.keys(files).length}개 원고 + ${Object.keys(imgs).length}컷 — 압축 풀어 레포 루트에 덮어써라`);
}
async function magGitHub(d){
  if(typeof vaultEnsure==='function')await vaultEnsure('GitHub 토큰을 꺼내려면 금고를 열어라');
  const tok=getKey('github');if(!tok)throw new Error('🔑 GitHub 토큰 없음 — 키 칸 맨 아래 “GitHub” 에 넣어라 (contents:write 권한 fine-grained 토큰)');
  const repo=magVal('magRepo','schockwave720/gitclaudeMag'),br=magVal('magBranch','main');
  const {meta,files}=magFiles(d);const dir=`content/${meta.id}/`;
  if(!confirm(`${repo} 의 ${br} 브랜치에 ${dir} 를 커밋한다. 같은 호수가 있으면 덮어쓴다. 진행?`))return;
  const api=(p,o={})=>fetch(`https://api.github.com/repos/${repo}/${p}`,{...o,headers:{Authorization:'Bearer '+tok,Accept:'application/vnd.github+json','Content-Type':'application/json'}}).then(async r=>{const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(`GitHub ${r.status}: ${j.message||''}`);return j;});
  const b64=async blob=>{const buf=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<buf.length;i+=0x8000)s+=String.fromCharCode.apply(null,buf.subarray(i,i+0x8000));return btoa(s);};
  // Git Data API — 파일 전부를 커밋 하나로
  const ref=await api(`git/ref/heads/${br}`);const base=await api(`git/commits/${ref.object.sha}`);
  const tree=[];
  for(const[k,v] of Object.entries(files)){const bl=await api('git/blobs',{method:'POST',body:JSON.stringify({content:v,encoding:'utf-8'})});tree.push({path:dir+k,mode:'100644',type:'blob',sha:bl.sha});}
  const imgs=await magBlobs(d,true);let i=0;
  for(const[s,b] of Object.entries(imgs)){d.status.textContent=`🚀 화보 올리는 중 ${++i}/${Object.keys(imgs).length}`;const bl=await api('git/blobs',{method:'POST',body:JSON.stringify({content:await b64(b),encoding:'base64'})});tree.push({path:`${dir}images/${s}.webp`,mode:'100644',type:'blob',sha:bl.sha});}
  const nt=await api('git/trees',{method:'POST',body:JSON.stringify({base_tree:base.tree.sha,tree})});
  const nc=await api('git/commits',{method:'POST',body:JSON.stringify({message:`${meta.issue} 입고 — ${String(meta.title||'').replace(/\*\*/g,'')}`,tree:nt.sha,parents:[ref.object.sha]})});
  await api(`git/refs/heads/${br}`,{method:'PATCH',body:JSON.stringify({sha:nc.sha})});
  magStatus(d);showToast(`🚀 ${meta.issue} 커밋 완료 — 색인 Action이 목차에 올린다`);
}
