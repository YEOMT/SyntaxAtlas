import {equippedRuneNode,runeFxRoom} from './runeFX.js';
import {runeFxProfile} from './runeFxProfiles.js';
import {scoreFeedback} from '../engine/scoreFeedback.js';
import {comboFeel,meaningfulComboEvent,runeFeel} from '../engine/comboFeel.js';

/** Bounded WAAPI overlays. Only physical evidence IDs from the committed score event are read. */
export function createScoreEffects(root,display=()=>({})){
 let settings={},seen=new Set(),animations=new Set(),particles=new Set();
 const pool=[],cards=new Map();
 const staticMode=()=>settings.effectsOff||settings.reducedMotion||root.ownerDocument.defaultView.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const release=n=>{particles.delete(n);n.remove();if(pool.length<48&&!pool.includes(n))pool.push(n);};
 const animate=(node,frames,options)=>{
  if(!node?.animate||staticMode())return;
  const timing={duration:280,easing:'ease-out',...options};timing.duration/=settings.speed??1;if(timing.delay)timing.delay/=settings.speed??1;
  let a;
  try{a=node.animate(frames,timing);}catch{return;}
  animations.add(a);
  a.finished.catch(()=>{}).finally(()=>{animations.delete(a);a.cancel();});return a;
 };
 // Read every rectangle before writing. Use the visible portion of each row,
 // even when the sentence pane scrolls above a fixed control rail.
 const stitch=(ids,cue)=>{
   const pane=root.querySelector('.combat-sentence');
   if(!pane||staticMode())return;
   const clip=pane.getBoundingClientRect(),doc=root.ownerDocument;
   const rows=[];
   for(const id of ids){
     const card=cards.get(id);
     if(!card||card.hidden)continue;
     const r=card.getBoundingClientRect();
     if(!r.width||r.top>=clip.bottom||r.bottom<=clip.top||r.right<=clip.left||r.left>=clip.right)continue;
     let row=rows.find(q=>Math.abs(q.top-r.top)<r.height*.4);
     if(!row)rows.push(row={top:r.top,left:clip.right,right:clip.left,bottom:0,cards:[]});
     row.left=Math.min(row.left,Math.max(clip.left,r.left));
     row.right=Math.max(row.right,Math.min(clip.right,r.right));
     row.bottom=Math.max(row.bottom,Math.min(clip.bottom,r.bottom));
     row.cards.push(card);
   }
   const total=cue.lockDurationMs*(settings.speed??1);
   if(!total)return;
   const peak=cue.lockDelayMs/cue.lockDurationMs;
   let firstLine;
   rows.forEach((row,index)=>{
     const gap=Math.min(24,.34*total/Math.max(1,row.cards.length-1));
     row.cards.forEach((card,i)=>{
       const visual=card.querySelector('.card-motion')??card;
       animate(visual,[{transform:'none'},{transform:'translateY(-4%)',...(!cue.lowBudget&&{filter:'brightness(1.13)'}),offset:.46},{transform:'none'}],
         {duration:total-gap*(row.cards.length-1),delay:i*gap});
     });
     const draw=(cls,style,frames)=>{
       const n=doc.createElement('i');
       n.className=cls;n.setAttribute('aria-hidden','true');
       Object.assign(n.style,{position:'fixed',pointerEvents:'none',zIndex:85,top:row.bottom-2+'px',...style});
       (doc.fullscreenElement??doc.body).append(n);particles.add(n);
       const remove=()=>{n.remove();particles.delete(n);};
       const a=animate(n,frames,{duration:total,easing:'linear'});
       if(a)a.finished.then(remove,remove);else remove();
       if(cls==='completion-stitch')firstLine??=a;
     };
     draw('completion-stitch',{left:row.left+'px',height:'2px',width:row.right-row.left+'px',transformOrigin:'0 50%',background:'#b4ffe2',boxShadow:'0 0 7px #32f4c3'},
       [{transform:'scaleX(0)',opacity:0},{offset:peak,transform:'scaleX(1)',opacity:1},{opacity:0,transform:'scaleX(1)'}]);
     if(index===rows.length-1&&!cue.lowBudget)draw('sentence-spark',{left:row.right-12+'px',top:row.bottom-12+'px',width:'15px',height:'15px',background:'#fffedc',clipPath:'polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%)'},
       [{opacity:0},{offset:.5,opacity:0,transform:'scale(.25)'},{offset:peak,opacity:1,transform:'scale(1.45)'},{opacity:0,transform:'scale(.45)'}]);
   });
   return firstLine;
 };
 const clear=()=>{cards.clear();for(const a of animations)a.cancel();animations.clear();for(const n of particles)n.remove();particles.clear();root.querySelectorAll('.evidence-static,.combo-static').forEach(n=>n.classList.remove('evidence-static','combo-static'));root.querySelectorAll('[data-feedback]').forEach(n=>{delete n.dataset.feedback;delete n.dataset.comboTier;n.style.removeProperty('color');n.style.removeProperty('text-shadow');});};
 return {
  card(id){return cards.get(id);},
  begin(options){
   clear();seen.clear();settings=options;
   // The board is locked until the replay ends.
   for(const n of root.querySelectorAll('.combat-sentence [data-card-id]'))cards.set(n.dataset.cardId,n);
  },
  score(event,count,cue){
   const key=cue?.displayEventKey??event.eventId;
   if((cue?.replaySessionId!=null&&cue.replaySessionId!==settings.replaySessionId)||seen.has(key))return;
   seen.add(key);
   const feedback=scoreFeedback(event),meaningful=meaningfulComboEvent(event),feel=comboFeel(cue?.bonusOrdinal??count);
   const score=display().score??root.querySelector('[data-presentation="score"]'),label=display().label??root.querySelector('[data-presentation="label"]');
   const rune=feedback.kind==='rune'&&equippedRuneNode(root,event),color=feedback.kind==='rune'?(runeFxProfile(event.sourceId,event)?.color??getComputedStyle(rune??root).getPropertyValue('--rune-color').trim())||feedback.color:feedback.color;
   // Both tags stay at their measured size. Only the overlay pulses the digits.
   if(label){
    const weight=rune?runeFeel(event.runeRarity??rune.dataset.rarity,event.runeLevel):1;
    label.dataset.feedback=feedback.kind;
    label.style.color=color;
    label.style.textShadow=feedback.delta>0?`0 0 ${meaningful?Math.min(12,feel.glow*weight):3}px ${color}`:'';
   }
   if(feedback.delta<=0)return;
   let hidden=0;const ids=[...new Set(event.highlightCardIds??[])];
   if(cue?.fullLock)return stitch(ids,cue);
   ids.forEach((id,i)=>{
    const card=cards.get(id);
    if(!card||card.hidden){hidden++;return;}
    const visual=card.querySelector('.card-motion')??card;visual.classList.add('evidence-static');
    if(feedback.kind==='rune')card.style.setProperty('--evidence-rune',color);
    // Time each argument as a phrase, not as independent words.
    const role=event.phase==='MAIN_FRAME'&&card.dataset.argumentRole;
    const delay=role==='IO'?0:role==='DO'?Math.min(100,(cue?.actualDurationMs??270)*(settings.speed??1)*.38):Math.min(90,i*18);
    if(role)animate(card,[{filter:'brightness(1)'},{filter:'brightness(1.14) drop-shadow(0 0 4px '+(role==='IO'?'#ffc767':'#60e8ff')+')'},{filter:'brightness(1)'}],{duration:155,delay});
    if(cue?.lowBudget&&ids.length>5&&!role)return; // retain every outline, avoid 24 simultaneous layers
    animate(visual,[{transform:'translateY(0) scale(1) rotate(0)'},{transform:'translateY(1px) scale(.97)',offset:.18},{transform:`translateY(${meaningful?-4:-2}px) scale(${meaningful?1.045:1.02}) rotate(${meaningful?(i%2?1.2:-1.2):0}deg)`,offset:.46},{transform:'translateY(1px) scale(.99) rotate(0)',offset:.72},{transform:'translateY(0) scale(1) rotate(0)'}],{duration:role?160:280,delay});
   });
   const summary=root.querySelector('[data-presentation="sentence-summary"]');if(hidden&&summary){summary.classList.add('evidence-static');summary.dataset.evidenceCount=String(hidden);}
   // Rune arrivals already illuminate the digits in their own colour. Keep the
   // remaining budget available to the next rune instead of adding gold dust.
   if(feedback.kind==='rune')return;
   // Only a positive, committed physical WORD contribution can produce polish feedback.
   if(event.phase==='CARD_BASE'&&event.after>event.before){
    const level=event.polishBonus>0?Math.min(3,event.polishLevel):0,target=!cue?.lowBudget&&score?.getBoundingClientRect();
    for(const id of ids){const card=cards.get(id);if(!card)continue;
     const badge=card.querySelector('.polish-badge'),visual=card.querySelector('.card-motion')??card;
     if(level&&!cue?.lowBudget)animate(visual,[{filter:'brightness(1)'},{filter:`brightness(${1.2+level*.12})`,boxShadow:`0 0 ${6+level*3}px #e8c579`,offset:.4},{filter:'brightness(1)'}],{duration:240});
     animate(badge,[{filter:'brightness(1)'},{filter:'brightness(1.8)',textShadow:'0 0 6px #f5d78d',offset:.4},{filter:'brightness(1)'}],{duration:260});
     if(!target||staticMode()||cue?.lowBudget||card.hidden)continue;
     const from=card.getBoundingClientRect(),available=Math.min(level||1,runeFxRoom(root.ownerDocument));
     const clip=root.querySelector('.combat-sentence')?.getBoundingClientRect();
     const x=from.left+from.width/2,y=from.top+6;
     if(!from.width||!from.height||!clip||x<clip.left||x>clip.right||y<clip.top||y>clip.bottom)continue;
     for(let i=0;i<available;i++){const n=pool.pop()??document.createElement('i');n.className='combo-particle '+(level?'polish-score-particle':'word-score-particle');n.dataset.cardId=id;n.setAttribute('aria-hidden','true');n.style.left=(from.left+from.width/2)+'px';n.style.top=(from.top+6)+'px';n.style.background='#ead091';(document.fullscreenElement??document.body).append(n);particles.add(n);
      const dx=target.left+target.width/2-from.left-from.width/2,dy=target.top+target.height/2-from.top-6,a=animate(n,[{opacity:.8,transform:'translate(0,0) scale(1)'},{opacity:0,transform:`translate(${dx+i*3}px,${dy}px) scale(.3)`}],{duration:Math.min(240,(cue?.actualDurationMs??240)*(settings.speed??1))});if(a)a.finished.catch(()=>{}).finally(()=>release(n));else release(n);
     }
    }
   }
   if(!meaningful||staticMode()||!score||cue?.lowBudget)return;
   const rect=score.getBoundingClientRect();
   const available=Math.min(feel.particles,runeFxRoom(root.ownerDocument));
   for(let i=0;i<available;i++){
    const n=pool.pop()??document.createElement('i');n.className='combo-particle';n.setAttribute('aria-hidden','true');n.style.left=`${rect.left+rect.width/2}px`;n.style.top=`${rect.top+rect.height/2}px`;
    // Deterministic geometry avoids touching either game or presentation RNG.
    const angle=(i*137.5+count*31)*Math.PI/180,distance=18+feel.tier*5+(i%3)*4;
    (document.fullscreenElement??document.body).append(n);particles.add(n);
    const a=animate(n,[{transform:'translate(0,0) scale(1)',opacity:.8},{transform:`translate(${Math.cos(angle)*distance}px,${Math.sin(angle)*distance}px) scale(.2)`,opacity:0}],{duration:300});
    if(a)a.finished.catch(()=>{}).finally(()=>release(n));else release(n);
   }
  },
  clearEvidence(){root.querySelectorAll('.evidence-static').forEach(n=>n.classList.remove('evidence-static'));root.querySelectorAll('.presentation-highlight').forEach(n=>n.style.removeProperty('--evidence-rune'));},
  pause(paused){for(const a of animations)paused?a.pause():a.play();},
  clear,
 };
}
