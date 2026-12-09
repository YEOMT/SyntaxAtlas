import {el} from './dom.js';

// Paint-only children. Existing card pseudo-elements remain available for input/FX.
export function cardFinish(){return el('span',{class:'card-rarity-finish','aria-hidden':'true'});}
export function cardEngraving(){
  return el('span',{class:'card-engraving','aria-hidden':'true'},
    ...['tl','tr','bl','br'].map(c=>el('i',{class:'engraving-corner '+c})),el('i',{class:'engraving-line'}));
}
