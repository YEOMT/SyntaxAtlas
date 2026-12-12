// Presentation only. Durations are adjustable starting values, never combat rules.
export const ENDING_STAGES=Object.freeze(['fade','dark','title','parade','sentence','message','player','credits','return']);
export const ENDING_PRESENTATION=Object.freeze({
 creatorName:'YeomT.',
 creatorRole:'GAME DESIGN & DEVELOPMENT',
 teacherName:'대송중 교사 염정현',
 prelude:'그리고, 마지막 문장이 완성되었습니다.',
 messageParagraphs:Object.freeze([
  Object.freeze(['수많은 단어 중에서','어떤 말을 고를지는','언제나 당신의 몫이었습니다.']),
  Object.freeze(['앞으로 당신만의 문장으로','당신의 이야기를 써 내려가길.']),
 ]),
 title:'SYNTAX ATLAS',thanks:'플레이해 주셔서 감사합니다.',
 durations:Object.freeze({fade:3000,dark:3000,title:4000,parade:66000,sentence:6000,message:12000,player:4000,credits:6000,return:3000}),
});
