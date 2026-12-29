import test from 'node:test';
import assert from 'node:assert/strict';
import {recentTraveler,rememberTraveler} from '../src/services/recentTraveler.js';
import {travelerLabel} from '../src/ui/saveSummary.js';

const a={playerId:'a',displayName:'동명'},b={playerId:'b',displayName:'동명'};
test('UI-01 restores only a known ID, independent of order and identical names',()=>{
  const data=new Map();
  const host={localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}};
  assert.equal(recentTraveler([b],host),b);
  assert.equal(recentTraveler([a,b],host),null);
  assert.equal(rememberTraveler(b.playerId,host),true);
  assert.deepEqual([...data.values()],[b.playerId]);
  assert.equal(recentTraveler([a,b],host),b);
  assert.equal(recentTraveler([b,a],host),b);
  assert.equal(recentTraveler([a],host),null);
  assert.equal(travelerLabel(b,[a,b]),travelerLabel(b,[b,a]));
  assert.notEqual(travelerLabel(b,[b,a]),travelerLabel(a,[b,a]));
  rememberTraveler(undefined,host);
  assert.equal(recentTraveler([a],host),null);
});

test('UI-01 blocked storage, failed replacement and deleted owners never select a classmate',()=>{
  const blocked={get localStorage(){throw Error('blocked');}};
  assert.equal(recentTraveler([a],blocked),null);
  assert.equal(rememberTraveler('a',blocked),false);
  let value='a';
  const full={localStorage:{getItem:()=>value,setItem(){throw Error('quota');},removeItem(){value=null;}}};
  assert.equal(rememberTraveler('b',full),false);
  assert.equal(recentTraveler([b,a],full),null);
  value='deleted';
  assert.equal(recentTraveler([b,a],full),null);
});
