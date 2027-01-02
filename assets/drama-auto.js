/* 🎬 한 번에 만들기 — 글에서 길이·비율을 읽고, 총 길이를 맞추고, 무엇을 다시 찍어야 하는지 가린다. 순수 모듈. */
import * as D from './drama-prompts.js?v=20270102e';
import {PURPOSE,LOOKS} from './drama-director.js?v=20270102e';

export const LENS_SEC={auto:'길이 알아서',5:'5초 한 컷',10:'10초 한 컷',15:'15초',20:'20초',30:'30초',45:'45초',60:'1분',90:'1분 30초',120:'2분',180:'3분',240:'4분',300:'5분'};
export const clampSec=n=>Math.max(4,Math.min(600,Math.round(+n||30)));
// "1분 30초짜리", "90초", "2분 드라마" → 초. 대본 속 시각(0~2초)이나 "3초 뒤"는 길이가 아니다
export function parseLen(t){t=String(t||'');
  const best=[...t.matchAll(/(?<![\d~\-:.])(?:(\d{1,2}(?:\.\d)?)\s*분(?:\s*(\d{1,2})\s*초|\s*(반))?|(\d{1,3})\s*초)(?!\s*(?:뒤|후|전|간격|마다|만에|동안|~|-|부터))/g)].map(m=>{const s=m[1]?+m[1]*60+(m[3]?30:+m[2]||0):+m[4],near=t.slice(m.index+m[0].length,m.index+m[0].length+14),pre=t.slice(Math.max(0,m.index-8),m.index);
    return {s,w:/^\s*(짜리|분량|길이|정도|내외|이내|안팎|드라마|영상|쇼츠|릴스|동영상|로|으로|만들)/.test(near)?3:/(길이|총|전체|약)\s*:?\s*$/.test(pre)?3:m.index+m[0].length>=t.trimEnd().length-2||/^\s*[,.\n]/.test(near)?2:1};}).filter(x=>x.s>=4&&x.s<=600&&x.w>1).sort((a,b)=>b.w-a.w)[0];
  return best?clampSec(best.s):null;}
export function parseOri(t){t=String(t||'');return /16\s*[:：]\s*9|가로\s*(?:영상|화면|로|형|비율|드라마)|와이드 ?스크린/.test(t)?'landscape':/9\s*[:：]\s*16|세로\s*(?:영상|화면|로|형|비율|드라마)|쇼츠|릴스|틱톡/.test(t)?'portrait':null;}
// 고른 값과 글에서 진짜 길이·비율을 정한다. 10초까지는 한 컷
const picOri=p=>{const i=p.refs?.imgs?.[0];return i?.w?i.w>i.h*1.15?'landscape':'portrait':null;}; // 글에 없으면 올린 그림의 모양을 따른다
export function settle(p){const sec=p.len==='auto'?parseLen(p.idea)||30:clampSec(p.len);return {sec,target:sec<=10?0:sec,shotSec:sec<=10?Math.max(4,sec):5,ori:p.oriSel==='auto'?parseOri(p.idea)||picOri(p)||'portrait':p.oriSel,cuts:sec<=10?1:D.sceneCount(sec)};}

// 컷 길이 합을 목표에 맞춘다: 먼저 목적별 범위 안에서, 모자라면 범위를 풀고. 말이 들어갈 시간은 지킨다
export const talkSec=s=>Math.min(10,Math.ceil((s.dialogue_ko.replace(/^[^:：\n]{1,20}[:：]/gm,'')+s.narrator_ko).replace(/\s/g,'').length/4.5+.9));
export function fitTotal(scenes,target){
  if(!target||!scenes.length)return scenes;const sum=()=>scenes.reduce((a,s)=>a+s.duration_sec,0);
  for(const free of [false,true])for(let g=0;g<2000&&Math.abs(sum()-target)>1;g++){const up=sum()<target,lim=s=>{const [a,b]=free||!PURPOSE[s.purpose]?[3,10]:PURPOSE[s.purpose];return up?b:Math.max(a,talkSec(s));};
    const c=scenes.filter(s=>up?s.duration_sec<lim(s):s.duration_sec>lim(s)).sort((a,b)=>up?a.duration_sec-b.duration_sec:b.duration_sec-a.duration_sec)[0];if(!c)break;c.duration_sec+=up?1:-1;
    const r=PURPOSE[c.purpose];if(r&&(c.duration_sec<r[0]||c.duration_sec>r[1]))c.purpose='';}
  return scenes;}

// AI가 주인 글에서 읽어 낸 설정 → 이 작품에만 적용
export function readSettings(o){const r={};if(!o||typeof o!=='object')return r;for(const [k,to] of [['subtitles','subs'],['title_card','title'],['music','music']])if(typeof o[k]==='boolean')r[to]=o[k];if(['cut','dissolve','smash'].includes(o.transition))r.trans=o.transition;return r;}
export const readLook=o=>LOOKS[o?.look]?o.look:'';

// 고친 뒤 무엇을 다시 만들어야 하나
const STILL=['action_en','still_prompt','shot','angle','lens','rel','location','night','characters'],CLIP=['motion_prompt','cam','acting','dialogue_ko','duration_sec','sfx_bgm_mood'];
export const snap=s=>JSON.stringify([STILL.map(k=>s[k]),CLIP.map(k=>s[k]),s.narrator_ko]);
export function needs(was,s,{nar=false}={}){const [a,b,n]=JSON.parse(was),[c,d,m]=JSON.parse(snap(s)),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);return {still:!eq(a,c),clip:!eq(a,c)||!eq(b,d)||nar&&!eq(n,m)};}

// 배경음악: 말소리를 가리지 않는 연주곡
export function musicPrompt(p,sec){return `Create an instrumental film score of about ${Math.max(20,Math.round(sec))} seconds for a short drama. ${p.music||'Quiet, emotional, piano and soft strings.'} One continuous piece that starts right away, builds toward the end and resolves. Leave space for speech in the middle range. Instrumental only, no vocals.`;}

// 📎 AI의 답 + 주인이 고른 것 → 그림마다 쓰임을 정하고, 움직일 그림을 장면에 앉힌다. 돌려주는 값: [[장면, 그림]]
export function seatPictures(refs,scenes,answer,{animate=true}={}){
  const said=Object.fromEntries((Array.isArray(answer)?answer:[]).map(x=>[+x?.n,x]));
  refs.imgs.forEach((im,i)=>{const a=said[i+1],u=im.use==='auto'?a?.use:im.use;im.as=D.REF_USE[u]&&u!=='auto'&&(u!=='animate'||animate)?u:'character';im.real=a?.real_person!==false;});
  const out=[],used=new Set();
  scenes.forEach(s=>{const im=refs.imgs[s.picture-1];if(im?.as==='animate'&&!out.some(x=>x[1]===im)){out.push([s,im]);used.add(s);}});
  for(const im of refs.imgs)if(im.as==='animate'&&!out.some(x=>x[1]===im)){const s=scenes.find(x=>!used.has(x));if(!s)break;out.push([s,im]);used.add(s);}
  return out;}
