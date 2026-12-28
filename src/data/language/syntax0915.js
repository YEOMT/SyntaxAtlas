// Valency changes belong to the submission view. Never mutate the frozen
// inventories used to replay older receipts, or create a new physical card.
const frame=(type,options={})=>({frameId:'frame.'+type,runtimeReady:true,
  requiredCapabilityIds:['cap.present.basic'],...options});
const absolute=frame('sv',{absolute:true});
const asRole=frame('svoc.np',{rolePreposition:'as'});
const state=frame('svoc.ing');
const additions={
  remember:[absolute], see:[absolute,asRole], look:[absolute], notice:[absolute],
  visit:[absolute], accept:[absolute], plan:[absolute],
  allow:[frame('svoo',{transfer:'PERMISSION'}),frame('svo.gerund')],
  find:[frame('svoo',{transfer:'OBTAIN',dativePreposition:'for'})],
  run:[frame('svo',{objectClass:'MANAGED'})],
  go:[frame('svc.adj',{resultState:true})],
  like:[frame('svo.gerund',{gerundActor:true})], want:[state], picture:[state,asRole],
  make:[frame('svc.np',{roleNoun:true})],
  know:[frame('svoc.to',{stativePredicate:true})]
};
const activities=new Set(['habit','dream','goal','duty','purpose','plan']);
const managed=new Set(['school','game','show','family','park','room']);
const notes={
  run:'달리다라는 뜻으로 쓰며, 학교를 운영하거나 게임을 진행할 때는 목적어를 써요.',
  look:'바라볼 때 혼자 쓰거나 at·for로 대상을 이어요. 상태를 말할 때 뒤에 형용사도 써요.',
  accept:'무엇을 받아들이는지 명사나 that절로 나타내요. 문맥상 분명하면 목적어 없이도 써요.',
  picture:'머릿속에 그리는 대상 뒤에 -ing로 행동을, as + 명사구로 역할을 나타낼 수 있어요.',
  allow:'허용하는 활동은 -ing, 누군가에게 허용한 행동은 목적어 + to부정사로 써요. 허용한 시간이나 기회는 받는 사람 뒤에 바로 써요.'
};

export function syntax0915(base,index){
  const lexemes=base.lexemes.map(l=>l.pos==='VERB'&&Object.hasOwn(notes,l.lemma)
    ?{...l,usageNoteKo:notes[l.lemma]}:l);
  const senses=base.senses.map(s=>{
    const [,lemma,pos]=s.lexemeId.split('.');
    if(pos==='noun'){
      if(activities.has(lemma))return {...s,semanticTags:[...s.semanticTags,'ACTIVITY_NAME']};
      if(lemma==='home')return {...s,contextualBareRoles:[...s.contextualBareRoles,{role:'PP_OBJECT',prepositions:['of']}]};
      if(managed.has(lemma))return {...s,objectClass:'MANAGED'};
    }
    if(pos==='adjective'&&lemma==='bad')return {...s,resultState:true};
    if(pos!=='verb'||!s.id.endsWith('.sense.basic')||!Object.hasOwn(additions,lemma))return s;
    const existing=s.frameBindings.map(b=>lemma==='make'&&b.frameId==='frame.svoo'?{...b,transfer:'CREATE'}:b);
    return {...s,usageNoteKo:notes[lemma]??s.usageNoteKo,frameBindings:[...existing,...additions[lemma]]};
  });
  return {...base,syntax0915:true,lexemes,lexemeById:index(lexemes),senses,senseById:index(senses)};
}
