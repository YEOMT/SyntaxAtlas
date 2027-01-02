import {el,button,modal} from './dom.js';
import {nicknameForInput} from '../../shared/unifiedHall.js';

const hint='실명 대신 한글·영문·숫자 1~12자로 별명을 정하세요.';
const nameField=value=>el('input',{class:'public-name',type:'text',autocomplete:'off',
 'aria-label':'공개 닉네임',value:nicknameForInput(value)??'',placeholder:'공개 닉네임'});

export function confirmPublicName(hall,profile,current){
 return new Promise(resolve=>{
  const input=nameField(profile.displayName),message=el('p',{role:'status',text:hint});
  let pending=false,busy=false;
  async function save(useName){
   if(busy||!current()||!view.dialog.open)return;
   if(useName&&!nicknameForInput(input.value)){message.textContent=hint;input.focus();return;}
   busy=true;
   try{
    pending=await hall.confirmNickname(profile.playerId,useName?input.value:null);
    view.close();
   }catch{message.textContent='설정을 저장하지 못했어요. 다시 시도하세요.';}
   finally{busy=false;}
  }
  const view=modal('공개 닉네임 확인',[
   el('p',{text:'이 별명이 공용 랭킹에 표시됩니다. 이 여행자가 세운 기존 기록도 확인되면 이름만 바뀝니다.'}),
   input,message
  ],{actions:[button('자동 별칭 유지',()=>save(false),'secondary'),button('이 이름 공개',()=>save(true),'primary')],
     onClose:()=>resolve(pending)});
 });
}

export function rankingSettings(hall,id,onOff,displayName,onChange){
 const check=el('input',{type:'checkbox',disabled:true,'data-testid':'ranking-auto'});
 const alias=el('strong'),message=el('span',{role:'status'});
 const section=el('section',{class:'auto-rank'},
  el('label',{},check,'공용 랭킹 자동 참여'),alias,message,
  el('small',{text:'끄면 대기 중인 전송이 취소됩니다. 다시 켜면 다음 새 원정부터 참여합니다. 등록된 기록은 남으며 삭제는 운영자에게 문의하세요.'}));
 const edit=el('div',{class:'edit-public-name',hidden:true});
 const field=nameField(displayName);
 const save=button('공개 이름 저장',async()=>{
  if(!nicknameForInput(field.value)){message.textContent=hint;field.focus();return;}
  save.disabled=true;
  try{
   const pending=await hall.confirmNickname(id,field.value);
   alias.textContent='공개 닉네임 · '+nicknameForInput(field.value);
   message.textContent=pending?'내 기록의 이름을 확인할 예정입니다.':'새 기록에 사용할 이름을 저장했어요.';
   if(pending)onChange?.();
  }catch{message.textContent='참여 설정과 별명을 확인해 주세요.';}
  finally{save.disabled=false;}
 },'secondary');
 edit.append(field,save,el('small',{text:hint}));
 if(id)section.append(edit);
 hall.preference(id).then(({allowed,alias:name,nickname})=>{
  alias.textContent=nickname?'공개 닉네임 · '+nickname:name?'내 공용 별칭 · '+name:'';
  if(nickname)field.value=nickname;
  edit.hidden=!allowed||!hall.configured||!hall.persistent;
  check.checked=allowed&&hall.configured;
  check.disabled=!hall.configured||!hall.persistent;
  if(check.disabled)message.textContent='지금은 기기에만 기록합니다.';
 }).catch(()=>{message.textContent='설정을 읽지 못했습니다.';});
 check.onchange=async()=>{
  check.disabled=true;
  if(!check.checked)onOff();
  try{
   await hall.setParticipation(id,check.checked);
   edit.hidden=!check.checked;
   message.textContent=check.checked?'다음 새 원정부터 참여합니다.':'기기에만 기록합니다.';
  }catch{message.textContent='참여 설정이 저장되지 않았습니다. 다시 확인하세요.';}
  finally{check.disabled=false;}
 };
 return section;
}
