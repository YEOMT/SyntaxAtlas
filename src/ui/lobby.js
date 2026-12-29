import {canSelectDifficulty} from '../game/difficulty.js';
import {starterChoice} from './starterPicker.js';
import {openClassroom} from './classroom.js';
import {lobbyDestination} from '../services/scenePreloadPlan.js';
import {soundButton} from './soundControls.js';
import './lobby.css';
import {continueSummary,travelerLabel} from './saveSummary.js';
import './installGuide.css';
import {sceneBackdrop} from '../services/sceneAssets.js';
import {fullscreenButton, appInstallButton} from './immersive.js';
import {applyStageTheme} from './theme.js';
import { el, button, modal, toast } from './dom.js';
import './hallOfFame.css';
export function renderLobby(root,{storageAvailable=true,profiles=[],activeProfile,onStart,onLoad,onProfile,onCreateProfile,onStarterChoice,onSandbox,onSettings,onRecords,onHallOfFame,hall,hasSaves,onContinue}={}){
  applyStageTheme(null);
  const nameInput=el('input',{id:'player-name',type:'text',maxLength:24,placeholder:'닉네임을 입력하세요',value:activeProfile?.displayName||'',readOnly:!!activeProfile?.displayName?.trim(),'aria-label':'플레이어 이름',autocomplete:'off'});
  const vocabularyModes=[['BEGINNER','초급'],['STANDARD','중급'],['ADVANCED','고급'],['FREE','자유']];
  const initialMode=vocabularyModes.some(([value])=>value===activeProfile?.settings?.vocabularyMode)?activeProfile.settings.vocabularyMode:'BEGINNER';
  const modeGroup=el('fieldset',{class:'vocabulary-field',id:'vocabulary-mode'},el('legend',{text:'어휘 수준'}),el('div',{class:'vocabulary-segments'},vocabularyModes.map(([value,text])=>el('label',{},el('input',{type:'radio',name:'vocabularyMode',value,checked:initialMode===value}),el('span',{text})))),el('small',{text:'어휘만 변경 · 점수와 규칙 동일'}));
  const seedInput=el('input',{id:'run-seed',type:'text',maxLength:64,placeholder:'비워 두면 무작위', 'aria-label':'선택 시드'});
  const owner=activeProfile&&travelerLabel(activeProfile,profiles);
  const profileSelect=el('select',{'aria-label':'로컬 프로필 선택',onchange:e=>onProfile?.(e.target.value)},
    el('option',{value:'',text:'새 여행자 · 기존 여행자는 여기서 선택'}),
    profiles.map(p=>el('option',{value:p.playerId,text:travelerLabel(p,profiles),selected:p.playerId===activeProfile?.playerId})));
  const namePreview=el('small',{class:'traveler-name-preview'});
  function previewName(){
    const name=owner||nameInput.value.trim();
    namePreview.textContent=name.length>12?name:'';
  }
  nameInput.addEventListener('input',previewName);
  previewName();
  const load=button('불러오기',()=>{
    onLoad?.()?.dialog?.addEventListener('close',readProgress,{once:true});
  },'secondary full-width',{id:'load-run'});
  const publish=el('input',{type:'checkbox',checked:false,id:'share-best','aria-describedby':'share-notice'});
  const note=el('small',{id:'share-notice','aria-live':'polite'});
  const sharing=hall?.configured&&el('div',{class:'hall-choice'},
    el('label',{},publish,'공용 랭킹 참여'),
    note);
  const start=el('button',{type:'submit',class:'primary start-button',id:'start-run',text:'원정 시작하기 →'});
  const unlocked=canSelectDifficulty(activeProfile,2);
  const deck=starterChoice(activeProfile,onStarterChoice);
  const difficulty=el('select',{id:'difficulty','aria-label':'난이도','aria-describedby':unlocked?null:'difficulty-lock'},
    el('option',{value:'1',text:'난이도 1'}),
    el('option',{value:'2',text:unlocked?'난이도 2':'난이도 2 · 잠김',disabled:!unlocked}));
  const selectedMode=()=>modeGroup.querySelector('input:checked').value;
  const summary=el('small',{class:'departure-choice','aria-live':'polite'});
  function refresh(){
    summary.textContent='난이도 '+difficulty.value+' · '+vocabularyModes.find(([v])=>v===selectedMode())[1];
  }
  difficulty.addEventListener('change',refresh);
  modeGroup.addEventListener('change',refresh);
  start.prepend(summary);
  refresh();
  let touched=false,failed=false,confirmPrevious=false,waiting=false;
  const id=activeProfile?.playerId;
  const disclosure='원정이 끝나면 닉네임, 시작 덱, 클리어 전투 수, 최고 위력이 공개될 수 있어요.';
  function notice(){
    note.textContent=!storageAvailable?'이 기기에 저장할 수 없습니다. 현재 화면에서만 기록을 확인할 수 있습니다.':
      failed?'참여 설정을 확인하지 못해 이 기기에만 기록합니다.':
      !publish.checked?'새 기록은 이 기기에만 남습니다. 이미 공개된 기록은 유지됩니다.':
      disclosure+(confirmPrevious?' 시작할 때 참여 여부를 다시 확인합니다.':touched&&id?' 다음 개인 최고 기록부터 참여합니다.':'');
  }
  let recent=null,reading=Boolean(hasSaves),readFailed=false,opening=false,readRequest=0;
  const resume=button('이어하기 · 자동 저장',resumeJourney,'primary start-button',{id:'continue-run',hidden:true});
  const details=el('small',{class:'recent-notice'});
  resume.append(details);
  const heading=el('h2',{text:'새로운 원정'});
  const options=el('div',{id:'new-run-options'},
    el('div',{class:'starter-settings'},deck.trigger,difficulty),
    !unlocked&&el('small',{id:'difficulty-lock',class:'difficulty-lock',text:'난이도 1 완주 시 난이도 2 해금'}),
    modeGroup,el('details',{class:'seed-details'},el('summary',{text:'원정 시드 직접 입력'}),seedInput));
  const toggle=button('새 원정 설정',()=>showOptions(options.hidden),'secondary',{
    id:'new-run-settings',hidden:true,'aria-controls':options.id,'aria-expanded':'false'
  });
  function showOptions(expanded){
    options.hidden=start.hidden=!expanded;
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.textContent=expanded?'새 원정 설정 접기':'새 원정 설정';
    syncButtons();
    if(recent&&expanded)deck.trigger.scrollIntoView({block:'nearest'});
  }
  const retry=button('진행 조회 실패 · 다시 확인',readProgress,'secondary',{id:'retry-progress',hidden:true});
  function syncButtons(){
    start.disabled=waiting||reading||opening||readFailed||start.hidden;
    resume.disabled=reading||waiting||opening;
    load.disabled=reading||opening||(!readFailed&&!loadable);
    retry.disabled=reading;
  }
  let loadable=true;
  async function readProgress(){
    if(!hasSaves||!setup.isConnected)return;
    const request=++readRequest,previous=recent;
    reading=true;syncButtons();
    try{
      const found=await hasSaves();
      if(request!==readRequest||!setup.isConnected)return;
      loadable=Boolean(found?.available??found);
      const row=found?.recent;
      recent=row?.playerId===id&&!row?.closed&&row?.run&&onContinue?row:null;
      readFailed=false;
    }catch{
      if(request!==readRequest)return;
      recent=null;readFailed=true;
    }
    if(!setup.isConnected)return;
    retry.hidden=!readFailed;
    resume.hidden=toggle.hidden=!recent;
    setup.classList.toggle('has-progress',!!recent);
    heading.textContent=recent?'나의 원정':'새로운 원정';
    if(recent)details.textContent=continueSummary(recent.run,owner);
    if(!recent||!previous||previous.generation!==recent.generation)showOptions(!recent);
    start.className=recent?'secondary full-width':'primary start-button';
    start.lastChild.textContent=recent?'새 원정':'원정 시작하기 →';
    reading=false;syncButtons();
  }
  async function resumeJourney(){
    if(!recent||resume.disabled||!setup.isConnected)return;
    const expected=recent;
    opening=true;syncButtons();
    try{await onContinue(expected,()=>setup.isConnected&&recent===expected);}
    catch(error){
      if(setup.isConnected){toast(error.message);await readProgress();}
    }finally{opening=false;syncButtons();}
  }
  async function syncChoice(write){
    waiting=publish.disabled=true;syncButtons();
    try{
      if(write){
        await hall.setParticipation(id,publish.checked);
        confirmPrevious=false;
      }else{
        const choice=hall.participationChoice?await hall.participationChoice(id):{checked:await hall.getParticipation(id)===true};
        publish.checked=choice.checked;
        confirmPrevious=!!choice.needsConfirmation;
      }
      failed=false;
    }catch{failed=true;publish.checked=false;confirmPrevious=false;}
    finally{
      notice();publish.disabled=!storageAvailable;waiting=false;syncButtons();
      if(write&&sharing.isConnected)sharing.scrollIntoView({block:'nearest'});
    }
  }
  if(sharing){
    notice();
    publish.disabled=!storageAvailable;
    if(id&&storageAvailable)void syncChoice(false);
    publish.addEventListener('change',()=>{
      touched=true;
      notice();
      sharing.scrollIntoView({block:'nearest'});
      if(id)void syncChoice(true);
    });
  }
  async function startJourney(confirmed=false){
    if(start.disabled||!setup.isConnected)return;
    if(!confirmed&&(recent||confirmPrevious)){
      if(!recent){
        const choose=async enabled=>{
          if(!question.dialog.open||waiting)return;
          publish.checked=enabled;
          question.close();
          await syncChoice(true);
          await startJourney(true);
        };
        const question=modal('공용 랭킹에 참여할까요?',el('p',{text:disclosure+' 참여하지 않아도 같은 게임을 즐길 수 있어요.'}),{
          actions:[button('이 기기에만 저장',()=>choose(false),'secondary'),button('참여하고 시작',()=>choose(true),'primary')]
        });
        return;
      }
      const consent=el('input',{type:'checkbox'});
      const replacement='새 원정을 시작하면 최근 진행이 바뀌어요. 저장 슬롯은 그대로 남아요.';
      const dialog=modal('새 원정을 시작할까요?',[
        el('p',{text:owner+' · '+replacement}),
        confirmPrevious&&el('p',{text:disclosure+' 참여하지 않아도 같은 게임을 즐길 수 있어요.'}),
        confirmPrevious&&el('label',{},consent,' 공용 랭킹 참여')
      ],{actions:[
        button('취소',()=>dialog.close(),'secondary',{autofocus:true}),
        button('새 원정 시작',async()=>{
          if(!dialog.dialog.open||start.disabled)return;
          dialog.close();
          if(confirmPrevious){publish.checked=consent.checked;await syncChoice(true);}
          await startJourney(true);
        },'primary')
      ]});
      return;
    }
    waiting=setup.inert=true;syncButtons();
    try{
      await onStart?.({
        ...(sharing&&!id&&!failed&&storageAvailable?{participate:publish.checked}:{}),
        localOnly:failed||!sharing||!storageAvailable||!publish.checked,
        expectedGeneration:recent?.generation??null,
        displayName:activeProfile?.displayName?.trim()?activeProfile.displayName:(nameInput.value.trim()||'여행자'),
        profileId:id,character:'traveler',starterDeckId:deck.value(),difficulty:Number(difficulty.value),vocabularyMode:selectedMode(),seed:seedInput.value.trim()||undefined
      });
    }finally{waiting=setup.inert=false;syncButtons();}
  }
  const setup=el('form',{class:`setup-card lobby-compact${onHallOfFame?' has-hall':''}`,onsubmit:e=>{e.preventDefault();void startJourney();}},
    el('div',{class:'setup-fields'},
    el('div',{class:'setup-heading'},el('div',{class:'expedition-title'},el('span',{class:'traveler-icon','aria-hidden':'true'}),heading)),
    profiles.length?el('div',{class:'profile-row'},profileSelect,button('+',onCreateProfile,'quiet new-profile',{'aria-label':'새 프로필',title:'새 프로필'})):null,
    !activeProfile?.displayName?.trim()?el('label',{class:'field profile-name-field'},el('span',{},'여행자 이름',el('small',{text:'실명 대신 별명을 써 주세요.'})),nameInput):null,
    namePreview,resume,toggle,options,sharing),
    el('div',{class:'setup-actions'},
    retry,start,
    load,
    onHallOfFame&&button('명예의 전당',onHallOfFame,'secondary full-width hall-open-button',{id:'open-hall-of-fame'}),
    !sharing&&!storageAvailable?el('p',{class:'local-note',text:'기기 저장을 사용할 수 없습니다.'}):null));
  const preview=el('div',{class:'hero-card-fan','aria-hidden':'true'},[['I','대명사','PRONOUN'],['make','동사','VERB'],['stories','명사','NOUN']].map(([word,pos,type],i)=>el('div',{class:`hero-word-card pos-${type} fan-${i}`},el('span',{text:pos}),el('strong',{text:word}),el('small',{text:'10  ◇'}))));
  const brand=el('a',{class:'brand-small',href:'#lobby',text:'SYNTAX ATLAS'});
  brand.draggable=false;
  const header=el('header',{class:'topbar lobby-topbar'},brand,
    el('nav',{},soundButton(),fullscreenButton({entry:true}),el('span',{class:'lobby-install'},appInstallButton()),
      button('QR 공유',e=>openClassroom(e.currentTarget,{direct:true}),'quiet quick-qr'),
      button('내 기록',onRecords,'quiet quick-records'),
      button('메뉴',e=>openClassroom(e.currentTarget,{onRecords,onSettings}),'quiet lobby-menu'),
      button('설정',onSettings,'quiet lobby-settings',{'aria-label':'설정',title:'설정'})));
  const regions=el('div',{class:'chapter-preview region-summary',role:'img','aria-label':'11개 지역, 50번의 전투'},
    '11 REGIONS　',el('span',{text:'✦'}),'　50 BATTLES');
  root.replaceChildren(header,
    el('main',{class:'lobby'},el('section',{class:'hero'},el('div',{class:'eyebrow hero-eyebrow'},el('span',{class:'tiny-diamond'}),'SENTENCE BECOMES POWER'),el('h1',{},'Syntax',el('br'),el('span',{text:'Atlas'})),el('p',{class:'hero-description',text:'영문장 덱빌딩 로그라이트'}),preview,
    regions),setup),
    el('footer',{class:'lobby-footer',lang:'en'},
      el('span',{class:'lobby-slogan',text:'Every world begins with a word.'}),
      onSandbox&&button('문장 샌드박스 ↗',onSandbox,'quiet',{lang:'ko'}),
      el('small',{class:'lobby-signature'},'Developed by ',el('span',{text:'YeomT'}))));
  void readProgress();
  sceneBackdrop(root,'lobby','background',{full:true,next:lobbyDestination});
}
