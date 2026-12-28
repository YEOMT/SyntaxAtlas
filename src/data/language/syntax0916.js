// Add only to the current submission registry. Older receipts keep the
// vocabulary, usage notes and frame inventories they were submitted with.
// Predicative nouns which can classify an activity in addition to
// the lexicon's ACTIVITY_NAME group. A participant or object of the
// embedded verb is not by itself a description of the activity.
const activityDescriptions=new Set(['idea','problem','solution','decision','chance','effort','skill',
 'method','purpose','work','help','change','result','dream']);
const objectPredicates={
 find:['frame.svoc.adj','frame.svoc.np'],
 make:['frame.svoc.adj','frame.svoc.np'],
 expect:['frame.svoc.to'],
 want:['frame.svoc.to']
};
function specialize(lemma,b){
 if(objectPredicates[lemma]?.includes(b.frameId)||lemma==='see'&&b.rolePreposition==='as')
  return {...b,activityObject:true};
 if(lemma==='become'&&b.frameId==='frame.svc.np')return {...b,resultIdentity:true};
 if(b.frameId==='frame.sv'&&['come','go'].includes(lemma))
  return {...b,motionComplements:{run:lemma==='go'?'ACTIVITY':'MANNER'}};
 return b;
}

export function syntax0916(base,index){
 const senses=base.senses.map(s=>{
  const [,lemma,pos]=s.lexemeId.split('.');
  if(pos==='noun'&&(s.semanticTags?.includes('ACTIVITY_NAME')||activityDescriptions.has(lemma)))
   return {...s,describesActivity:true};
  if(pos!=='verb')return s;
  const frameBindings=s.frameBindings.map(b=>specialize(lemma,b));
  if(lemma==='picture'&&s.id.endsWith('.sense.basic')){
   frameBindings.push({frameId:'frame.svo.gerund',runtimeReady:true,requiredCapabilityIds:['cap.present.basic']});
  }
  if(lemma==='remember'||lemma==='enjoy'){
   const activity=frameBindings.find(b=>b.frameId==='frame.svo.gerund');
   if(activity)frameBindings.push({...activity,gerundActor:true});
  }
  return {...s,frameBindings};
 });
 return {...base,syntax0916:true,senses,senseById:index(senses)};
}
