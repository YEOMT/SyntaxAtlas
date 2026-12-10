import test from 'node:test';
import assert from 'node:assert/strict';
import {canAutoPlayEnding,isFinalEndingResult} from '../src/ui/endingEligibility.js';
const fixture=()=>({runId:'ending.gate',version:'0.14.0',config:{},status:'CONTENT_COMPLETE',clearKind:'FINAL_CLEAR',progress:{stageId:'stage.final',battleNumber:50,contentBoundary:'FINAL50_CLEAR'},settlementIds:Array.from({length:50},(_,i)=>`ending.gate:${i+1}:VICTORY`),finale:{clearRecord:{runId:'ending.gate'},phaseClearReceipts:[48,49,50].map(battleNumber=>({runId:'ending.gate',battleNumber,settlementId:`ending.gate:${battleNumber}:VICTORY`}))}});
test('ending gate: formal completed evidence and current durable archive are both required',()=>{
 const run=fixture(),before=structuredClone(run);assert.equal(isFinalEndingResult(run),true);assert.equal(canAutoPlayEnding(run,{persistedRunId:run.runId}),true);
 for(const persistedRunId of [undefined,'other'])assert.equal(canAutoPlayEnding(run,{persistedRunId}),false);
 assert.equal(canAutoPlayEnding(run,{persistedRunId:run.runId,debug:true}),false);assert.deepEqual(run,before);
});
test('ending gate: QA/debug/practice/tutorial/legacy, partial final and missing or foreign receipts never auto-play',()=>{
 const changes=[s=>s.config.qaFixture=true,s=>s.config.debug=true,s=>s.config.test=true,s=>s.config.practice=true,s=>s.config.sandbox=true,s=>s.tutorialSession={active:true},s=>s.version='0.10.2',s=>s.status='DEFEAT',s=>s.progress.battleNumber=49,s=>s.progress.stageId='stage.10',s=>s.progress.contentBoundary='STAGE10_END',s=>s.settlementIds.pop(),s=>s.finale.phaseClearReceipts.pop(),s=>s.finale.phaseClearReceipts[2].runId='foreign',s=>s.finale.clearRecord=null];
 for(const change of changes){const run=fixture();change(run);assert.equal(canAutoPlayEnding(run,{persistedRunId:run.runId}),false,String(change));}
});
