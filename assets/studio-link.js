/* 걸림 편집국 — 🔗 Civitai 링크로 화가 들이기
   체크포인트 링크 → 그 모델로 바로 그린다.
   LoRA 링크 → 그 LoRA가 맞는 바탕 모델(Pony·Illustrious·SDXL·Flux·Z-Image) 위에 얹어 그린다. 트리거 단어는 자동으로 프롬프트 앞에.
   전부 Civitai 클라우드에서 돈다 (Civitai 키 필요). */
const GM_LORA_BASE={ // LoRA의 baseModel → 얹을 바탕
  pony:{model:'urn:air:sdxl:checkpoint:civitai:257749@290640',dialect:'tags',name:'Pony V6'},
  illustrious:{model:'urn:air:sdxl:checkpoint:civitai:827184@2514310',dialect:'tags',name:'WAI Illustrious'},
  noobai:{model:'urn:air:sdxl:checkpoint:civitai:827184@2514310',dialect:'tags',name:'WAI Illustrious'},
  sdxl:{model:'133005',dialect:'natural',name:'Juggernaut XL'},
  flux:{model:'urn:air:flux1:checkpoint:civitai:618692@691639',dialect:'natural',name:'FLUX.1 dev'},
  zimageturbo:{model:'eco:zImage:turbo',dialect:'natural',name:'Z-Image Turbo'},
  zimagebase:{model:'eco:zImage:base',dialect:'natural',name:'Z-Image Base'}
};
function gmBaseKey(b){b=String(b||'').toLowerCase().replace(/[\s._-]/g,'');
  if(b.includes('pony'))return 'pony';if(b.includes('illustrious'))return 'illustrious';if(b.includes('noobai'))return 'noobai';
  if(b.includes('zimage'))return b.includes('base')?'zimagebase':'zimageturbo';if(b.startsWith('flux1'))return 'flux';
  if(b.includes('sdxl'))return 'sdxl';return '';}
function gmParseCiv(s){s=String(s||'').trim();
  let m=s.match(/^urn:air:[^:]+:[^:]+:civitai:(\d+)@(\d+)/i);if(m)return {mid:m[1],vid:m[2]};
  m=s.match(/civitai\.(?:com|green)\/models\/(\d+)(?:[^?#]*)?(?:\?[^#]*modelVersionId=(\d+))?/i);if(m)return {mid:m[1],vid:m[2]||''};
  m=s.match(/civitai\.(?:com|green)\/api\/download\/models\/(\d+)/i);if(m)return {mid:'',vid:m[1]};
  m=s.match(/^(\d+)(?:@(\d+))?$/);if(m)return {mid:m[1],vid:m[2]||''};
  return null;}
async function gmCivLookup(p){
  const key=getKey('civitai');const H=key?{headers:{Authorization:'Bearer '+key}}:{};
  let ver,md;
  if(p.vid){try{ver=await(await fetch(`https://civitai.com/api/v1/model-versions/${p.vid}`,H)).json();}catch(e){ver=null;}if(ver?.error)ver=null;p.mid=p.mid||String(ver?.modelId||'');}
  if(p.mid){try{md=await(await fetch(`https://civitai.com/api/v1/models/${p.mid}?nsfw=true`,H)).json();}catch(e){md={};}}
  if(!ver?.id){const vs=md?.modelVersions||[];ver=vs.find(v=>String(v.id)===String(p.vid))||vs[0]||null;}
  if(!ver)throw new Error('Civitai에서 이 모델을 못 찾았다'+(md?.error?' ('+(md.error.message||md.error)+')':'')+(key?'':' — 🔑 API 키에 Civitai 키부터'));
  const type=String(md?.type||ver.model?.type||'').toLowerCase(),name=md?.name||ver.model?.name||('Civitai '+p.mid);
  return {mid:String(p.mid),vid:String(ver.id),type,name,ver,base:ver.baseModel||'',trained:(ver.trainedWords||[]).filter(Boolean),air:ver.air||''};
}
async function gmAddCivLink(raw,strength){
  const p=gmParseCiv(raw);if(!p)throw new Error('Civitai 모델 링크가 아니다 (civitai.com/models/번호…)');
  const info=await gmCivLookup(p);const bk=gmBaseKey(info.base);
  const eco=bk==='flux'?'flux1':bk.startsWith('zimage')?'zImage':'sdxl';
  const air=info.air||`urn:air:${eco}:${/lora|locon|lycoris/.test(info.type)?'lora':'checkpoint'}:civitai:${info.mid}@${info.vid}`;
  const isLora=/lora|locon|lycoris|dora/.test(info.type)||/:(lora|lycoris):/i.test(air);
  if(/textualinversion|embedding/.test(info.type))throw new Error('임베딩은 아직 못 붙인다 — 체크포인트나 LoRA 링크를 줘라');
  let x;
  if(isLora){const base=GM_LORA_BASE[bk];if(!base)throw new Error(`이 LoRA의 바탕(${info.base||'모름'})은 아직 Civitai 클라우드로 못 그린다 — Pony·Illustrious·SDXL·Flux·Z-Image용만`);
    x={id:'gml_'+info.vid,kind:'civitai',model:base.model,keyId:'civitai',dialect:base.dialect,loras:{[air]:strength},trigger:info.trained.slice(0,6).join(', '),label:`🔗 ${info.name} (LoRA · ${base.name} 위)`.slice(0,90)};}
  else{if(!bk)throw new Error(`이 체크포인트의 바탕(${info.base||'모름'})은 Civitai 클라우드로 못 그린다`);
    x={id:'gml_'+info.vid,kind:'civitai',model:air,keyId:'civitai',dialect:/pony|illustrious|noobai/.test(bk)?'tags':'natural',label:`🔗 ${info.name} (${info.base})`.slice(0,90)};}
  const a=xEngs().filter(y=>y.id!==x.id);a.push(x);localStorage.setItem(XENG_KEY,JSON.stringify(a));
  if(typeof xEngRender==='function')xEngRender();
  const want=new Set(GSLS.get('engines',['nai']));want.add(x.id);GSLS.set('engines',[...want]);
  const cb=document.querySelector(`#engineRoom input[name="imgEng"][value="${x.id}"]`);if(cb)cb.checked=true;
  if(typeof gsEngines==='function')gsEngines();
  return x;
}
function gmLinkInit(){
  const b=gs$('gsCivAdd'),i=gs$('gsCivIn'),st=gs$('gsCivSt');if(!b||!i)return;
  const go=async()=>{const v=i.value.trim();if(!v)return;b.disabled=true;st.textContent='🔎 Civitai 조회 중…';
    try{if(typeof vaultEnsure==='function')await vaultEnsure('Civitai 키를 꺼내려면 금고를 열어라');
      const x=await gmAddCivLink(v,parseFloat(gs$('gsCivW').value)||0.8);st.textContent='✅ '+x.label+(x.trigger?' · 트리거: '+x.trigger:'')+' — 화가 칩에 켜 뒀다';i.value='';}
    catch(e){st.textContent='❌ '+e.message;}finally{b.disabled=false;}};
  b.onclick=go;i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go();}});
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(gmLinkInit,90)):setTimeout(gmLinkInit,90);
