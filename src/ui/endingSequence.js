import {ENDING_PRESENTATION,ENDING_STAGES} from './endingConfig.js';

/** One cancellable presentation clock. It has no gameplay, persistence or audio access. */
export function createEndingSequence({onStage=()=>{},onFrame=()=>{},onComplete=()=>{},durations=ENDING_PRESENTATION.durations,schedule=setTimeout,cancel=clearTimeout,now=()=>performance.now()}={}){
 const stages=ENDING_STAGES.filter(s=>Object.hasOwn(durations,s)),holds=new Set();
 let index=0,timer=null,last=now(),stageTime=0,activeTime=0,speed=1,closed=false;
 const stage=()=>stages[index],length=()=>Math.max(0,Number(durations[stage()])||0);
 const snapshot=()=>({stage:stage(),index,stageTime,duration:length(),progress:length()?Math.min(1,stageTime/length()):1,activeTime,speed:stage()==='parade'?speed:1,paused:holds.size>0,closed});
 const clear=()=>{if(timer!==null){cancel(timer);timer=null;}};
 const complete=()=>{if(closed)return;closed=true;clear();onComplete();};
 const frame=()=>{if(!closed)onFrame(snapshot());};
 const enter=()=>{if(stage()!=='parade')speed=1;onStage(stage(),snapshot());frame();};
 const advance=()=>{
  if(closed)return;const time=now(),delta=Math.max(0,time-last);last=time;
  if(holds.size)return;
  let real=delta;activeTime+=delta;
  while(!closed){
   const rate=stage()==='parade'?speed:1,remaining=Math.max(0,length()-stageTime),spent=Math.min(real,remaining/rate);
   stageTime+=spent*rate;real-=spent;
   if(stageTime+1e-7<length()){frame();break;}
   stageTime=length();frame();if(closed)break;
   if(++index>=stages.length){complete();break;}
   stageTime=0;enter();if(real<=0&&length()>0)break;
  }
 };
 const arm=()=>{if(closed||holds.size)return;last=now();timer=schedule(()=>{timer=null;advance();arm();},Math.max(0,Math.min(16,(length()-stageTime)/(stage()==='parade'?speed:1))));};
 const api={
  skip:complete,
  pause(reason='manual'){if(closed||holds.has(reason))return;advance();holds.add(reason);clear();frame();},
  resume(reason='manual'){if(closed||!holds.delete(reason))return;last=now();frame();if(!holds.size)arm();},
  setSpeed(value){if(closed||stage()!=='parade'||![1,2].includes(value))return false;advance();if(stage()!=='parade'||closed)return false;speed=value;clear();frame();arm();return true;},
  dispose(){if(closed)return;closed=true;clear();holds.clear();},
  get current(){return snapshot();},
 };
 if(!stages.length)complete();else{enter();arm();}
 return api;
}
