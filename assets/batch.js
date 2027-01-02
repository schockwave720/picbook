/* 🔢 많이 뽑기와 변주 — 40장, 100장을 시키면 감독에게 여덟 장씩 나눠 맡긴다.
   한 번에 다 시키면 답이 잘리거나 비슷한 그림만 나온다. 앞에서 뽑은 장면과 나눠 준 구도표를 같이 줘서 겹치지 않게 한다. */
const BT_SIZE=8,BT_COMIC=4,BT_MAX=100,BT_LANES=6,BT_FAILS=5;
const BT_VARY={auto:'변주 알아서',story:'이야기로 이어지게',low:'비슷하게 · 자세만',high:'다양하게 · 장소·옷·빛',max:'전부 다르게 · 인물까지'};
let BT=null;      // 지금 감독에게 맡긴 묶음 {total,from,n,vary,done,sheet,cards}
let BT_RUN=null;  // 지금 돌아가는 큰 일 {done,total,fail,stop}
// 만화는 한 쪽에 칸이 여럿이라 네 쪽씩 맡긴다. 늘 이어지는 이야기다 (변주 칸은 그림책·잡지 것)
const btComic=()=>pbKind()==='comic',btSize=()=>btComic()?BT_COMIC:BT_SIZE;
function btVary(n){if(btComic())return 'story';const v=document.getElementById('oneVary')?.value||'auto';return v!=='auto'?v:n>BT_SIZE?'high':'story';}
function btNeed(n){return n>1&&(n>btSize()||btVary(n)!=='story');}
// 구도표: 섞어서 한 바퀴 다 돈 뒤에야 같은 것이 다시 나온다
const BT_SHOT=['extreme close-up of one telling detail','close-up','bust shot','cowboy shot','full body','wide shot, figure small in the place'],
  BT_ANGLE=['eye level','low angle','high angle','profile','from behind, looking back','top-down','dutch angle'],
  BT_LIGHT=['hard noon sun','golden hour backlight','blue dusk','single lamp in the dark','neon after rain','overcast soft light','window light with deep shadow','candle or fire glow','stage spotlight','misty dawn','moonlight'],
  BT_FORM=['strong diagonal','centered and symmetrical','subject at the far edge, much empty space','framed through a door, window or foreground object','caught mid-movement','still and close, filling the frame','reflection or silhouette'];
function btDeal(list,n){const out=[];while(out.length<n){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}if(out.length&&a[0]===out.at(-1))a.push(a.shift());out.push(...a);}return out.slice(0,n);}
function btCards(n,vary){if(vary==='story')return [];const s=btDeal(BT_SHOT,n),a=btDeal(BT_ANGLE,n),l=btDeal(BT_LIGHT,n),f=btDeal(BT_FORM,n);return s.map((x,i)=>[x,a[i],...(vary==='low'?[]:[l[i]]),f[i]].join(' / '));}
const BT_RULE={
  story:'The pictures tell one continuous story in order. Each moves it one step. Pace it for the whole length: the ending comes only in the very last picture of the set.',
  low:'CLOSE VARIATIONS: same people, same clothes, same place and light in every picture. Change pose, gesture, gaze, expression, distance and camera angle, clearly each time.',
  high:'WIDE VARIATIONS: same protagonist(s), but every picture is a different situation in a different place, with other clothes, time of day, light, colour and camera. Seen as thumbnails, no two could be mistaken for each other.',
  max:'TOTAL VARIATIONS: only the owner\'s subject carries over. Every picture has new people (of the kind the order calls for), another era or culture, place, clothes, season, palette, light and composition. If the owner set no art style, change the technique too. "character_sheet" is an empty string.'};
function btSeries(){const b=BT,to=b.from+b.n-1;return `SERIES: a set of ${b.total} pictures, made in parts. Produce exactly ${b.n} scenes now: numbers ${b.from} to ${to} of ${b.total}.
${BT_RULE[b.vary]}
Whatever the owner's order fixes (a person, garment, place, action, style) stays fixed in every picture. Vary everything else.
${b.vary==='max'?'':b.sheet?`CHARACTER SHEET (already decided, repeat it verbatim inside EVERY scene prompt${b.vary==='high'?', except the clothes':''}, and return it unchanged):\n${b.sheet}\n`:'First write a "character_sheet": a compact English description of the protagonist(s), wardrobe, palette and rendering style, repeated inside EVERY scene prompt'+(b.vary==='high'?' (here without clothes, palette or light, since those change)':'')+'.\n'}${b.cards.length?`COMPOSITION CARDS, one per scene in this order. Use them so the set does not repeat itself; drop a card where it clashes with the order:\n${b.cards.map((c,i)=>`${b.from+i}. ${c}`).join('\n')}\n`:''}${b.done.length?`${b.vary==='story'?'THE STORY SO FAR (continue from here, never retell it)':'ALREADY MADE (never repeat or lightly reword any of these)'}:\n${b.done.map((t,i)=>`${i+1}. ${t}`).join('\n')}\n`:''}`;}
function btPageText(){return BT.vary==='story'?`Continue the story across these pages, one step per page.${BT.from+BT.n-1<BT.total?' Do not end it yet.':' The last page lands the ending.'}`:'Each page stands on its own.';}
// 글 AI가 둘이어도 묶음 정보가 섞이지 않게 한 번에 하나씩 묻는다
let _btLock=Promise.resolve();
function btAsk(st,fn){const p=_btLock.then(async()=>{BT=st;try{return await fn();}finally{BT=null;}});_btLock=p.catch(()=>{});return p;}
/* total장을 묶음으로 나눠 기획한다. 묶음이 나오는 대로 add(plan, 새 장면들, 앞 장수)를 불러 바로 그리게 한다.
   seat: 만화용. 받은 칸을 꼭 n쪽으로 앉힌다 (이때 got은 쪽수). hold: 참이면 기획을 쉰다
   첫 묶음이 실패하면 던지고, 그 뒤에 막히면 나온 데까지 남기고 {got, err}로 알린다 */
async function btRun({total,ask,add,signal,live,backlog,seat,hold=()=>false}){
  const size=btSize(),nap=()=>new Promise(r=>setTimeout(r,300)),vary=btVary(total),cards=btCards(total,vary),done=[];let first=null,got=0,miss=0,err=null;
  while(got<total&&live()&&!signal.aborted){
    if(hold()||backlog()>BT_SIZE*2){await nap();continue;} // 그림이 밀렸으면 기획을 앞질러 쓰지 않는다
    const n=Math.min(size,total-got);
    try{const p=await btAsk({total,from:got+1,n,vary,done:done.slice(),sheet:first?.character_sheet||'',cards:cards.slice(got,got+n)},ask),set=seat?.(p?.scenes||[],n),sc=set?set.scenes:(p?.scenes||[]).slice(0,n);
      while(hold()&&live()&&!signal.aborted)await nap();
      if(!live()||signal.aborted)break;if(!sc.length)throw new Error('글 AI가 장면을 안 줬다');
      if(!first){first=p;first.scenes=[];first._total=total;}
      const at=first.scenes.length;first.scenes.push(...sc);
      if(set){first._cpl=[...(first._cpl||[]),...set.pages.map(g=>g.map(q=>({...q,i:q.i+at})))];got+=set.pages.length;done.push(...set.notes);}
      else{got+=sc.length;done.push(...sc.map(s=>String(s.scene_ko||s.headline||s.prompt_natural||'').slice(0,90)));}
      miss=0;err=null;
      add(p===first?first:{...p,title:first.title,scenes:first.scenes,_total:total,_cpl:first._cpl},sc,at,first);
    }catch(e){if(signal.aborted)break;if(!first)throw e;err=e;if(++miss>=2)break;}
  }
  return {got,err};
}
function btStart(total,stop,many=total>BT_SIZE){BT_RUN=total>1?{done:0,total,fail:0,stop,many}:null;}
function btTick(){if(BT_RUN)BT_RUN.done++;}
function btLabel(){return BT_RUN&&BT_RUN.total>1?`⏹ 멈추기 · ${Math.min(BT_RUN.done,BT_RUN.total)}/${BT_RUN.total}`:'⏹ 멈추기';}
// 그림 주문은 화가마다 여섯 장씩만 동시에. 줄줄이 실패하면 나머지를 보내지 않는다 (NovelAI는 원래 한 장씩이다)
const BT_Q={};
function btLane(eng,signal){const q=BT_Q[eng]||(BT_Q[eng]={on:0,wait:[]});if(q.on<BT_LANES){q.on++;return Promise.resolve();}
  return new Promise((res,rej)=>{const w={res};q.wait.push(w);signal?.addEventListener('abort',()=>{const i=q.wait.indexOf(w);if(i>=0){q.wait.splice(i,1);rej(new Error('취소됨'));}},{once:true});});}
function btFree(eng){const q=BT_Q[eng],w=q.wait.shift();if(w)w.res();else q.on--;}
{const wrap=()=>{const f=genImage0;window.genImage0=genImage0=async function(eng,scene,ori,signal){
  const own=/^(nai|webpaint)/.test(eng),run=signal?BT_RUN:null;if(signal?.aborted)throw new Error('취소됨');if(!own)await btLane(eng,signal);
  try{const u=await f(eng,scene,ori,signal);if(run)run.fail=0;return u;}
  catch(e){if(run&&!signal.aborted&&++run.fail>=BT_FAILS&&run.many){showToast(`⏹ 그림이 ${BT_FAILS}장 연달아 실패해서 멈췄다 — ${e.message}`);run.stop();}throw e;}
  finally{if(!own)btFree(eng);}};};
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>setTimeout(wrap,90)):setTimeout(wrap,90);}
