/* 🟢 SANA Sprint 1.6B (NVIDIA) 화가 — 내 RunPod에 올린 SANA worker(worker/sana)에 시킨다. 다른 회사 API는 안 부른다.
   엔드포인트 번호가 없으면 아무것도 보내지 않고 이유를 말한다. 올리는 법·값·한계는 docs/SANA_KO.md
   통신·취소·시간 초과는 비디오 스튜디오와 같은 RunpodClient를 쓴다 (프록시 설정도 그대로 따른다) */
const SANA={run:new Map(),done:0,fail:0,spent:0};
const SANA_NEED='SANA는 아직 백엔드가 없다 — 내 RunPod에 SANA worker를 올리고 ⚙️ 설정 → 🔑 키 → 🏃 RunPod 연결의 "SANA" 칸에 엔드포인트 번호를 넣어라. 돈은 안 나갔다';
function sanaEp(){return window.VS?.epOf?.('sana')||'';}
// worker가 돌려준 코드 → 형이 할 일
const SANA_ERR=[['BAD_INPUT','주문서를 worker가 거절했다'],['NO_MODEL','worker 안에 이 모델이 없다 — 이미지를 다시 만들어야 한다'],['OOM','GPU 메모리가 모자랐다 — 엔드포인트를 24GB 이상 카드로 잡아라'],['TIMEOUT','worker 제한 시간을 넘겼다'],['TOO_BIG','결과 파일이 너무 크다']];
function sanaWhy(m){m=String(m||'');const x=SANA_ERR.find(([k])=>m.includes(k+': '));return x?`SANA: ${x[1]} (${m.split(x[0]+': ').pop().trim().slice(0,90)})`:m;}
const sanaTick=t=>t.state==='IN_QUEUE'?`GPU 깨우는 중 ${t.sec}초${t.sec>=180?' — 첫 실행은 worker 이미지를 받느라 오래 걸린다':''}`:`${t.note||'만드는 중'}${t.pct?` ${t.pct}%`:''} ${t.sec}초`;
// 진행 줄: 여러 장을 한 줄로 모아 보여 준다
function sanaSay(){
  const box=document.getElementById('oneBox');if(!box)return;let e=document.getElementById('sanaSt');if(!e){e=document.createElement('small');e.id='sanaSt';e.className='vs-cost';e.setAttribute('role','status');box.appendChild(e);}
  const l=[...SANA.run.values()],q=l.filter(x=>x.state==='IN_QUEUE').length,old=l.reduce((a,x)=>!a||x.sec>a.sec?x:a,null);
  e.textContent='🟢 SANA (내 RunPod) · '+[q&&`줄 서는 중 ${q}`,l.length-q&&`그리는 중 ${l.length-q}`,old&&sanaTick(old),SANA.done&&`끝 ${SANA.done}`,SANA.fail&&`실패 ${SANA.fail}`,`이 창에서 약 $${SANA.spent.toFixed(3)} (어림, GPU 깨우는 값 별도)`].filter(Boolean).join(' · ');}
const sanaData=b=>new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=()=>rej(new Error('그림을 못 읽었다'));f.readAsDataURL(b);});
// scene → data: 주소
async function sanaPaint(scene,ori,signal){
  const ep=sanaEp();if(!ep)throw new Error(SANA_NEED);if(!getKey('runpod')&&!getKey('rpproxy'))throw new Error('RunPod 키 필요 — 🔑 API 키 칸');
  const {R,rp}=window.VS,[w,h]=xWH(ori),prompt=String(scene.prompt_natural||scene.prompt_tags||'');if(!prompt.trim())throw new Error('지시문이 비었다');
  const seed=Number.isInteger(scene._seed)?scene._seed:Math.floor(Math.random()*2**32),me={state:'IN_QUEUE',sec:0},id=Symbol();SANA.run.set(id,me);sanaSay();let ok=false;
  try{
    const since=Date.now(),job=await rp.run(ep,R.buildSanaImage({prompt,w,h,seed}),R.SANA_POLICY.image),c=R.estimate([{engine:'sana'}],{cold:false});SANA.spent+=(c.lo+c.hi)/2;
    const d=await rp.wait(ep,job,{signal,since,onTick:t=>{Object.assign(me,t);sanaSay();}}),u=R.pickOutput(d.output,'image');if(!u)throw new Error('SANA: 끝났다는데 그림이 없다');
    const out=await sanaData(await R.toBlob(u));if(typeof SEEDS!=='undefined')SEEDS.set(out,seed);ok=true;return out;
  }catch(e){e.message=sanaWhy(e.message);throw e;}
  finally{SANA.run.delete(id);if(ok)SANA.done++;else if(!signal?.aborted)SANA.fail++;sanaSay();}
}
