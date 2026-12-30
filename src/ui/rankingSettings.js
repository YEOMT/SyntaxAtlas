import {el} from './dom.js';

export function rankingSettings(hall,id,onOff){
 const check=el('input',{type:'checkbox',disabled:true,'data-testid':'ranking-auto'});
 const alias=el('strong'),message=el('span',{role:'status'});
 const section=el('section',{class:'auto-rank'},
  el('label',{},check,'공용 랭킹 자동 참여'),alias,message,
  el('small',{text:'끄면 대기 중인 전송이 취소됩니다. 다시 켜면 다음 새 원정부터 참여합니다. 등록된 기록은 남으며 삭제는 운영자에게 문의하세요.'}));
 hall.preference(id).then(({allowed,alias:name})=>{
  alias.textContent=name?'내 공용 별칭 · '+name:'';
  check.checked=allowed&&hall.configured;
  check.disabled=!hall.configured||!hall.persistent;
  if(check.disabled)message.textContent='지금은 기기에만 기록합니다.';
 }).catch(()=>{message.textContent='설정을 읽지 못했습니다.';});
 check.onchange=async()=>{
  check.disabled=true;
  if(!check.checked)onOff();
  try{
   await hall.setParticipation(id,check.checked);
   message.textContent=check.checked?'다음 새 원정부터 참여합니다.':'기기에만 기록합니다.';
  }catch{message.textContent='참여 설정이 저장되지 않았습니다. 다시 확인하세요.';}
  finally{check.disabled=false;}
 };
 return section;
}
