import {validNickname} from '../../shared/unifiedHall.js';
import {el,button,modal} from './dom.js';
import {starterBadge} from './starterDeckArt.js';
import {recordTabs,trackRecordBack} from './recordTabs.js';
import {renderClearLeaderboard,versionNote} from './finale.js';
import {PLAY_FEEDBACK_RULESET} from '../data/playFeedbackPolicy.js';
import {sceneBackdrop} from '../services/sceneAssets.js';
import './hallOfFame.css';

const labels={UNCONFIGURED:'공용 랭킹 준비 중',INELIGIBLE_RULESET:'이 규칙의 공용 랭킹은 지원하지 않습니다.',LOCAL_ONLY:'기기에 저장됨',OPTED_OUT:'참여 해제 · 이 기기에만 기록됩니다.',STORAGE_FAILED:'참여 설정 또는 기기 저장을 확인하지 못했습니다.',PENDING:'연결되면 자동으로 등록돼요.',REGISTERED:'랭킹에 등록됐어요.',OUTSIDE_TOP50:'이번 기록은 등록 기준 밖',KEPT:'기존 최고 기록을 유지했어요.',REJECTED:'기록을 전송하지 못했어요.'};
export function hallRegistrationLabel(status){
 if(status?.sending&&status.state==='PENDING')return '기록을 등록하고 있어요.';
 return labels[typeof status==='string'?status:status?.state]||'';}
export const hallStatusText=hallRegistrationLabel;
const progress=record=>record.clearedBattles===50?'CLEAR':`${record.clearedBattles} / 50`;
const stats=record=>`${progress(record)} · 최고 위력 ${record.bestDamage.toLocaleString('ko-KR')}`;

function entryRow(r,mine,viewer){
 const cell=(text,cls)=>el('span',{class:cls,role:'cell',text});
 return el('div',{class:'hall-entry'+(mine?' hall-own':''),dataset:{rank:r.rank},role:'row'},
  el('div',{class:'hall-row',role:'presentation'},
   el('span',{role:'cell'},el('span',{class:'hall-rank',text:r.rank})),
   el('span',{role:'cell',class:'hall-traveler'},mine&&el('small',{text:'기기'}),validNickname(r.nickname)?r.nickname:r.alias),
   cell(r.clearedBattles===50?'완주':r.clearedBattles+'승','wins'),
   cell('난이도 '+(r.difficulty??'—'),'level'),
   el('span',{role:'cell'},r.starterDeckId?starterBadge(r.starterDeckId,viewer):'—'),
   cell(r.bestDamage.toLocaleString('ko-KR'),'hall-damage')));
}

// Opened from records, reuse its modal shell. The original nodes retain all
// disclosure states. No second dialog or route change is needed here.
function localView(parent,onClose){
  const {dialog}=parent,original=[...dialog.children],focus=document.activeElement;
  const scroll=focus.closest('[role=tabpanel]'),top=scroll?.scrollTop;
  const content=el('div',{class:'dialog-body'});
  const cancel=event=>{event.preventDefault();close();};
  function close(){
    if(!dialog.contains(content))return;
    dialog.removeEventListener('cancel',cancel);
    dialog.removeEventListener('close',close);
    dialog.classList.replace('hall-dialog','records-dialog');
    dialog.replaceChildren(...original);
    if(scroll)scroll.scrollTop=top;
    if(dialog.open)focus.focus({preventScroll:true});
    onClose();
  }
  dialog.classList.replace('records-dialog','hall-dialog');
  dialog.replaceChildren(el('header',{class:'dialog-header'},el('h2'),button('',close,'quiet')),content);
  dialog.addEventListener('cancel',cancel);
  dialog.addEventListener('close',close);
  dialog.querySelector('button').focus();
  return {dialog,content,close};
}

export function openHallOfFame(service,{profile,rulesetId=PLAY_FEEDBACK_RULESET,repository,memory=false,
  parent,deviceOnly=!!parent,returnTo='로비',trackBack=false,onRetrySubmission,onClearQueued,shouldContinue=()=>true,onClose}={}){
  let disposed=false,status,requested=false,retried=false,generation=0,unsubscribe,localNotice;
  const refreshRegistration=async()=>{
    if(!current()||deviceOnly)return;
    const ticket=++generation;
    const next=await service.getStatus(query).catch(()=>({state:'FAILED'}));
    if(!current()||ticket!==generation)return;
    const refresh=(status?.state==='PENDING'&&!['PENDING','REJECTED'].includes(next.state))||
      (next.revision!==undefined&&next.revision!==status?.revision&&next.state!=='PENDING');
    status=next;showStatus();
    if(localNotice)localNotice.textContent=hallStatusText(status);
    if(next.state==='REJECTED'&&onRetrySubmission&&!dialog.querySelector('.retry-submission')){
      const guide=dialog.querySelector('.hall-rules');
      guide?.before(button('전송 다시 시도',retry,'secondary retry-submission'));
    }
    if(!['PENDING','REJECTED'].includes(next.state))dialog.querySelector('.retry-submission')?.remove();
    if(refresh&&requested)void loadPublic(tabs.panels.get('public'));
  };
  const finish=()=>{
    if(disposed)return;
    disposed=true;
    unsubscribe?.();backdrop?.cleanup();
    leave();
  };
  const view=parent?localView(parent,finish):modal('명예의 전당',[],{wide:true,onClose:finish});
  const {dialog,content}=view;
  const leave=trackBack?trackRecordBack(view.close,onClose):()=>onClose?.();
  const current=()=>!disposed&&content.isConnected&&dialog.open&&shouldContinue();
  dialog.classList.add('hall-dialog');
  const backdrop=sceneBackdrop(dialog,'hall','background');
  const title=dialog.querySelector('h2'),closeButton=dialog.querySelector('.dialog-header button');
  title.replaceChildren(el('small',{text:'HALL OF FAME'}),'명예의 전당',el('span',{text:'가장 위대한 문장을 완성한 여행자들'}));
  closeButton.textContent=parent?'내 기록으로':returnTo+'로';
  closeButton.setAttribute('aria-label','명예의 전당 닫기 · '+closeButton.textContent);
  const query={playerId:profile?.playerId,rulesetId};
  const notices=el('div',{class:'hall-notices',role:'status'});
  const message=el('p',{class:'hall-connection'});
  const tabs=recordTabs('hall','명예의 전당',deviceOnly?[['device','내 기기 기록']]:[['public','전체 순위 TOP 50'],['device','내 기기 기록']],(key,panel)=>{
    if(!['UNCONFIGURED','FAILED'].includes(status.state))message.hidden=key==='device';
    if(key==='device'&&!panel.childElementCount)loadDevice(panel);
    if(key==='public'&&!requested)void loadPublic(panel);
  });
  const shell=el('section',{class:'hall-of-fame'},tabs.list,notices,...tabs.panels.values());
  content.append(shell);
  tabs.list.hidden=true;
  notices.append(message);
  message.textContent='기록을 읽는 중입니다.';

  function loadDevice(panel){
    const local=el('div',{class:'hall-local-best'});
    const board=el('section',{class:'finale-leaderboard'});
    const footer=el('div',{class:'hall-summary'});
    panel.append(el('div',{class:'hall-device-list',tabIndex:0},local,board),footer);
    let generation=0;
    function publishAction(run){
      if(deviceOnly||!onClearQueued||!run.canRequestPublication)return null;
      const box=el('div',{class:'hall-publish'});
      const message=el('span',{role:'status'});
      const active=()=>current()&&box.isConnected&&!panel.hidden;
      const reset=()=>{message.textContent='';open.disabled=false;box.replaceChildren(open,message);};
      const open=button('공용 랭킹에 등록',async()=>{
        open.disabled=true;
        message.textContent='완주 기록을 확인하고 있어요.';
        try{
          const check=confirmation=>service.reviewLocalClear(profile.playerId,run,{confirmation,shouldContinue:active});
          const preview=await check();
          if(!active()){reset();return;}
          if(!preview)throw Error();
          const {score}=preview;
          const info=el('div',{},el('strong',{text:(score.nickname??score.alias)+' · 난이도 '+score.difficulty+' · '+stats(score)}),
            starterBadge(score.starterDeckId,profile),
            el('p',{text:'이 이름과 완주 기록, 시작 덱을 공개할까요? 기존 기록보다 높을 때만 등록됩니다.'}));
          const cancel=button('취소',()=>{reset();open.focus();},'secondary');
          const confirm=button('이 기록 공개',async()=>{
            if(confirm.disabled||!active())return;
            confirm.disabled=cancel.disabled=true;
            try{
              if(await check(preview)!==true)throw Error();
              localNotice=message;
              localNotice.textContent=hallStatusText('PENDING');
              box.replaceChildren(localNotice);
              local.querySelectorAll('.hall-publish').forEach(other=>{if(other!==box)other.remove();});
              onClearQueued();
              void refreshRegistration();
            }catch{
              reset();message.textContent='기록이나 참여 설정이 바뀌었어요. 다시 확인해 주세요.';
            }
          },'primary');
          message.textContent='';box.replaceChildren(info,cancel,confirm,message);
          cancel.focus();
        }catch{
          reset();message.textContent='완주 기록과 여행자 정보를 확인할 수 없어요. 기기 기록은 유지됩니다.';
        }
      },'secondary');
      reset();return box;
    }
    async function showOwn(){
      const request=++generation;
      local.replaceChildren();footer.textContent='기록을 읽는 중입니다.';
      try{
        const {runs,best:own,clears}=await service.deviceSummary(profile?.playerId);
        if(!current()||request!==generation)return;
        if(!own&&!runs.length&&Array.isArray(clears)&&!clears.length){
          board.replaceChildren();
          footer.textContent='원정을 마치면 이 기기에 기록이 남아요.';
          return;
        }
        footer.textContent=own?(profile.displayName||'여행자')+'의 최고 기록 · '+stats(own):'';
        if(own)local.append(el('h3',{text:'개인 최고'},versionNote(own.appVersion,own.rulesetId,own.starterDeckId,profile)),el('strong',{text:own.displayName+' · '+stats(own)}),el('p',{class:'hall-sentence',text:own.bestSentence||'아직 확정된 공격 문장이 없습니다.'}));
        const action=own&&publishAction(own);
        if(action)local.append(action);
        if(!deviceOnly&&status.state==='OPTED_OUT'&&runs.some(r=>r.clearedBattles===50))
          local.append(el('p',{text:'설정에서 공용 랭킹 참여를 켠 뒤 완주 기록을 직접 선택할 수 있어요.'}));
        if(runs.length){
          const history=el('details',{class:'device-history'},el('summary',{text:'내 원정 기록 · '+runs.length+'회'}));
          let offset=0;
          const more=button('더 보기',appendPage,'secondary');
          function appendPage(){
            more.remove();
            for(const run of runs.slice(offset,offset+10)){
              const date=run.endedAt?new Date(run.endedAt).toLocaleDateString('ko-KR')+' · ':'';
              history.append(el('p',{text:date+run.displayName+' · '+stats(run)},versionNote(run.appVersion,run.rulesetId,run.starterDeckId,profile)));
              const extra=run.runId!==own?.runId&&publishAction(run);
              if(extra)history.append(extra);
            }
            offset+=10;
            if(offset<runs.length)history.append(more);
          }
          appendPage();local.append(history);
        }
        if(repository)await renderClearLeaderboard(board,repository,{profile,embedded:true,memory,clears});
      }catch{if(current()&&request===generation)footer.textContent='기기 개인 기록을 읽지 못했습니다.';}
    }
    void showOwn();

  }

  function showStatus(){
    message.textContent=hallStatusText(status);
    notices.replaceChildren(message);
    if(status.state==='UNCONFIGURED')notices.append(el('p',{text:'지금은 이 기기에 저장된 나의 원정 기록을 확인할 수 있습니다.'}));
    if(status.persistent===false||memory||repository?.persistence==='MEMORY')notices.append(el('strong',{class:'finale-memory-notice',text:'이번 세션에만 남는 기록'}));
  }
  async function retry(event){
    if(!current()||retried||navigator.onLine===false)return;
    retried=true;
    const btn=event.currentTarget;
    btn.disabled=true;
    message.textContent='기록을 등록하고 있어요.';
    try{
      await onRetrySubmission();
      await refreshRegistration();
    }catch{if(current())message.textContent='기록을 전송하지 못했어요. 나중에 다시 시도해 주세요.';}
    finally{retried=false;btn.disabled=false;if(!['PENDING','REJECTED'].includes(status.state))btn.remove();}
  }
  let readTicket=0;
  async function loadPublic(panel){
    const ticket=++readTicket;
    const visible=()=>current()&&ticket===readTicket;
    requested=true;
    const guide=el('details',{class:'hall-rules'},el('summary',{text:'순위 기준'}),
      el('p',{text:'승리 수 → 난이도 → 최대 피해 순입니다. 동률은 공동 순위로, 먼저 등록된 기록부터 50개까지 표시합니다.'}),
      el('p',{text:'공개 닉네임과 원정 기록이 표시돼요. 같은 브라우저에서는 최고 기록을 세운 여행자 한 명이 표시돼요. 참여는 설정에서 변경합니다.'}));
    const list=el('div',{class:'hall-list unified',tabIndex:0,role:'table','aria-label':'전체 순위 TOP 50'});
    const position=el('p',{class:'hall-own-position',role:'status'});
    const reload=button('새로고침',()=>{if(visible()){showStatus();void loadPublic(panel);}},'secondary');
    const summary=el('div',{class:'hall-summary'},position,reload,guide);
    panel.replaceChildren(list,summary);
    if(['UNCONFIGURED','FAILED'].includes(status.state)){
      position.textContent='지금은 기기 기록만 확인할 수 있습니다.';reload.remove();return;
    }
    if(['PENDING','REJECTED'].includes(status.state)&&onRetrySubmission)
      summary.insertBefore(button('전송 다시 시도',retry,'secondary retry-submission'),guide);
    function display({entries,own,key,time},offline){
      const mine=entries.find(row=>row.owner===key);
      list.replaceChildren(el('div',{class:'hall-columns',role:'row'},
        ['순위','닉네임','승리','난이도','시작 덱','최대 피해'].map(text=>el('span',{text,role:'columnheader'}))),
        ...entries.map(row=>entryRow(row,row===mine,profile)));
      if(!entries.length)list.append(el('p',{class:'hall-empty',text:'아직 등록된 기록이 없습니다.'}));
      const detail=mine?'이 기기 기록 · '+mine.rank+'위':own?'이 기기 · 50위 밖 · '+stats(own):'공개 닉네임을 정하기 전에는 자동 별칭이 표시돼요.';
      position.textContent=offline?'저장된 목록 · '+new Date(time).toLocaleString('ko-KR')+' · '+detail:detail;
    }
    position.textContent='전체 순위 TOP 50을 읽는 중입니다.';
    try{
      if(!navigator.onLine)throw Error();
      const rows=await service.listTop({shouldContinue:visible});
      if(visible())display(rows,false);
    }catch{
      if(!visible())return;
      message.textContent=(navigator.onLine?'순위를 불러오지 못했습니다.':'오프라인')+' '+hallStatusText(status);
      position.textContent='내 기기 기록은 확인할 수 있습니다.';
      const cache=await service.cached?.().catch(()=>null);
      if(cache&&visible())display(cache,true);
    }
  }
  async function start(){
    try{status=deviceOnly?{state:'LOCAL',persistent:service.persistent}:await service.getStatus(query);}
    catch{status={state:'FAILED'};}
    if(!current())return;
    showStatus();
    if(status.state==='FAILED')message.textContent='등록 상태를 읽지 못했습니다.';
    if(!deviceOnly)unsubscribe=service.subscribe?.(refreshRegistration);
    tabs.list.hidden=false;
    tabs.select(parent||['UNCONFIGURED','INELIGIBLE_RULESET','FAILED'].includes(status.state)?'device':'public',false);
  }
  void start();
  return view;
}
