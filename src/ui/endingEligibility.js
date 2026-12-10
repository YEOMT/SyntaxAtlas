import {isRecordEligibleRun} from '../services/clearLeaderboard.js';

/** Display eligibility only; settlement and durable storage remain caller-owned. */
export const isFinalEndingResult=run=>run?.status==='CONTENT_COMPLETE'&&run.clearKind==='FINAL_CLEAR'&&run.progress?.contentBoundary==='FINAL50_CLEAR'&&run.progress.stageId==='stage.final'&&run.progress.battleNumber===50;
export function canAutoPlayEnding(run,{persistedRunId,debug=false}={}){
 if(!isFinalEndingResult(run)||persistedRunId!==run.runId||debug||!isRecordEligibleRun(run)||run.config?.debug||run.config?.test||run.debug)return false;
 const record=run.finale?.clearRecord,receipts=run.finale?.phaseClearReceipts??[];
 return record?.runId===run.runId&&[48,49,50].every(n=>receipts.some(r=>r.runId===run.runId&&r.battleNumber===n&&r.settlementId===`${run.runId}:${n}:VICTORY`))&&Array.from({length:50},(_,i)=>`${run.runId}:${i+1}:VICTORY`).every(id=>run.settlementIds?.includes(id));
}
