import {button,el} from './dom.js';

// Panels stay mounted so tab changes keep disclosure and scroll positions.
export function recordTabs(id,label,items,selectPanel){
  const list=el('div',{class:'record-tabs',role:'tablist','aria-label':label});
  const panels=new Map();
  function select(key,focus=true){
    for(const tab of list.children){
      const active=tab.dataset.tab===key;
      tab.tabIndex=active?0:-1;
      tab.setAttribute('aria-selected',String(active));
      panels.get(tab.dataset.tab).hidden=!active;
      if(active&&focus)tab.focus({preventScroll:true});
    }
    selectPanel(key,panels.get(key));
  }
  for(const [key,text] of items){
    const name=id+'-'+key;
    list.append(button(text,()=>select(key),'',{
      id:name,role:'tab',dataset:{tab:key},'aria-controls':name+'-panel',
    }));
    panels.set(key,el('section',{id:name+'-panel',role:'tabpanel','aria-labelledby':name,
      class:'record-panel '+name,tabIndex:0,hidden:true}));
  }
  list.addEventListener('keydown',event=>{
    const tabs=[...list.children],i=tabs.indexOf(event.target);
    const next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:tabs.length-1}[event.key];
    if(next===undefined)return;
    event.preventDefault();
    select(tabs[(next+tabs.length)%tabs.length].dataset.tab);
  });
  return {list,panels,select};
}

// A single entry per open view, never per tab. Same-URL navigation deliberately
// avoids hashchange and therefore keeps the form, combat view and music intact.
let sequence=0;
export function trackRecordBack(close,onReturn){
  const id=++sequence;
  history.pushState({...history.state,atlasRecords:id},'');
  function back(){
    if(history.state?.atlasRecords!==id)close();
  }
  window.addEventListener('popstate',back);
  return ()=>{
    window.removeEventListener('popstate',back);
    if(history.state?.atlasRecords===id){
      if(onReturn)window.addEventListener('popstate',onReturn,{once:true});
      history.back();
    }else onReturn?.();
  };
}
