/* 걸림 편집국 — 🌐 웹 구독 모드 (API 0원)
   형이 구독 중인 ChatGPT·Gemini·Claude·Meta AI·Grok 웹 화면을 그대로 쓴다.
   편집장: 지시문을 복사 → 웹에 붙여넣기 → 답(JSON)을 복사해 여기 붙여넣기.
   화가: 그림 프롬프트 복사 → 웹에서 그리기 → 그림을 지면에 붙여넣기·끌어다 놓기.
   웹 화면을 자동으로 조작하지는 않는다 (각 회사 약관 위반이고, 화면이 바뀌면 바로 깨진다). */
const GM_WEB_SITES={
  text:[['ChatGPT','https://chatgpt.com/'],['Gemini','https://gemini.google.com/app'],['Claude','https://claude.ai/new'],['Meta AI','https://www.meta.ai/'],['Grok','https://grok.com/']],
  image:[['ChatGPT','https://chatgpt.com/'],['Gemini','https://gemini.google.com/app'],['Grok Imagine','https://grok.com/imagine'],['Meta AI','https://www.meta.ai/']]
};
const GM_WEB_CUR={pid:'web',prov:{name:'🌐 웹 구독',vision:true},model:{name:'웹 텍스트 AI (구독 · API 0원)',vision:true}};
function gmCopy(t){return navigator.clipboard.writeText(t).then(()=>true).catch(()=>{prompt('복사가 막혔다 — 직접 복사해라:',t.slice(0,20000));return false;});}
function gmSiteBtns(kind){return GM_WEB_SITES[kind].map(([n,u])=>`<a class="gs-webbtn" href="${u}" target="_blank" rel="noopener">${n} ↗</a>`).join('');}
// 💸 API 잔액·한도·결제 오류인가 (이럴 땐 구독 웹으로 넘긴다)
function gmCreditErr(e){const m=String(e&&e.message||e||'');return /\b(402|429)\b|insufficient|quota|credit|billing|balance|exceeded|rate.?limit|잔액|한도|결제|충전|payment/i.test(m);}
function gmWebTray(){const host=document.getElementById(pbMode()==='mag'?'gsOut':'gallery')||document.body;let t=host.querySelector(':scope > .gs-webtray');
  if(!t){t=document.createElement('div');t.className='gs-webtray';host.prepend(t);}return t;}
function gmEsc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

// 🌐 편집장: 지시문 복사 → 답 붙여넣기
function gsWebCurator(seed,box,signal){
  const imgs=(typeof GS!=='undefined'&&GS.mat&&GS.mat.imgs.length)?GS.mat.imgs.length:0;
  const MAG=pbMode()==='mag';const full=`${MAG?buildMagPrompt():wcBlock()+buildCuratorPrompt()}\n\n=== SEED (owner's topic) ===\n${seed}\n\nReply with the JSON object ONLY — no explanation, no markdown fences.`,sent=wcTake();
  const w=document.createElement('div');w.className='gs-web';
  w.innerHTML=`<div class="gs-webhd">🌐 웹 ${MAG?'텍스트 AI':'큐레이터'} — API 대신 형 구독으로</div>
    <ol><li><button class="gs-btn" data-a="copy">📋 지시문 복사</button> <small>${full.length.toLocaleString()}자</small></li>
    <li>텍스트 AI 웹 열기: ${gmSiteBtns('text')} — 새 대화에 붙여넣고 보내라${imgs?` <b>(올린 그림 ${imgs}장도 같이 첨부)</b>`:''}</li>
    <li>답(JSON)을 통째로 복사해서 아래에 붙여넣고 <b>${MAG?'지면 짜기':'그리기 시작'}</b></li></ol>
    <textarea class="gs-note" placeholder='{"title": ... 로 시작하는 답을 여기에'></textarea>
    <div class="gs-row"><button class="gs-btn gs-go2" data-a="go">${MAG?'✒️ 지면 짜기':'🖼️ 그리기 시작'}</button><span class="gs-weberr"></span></div>`;
  box.appendChild(w);
  return new Promise((res,rej)=>{
    w.querySelector('[data-a=copy]').onclick=async()=>{if(await gmCopy(full))showToast('📋 지시문 복사 — 웹 텍스트 AI에게 붙여넣어라');};
    w.querySelector('[data-a=go]').onclick=()=>{const raw=w.querySelector('textarea').value.trim();if(!raw)return;
      try{const p=parseCuratorJSON(raw);if(!p||!Array.isArray(p.scenes)||!p.scenes.length)throw new Error('scenes가 없다');w.remove();res(wcTag(p,sent));}
      catch(e){w.querySelector('.gs-weberr').textContent='❌ JSON을 못 읽었다: '+e.message+' — 답 전체를 다시 복사해라';}};
    signal?.addEventListener('abort',()=>{w.remove();rej(new Error('멈춤'));});
    gmCopy(full).then(ok=>ok&&showToast('📋 지시문을 클립보드에 넣었다 — 웹 텍스트 AI 열고 붙여넣어라'));
  });
}

// 🌐 화가: 그림 프롬프트 복사 → 웹에서 그려서 → 지면에 붙여넣기
function gsWebPaint(sc,pg,signal){
  const nat=(sc.prompt_natural||sc.prompt_tags||'')+' Absolutely no text, letters or watermark in the image.'+
    (sc.orientation==='landscape'?' Wide landscape 3:2.':sc.orientation==='square'?' Square 1:1.':' Tall portrait 2:3.');
  const w=document.createElement('div');w.className='gs-webpaint';
  w.innerHTML=`<div class="gs-webhd">🌐 웹 화가 — 구독으로 그리기${pg?'':' · '+gmEsc((sc.scene_ko||sc.slot||'').slice(0,40))}${sc._why?' <small>('+gmEsc(sc._why)+')</small>':''}</div>
    <div class="gs-row"><button class="gs-btn" data-a="copy">📋 그림 프롬프트 복사</button>${gmSiteBtns('image')}</div>
    <div class="gs-webdrop" tabindex="0">그린 그림을 여기에 <b>붙여넣기(Ctrl+V)</b> · 끌어다 놓기 · <label><u>파일 고르기</u><input type="file" accept="image/*" hidden></label></div>`;
  if(pg){const wait=pg.pic.querySelector('.wait');if(wait)wait.replaceWith(w);else pg.pic.appendChild(w);}else gmWebTray().appendChild(w);
  return new Promise((res,rej)=>{
    const take=f=>{if(!f||!f.type.startsWith('image/'))return showToast('그림 파일만');const r=new FileReader();r.onload=()=>{w.remove();res(r.result);};r.readAsDataURL(f);};
    w.querySelector('[data-a=copy]').onclick=async e=>{e.stopPropagation();if(await gmCopy(nat))showToast('📋 그림 프롬프트 복사 — 웹 화가에게 붙여넣어라');};
    const dz=w.querySelector('.gs-webdrop');
    dz.addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])][0];if(f){e.preventDefault();take(f);}});
    dz.addEventListener('dragover',e=>{e.preventDefault();dz.classList.add('over');});dz.addEventListener('dragleave',()=>dz.classList.remove('over'));
    dz.addEventListener('drop',e=>{e.preventDefault();dz.classList.remove('over');take(e.dataTransfer?.files?.[0]);});
    w.querySelector('input[type=file]').onchange=e=>take(e.target.files[0]);
    dz.addEventListener('click',()=>dz.focus());
    signal?.addEventListener('abort',()=>{w.remove();rej(new Error('멈춤'));});
  });
}
