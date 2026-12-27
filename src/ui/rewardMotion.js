// Illustrations and sound are disposable. No gameplay action is owned by this layer.
import {el} from './dom.js';
import {createAtlasFx} from './atlasFx.js';
import {cardModel} from './models.js';
import {wordCard} from './cards.js';
import {rewardPlan} from '../services/cueBank.js';
import './rewardMotion.css';

const openSounds=['pack_fan','deal_1','deal_2','deal_3','face_1','face_2','face_3','uncommon','rare_glint',
  'rune_offer_1','rune_offer_2','rune_offer_3','rune_shimmer'];
const ownedSounds=['upgrade_draw','upgrade_lock','max_wave','equip','split','wind','petals','crescent','prism'];
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>1-(1-clamp(t))**3;
const reduce=options=>options.effectsOff||options.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
const decorative=()=>({'aria-hidden':'true',inert:true});

export function prepareReward(audio){
  audio?.prepareCues?.(openSounds);
}
let stopOpening,stopTransfer;
export function stopRewardMotion(){
  stopOpening?.();
  stopTransfer?.();
}

// scope owns one animation's frames, animations, observers and optional audio.
function scope(audio,settings,onStop){
  const owner=Symbol('reward');
  const events=new AbortController(),timers=[],animations=[];
  const speed=settings.speed||1;
  let finished=false;
  const finish=()=>{
    if(finished)return;
    finished=true;
    for(const timer of timers)clearTimeout(timer);
    for(const animation of animations)animation.cancel();
    onStop();
  };
  const stop=()=>{
    if(events.signal.aborted)return;
    events.abort();
    audio?.cancelCues?.(owner);
    finish();
  };
  const on=(target,event,fn,opts)=>target.addEventListener(event,fn,{...opts,signal:events.signal});
  on(document,'visibilitychange',stop);
  on(window,'pagehide',stop);
  on(window,'resize',stop);
  on(document,'fullscreenchange',stop);
  const later=(fn,ms)=>timers.push(setTimeout(fn,ms/speed));
  const cue=(id,ms=0,fallback='card')=>{
    if(!audio||document.hidden||events.signal.aborted)return;
    if(!audio.cue?.(id,{delayMs:ms/speed,owner})&&fallback){
      if(ms)later(()=>audio.play(fallback),ms);
      else audio.play(fallback);
    }
  };
  const animate=(node,frames,duration,delay=0)=>{
    if(node.animate)animations.push(node.animate(frames,{duration:duration/speed,delay:delay/speed,fill:'both',easing:'ease-out'}));
  };
  const schedule=cues=>{
    if(!audio||document.hidden||events.signal.aborted)return;
    const baseTime=audio.context?.currentTime??0;
    for(const {id,...options} of cues)audio.cue?.(id,{...options,owner,baseTime});
  };
  return {stop,finish,later,cue,animate,on,speed,schedule};
}

// The pointer must begin *and* end on a still candidate. A held tap
// still belongs to the reveal even after the natural animation finishes.
function openingInput(grid,opening,finish,inspect){
  const active=new AbortController(),held=new Set();
  const listen=(name,fn)=>grid.addEventListener(name,fn,{capture:true,signal:active.signal});
  const tile=target=>target.closest('.reward-choice');
  let press;
  listen('pointerdown',event=>{
    if(press&&!event.isPrimary){press.cancel=true;return;}
    const choice=tile(event.target);
    press=choice&&event.isPrimary&&event.button===0?{
      id:event.pointerId,x:event.clientX,y:event.clientY,choice,reveal:opening(event)
    }:null;
    if(press&&!press.reveal&&event.pointerType==='touch')inspect(choice);
  });
  listen('pointermove',e=>{
    if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>9)press.cancel=true;
  });
  listen('pointercancel',e=>{if(press?.id===e.pointerId)press.cancel=true;});
  listen('pointerup',e=>{
    if(press?.id!==e.pointerId)return;
    if(tile(e.target)!==press.choice||Math.hypot(e.clientX-press.x,e.clientY-press.y)>9)press.cancel=true;
    if(press.reveal&&!press.cancel)finish();
  });
  listen('click',e=>{
    const skip=press?.reveal||press?.cancel;
    press=null;
    if(!tile(e.target))return;
    if(skip||opening(e)){
      e.preventDefault();e.stopImmediatePropagation();
      if(!skip)finish();
    }
  });
  listen('keydown',e=>{
    if(!['Enter',' '].includes(e.key)||!tile(e.target))return;
    press=null;
    if(!e.repeat)held.delete(e.key);
    if(e.repeat||opening(e)){
      e.preventDefault();e.stopImmediatePropagation();
      held.add(e.key);
      finish();
    }
  });
  listen('keyup',e=>{
    if(held.delete(e.key)){e.preventDefault();e.stopImmediatePropagation();}
  });
  listen('pointerover',e=>{
    const t=tile(e.target);
    if(t&&!opening()&&e.pointerType==='mouse'&&!t.contains(e.relatedTarget))inspect(t);
  });
  // Touch focus may arrive after pointerup finishes the reveal and before
  // the matching click. It is still the skip gesture, not a new inspection.
  listen('focusin',e=>{
    const t=tile(e.target);
    if(t&&!press?.reveal&&!press?.cancel&&!opening())inspect(t);
  });
  return ()=>active.abort();
}

const seen=new Set();
function firstTime(id){
  if(seen.has(id))return false;
  seen.add(id);
  if(seen.size>96)seen.delete(seen.values().next().value);
  return true;
}

export function revealOffer(dialog,offer,{fresh,settings={},audio}={}){
  stopOpening?.();
  const grid=dialog.querySelector('.mixed-rewards');
  const choices=offer.choices;
  if(!grid||!choices.length)return ()=>{};
  const cards=choices.map((choice,i)=>{
    const tile=grid.children[i];
    return {choice,tile,art:tile.querySelector('.word-card,.service-symbol,.rune-art')};
  });
  const owner=Symbol('inspect');
  let last=-Infinity;
  const inspect=tile=>{
    const now=performance.now();
    if(now-last<150||document.hidden||!dialog.open||tile.querySelector('button')?.disabled)return;
    last=now;
    audio?.cue?.(tile.dataset.runeId?'rune_focus':'inspect',{owner});
  };
  let frame,canvas;
  const fx=scope(audio,settings,()=>{
    cancelAnimationFrame(frame);
    canvas?.remove();
    delete grid.dataset.opening;
    for(const {art,tile} of cards){
      if(art){art.style.removeProperty('transform');art.style.removeProperty('opacity');}
      tile.removeAttribute('data-unseen');
    }
  });
  // If painting is slow, queued timers cannot delay a new independent tap.
  // Compare to the gesture's start, never its later synthetic click.
  let deadline=Infinity;
  const opening=event=>{
    if(!grid.hasAttribute('data-opening'))return false;
    const when=Math.min(event?.timeStamp||Infinity,performance.now());
    if(when<deadline)return true;
    fx.stop();return false;
  };
  const detach=openingInput(grid,opening,fx.stop,inspect);
  const cleanup=()=>{
    if(stopOpening===cleanup)stopOpening=null;
    fx.stop();detach();
    audio?.cancelCues?.(owner);
  };
  stopOpening=cleanup;
  dialog.addEventListener('close',cleanup,{once:true});
  const acquisition=['gold','inspect'];
  if(choices.some(c=>c.kind==='CARD'))acquisition.push('take_card','deck_land');
  if(choices.some(c=>c.kind==='RUNE'))acquisition.push('rune_focus','equip');
  if(choices.some(c=>c.ownedLevel))acquisition.push(...ownedSounds);
  audio?.prepareCues?.(acquisition);
  if(!fresh||!firstTime(offer.offerId)||document.hidden||cards.some(c=>!c.art)){
    fx.stop();return cleanup;
  }
  const {runes,gap,cues,finishAt}=rewardPlan(choices,fx.speed);
  if(reduce(settings)){
    fx.schedule([{id:runes?'rune_shimmer':'pack_fan',delayMs:0,fallback:'operation'}]);
    return cleanup;
  }
  // The real grid, labels and all buttons remain fully laid out at all times.
  // Only the artwork moves, under a single transparent canvas in the dialog.
  canvas=el('canvas',{class:'reward-ink',...decorative()});
  const ctx=canvas.getContext('2d');
  if(!ctx||!ctx.roundRect){fx.stop();return cleanup;}
  const area=grid.getBoundingClientRect();
  const density=Math.min(devicePixelRatio,area.width<500?1:1.25);
  canvas.width=Math.ceil(area.width*density);canvas.height=Math.ceil(area.height*density);
  ctx.scale(density,density);
  const {tr,back,shine,burst,glyph,glow}=createAtlasFx(ctx);
  const vertical=cards.length>1&&cards[0].tile.offsetTop!==cards[1].tile.offsetTop;
  for(const row of cards){
    const a=row.art.getBoundingClientRect();
    const t=row.tile.getBoundingClientRect();
    const btn=row.tile.querySelector('button').getBoundingClientRect();
    Object.assign(row,{x:a.x-area.x+a.width/2,y:a.y-area.y+a.height/2,w:a.width,h:a.height,
      left:t.left-area.x,top:t.top-area.y,right:(vertical?btn.left:t.right)-area.left,bottom:(vertical?t.bottom:btn.top)-area.top,
      color:getComputedStyle(row.art).getPropertyValue('--rune-color').trim()||'#ffda8c'});
  }
  const average=key=>cards.reduce((sum,t)=>sum+t[key],0)/cards.length;
  const centerX=average('x'),centerY=average('y');
  grid.append(canvas);
  grid.dataset.opening='true';
  const start=performance.now();
  fx.schedule(cues);
  deadline=start+finishAt/fx.speed;
  const release=()=>{
    if(!grid.hasAttribute('data-opening'))return;
    delete grid.dataset.opening;
    for(const {tile,art} of cards){
      tile.removeAttribute('data-unseen');
      art.style.removeProperty('transform');art.style.removeProperty('opacity');
    }
  };
  fx.later(release,Math.max(0,finishAt-(performance.now()-start)*fx.speed));
  function paint(){
    const elapsed=(performance.now()-start)*fx.speed;
    ctx.clearRect(0,0,area.width,area.height);
    if(!dialog.open||!grid.isConnected){fx.stop();return;}
    // Let the face and accent tails ring out on natural completion. The
    // reveal owner can still interrupt them on selection, exit or hide.
    if(elapsed>=finishAt+285){fx.finish();return;}
    if(elapsed>=finishAt)release();
    for(const [i,row] of cards.entries()){
      const {choice,tile,art,x,y,w,h,color}=row;
      const age=elapsed-i*gap;
      const rune=choice.kind==='RUNE';
      const p=clamp(age/(rune?292:325));
      const z=1-ease(p);
      const q=clamp((age-82)/243);
      const sx=Math.max(.025,Math.abs(Math.cos(Math.PI*q)));
      const scale=rune?1-.55*z+.08*Math.sin(Math.PI*p*1.65)*p*(1-p)*5:1-.21*z;
      const dx=vertical||rune?0:(centerX-x)*z;
      const dy=(rune?h*.25:vertical?centerY-y:h*.13)*z;
      const angle=rune?0:(i-(cards.length-1)/2)*.11*z;
      const front=rune||q>=.5;
      if(elapsed<finishAt&&p<1){
        art.style.opacity=front?String(rune?clamp(p*3):1):'0';
        art.style.transform='translate('+dx+'px,'+dy+'px) rotate('+angle+'rad) scale('+scale*(rune?1:sx)+','+scale+')';
        if(front&&age>=0)tile.removeAttribute('data-unseen');else if(!tile.hasAttribute('data-unseen'))tile.dataset.unseen='true';
      }else if(art.style.opacity){
        art.style.removeProperty('transform');art.style.removeProperty('opacity');
        tile.removeAttribute('data-unseen');
      }
      ctx.save();
      if(!front){
        tr(x+dx,y+dy,()=>back(202,264),.95,w/202*scale*sx,angle,h/264*scale);
      }else{
        ctx.beginPath();ctx.rect(row.left,row.top,row.right-row.left,row.bottom-row.top);ctx.clip();
        if(rune){
          const radius=Math.min(w,h)*.62;
          tr(x,y,()=>{
            glow(0,0,radius*1.6,color,.28);
            glyph(0,0,radius,age*.002,color);
          },Math.sin(Math.PI*clamp(age/450))*.8);
        }else{
          tr(x+dx,y+dy,()=>shine(w,h,(age-255)/225,choice.rarity==='RARE'?'#fff1a997':'#ffffff90'),1,scale*sx,angle,scale);
          if(choice.rarity==='RARE'){
            tr(x,y,()=>glyph(0,0,Math.max(w,h)*.58,age*.001,'#ffda8c'),.62*Math.sin(Math.PI*clamp((age-196)/378)));
            burst(x,y-h*.35,(age-304)/1000,w*.72,10,'#ffe7a3',.21,.5);
          }
        }
      }
      ctx.restore();
    }
    frame=requestAnimationFrame(paint);
  }
  paint();
  return cleanup;
}

// Snapshot the displayed source only. The post-command check below reads
// instance identities from the committed inventory, even across a stage change.
export function captureReward(command,before){
  if(!before?.reward||before.status!=='REWARD'||before.reward.resolved||
    command.offerId!==before.reward.offerId||!['CHOOSE_REWARD','SKIP_REWARD'].includes(command.type))return;
  const node=[...document.querySelectorAll('dialog[open] .mixed-rewards [data-choice-id]')]
    .find(tile=>tile.dataset.choiceId===command.choiceId);
  const face=node?.querySelector('.word-card,.rune-art,.service-symbol');
  const rect=face?.getBoundingClientRect();
  return {offerId:command.offerId,choiceId:command.choiceId,sourceRect:rect?.width?rect.toJSON():null};
}

function notice(message,count){
  const number=el('span',{class:'transfer-deck',text:'덱 '+count+'장'});
  const node=el('div',{class:'reward-receipt',role:'status'},el('span',{text:message}),count!=null&&number);
  const host=document.fullscreenElement??document.body;
  host.append(node);
  // Use a vacant strip, never an action. In exceptionally short views the
  // current game state has priority over temporary decoration.
  const box=node.getBoundingClientRect();
  const occupied=[...document.querySelectorAll('#app button,#app input,#app a,#app summary,.toast.visible')]
    .map(n=>n.getBoundingClientRect()).filter(r=>r.width&&r.height&&box.left<r.right&&box.right>r.left);
  const area=window.visualViewport;
  const safeTop=box.top,safeBottom=(area?.height??innerHeight)-box.height-5;
  const y=[safeTop,...occupied.map(r=>r.bottom+4)].sort((a,b)=>a-b).find(y=>
    y>=safeTop&&y<=safeBottom&&!occupied.some(r=>r.top<y+box.height&&r.bottom>y));
  if(y==null)node.classList.add('receipt-voice-only');
  else node.style.top=y+'px';
  return {node,number,host,visible:y!=null};
}

export function showRewardResult(capture,command,before,after,result,{audio,settings={}}={}){
  if(!result?.ok||!before||!after||before.runId!==after.runId||after.revision<=before.revision||
     document.hidden||document.querySelector('dialog[open]'))return;
  const stage=after.progress.stageId;
  const grant=!before.entryGrants?.[stage]&&after.entryGrants?.[stage];
  const cards=[];
  const previous=before.activeCardIds,deck=after.activeCardIds;
  let message,cue,count,key;
  const added=id=>!before.cardInstances[id]&&deck.includes(id)&&!!after.cardInstances[id];
  if(grant?.applied&&grant.cardInstanceIds?.length&&grant.cardInstanceIds.every(added)){
    for(const id of grant.cardInstanceIds)cards.push(cardModel(after.cardInstances[id],null,after,after.wordPolishPolicy));
    message='입장 보충 · '+cards.map(c=>c.surface).join(' · ');
    cue='grant';count=deck.length;key=grant.entryGrantId??stage;
  }else if(capture&&capture.offerId===before.reward?.offerId&&capture.choiceId===command.choiceId&&
    after.status!=='REWARD'){
    const choice=before.reward.choices.find(c=>c.choiceId===command.choiceId);
    key=capture.offerId;
    if(command.type==='SKIP_REWARD'&&after.economy.gold-before.economy.gold===before.reward.skipGold){
      message='+'+before.reward.skipGold+' 골드';cue='gold';
    }else if(choice?.kind==='CARD'&&deck.length===previous.length+1){
      const id=deck.find(added);
      if(!id||after.cardInstances[id].cardDefId!==choice.cardDefId)return;
      const card=cardModel(after.cardInstances[id],null,after,after.wordPolishPolicy);
      cards.push(card);
      message=card.surface+' 획득';cue='take_card';count=deck.length;
    }else if(choice?.serviceKind==='REMOVE'&&choice.targetCardIds?.includes(command.targetCardInstanceId)&&
      deck.length===previous.length-1&&!after.cardInstances[command.targetCardInstanceId]){
      message=cardModel(before.cardInstances[command.targetCardInstanceId],null,before,before.wordPolishPolicy).surface+' 제거';
      count=deck.length;
    }
  }
  if(!message||!firstTime('commit:'+before.runId+':'+key))return;
  stopTransfer?.();
  const {node,number,host,visible}=notice(message,count);
  const ghosts=[];
  const fx=scope(audio,settings,()=>{
    node.remove();
    for(const ghost of ghosts)ghost.remove();
    if(stopTransfer===fx.stop)stopTransfer=null;
  });
  stopTransfer=fx.stop;
  if(cue)fx.cue(cue,0,'operation');
  fx.later(fx.stop,1800*fx.speed);
  if(!visible||reduce(settings)||count==null)return;
  const target=number.getBoundingClientRect();
  const x=target.x+target.width/2,y=target.y+target.height/2;
  const src=capture?.sourceRect;
  const short=innerHeight<470;
  let delay=0;
  if(cards.length&&(cue==='grant'||src)){
    cards.forEach((card,i)=>{
      const ghost=wordCard(card,{readonly:true});
      ghost.setAttribute('aria-hidden','true');ghost.inert=true;
      ghost.classList.add('reward-transfer');
      host.append(ghost);ghosts.push(ghost);
      const {width:w,height:h}=ghost.getBoundingClientRect();
      const sx=src?src.x+src.width/2:innerWidth*.5+(i-(cards.length-1)/2)*Math.min(100,innerWidth*.2);
      const sy=src?src.y+src.height/2:Math.min(y+140,innerHeight*.36);
      const start=src?Math.min(1.4,src.width/w):.54;
      const at=(cx,cy,scale,tilt=0)=>'translate('+(cx-w/2)+'px,'+(cy-h/2)+'px) scale('+scale+') rotate('+tilt+'deg)';
      const travel=cue==='grant'?310:410;
      const offset=34*i;
      fx.animate(ghost,[{transform:at(sx,sy,start),opacity:1},
        {transform:at((x+sx)/2,Math.max(y,sy*.32+y*.68),start*.64,-9),opacity:.96,offset:.52},
        {transform:at(x,y,.14,5),opacity:0}],travel,offset);
      delay=Math.max(delay,travel+offset);
    });
    if(cue==='take_card')fx.cue('deck_land',delay);
  }
  fx.animate(number,[{transform:'scale(1)'},{transform:'scale('+(short?1.04:1.1)+')',color:'#fff4b4',filter:'brightness(1.45)'},{transform:'scale(1)'}],206,delay);
}
