// Additional parser-only combinations, disjoint from the student attack fixtures.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';

const data=readFileSync(new URL('./fixtures/beta0910-student.tsv',import.meta.url),'utf8');
const key=s=>s.toLowerCase().replace(/[.?!]$/,'');
const known=new Set(data.trim().split(/\r?\n/).slice(1).map(line=>key(line.split('\t')[3])));
const tested=new Set(), grades={};
// Optionally measure the same parser checks against a local checkout.
// Continue to assert every current result regardless of the comparison.
const comparison={matched:0,mismatches:{}};
let previous;
if(process.argv[2]){
 const modulePath=path=>pathToFileURL(resolve(process.argv[2],path)).href;
 const {gradingRegistry:registry}=await import(modulePath('src/data/language/index.js'));
 const grammar=await import(modulePath('src/engine/grammar/index.js'));
 previous=text=>grammar.analyzeSentence(grammar.snapshotFromText(text,{registry}),registry);
}
function check(text,expected='FULL',inspect=()=>true){
 if(known.has(key(text)))return;
 assert.ok(!tested.has(key(text)),text);
 tested.add(key(text));
 if(previous){
  const old=previous(text);
  if(old.credit?.grade===expected&&inspect(old))comparison.matched++;
  else {
   const reason=old.credit?.grade===expected?'analysis':old.credit?.grade+' → '+expected;
   comparison.mismatches[reason]=(comparison.mismatches[reason]??0)+1;
  }
 }
 const a=analyzeSentence(snapshotFromText(text,{registry}),registry);
 assert.equal(a.credit?.grade,expected,text);
 assert.ok(inspect(a),text);
 grades[expected]=(grades[expected]??0)+1;
}

for(const [actor,verb,be] of [
 ['The students','give','are'],['Your teacher','gave','was'],
 ['My friends','will bring','are'],['Her teacher','sent','was']
]){
 for(const theme of ['a good book','my watch','a picture','the big gift']){
  for(const person of ['our teacher','the children','their friends']){
   check([actor,verb,person,theme].join(' '),'FULL',a=>a.mainFrameId==='frame.svoo');
   check([actor,verb,theme,person].join(' '),'MINOR',a=>a.issues.length===1&&a.issues[0].code==='DATIVE_ORDER');
   check([actor,verb,theme,'to',person].join(' '),'FULL',a=>a.mainFrameId==='frame.svo');
  }
 }
 for(const [job,p] of [['work','working'],['help','helping'],['change','changing']]){
  check(actor+' '+be+' '+job+' now','MINOR');
  check(actor+' '+be+' '+p+' now');
  check(actor+' '+be+' made '+job+' now','LOCAL');
  check(actor+' '+be+' made to '+job+' now');
  check('I know that '+actor+' made my friend '+job,'FULL',a=>a.clauses.some(c=>c.internalFrameId==='frame.svoc.bare'));
  check(actor+' can '+job+' now');
 }
 for(const adj of ['very happy','ready to go','very kind']){
  const np=be==='are'?'good friends':'a good friend';
  check(actor+' '+be+' '+adj+' and '+np);
  check(actor+' '+be+' '+np+' but '+adj);
  check(actor+' will '+adj,'LOCAL');
  check(actor+' will be '+adj);
 }
}
const singleFix=a=>a.issues.length===1&&a.credit.examples.length===1;
for(const [single,plural] of [
 ['a watch','watches'],['a dream','dreams'],['a plan','plans'],
 ['a picture','pictures'],['a show','shows'],['an answer','answers']
]){
 const det=single.split(' ')[0];
 check(det+' '+plural+' was good','MINOR',singleFix);
 check(single+' was good');
 check('Their '+plural+' were good');
 check('I know that '+det+' '+plural+' is good','MINOR',singleFix);
}
assert.equal(tested.size,288);
if(previous)console.log('Comparison checkout',comparison);
console.log(tested.size,'parser variants',grades);
