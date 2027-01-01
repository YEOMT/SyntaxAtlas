// Each row uses the player's selectable card forms. No parser fixtures in the game.
export const families = {
 degree: [
  'This book was too old for us to read',
  'My story is interesting enough for her to read',
  'The questions are simple enough for him to answer',
  'That game is too difficult for the students to play',
  'My idea was too important for them to reject',
  'The problem will be simple enough for you to solve',
  '!The story was too old for she to read',
  '!My book is interesting enough for he to read',
  '!The game is simple enough for us to plays'
 ],
 object: [
  'They find my story difficult to read',
  'She found the question easy to answer',
  'We will make this game easy to play',
  'My friend finds that problem easy to solve',
  'I found the problem difficult to solve',
  'The teacher makes the question easy to answer',
  '!We find my story difficult to read it',
  '!She made the problem easy to solve it',
  '!They find the question difficult to answer it'
 ],
 adjective: [
  'My friends find it hard to be brave',
  'She found it very hard to write stories',
  'They make it hard to help children',
  'We find this question really hard',
  'The student found the book hard to read',
  'I will find it hard to work at home',
  '!She find it hard to work at school',
  '!We found it hard to makes friends',
  '!I find it very hard to solves problems'
 ],
 content: [
  'My friend had a dream that she was a teacher',
  'I remember the idea that we need time',
  'We like the idea that a teacher can help us',
  'The idea that students can teach children is good',
  'The chance that my friend will come is small',
  'She has a dream that she will help people',
  '!We have a game that he plays it',
  '!My friend has a dream that she can',
  '!The idea that teachers needs time is good'
 ]
};
export const longSentence='I think that the idea that children can help people is important and my teacher thinks that students can help people at school now';

import {gradingRegistry as registry,makeToken,formsForCard} from '../../src/data/language/index.js';
import {snapshotFromText} from '../../src/engine/grammar/index.js';

const choice={read:'read.present',her:'she.object',answer:'answer.verb.present',you:'you.object',
 found:'find.past',it:'it.object',made:'make.past',hard:'hard.base',help:'help.present',work:'work.present',
 had:'have.past',dream:'dream.singular',like:'like.present',come:'come.present'};
const available=new Map();
for(const c of registry.cards.filter(c=>c.runtimeReady))for(const f of formsForCard(c,{registry})){
 const key=f.surface.toLowerCase();
 if(choice[key]&&f.id!=='form.'+choice[key])continue;
 if(available.has(key))available.set(key,null);
 else available.set(key,[c.id,f.id]);
}
export function fromCards(line){
 const orderedTokens=line.toLowerCase().split(' ').map((w,i)=>{
  const ids=available.get(w);
  if(!ids)throw Error('Choose a form for '+w);
  return makeToken('fixture.'+i,...ids,i,registry,true);
 });
 return {...snapshotFromText(line,{registry}),orderedTokens};
}
