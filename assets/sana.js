/* 🟢 SANA Sprint 1.6B (NVIDIA) 화가 — fal이 돌리는 유료 API의 줄(queue)에 넣고 기다린다.
   무료 공개 데모(Hugging Face Space)는 줄과 하루 한도 때문에 일부러 안 붙였다. 값·조건의 출처는 docs/SANA_KO.md
   규격: fal 공식 클라이언트 @fal-ai/client 1.11.0 의 "fal-ai/sana/sprint" 입력·출력 형식 */
const SANA={base:'https://queue.fal.run/fal-ai/sana',usd:.0025,poll:1200,max:180000,run:new Map(),done:0,fail:0,spent:0};
function sanaUsd(w,h){return SANA.usd*w*h/1e6;}
function sanaWhy(st,t){ // fal의 답 → 형이 할 일
  let d=null;try{d=JSON.parse(t);}catch(e){}const m=(Array.isArray(d?.detail)?d.detail.map(x=>x.msg).join(', '):String(d?.detail||d?.error||t||'')).slice(0,140);
  if(st===402||/exhausted|balance|locked/i.test(m))return 'fal 잔액 부족 — fal.ai에서 충전해야 한다: '+m;
  if(st===401||st===403)return 'fal 키가 거절됐다 — 🔑 API 키 칸을 확인해라: '+m;
  if(st===429)return 'fal 동시 요청 한도에 걸렸다 — 잠깐 뒤에 다시: '+m;
  return `fal ${st}: ${m}`;}
async function sanaCall(path,o,key,signal,ms=30000){
  let r;try{r=await fetchWithTimeout(SANA.base+path,{...o,headers:{Authorization:'Key '+key,...(o.body?{'Content-Type':'application/json'}:{})}},ms,signal,0);} // 다시 보내지 않는다 — 두 번 결제될 수 있다
  catch(e){if(signal?.aborted||/시간 초과/.test(e.message))throw e;const x=new Error('fal에 연결이 안 된다 — 인터넷이 끊겼거나 브라우저가 막았다');x.net=1;throw x;}
  const t=await r.text();if(!r.ok){const x=new Error(sanaWhy(r.status,t));x.net=r.status>=500;throw x;}
  try{return JSON.parse(t);}catch(e){throw new Error('fal 답이 이상하다');}}
// 진행 줄: 여러 장을 한 줄로 모아 보여 준다
function sanaSay(){
  const box=document.getElementById('oneBox');if(!box)return;let e=document.getElementById('sanaSt');if(!e){e=document.createElement('small');e.id='sanaSt';e.className='vs-cost';e.setAttribute('role','status');box.appendChild(e);}
  const l=[...SANA.run.values()],q=l.filter(x=>x.st==='IN_QUEUE'),n=Math.min(...q.map(x=>x.pos).filter(Number.isFinite));
  e.textContent='🟢 SANA (fal) · '+[q.length&&`줄 서는 중 ${q.length}${Number.isFinite(n)?` (앞에 ${n}명)`:''}`,l.length-q.length&&`그리는 중 ${l.length-q.length}`,SANA.done&&`끝 ${SANA.done}`,SANA.fail&&`실패 ${SANA.fail}`,`이 창에서 약 $${SANA.spent.toFixed(4)} (어림)`].filter(Boolean).join(' · ');}
const sanaData=b=>new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=()=>rej(new Error('그림을 못 읽었다'));f.readAsDataURL(b);});
// scene → data: 주소. tick이 있으면(비디오 스튜디오) 진행을 그쪽에 말한다
async function sanaPaint(scene,ori,signal,{size,seed,tick}={}){
  const key=getKey('fal');if(!key)throw new Error('SANA는 fal 키가 있어야 그린다 — ⚙️ 설정 → 🔑 키의 fal 칸');
  const [w,h]=size||xWH(ori),prompt=String(scene.prompt_natural||scene.prompt_tags||'').slice(0,4000);if(!prompt.trim())throw new Error('지시문이 비었다');
  const me={st:'IN_QUEUE',pos:NaN},id=Symbol(),t0=Date.now();SANA.run.set(id,me);sanaSay();let rid='',over=false,ok=false;
  try{
    // 네거티브는 안 보낸다 (Sprint는 안 받는다). 안전검사는 fal 기본값 그대로 켜 둔다
    const d=await sanaCall('/sprint',{method:'POST',body:JSON.stringify({prompt,image_size:{width:w,height:h},num_inference_steps:2,num_images:1,output_format:'png',enable_safety_checker:true,...(Number.isInteger(seed)?{seed}:{})})},key,signal,60000);
    rid=d.request_id;if(!rid)throw new Error('fal: 작업 번호가 안 왔다');me.pos=d.queue_position??NaN;SANA.spent+=sanaUsd(w,h);
    const at='/requests/'+encodeURIComponent(rid);let miss=0;
    for(;;){
      if(signal?.aborted)throw new Error('취소됨');if(Date.now()-t0>SANA.max)throw new Error('3분이 지나도 안 끝나서 취소했다 — fal 줄이 밀렸다');
      let s=null;try{s=await sanaCall(at+'/status',{cache:'no-store'},key,signal);miss=0;}catch(e){if(!e.net||++miss>=5)throw e;}
      if(s){me.st=s.status;me.pos=s.queue_position??NaN;sanaSay();if(s.status==='COMPLETED'){over=true;if(s.error)throw new Error('fal: '+String(s.error).slice(0,140));break;}}
      tick?.(`${me.st==='IN_QUEUE'?'fal 줄 서는 중':'SANA가 그리는 중'} ${Math.round((Date.now()-t0)/1000)}초`);
      await new Promise(r=>{const t=setTimeout(end,SANA.poll);function end(){clearTimeout(t);signal?.removeEventListener('abort',end);r();}signal?.addEventListener('abort',end,{once:true});});}
    const o=await sanaCall(at,{},key,signal,60000),u=o?.images?.[0]?.url;
    if(o?.has_nsfw_concepts?.[0])throw new Error('fal 안전검사에 걸려 검은 그림으로 왔다 — 이 장면은 NovelAI나 RunPod로 그려라 (값은 나갔을 수 있다)');
    if(!/^(https:\/\/|data:image\/)/.test(u||''))throw new Error('fal: 끝났다는데 그림이 없다');
    if(Number.isInteger(o.seed)&&typeof SEEDS!=='undefined')me.seed=o.seed;
    let out=u;if(!/^data:/.test(u))try{const r=await fetchWithTimeout(u,{},60000,signal,1);if(!r.ok)throw new Error(r.status);out=await sanaData(await r.blob());}catch(e){if(signal?.aborted)throw e;if(tick)throw new Error('그림은 됐는데 내려받기가 막혔다: '+e.message);} // 못 받으면 fal 주소 그대로 보여 준다
    if(me.seed!==undefined)SEEDS.set(out,me.seed);ok=true;return out;
  }catch(e){if(rid&&!over)fetch(SANA.base+'/requests/'+encodeURIComponent(rid)+'/cancel',{method:'PUT',headers:{Authorization:'Key '+key}}).catch(()=>{});throw e;}
  finally{SANA.run.delete(id);ok?SANA.done++:signal?.aborted||SANA.fail++;sanaSay();}
}
