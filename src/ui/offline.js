import {button,el,modal,toast} from './dom.js';
import './offline.css';

const MB=n=>(n/1e6).toLocaleString('ko-KR',{maximumFractionDigits:1})+' MB';
const labels={
 space:'저장 공간이 부족해요. 공간을 확보한 뒤 다시 시도하세요.',
 unavailable:'저장소를 사용할 수 없어요. 이 환경의 저장 권한을 확인하세요.',
 integrity:'자료를 확인하지 못했어요. 기존 자료를 유지합니다.',
 network:'인터넷에 연결한 뒤 다시 시도하세요.',
 rollback:'새 버전을 열 수 없어 이전 버전으로 돌아왔어요.',
 tabs:'다른 Syntax Atlas 탭을 닫고 다시 시도하세요.'
};
let registration,guards,id,installed,applying=false,remind=false,defer=false,lastCheck=0;
let data={state:'checking'};

function safe(){
 return guards.canApply()&&location.hash!=='#game'&&document.querySelector('#app>main.lobby')&&
  !document.querySelector('dialog[open],.presentation-locked')&&!document.hidden;
}
function rpc(atlas){
 return new Promise((resolve,reject)=>{
  const ch=new MessageChannel();
  const timer=setTimeout(()=>{ch.port1.close();reject(new Error('timeout'));},atlas==='download'||atlas==='check'||atlas==='auto'?1800000:60000);
  ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data);};
  try{registration.active.postMessage({atlas,id},[ch.port2]);}
  catch(e){clearTimeout(timer);ch.port1.close();reject(e);}
 });
}

function render(panel){
 const {state,next,bytes,remaining,stored,full,reason,complete}=data;
 const downloading=state==='loading'&&full;
 const value=state==='checking'||state==='loading'&&!full?'자료 확인 중…':
  state==='error'?labels[reason]??labels.network:
  state==='lost'?'일부 자료가 지워졌어요. 복구 후 오프라인으로 플레이하세요.':
  state==='paused'?'자료 받기 중단됨':
  downloading?'받는 중 '+Math.floor(100*stored/bytes)+'%':
  next?'업데이트 준비 완료':complete?'오프라인 플레이 준비 완료':'오프라인으로도 플레이';
 const status=panel.querySelector('output');
 status.textContent=value;
 Object.assign(status.dataset,{state,activeBuild:data.active??'',nextBuild:next??''});
 const summary=panel.querySelector('small');
 summary.textContent=reason==='tabs'?labels.tabs:state==='error'&&complete?'기존 버전은 오프라인으로 플레이할 수 있어요.':
  bytes&&!(state==='loading'&&!full)?(remaining?'남은 용량 '+MB(remaining)+' · ':'')+'전체 '+MB(bytes):'';
 const set=(key,visible,label)=>{
  const node=panel.querySelector('[data-testid="offline-'+key+'"]');
  node.hidden=!visible;
  if(label)node.textContent=label;
 };
 const idle=!['checking','loading'].includes(state);
 set('download',idle&&!!registration?.active&&guards.storageOK&&(!complete||state==='paused')&&!(next&&full),state==='paused'?'이어받기':state==='error'||state==='lost'?'다시 시도':'자료 받기');
 set('pause',downloading);
 set('check',idle&&!!registration?.active&&guards.storageOK&&state!=='paused',state==='error'?'업데이트 다시 확인':'업데이트 확인');
 set('apply',!!next&&idle&&!!document.querySelector('#app>main.lobby'));
 set('later',!!next&&idle);
 set('remove',idle&&!!registration?.active&&guards.storageOK&&!!(full||complete));
}
function show(state){
 if(!state?.state)return;
 data=state;
 document.querySelectorAll('.atlas-offline').forEach(render);
 if(!applying&&state.state==='update-ready'&&!safe())remind=true;
}
async function request(action){
 try{
  const result=await rpc(action);
  show(result);
  return result;
 }catch{show({...data,state:'error',reason:'unavailable'});return {};}
}
function dismiss(){document.querySelector('dialog[open]:has(.atlas-offline)')?.close();}
async function apply(){
 if(applying||!data.next)return;
 dismiss();
 if(!safe()){remind=true;return;}
 applying=true;
 try{
  await guards.settled();
  if(!safe())return;
  document.body.inert=true;
  const result=await request('apply');
  if(result.applied){location.reload();return;}
  toast(labels[result.reason]??'다시 확인해 주세요.');
 }finally{
  document.body.inert=false;
  applying=false;
 }
}
function later(){defer=true;dismiss();}
async function check(manual=false){
 if(!registration?.active||applying||!manual&&(!navigator.onLine||Date.now()-lastCheck<30000))return;
 lastCheck=Date.now();
 void registration.update().catch(()=>{});
 const result=await request(manual?'check':'auto');
 if(result.next&&!defer&&safe())offer(true);
 else if(installed&&!result.complete&&!result.full&&result.bytes&&safe()&&result.state==='idle')offer(false);
}
async function remove(){
 const decision=modal('오프라인 자료 삭제',[
  el('p',{text:'이 게임의 오프라인 자료만 삭제합니다. 다음 실행에 인터넷이 필요할 수 있어요. 원정 저장과 업적, 기록은 유지돼요.'}),
  button('취소',()=>decision.close(),'quiet'),
  button('자료 삭제',async()=>{
   decision.close();
   const result=await request('remove');
   toast(result.reason?labels[result.reason]:'오프라인 자료를 삭제했어요.');
  },'secondary')
 ]);
}
function offer(update){
 if(!update){
  installed=false;
  try{
   const key='syntaxatlas.pack.offer';
   if(localStorage.getItem(key))return;
   localStorage.setItem(key,'seen');
  }catch{return;}
 }
 const view=modal(update?'업데이트 준비 완료':'오프라인으로도 플레이',[
  el('p',{text:update?'게임을 다시 열면 새 버전이 적용돼요.':'전체 자료 '+MB(data.bytes)+'를 받으면 인터넷 없이도 플레이할 수 있어요.'}),
  button(update?'지금 적용':'자료 받기',()=>{view.close();if(update)void apply();else void request('download');},'primary'),
  button(update?'다음 실행':'나중에',()=>{view.close();if(update)defer=true;},'quiet')
 ]);
}
export function offlineSettings(){
 if(!guards)return null;
 const action=(key,label,fn,cls='quiet')=>button(label,fn,cls,{'data-testid':'offline-'+key});
 const node=el('section',{class:'atlas-offline','aria-label':'오프라인과 업데이트'},
  el('output',{'data-testid':'offline-status','aria-live':'polite'}),
  el('small'),el('div',{},
   action('download','자료 받기',()=>request('download'),'secondary'),
   action('pause','일시 중지',()=>request('pause')),
   action('apply','지금 적용',apply,'secondary'),
   action('later','다음 실행',later),
   action('check','업데이트 확인',()=>check(true)),
   action('remove','오프라인 자료 삭제',remove)));
 render(node);
 if(registration?.active&&!['checking','loading','error'].includes(data.state))void request('snapshot');
 return node;
}

// Called after local storage initialization and the first render. Never hold
// up an expedition command, require a network connection or refresh a battle.
export async function bootOffline(options){
 window.__atlasStarted=true;
 if(!import.meta.env.PROD||guards||!window.isSecureContext||!navigator.serviceWorker||
   !['/SyntaxAtlas/','/SyntaxAtlas/index.html'].includes(location.pathname)||
   !['yeomt.github.io','localhost','127.0.0.1','[::1]'].includes(location.hostname))return;
 id=document.documentElement.dataset.buildId;
 if(!id)return;
 guards=options;
 installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 navigator.serviceWorker.addEventListener('message',e=>{
  if(e.source===registration?.active&&e.data?.atlas==='status')show(e.data);
 });
 try{
  const scope='/SyntaxAtlas/';
  const previous=await navigator.serviceWorker.getRegistration(scope);
  if(previous?.scope!==location.origin+scope||!previous.active)await navigator.serviceWorker.register(scope+'sw.js',{scope,updateViaCache:'none'});
  registration=await navigator.serviceWorker.ready;
  if(!options.storageOK){
   const fallback=await request('rollback');
   if(fallback.rolledBack)location.reload();
   else show({state:'error',reason:'unavailable'});
   return;
  }
  const current=await request('boot');
  if(current.next&&safe()){await apply();return;}
  window.addEventListener('online',()=>{lastCheck=0;void check();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void check();});
  window.addEventListener('pageshow',()=>check());
  window.addEventListener('appinstalled',()=>{
   installed=true;
   if(data.bytes&&!data.full&&safe())offer(false);
   else void check(true);
  });
  window.addEventListener('hashchange',()=>{
   if(!defer&&remind&&data.next&&safe()){remind=false;void apply();}
  });
  void check();
 }catch{show({state:'error',reason:'unavailable'});}
}
