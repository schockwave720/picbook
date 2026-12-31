/* 🖥️ RunPod Pod 대량 모드 — GPU 한 대를 빌려 여러 컷을 연달아 찍고 반드시 끈다.
   브라우저는 SSH를 못 하므로, Pod 안에 작은 문지기(파이썬)를 띄운다. ComfyUI는 127.0.0.1에만 있고, 문지기는 이번에만 쓰는 암호를 아는 요청만 통과시킨다.
   끄는 장치는 셋: ① 일이 끝나면 이 페이지가 끈다 ② 시간 상한이 되면 문지기가 스스로 끈다 ③ 페이지가 닫혀 5분 동안 소식이 없으면 문지기가 스스로 끈다. */
import {RpError,scrub,cleanProxy} from './runpod-client.js?v=20261231b';

export const POD={name:'picbook-drama',image:'runpod/comfyui:4.1.0-comfyuiv0.46.0-cuda12.8',gpu:'NVIDIA RTX PRO 4500 Blackwell',dc:'EU-RO-1',volume:'6fzuhafjs2',rate:.72,boot:9*60,per:{prism:246,merge:144}}; // per = 5초 컷 하나의 실측 평균(초)
export function podEstimate(n,engine,capMin){const need=POD.boot+n*(POD.per[engine]||246),cap=capMin*60,sec=Math.min(need,cap);return {need,sec,usd:sec/3600*POD.rate,fit:Math.max(0,Math.min(n,Math.floor((cap-POD.boot)/(POD.per[engine]||246))))};}

const GATE=String.raw`
import http.server,hmac,json,os,re,subprocess,threading,time,urllib.request,urllib.error
E=os.environ;TOK=E['PB_TOKEN'];ORG=E['PB_ORIGIN'];T0=time.time();SEEN=[time.time()];CAP=float(E['PB_CAP_MIN'])*60
for d in ('/root/in','/root/out','/root/tmp'):os.makedirs(d,exist_ok=True)
open('/root/emp.yaml','w').write('vol:\n  base_path: /vol/models\n'+''.join('  %s: %s\n'%(k,k) for k in ('checkpoints','diffusion_models','text_encoders','vae','loras')))
C=subprocess.Popen(['/vol/apps/venv_h3/bin/python','/vol/apps/ComfyUI/main.py','--listen','127.0.0.1','--port','8188','--extra-model-paths-config','/root/emp.yaml','--input-directory','/root/in','--output-directory','/root/out','--temp-directory','/root/tmp'])
def die(why):
  print('terminate:',why,flush=True);p=E.get('RUNPOD_POD_ID','');k=E.get('RUNPOD_API_KEY','')
  while True:
    for c in (['runpodctl','pod','delete',p],['runpodctl','remove','pod',p]):
      try:subprocess.run(c,timeout=30)
      except Exception as e:print(type(e).__name__,flush=True)
    try:urllib.request.urlopen(urllib.request.Request('https://rest.runpod.io/v1/pods/'+p,method='DELETE',headers={'Authorization':'Bearer '+k,'User-Agent':'picbook'}),timeout=30)
    except Exception as e:print(type(e).__name__,flush=True)
    time.sleep(15)
def watch():
  while True:
    time.sleep(5);n=time.time()
    if n-T0>CAP:die('time cap')
    if n-SEEN[0]>(300 if SEEN[0]>T0+1 else 900):die('no client')
    if C.poll() is not None:time.sleep(60);die('comfy exited')
threading.Thread(target=watch,daemon=True).start()
OK=re.compile(r'^/(upload/image|prompt|interrupt|free|history/[\w-]+|view\?[\w=&%.\-/]+|system_stats)$')
class H(http.server.BaseHTTPRequestHandler):
  protocol_version='HTTP/1.1'
  def log_message(self,*a):pass
  def out(self,code,body=b'',ct='application/json'):
    self.send_response(code)
    if self.headers.get('Origin')==ORG:
      for k,v in (('Access-Control-Allow-Origin',ORG),('Access-Control-Allow-Headers','Authorization, Content-Type'),('Access-Control-Allow-Methods','GET, POST, OPTIONS'),('Access-Control-Max-Age','3600')):self.send_header(k,v)
    self.send_header('Content-Type',ct);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
  def do_OPTIONS(self):self.out(204)
  def go(self):
    n=int(self.headers.get('Content-Length') or 0);b=self.rfile.read(n) if 0<n<60000000 else None
    if not hmac.compare_digest((self.headers.get('Authorization') or '').encode(),('Bearer '+TOK).encode()):return self.out(401,b'{}')
    SEEN[0]=time.time()
    if self.path=='/bye':self.out(200,b'{}');threading.Thread(target=die,args=('bye',),daemon=True).start();return
    if not OK.match(self.path):return self.out(404,b'{}')
    try:
      r=urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8188'+self.path,data=b,method=self.command,headers={'Content-Type':self.headers.get('Content-Type') or 'application/json'}),timeout=90)
      self.out(r.status,r.read(),r.headers.get('Content-Type') or 'application/octet-stream')
    except urllib.error.HTTPError as e:self.out(e.code,e.read())
    except Exception:self.out(503,b'{"error":"comfy not ready"}')
  do_GET=do_POST=go
http.server.ThreadingHTTPServer(('0.0.0.0',8000),H).serve_forever()
`.trim();
export function podInput(token,capMin,origin){return {cloudType:'SECURE',gpuCount:1,gpuTypeId:POD.gpu,name:POD.name,imageName:POD.image,containerDiskInGb:50,volumeInGb:0,minMemoryInGb:40,minVcpuCount:4,dataCenterId:POD.dc,networkVolumeId:POD.volume,volumeMountPath:'/vol',ports:'8000/http',
  // 이 이미지의 /start.sh는 넘긴 명령을 무시한다 → 시작점(entrypoint)째 바꿔야 우리 문지기가 뜬다
  dockerArgs:JSON.stringify({entrypoint:['python3','-c'],cmd:[GATE]}),
  env:[{key:'PB_TOKEN',value:token},{key:'PB_ORIGIN',value:origin},{key:'PB_CAP_MIN',value:String(capMin)}]};}
export {GATE};

const LS='pb_vs_pod';
export const NEED_PROXY='Pod은 브라우저에서 바로 못 켠다. Cloudflare 중계 주소를 넣거나(🔑 API 키 → RunPod 연결) 내 PC 연결 창을 켜라';
export class PodRunner{
  constructor({auth,proxy=()=>'',relay=async()=>'',onState=()=>{},gate=id=>`https://${id}-8000.proxy.runpod.net`,pollMs=4000}){Object.assign(this,{auth,proxy,relay,onState,gate,pollMs});this.pod=null;try{this.pod=JSON.parse(localStorage.getItem(LS)||'null');}catch(e){}}
  keep(p){this.pod=p;if(p)localStorage.setItem(LS,JSON.stringify(p));else localStorage.removeItem(LS);this.onState(p);}
  // api.runpod.io는 CORS 헤더를 안 준다 (2026-12-30 확인) — Pod은 Worker나 로컬 릴레이를 꼭 거친다
  async via(){return cleanProxy(this.proxy())||cleanProxy(await this.relay());}
  async gql(query,variables){
    const {key,pass}=this.auth(),px=await this.via(),h={'Content-Type':'application/json'};if(key)h.Authorization='Bearer '+key;if(px&&pass)h['X-PB-Auth']=pass;
    if(!key&&!(px&&pass))throw new RpError('auth','RunPod 키가 없다 — 🔑 API 키 칸에 넣어라');
    if(!px)throw new RpError('network',NEED_PROXY);
    let r;try{r=await fetch(px+'/runpod-gql',{method:'POST',headers:h,body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(60e3)});}
    catch(e){throw new RpError('network','프록시에 연결이 안 된다 — 주소나 연결 창을 확인해라');}
    const d=await r.json().catch(()=>null);if(r.status===401||r.status===403)throw new RpError('auth','RunPod 키가 거절됐다');
    const why=d?.errors?.[0]?.message;if(!r.ok||why)throw new RpError(/balance|fund|credit/i.test(why||'')?'credit':'http','RunPod: '+scrub(why||r.status,key,pass).slice(0,200));return d.data;
  }
  async mine(){const d=await this.gql('query{myself{pods{id name desiredStatus costPerHr}}}');if(!d?.myself)throw new RpError('auth','RunPod이 키를 못 알아봤다');return (d.myself.pods||[]).filter(p=>p.name===POD.name);}
  // 끄기: 목록에서 사라진 걸 볼 때까지. 다른 이름의 Pod은 건드리지 않는다
  async stop(){
    const p=this.pod;if(p)this.onState({...p,stopping:true});let err=null;
    for(let i=0;i<6;i++){try{const l=await this.mine();const ids=new Set(l.map(x=>x.id));if(!ids.size){this.keep(null);return true;}
        for(const id of ids)await this.gql('mutation($id:String!){podTerminate(input:{podId:$id})}',{id});}catch(e){err=e;if(e.kind==='auth')break;}
      if(p&&i===0)fetch(this.gate(p.id)+'/bye',{method:'POST',headers:{Authorization:'Bearer '+p.token},signal:AbortSignal.timeout(8000)}).catch(()=>{}); // 뒷문으로도 끄라고 한다
      await new Promise(r=>setTimeout(r,this.pollMs));}
    if(p)this.keep({...p,failed:true});
    throw new RpError('http','⚠️ Pod이 꺼졌는지 확인을 못 했다 — runpod.io 콘솔에서 '+POD.name+'을 직접 꺼라. '+(err?.message||''));
  }
  async start({capMin,origin,signal,say}){
    if(this.pod||(await this.mine()).length){say&&say('먼저 켜져 있던 Pod을 끈다');await this.stop();}
    const token=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');say&&say('GPU 빌리는 중');
    let d;try{d=await this.gql('mutation($i:PodFindAndDeployOnDemandInput){podFindAndDeployOnDemand(input:$i){id costPerHr}}',{i:podInput(token,capMin,origin)});}
    catch(e){if(e.kind==='network')await this.stop().catch(()=>{});throw e;} // 답만 못 받고 켜졌을 수도 있다
    const x=d?.podFindAndDeployOnDemand;if(!x?.id)throw new RpError('http',`지금 ${POD.dc}에 빈 ${POD.gpu}가 없다 — 서버리스로 해라`);
    this.keep({id:x.id,token,t0:Date.now(),rate:x.costPerHr||POD.rate,cap:capMin});
    const end=Date.now()+15*60e3;
    while(Date.now()<end){if(signal?.aborted)throw new RpError('cancelled','멈췄다');say&&say(`ComfyUI 켜지는 중 ${Math.round((Date.now()-this.pod.t0)/1000)}초 — 보통 8~10분`);
      try{const r=await this.go('/system_stats');if(r.ok)return;}catch(e){}await new Promise(r=>setTimeout(r,this.pollMs));}
    throw new RpError('timeout','15분이 지나도 ComfyUI가 안 켜졌다');
  }
  go(path,o={}){return fetch(this.gate(this.pod.id)+path,{...o,cache:'no-store',headers:{...o.headers,Authorization:'Bearer '+this.pod.token},signal:AbortSignal.timeout(95e3)});}
  left(){return this.pod?this.pod.cap*60-(Date.now()-this.pod.t0)/1000:0;}
  async render({png,name,workflow,signal,onTick}){
    const fd=new FormData();fd.append('image',png,name);fd.append('overwrite','true');
    let r=await this.go('/upload/image',{method:'POST',body:fd});if(!r.ok)throw new RpError('http','Pod: 그림을 못 올렸다 '+r.status);
    r=await this.go('/prompt',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:workflow})});
    const q=await r.json().catch(()=>({}));if(!q.prompt_id)throw new RpError('failed','Pod: 작업표를 거절했다 '+JSON.stringify(q.error||q.node_errors||r.status).slice(0,160));
    const t0=Date.now();let miss=0;
    for(;;){
      if(signal?.aborted){this.go('/interrupt',{method:'POST'}).catch(()=>{});throw new RpError('cancelled','멈췄다');}
      if(this.left()<20)throw new RpError('timeout','Pod 시간 상한이 됐다');
      await new Promise(r=>setTimeout(r,this.pollMs));onTick&&onTick({sec:Math.round((Date.now()-t0)/1000)});
      let h;try{const x=await this.go('/history/'+q.prompt_id);if(!x.ok)throw new Error(x.status);h=(await x.json())[q.prompt_id];miss=0;}catch(e){if(++miss>=15)throw new RpError('network','Pod과 연결이 끊겼다');continue;}
      if(!h)continue;if(h.status?.status_str==='error')throw new RpError('failed','Pod: '+JSON.stringify(h.status.messages?.find(m=>m[0]==='execution_error')?.[1]?.exception_message||'실패').slice(0,200));
      const f=Object.values(h.outputs||{}).flatMap(o=>Object.values(o)).flat().find(x=>/\.mp4$/i.test(x?.filename||''));
      if(f){const v=await this.go('/view?'+new URLSearchParams({filename:f.filename,subfolder:f.subfolder||'',type:f.type||'output'}));if(!v.ok)throw new RpError('http','Pod: 영상을 못 받았다');return new Blob([await v.arrayBuffer()],{type:'video/mp4'});}
      if(h.status?.completed)throw new RpError('failed','Pod: 끝났다는데 영상이 없다');
    }
  }
}
