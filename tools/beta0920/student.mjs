// Decisions use shown cards, the current goal and the public register. No future
// choice, draw order, RNG state, attack resolver or preview of actual scores.
export const builds = {
  B01: [['roseQuartz'],['svc','svoc'],'ADJECTIVE','storyteller','S2'],
  B02: [['adverbs'],['past','presentPerfect','sv','svc','svo'],'ADVERB','storyteller','S2'],
  B03: [['svoo'],['presentPerfect'],'give make have show teach','editor','S3'],
  B04: [['svoc'],['roseQuartz','gerund'],'make see find','editor','S3'],
  B05: [['relative'],['clauseLink'],'who which that','storyteller','S3'],
  B06: [['moonstone'],['unrealPresent'],'VERB','collector','S3'],
  B07: [['longSentence'],['handSize','malachite'],'and because','collector','S5'],
  B08: [['short'],['sv','svc','svo'],'VERB','herald','S1'],
  B09: [['pinkDiamond'],['presentPerfect','passive','relative'],'have be who','storyteller','S5'],
  B10: [['openingHand','discards','handSize','malachite','taaffeite'],[],'operation','editor','S4']
};

export function preferences({build,style}) {
  const [primary=[],secondary=[],card=''] = builds[build] ?? [];
  const bias = {
    S1: ['sv','svc','svo','short','perfectSentence'],
    S2: ['roseQuartz','adverbs','past','svc','svoc'],
    S3: ['svoc','svoo','gerund','infinitive','clauseLink','relative'],
    S4: ['openingHand','malachite','taaffeite','pinkDiamond','moonstone'],
    S5: ['longSentence','openingHand','handSize','malachite','clauseLink']
  }[style];
  const base = {longSentence:24,perfectSentence:16,roseQuartz:10,adverbs:12,presentPerfect:13,
    short:4,sv:6,svc:8,svo:10,svoc:8,infinitive:6,gerund:6,moonstone:13,pinkDiamond:13,
    clauseLink:14,polished:12,past:16,openingHand:17,malachite:14,taaffeite:15};
  const related = id => primary.includes(id)||secondary.includes(id);
  return {
    related, primary, secondary,
    relevant: ({key,pos}) => card===pos || card.split(' ').includes(key) ||
      (card==='operation' && key.startsWith('operation.')),
    weight: ({runeId,level=1}) => {
      const id=runeId.slice(5);
      return (base[id]??5) + (bias.includes(id)?10:0) + (related(id)?50:0) + 3*(level-1);
    }
  };
}

const sv = x=>x.frames.includes('frame.sv');
const tr = x=>x.frames.includes('frame.svo');
const giver = x=>x.frames.includes('frame.svoo');
const adj = x=>x.pos==='ADJECTIVE';
const pron = x=>x.pos==='PRONOUN';
const noun = x=>x.pos==='NOUN';
export const target = {S1:4,S2:7,S3:10,S4:9,S5:18};

// Generate finite candidate lists from visible lexical entries and inflections.
// A language-only audit accepts the first complete construction in heuristic
// order, then broadens the search. It never computes damage or probes the boss.
export function propose({words,n,phase,style,step,gear,build,prefix,canComma,alternate},accept) {
  const list = new Map();
  const prefer = (id,b) => gear.includes(id)||build===b;
  const short = style==='S1', advanced = ['S3','S4','S5'].includes(style);
  const want = target[style];
  const has = key=>words.some(x=>x.key===key);
  const goal = n===7 || n===12 || n===17 || n===27 || n===37 || n===42 || n===47;
  // Local deterministic tie variation, independent of the game RNG.
  let salt=step*1327+17;
  const random=()=> (salt=Math.imul(48271,salt)>>>0)/2**32;
  const keep = (cards,comma,priority=0) => {
    const total=cards.length+prefix;
    if(total>24||!cards.length||comma && !canComma)return;
    const hash=cards.map(c=>c.formId).join('/')+'#'+comma;
    const features=cards.reduce((v,c)=>v + (c.polish>0?1:0)
      + (adj(c) && prefer('roseQuartz','B01')?2:0)
      + (c.pos==='ADVERB' && prefer('adverbs','B02')?2:0)
      + (c.key==='have' && prefer('presentPerfect','B09')?2:0)
      + (c.formId.endsWith('.ing') && prefer('moonstone','B06')?2:0),0);
    const bias=short ? -Math.abs(total-4)*3 : Math.min(total,want) - Math.max(0,total-want)*0.2;
    const rank=priority+bias+features;
    if(!list.has(hash)||list.get(hash).rank<rank)list.set(hash,{cards:[...cards],comma,rank});
  };
  const attempts=goal||advanced?64:28;
  const checked=new Set();
  function test(limit) {
    for(const [hash,p] of [...list].sort(([,a],[,b])=>b.rank-a.rank)) {
      if(checked.has(hash))continue;
      checked.add(hash);
      if(accept(p))return p;
      if(checked.size>=limit)break;
    }
  }
  for(let i=0;i<attempts+96;++i) {
    if(i===attempts) {
      const found=test(4);
      if(found)return {...found,attempts:checked.size};
    }
    const rest=new Set(words),seq=[];
    let comma=0;
    function take(pred,form) {
      const options=[];
      for(const x of rest) {
        if(typeof pred==='string'?pred!==x.key:!pred(x))continue;
        const f=form?x.forms.find(f=>f.id.endsWith('.'+form)):x.forms[0];
        if(f)options.push([x,f.id]);
      }
      if(!options.length)return;
      const [x,formId]=options[Math.floor(random()*options.length)];
      rest.delete(x);
      seq.push({...x,formId});
      return x.key;
    }
    const any=p=>[...rest].some(p);
    function quality() {
      if(!any(adj))return;
      if(!short)take('very')||take('really')||take('too');
      return take(adj);
    }
    function nominal(subject=false) {
      if(any(pron)&&(!any(noun)||random()<(subject?.72:.39)))return take(pron,subject?'subject':'object');
      if(!any(noun))return;
      const det=!short&&random()<.72&&(take('the')||take('a','a')||take(pron,'possessive'));
      if(!det&&n===27)take('more');
      if(!short&&random()<.76)quality();
      if(!take(noun,det?'singular':'plural'))return;
      return det?'it':'they';
    }
    function clause() {
      const subject=nominal(true);
      if(!subject)return;
      const third=['it','he','she'].includes(subject),sing=third||subject==='i';
      const present=third?'third':'present';
      const past=phase?phase==='PAST':random()<(gear.includes('past')?.9:.5);
      const future=(phase==='FUTURE'||!phase&&!short&&random()<.58)&&take('will','base');
      if(phase==='FUTURE'&&!future)return;
      const perfect=(!phase||phase==='PAST')&&!short&&random()<.5&&take('have',future?'present':past?'past':present);
      const tense=perfect?'pp':future?'present':past?'past':present;
      if((n===7 || prefer('svoo','B03'))&&(!alternate||i%2===0)&&take(giver,tense))return take(pron,'object')&&nominal();
      if((n===42||advanced&&n>=38)&&take(x=>['see','think','know'].includes(x.key),tense)) {
        take('that');
        return clause();
      }
      if(prefer('svoc','B04')&&any(adj)&&take('make',tense))return nominal()&&quality();
      const be=(random()<.53||!any(tr)&&!any(sv))&&take('be',perfect?'pp':future?'base':past?(sing?'was':'were'):third?'is':subject==='i'?'am':'are');
      if(be&&n===27&&take('as'))return quality()&&take('as')&&nominal();
      if(be&&random()<.57&&quality())return true;
      if(be&&random()<.38&&take(tr,'pp'))return true;
      const t=be?'ing':tense;
      if(advanced&&take(x=>['need','like','want','try'].includes(x.key),t)) {
        if(take('to'))return take(sv,'present')||take('be','base')&&quality()||take(tr,'present')&&nominal();
        if(take(sv,'ing'))return true;
        return nominal();
      }
      if(random()<.8&&any(tr)) {
        const v=take(tr,t);
        if(!v||!nominal())return;
        if(v==='make'&&!short)quality();
        else if(['see','make'].includes(v)&&!short)take(sv,v==='see'?'ing':'present');
        return true;
      }
      if(take(sv,t))return true;
      return be&&(quality()||nominal());
    }
    if(prefix && !(take('and')||take('because')))continue;
    // Separate sensitivity branch only. The blue-crystal icons are visible.
    if(alternate&&n===27&&i%5!==4){
      const subject=nominal(true);
      if(!subject)continue;
      const singular=['it','he','she','i'].includes(subject);
      if(i%5===0){
        if(!take(tr,'past')||!(take('more')||take('most'))||!take(noun,'plural'))continue;
        take('twice');
      }else if(i%5===1){
        if(!take(sv,'past')||!take('twice'))continue;
      }else{
        if(!take('be',singular?'was':'were'))continue;
        if(i%5===2){
          if(!(take('too')&&take(adj)||take(adj)&&take('enough')))continue;
        }else if(i%10===3){
          take('twice');
          if(!take('as')||!take(adj)||!take('as')||!nominal())continue;
        }else if(!take(adj,'comparative')||!take('than')||!nominal())continue;
      }
      keep(seq,0,20*seq.filter(w=>w.crystal).length);
      if((take('and')||take('because'))&&clause())keep(seq,0,20*seq.filter(w=>w.crystal).length);
      continue;
    }
    if(!prefix && (n===37||prefer('relative','B05')) && i%3===0) {
      if(!take(noun,'plural')||!(take('who')||take('that')||take('which')))continue;
      if(random()<.5?!(take(pron,'subject')&&take(tr,'past')):!(take(sv,'past')||take(tr,'past')&&nominal()))continue;
      if(!(take(sv,'past')||take(tr,'past')&&nominal()))continue;
      keep(seq,0,16);
      continue;
    }
    if(!prefix&&canComma&&(n===47||prefer('moonstone','B06')||advanced&&n>=28)&&i%4===0) {
      if(!take(tr,'ing')||!nominal())continue;
      comma=seq.length;
      if(n===47&&has('will')&&nominal(true)&&take('will','would')&&(take(sv,'present')||take(tr,'present')&&nominal())) {
        keep(seq,comma,24); continue;
      }
    }
    if(!clause())continue;
    if(!short)take('fast')||take('again')||take('now');
    const link=n===17;
    const priority=(n===7&&seq.some(giver)?14:0)+(n===27&&seq.some(c=>['as','more'].includes(c.key))?14:0)+(comma?5:0);
    keep(seq,comma,priority);
    if((!short||link)&& (take('and')||take('because'))) {
      if(!clause())continue;
      keep(seq,comma,priority+(link?20:2));
    }
    if(!short&&take(x=>x.pos==='PREPOSITION')&&nominal())keep(seq,comma,priority);
  }
  // Explicit fallback includes imperatives when the hand lacks a subject.
  if(!prefix)for(const x of words.filter(sv)) {
    const f=x.forms.find(f=>f.id.endsWith('.present'));
    if(f)keep([{...x,formId:f.id}],0,-30);
  }
  const found=test(15);
  return { ...found, attempts:checked.size, expanded:true };
}
