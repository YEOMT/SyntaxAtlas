// Only public labels, visible inflections, card ordinals and visible resources
// enter this module. These are the pilot's fallible vocabulary and preferences,
// not the game's registry of allowed frames. No imports or scoring callback.
export const strategies={
 // target length, simple and extended candidate budgets, exchanges per turn,
 // window for joining clauses, number of discards to reserve to the final turns
 S1:[3,24,14,1,3,0], S2:[6,20,40,1,6,1], S3:[8,20,64,2,8,1],
 S4:[8,24,52,2,10,1], S5:[16,20,70,1,16,1]
};
const set=s=>new Set(s.split(' '));
const alone=set('go come run smile work change develop improve write think know help answer meet teach dream');
const giver=set('give make show teach bring lend send buy write');
const trans=set('have see make need want like help allow notice remember keep find show create improve develop change send know watch enjoy finish try write solve visit protect discover answer buy meet teach bring lend invite accept admire reject reduce achieve expect clean picture give take read');
const describer=set('be feel become');
const recipient=set('i you he she we they child teacher friend student');
const third=set('he she it');
const content=set('think know see notice remember discover say');
const link=w=>['and','because','when'].includes(w.key);
const adj=w=>w.pos==='ADJECTIVE';
const pron=w=>w.pos==='PRONOUN';
const noun=w=>w.pos==='NOUN';
const subject=w=>pron(w)||noun(w);
const verb=w=>w.pos==='VERB'&&!['will','can'].includes(w.key);
const byKey=k=>w=>w.key===k;
const present=(w,key)=>w.key==='be'?(key==='i'?'am':third.has(key)?'is':'are'):third.has(key)?'third':'present';
const bare=w=>w.key==='be'?'base':'present';
const past=(w,key)=>w.key==='be'?(key==='i'||third.has(key)?'was':'were'):'past';
const choose=(w,ending)=>w.forms.find(x=>x.id.endsWith('.'+ending))?.id;
const removeUsed=(words,cards)=>words.filter(w=>!cards.some(c=>c.index===w.index));

// Local construction, never trial submissions. Each candidate owns its slots.
function construct(pool,rotation){
 const row=[],available=[...pool];
 function take(filter,ending){
  const p=typeof filter==='string'?byKey(filter):filter;
  const possible=available.filter(w=>p(w)&&(!ending||choose(w,ending)));
  if(!possible.length)return;
  const w=possible[rotation%possible.length];
  available.splice(available.indexOf(w),1);
  row.push({...w,formId:ending?choose(w,ending):w.forms[0].id});
  return w;
 }
 const has=p=>available.some(p);
 const quality=()=>{
  if(!has(adj))return;
  take('very')||take('really')||take('too');
  return take(adj,'base')||take(adj);
 };
 function object(expand=false,person=false,thing=false){
  if(person)return take(w=>pron(w)&&recipient.has(w.key),'object');
  if(thing&&!has(noun))return;
  if(!has(noun)||!thing&&rotation%3===1&&has(pron))return take(pron,'object');
  if(expand){
   const det=take('the')||take('a','a')||take(pron,'possessive');
   quality();
   if(det)return take(noun,'singular');
  }
  return take(noun,'plural')||take(noun,'singular');
 }
 const predicate=(v,expand)=>{
  if(!v)return;
  if(describer.has(v.key))return quality()||object(expand);
  if(trans.has(v.key)&&(!alone.has(v.key)||has(subject)&&expand))return object(expand);
  return alone.has(v.key);
 };
 function start(s,v,mode){
  let key=s?.key;
  if(s){
   if(noun(s)){
    if(!take(w=>w===s,'plural')){
     if(!take(w=>w===s,'singular'))return;
     key='it';
    }else key='they';
   }else if(!take(w=>w===s,'subject'))return;
  }
  const ending=mode==='FUTURE'&&take('will','base')?bare(v):
   mode==='PROGRESSIVE'&&v.key!=='be'&&take('be',present({key:'be'},key))?'ing':
   mode==='PERFECT'&&v.key!=='have'&&take('have',third.has(key)?'third':'present')?'pp':
   mode==='WOULD'&&(take('will','would')||take('can','could'))?bare(v):
   !s?bare(v):mode==='PAST'?past(v,key):present(v,key);
  return take(w=>w===v,ending);
 }
 return {row,take,start,object,predicate,quality,has};
}

function compact(words,mode,limit){
 const candidates=[];
 const subjects=words.filter(subject).sort((a,b)=>Number(pron(b))-Number(pron(a)));
 const verbs=words.filter(verb);
 // Preserve a separate imperative budget even if all subjects consume a
 // necessary object. Prefer an explicit subject when both readings work.
 for(const s of subjects){
  for(const v of verbs){
   const c=construct(words,0);
   if(c.start(s,v,mode)&&c.predicate(v))candidates.push({cards:c.row,kind:s?'basic':'command'});
   if(candidates.length>=limit)break;
  }
  if(candidates.length>=limit)break;
 }
 const beforeCommands=candidates.length;
 for(const v of verbs){
  const c=construct(words,0);
  if(c.start(null,v)&&c.predicate(v))candidates.push({cards:c.row,kind:'command'});
  if(candidates.length>=beforeCommands+6)break;
 }
 return candidates;
}

function extend(words,view,offer,limit){
 const {style,phase,active,ice,gear,comma}=view;
 const subjects=words.filter(subject),verbs=words.filter(verb);
 if(!verbs.length||!subjects.length)return;
 const has=k=>words.some(w=>w.key===k);
 const more=style!=='S1';
 const modes=['PRESENT','PAST','PERFECT','FUTURE','PROGRESSIVE'];
 for(let i=0;i<limit;i++){
  const s=subjects[i%subjects.length],v=verbs[(i+Math.floor(i/subjects.length))%verbs.length];
  const mode=phase||modes[(i+view.turn)%modes.length];
  const draft=(k,m=mode)=>{
   const c=construct(words,i);
   return k&&c.start(s,k,m)?c:null;
  };
  if(i<subjects.length+2){
   const d=draft(verbs.find(w=>giver.has(w.key)),phase||'PAST');
   if(d?.object(false,true)&&d.object(true,false,true))offer(d.row,'give');
   const a=draft(verbs.find(w=>['make','find','keep'].includes(w.key)));
   if(a?.object()&&a.quality())offer(a.row,'describe');
   if(ice||active==='FROST_CRYSTAL_LOCK'){
    const copula=verbs.find(w=>w.key==='be');
    for(const type of ['as','degree','compare']){
     const x=draft(copula,'PAST');
     if(!x)break;
     const ok=type==='as'? (x.take('twice'),x.take('as')&&x.take(adj)&&x.take('as')&&x.object()):
       type==='compare'?x.take(adj,'comparative')&&x.take('than')&&x.object():
       x.take('too')&&x.take(adj)||x.take(adj)&&x.take('enough');
     if(ok)offer(x.row,'compare');
    }
    for(const marker of ['more','most']){
     const t=draft(verbs.find(w=>trans.has(w.key)),'PAST');
     if(t?.take(marker)&&t.take(noun,'plural')){
      t.take('twice');offer(t.row,'compare');
     }
    }
   }
  }
  const c=draft(v);if(!c)continue;
  if(more&&['like','want','need','try','remember','enjoy','finish'].includes(v.key)&&i%3===0){
   const inf=['need','want'].includes(v.key)||!['enjoy','finish'].includes(v.key)&&i%2>0;
   if(!inf||c.take('to')){
    const obj=c.take(w=>verb(w)&&w.key!=='be',inf?'present':'ing');
    if(c.predicate(obj,true))offer(c.row,inf?'infinitive':'gerund');
   }
   continue;
  }
  if(content.has(v.key)&&has('that')&&c.take('that')){
   const sub=compact(removeUsed(words,c.row),'PRESENT',2).find(z=>z.kind==='basic');
   if(sub)offer([...c.row,...sub.cards],'content');
   continue;
  }
  if(!c.predicate(v,more))continue;
  if(ice)c.take('twice');
  if(more&&!ice)c.take('now')||c.take('again')||c.take('fast')||c.take('soon');
  offer(c.row,'extend');
  const rest=removeUsed(words,c.row);
  if(more||active==='CLAUSE_LINK_SHIELD'){
   const word=rest.find(link);
   if(word){
    const tail=compact(rest.filter(w=>w!==word),'PAST',3).find(z=>z.kind==='basic');
    if(tail)offer([...c.row,{...word,formId:word.forms[0].id},...tail.cards],'link');
   }
   if(noun(s)){
    const rel=construct(rest,i);
    if((rel.take('that')||rel.take('who')||rel.take('which'))&&rel.predicate(rel.take(verb,'past')))
     offer([c.row[0],...rel.row,...c.row.slice(1)],'relative');
   }
   if(comma&&(gear.includes('moonstone')||style==='S3'||style==='S5'||active.startsWith('FATE'))){
    const prefix=construct(rest,i);
    if(prefix.predicate(prefix.take(verb,'ing')))offer([...prefix.row,...c.row],'participle',prefix.row.length);
    if(has('if')&&(has('will')||has('can'))){
     const result=draft(v,'WOULD');
     if(result?.predicate(v,true)){
      const head=construct(removeUsed(words,result.row),i);
      if(head.take('if')&&head.take(pron,'subject')&&head.predicate(head.take(verb,'past')))
       offer([...head.row,...result.row],'condition',head.row.length);
     }
    }
   }
  }
 }
}

export function options(view){
 const [target,base,extension]=strategies[view.style];
 const {words,phase,active,gear,prefix,ice}=view,linked=prefix>0;
 const join=linked?words.find(link):null;
 if(linked&&!join)return [];
 const pool=words.filter(w=>w!==join);
 const list=new Map(),seen=view.rejected;
 function offer(cards,kind,comma=0){
  if(!cards.length||linked&&(kind==='command'||comma))return;
  if(join)cards=[{...join,formId:join.forms[0].id},...cards];
  const len=cards.length+prefix;
  if(len>24)return;
  const key=cards.map(w=>w.formId).join('/')+'#'+comma;
  if(seen.includes(key)||list.has(key))return;
  const has=k=>cards.some(w=>w.key===k);
  // Preferences use visible cues and grammar goals only, never estimated damage.
  const phaseFit=!phase||kind!=='command'&&(phase!=='FUTURE'||has('will'));
  const advances=active==='SVOO_VEIL'?kind==='give':active==='TIME_GOLEM'?phaseFit:
    active==='CLAUSE_LINK_SHIELD'?kind==='link':active==='DUAL_RELATIVE_SEAL'?kind==='relative':
    active==='LIBRARY_REGENERATION'?kind==='content':active==='EMBER_SCALE_SHIELD'?['gerund','participle'].includes(kind):
    active.startsWith('FATE')?['participle','condition'].includes(kind):false;
  const bias=Math.min(len,target)*2-Math.max(0,len-target)*(target<=4?3:0.25);
  const extras=cards.reduce((v,w)=>v+(ice&&w.crystal?16:0)+(w.polish?1:0)
    +(w.pos==='ADJECTIVE'&&gear.includes('roseQuartz')?1:0)
    +(w.pos==='ADVERB'&&gear.includes('adverbs')?1:0),0);
  const topic=view.focus.includes(kind)&&view.style==='S3';
  const rank=bias+extras+(kind==='command'?-6:0)+(topic?8:0)+(advances?20:0)
   +(gear.includes('svoo')&&kind==='give'?3:0)+(gear.includes('svoc')&&kind==='describe'?3:0);
  list.set(key,{cards,comma,kind,key,rank,advances});
 }
 const mode=phase||(gear.includes('past')?'PAST':'PRESENT');
 for(const {cards,kind} of compact(pool,mode,base))offer(cards,kind);
 extend(pool,view,offer,extension);
 return [...list.values()].sort((a,b)=>b.rank-a.rank);
}

export function decide(view){
 const [target,base,extra,exchanges,window,reserve]=strategies[view.style];
 const {phase,gear,prefix,remaining,discards,room,ops,words,ice,active,style}=view;
 const important=['will','have','be','and','because','that','who','which','very'];
 if(active==='SVOO_VEIL')important.unshift(...giver);
 if(ice)important.unshift('as','twice','more','too');
 if(phase==='FUTURE')important.unshift('will');
 const seek=important.filter(k=>!words.some(x=>x.key===k));
 const candidates=options(view);
 const best=candidates[0],kept=new Set(best?.cards.map(x=>x.index));
 const details={considered:candidates.length,attemptBudget:[base,extra],choice:best?.kind,
   alternatives:candidates.slice(0,3).map(c=>c.kind),likelyGoal:!!best?.advances};
 const pick=(type,reason,more)=>({type,reason,...more,details});
 // Implementation may have only a few cards to choose in an operation.
 // These lists are taken from the same public picker sorted by label.
 const op=ops.find(o=>o.costs.length===0||o.costs.some(id=>!kept.has(id)));
 if(op && (!best||best.cards.length<target||style==='S4'||active&&!best.advances)){
  const priority=x=>seek.includes(x.key)?40-seek.indexOf(x.key):x.pos==='VERB'?4:pron(x)?3:0;
  const targets=op.pool.slice().sort((a,b)=>priority(b)-priority(a)).slice(0,op.count).map(x=>x.index);
  return pick('OP','visible support',{source:op.index,targets,cost:op.costs.find(id=>!kept.has(id))});
 }
 const small=best&&best.cards.length+prefix<Math.min(6,target);
 const missingPhase=phase==='FUTURE'&&!best?.advances;
 const missingGoal=active==='SVOO_VEIL'&&!best?.advances||ice&&!best?.cards.some(w=>w.crystal)||missingPhase;
 const tryExchange=discards>0&&(view.exchanged<exchanges||!best&&remaining===1)&&
  (!best||remaining>1&&(discards>reserve||active));
 if(tryExchange&&(!best||missingGoal||small&&view.hp>110&&room<3)){
  const candidates=view.hand.filter(w=>!kept.has(w.index)&&!w.crystal);
  const discard=candidates.filter(w=>!important.includes(w.key)||w.sealed).map(x=>x.index);
  if(!discard.length&&!best&&candidates.length)discard.push(candidates.at(-1).index);
  if(discard.length)return pick('EXCHANGE',best?missingGoal?'seek goal':'extend':'no clause',{discard});
 }
 if(!best&&!prefix){
  const cause=view.rejected.length?'unsupported alternative':!words.some(verb)?'missing verb':
   !words.some(subject)?'missing arguments':'bounded search';
  return pick('PREPARE','search exhausted',{cause,resource:discards?'retained cards':'no exchanges'});
 }
 // Limit passive waiting. Never hold for length when a short option exists
 // at the end of a fight. Keep a visible connector to join another clause.
 if(best&&remaining>3&&!prefix&&view.hp>110&&room>=2&&small&&!phase&&!active&&view.waited===0)
  return pick('PREPARE','collect',{cause:'seek longer hand'});
 const hold=style==='S5'&&view.hp>110&&!active&&remaining>=3&&best&&!best.comma&&best.kind!=='command'&&
   best.cards.length>=4&&best.cards.length+prefix<window&&words.some(w=>link(w)&&!kept.has(w.index));
 return pick(hold?'HOLD':'ATTACK',hold?'retain clause':best?'construct':'use existing clause',{proposal:best});
}
