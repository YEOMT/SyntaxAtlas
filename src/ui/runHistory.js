// One lobby boundary + one play entry. Child views (records, practice,
// classroom) own their existing same-URL history and popstate listeners.
export function installRunHistory(onBack,win=window,active=()=>true){
 const {history,location}=win;
 let current=null,sequence=0;
 function openPlay(){
  history.pushState({atlasPlay:current},'','#game');
 }
 function enter(){
  if(current!==null&&location.hash==='#game')return false;
  try{
   const state=history.state;
   // A page refresh preserves history entries. Reuse the existing pair on
   // Continue instead of introducing another lobby entry on every reload.
   if(location.hash==='#game'&&state?.atlasPlay&&Object.keys(state).length===1){
    current=sequence=state.atlasPlay;
    return true;
   }
   current=++sequence;
   history.replaceState({...(state?.atlasPlay?{}:state),atlasReturn:current},'','#lobby');
   openPlay();
   return true;
  }catch{
   // Restricted webview. Keep direct hash routing and explicit in-game buttons.
   current=null;
   return false;
  }
 }
 function leave(){
  const leaving=current;
  current=null;
  if(leaving===null||history.state?.atlasPlay!==leaving)return false;
  history.back();
  return true;
 }
 win.addEventListener('popstate',event=>{
  if(current!==null&&event.state?.atlasReturn===current){
   if(!active()){current=null;return;}
   // Replace the forward slot just popped. Repeated Back never lengthens
   // history or re-renders the battle. The queued hashchange is stale.
   try{openPlay();}
   catch{location.hash='game';}
   onBack();
  }else if(event.state?.atlasPlay!=null&&event.state.atlasPlay!==current){
   // Forward after an explicit exit must not resurrect the old controller.
   history.replaceState(null,'','#lobby');
  }
 });
 return {enter,leave};
}

// Use the dialog's existing Escape policy, including inline cancellation,
// focus restoration, pending writes and mandatory tutorial controls.
export function dismissPanel(dialog){
 if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
}
