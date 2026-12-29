import {el,modal} from './dom.js';
import {tapButton} from './inputGuard.js';
import {learningRecord,studentStatus} from '../engine/learningRecords.js';
import {hasGrammar098} from '../data/betaPolicy.js';
import {practiceActions,orderLocation} from './practice.js';
import './creditFeedback.css';

const number=n=>n.toLocaleString('ko-KR');
const note=text=>el('p',{text});
const surface=(tokens,ids)=>tokens.filter(t=>ids?.includes(t.cardInstanceId)).map(t=>t.surface).join(' ');

export function submitted({sentenceSnapshot,issues=[]}){
 const comma=sentenceSnapshot.punctuation?.[0]?.gapIndex;
 const gapIssue=i=>Number.isInteger(i.gap)&&!i.kind?.startsWith('MISPLACED_');
 const ids=new Set(issues.filter(i=>!gapIssue(i)).flatMap(i=>i.cardIds??[]));
 const gaps=new Set(issues.filter(gapIssue).map(i=>i.gap));
 const marker=i=>gaps.has(i)&&el('span',{class:'credit-missing',title:'이 사이에 넣어 보세요'});
 // Preserve the exact submission, including repeated spellings and the original comma.
 return el('span',{class:'credit-original',lang:'en'},comma===0?', ':'',
  sentenceSnapshot.orderedTokens.flatMap(({surface,cardInstanceId},index)=>[
   index?' ':'',marker(index),
   ids.has(cardInstanceId)?el('u',{text:surface}):surface,
   comma===index+1?',':''
  ]),marker(sentenceSnapshot.orderedTokens.length));
}
function causeText(issue,tokens){
 if(issue.code==='DATIVE_ORDER')return orderLocation(issue,tokens);
 const pos=issue.displayPosition;
 const gap=issue.kind?.startsWith('MISPLACED_')?null:issue.gap;
 if(Number.isInteger(gap)&&gap>=0&&gap<=tokens.length){
  if(!gap)return '첫 카드 앞';
  if(gap===tokens.length)return '마지막 카드 뒤';
  return gap+'번째와 '+(gap+1)+'번째 사이';
 }
 return pos&&!issue.messageKo?.includes(pos+'번째')?pos+'번째 카드':null;
}

function partRow(part,index,credit,tokens){
 const parts=credit.score.clauses;
 const clause=credit.clauses.find(entry=>entry.id===part.id);
 // A nonfinite phrase can carry its own weight without forming another main clause.
 const finite=credit.clauses.filter(c=>c.role!=='NONFINITE');
 const ordinal=finite.indexOf(clause)+1;
 const label=!part.weight?'미완성':clause?.parallelIndex?clause.parallelIndex+'번 부분':
  hasGrammar098(credit.policy)&&parts.length>1&&clause?.role==='MAIN'?'주절':
  hasGrammar098(credit.policy)&&clause?.role==='ADVERBIAL'?'부사절':
  clause?.role==='NONFINITE'?'준동사':parts.length===1?'문장':(ordinal||index+1)+'절';
 const ids=!part.weight&&parts.filter(p=>!p.weight).length===1?credit.excludedCardIds:part.cardIds;
 return el('li',{},el('span',{text:label}),
  el('span',{lang:'en',text:surface(tokens,ids)||'—'}),
  el('strong',{text:part.weight?part.rate+'% 인정':'제외'}));
}

function explainIssue(issue,tokens){
 return el('p',{class:'credit-cause'},
  el('strong',{text:'✎ '+(causeText(issue,tokens)??'고칠 곳')+' · '}),issue.messageKo);
}

export function firstCorrection(record){
 const issue=record.issues?.find(i=>i.messageKo);
 return issue&&explainIssue(issue,record.sentenceSnapshot.orderedTokens);
}

function correction(record,{skipFirst=false}={}){
 const {issues,credit,sentenceSnapshot:{orderedTokens:tokens}}=record;
 const causes=issues.filter(i=>i.messageKo).slice(skipFirst?1:0);
 const render=i=>explainIssue(i,tokens);
 const examples=(credit.examples??[]).filter(Boolean).slice(0,2);
 return el('div',{class:'learning-feedback'},
  credit.grade==='ZERO'&&!credit.praiseKo&&!issues.some(i=>i.messageKo)&&note('누가 무엇을 하는지부터 만들어 볼까요?'),
  causes.slice(0,2).map(render),
  causes.length>2&&el('details',{},el('summary',{text:'다른 부분도 보기'}),causes.slice(2).map(render)),
  examples.length>0&&el('div',{class:'credit-examples'},
    el('strong',{text:examples.length>1?'이런 뜻이라면 · 학습 예시':'학습 예시'}),
    examples.map(text=>el('p',{lang:'en',text}))));
}

// The same committed receipt feeds the board, victory, defeat and record views.
export function creditPanel(record,{showSentence=true,reviewDetails=false}={}){
 const {credit,issues,sentenceSnapshot:{orderedTokens:tokens}}=record;
 const score=credit.score;
 const loss=score&&score.base>score.preRuneScore;
 const parts=score?.clauses??[];
 const hp=credit.hpAtTurnEnd;
 return el('section',{class:'credit-panel',dataset:{grade:credit.grade}},
  showSentence&&submitted(record),
  record.interpretation?.reasonKo&&note(record.interpretation.reasonKo),
  record.interpretation?.exampleKo&&note(record.interpretation.exampleKo),
  credit.praiseKo&&note(credit.praiseKo),
  (issues.length||credit.grade==='ZERO')?correction(record,{skipFirst:reviewDetails}):null,
  parts.length>0&&(issues.length||credit.grade!=='FULL')?el('ol',{class:'credit-parts'},
   parts.map((part,index)=>partRow(part,index,credit,tokens))):null,
  score&&score.base>0&&el('p',{class:'credit-before'},'룬 적용 전 ',
    loss?number(score.base)+' → '+number(score.preRuneScore):number(score.preRuneScore),
    score.floor>0&&score.preRuneScore===score.floor?' · 완성한 절의 위력을 지켰어요.':''),
  !reviewDetails&&el('p',{class:'credit-damage'},'최종 위력 '+number(record.finalPower)+' · 실제 피해 '+number(record.actualHpLoss),
   Number.isSafeInteger(hp)?' · 남은 HP '+number(hp):''),
  !reviewDetails&&record.zeroReason==='BOSS_BLOCKED'&&note('보스의 방어로 피해를 주지 못했어요.'));
}

export function lastFeedback(state,mode){
 const r=state.stats?.lastAttack;
 if(!r?.analysis?.credit||(r.status==='VALID'&&!r.analysis.interpretation)||r.battleId!==state.combat?.enemyState?.id)return null;
 const record=learningRecord(r);
 const title=studentStatus(record);
 if(mode==='result')return el('details',{class:'credit-result'},
  el('summary',{text:title+' · 지난 문장 보기'}),creditPanel(record),practiceActions(record));
 const view=()=>modal(title,[creditPanel(record),practiceActions(record)],{size:'grammar'});
 return el('div',{class:'board-placeholder credit-board'},
  el('span',{text:title+' · 위력 '+number(record.finalPower)}),
  tapButton('지난 문장 살펴보기',view,'secondary credit-review',{'aria-haspopup':'dialog'}));
}
