// Independent sensitivity probe. Prioritise visibly marked crystals,
// preserving the same public operation choices and actual language registry.
export function quantity(words,accept) {
  const pron=w=>w.pos==='PRONOUN',noun=w=>w.pos==='NOUN',adj=w=>w.pos==='ADJECTIVE';
  const sv=w=>w.frames.includes('frame.sv'),tr=w=>w.frames.includes('frame.svo');
  const groups=[
    [['twice'],['as'],[adj],['as'],['object']],
    [['as'],[adj],['as'],['object']],
    [['more'],[adj],['than'],['object']],
    [[adj,'comparative'],['than'],['object']],
    [['too'],[adj],['to'],[sv,'present']],
    [[adj],['enough'],['to'],[sv,'present']],
    [['too'],[adj]],[[adj],['enough']],
    [['the'],['most'],[adj]],
    [[tr,'pp'],['twice']]
  ];
  const candidates=[];
  const subjects=words.filter(x=>pron(x)||noun(x));
  function offer(pattern) {
    const cards=[];
    for(const [what,form] of pattern) {
      let chosen;
      for(const w of words){
        if(cards.some(x=>x.id===w.id))continue;
        if(what==='object'?!(pron(w)||noun(w)):typeof what==='string'?w.key!==what:!what(w))continue;
        const mode=what==='object'?(pron(w)?'object':'plural'):form;
        const selected=mode?w.forms.find(f=>f.id.endsWith('.'+mode)):w.forms[0];
        if(selected){chosen={...w,formId:selected.id};break;}
      }
      if(!chosen)return;
      cards.push(chosen);
    }
    const count=cards.filter(x=>x.crystal).length;
    if(count)candidates.push({cards,rank:count*20+cards.length});
  }
  for(const subject of subjects){
    const lead=[x=>x.id===subject.id,pron(subject)?'subject':'plural'];
    const be=['be',['i','he','she','it'].includes(subject.key)?'was':'were'];
    for(const pieces of groups)offer([lead,be,...pieces]);
    for(const marker of ['more','most']){
      const clause=[lead,[tr,'past'],[marker],[noun,'plural']];
      offer([...clause,['twice']]);
      offer(clause);
    }
    offer([lead,[tr,'past'],['object'],['twice']]);
    offer([lead,[sv,'past'],['twice']]);
  }
  offer([[sv,'present'],['twice']]);
  offer([[tr,'present'],['more'],[noun,'plural']]);
  let attempts=0;
  for(const p of candidates.sort((a,b)=>b.rank-a.rank).slice(0,24)){
    attempts++;
    if(accept(p))return {...p,attempts,expanded:true};
  }
}
