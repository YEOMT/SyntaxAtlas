// Device preference only. A missing key from an older, single-profile install
// is different from an unreadable preference, a deleted owner or "new".
const key='syntax-atlas.recent-player';

export function recentTraveler(profiles,host=globalThis){
  try{
    const id=host.localStorage.getItem(key);
    if(id===null&&profiles.length===1){
      const [only]=profiles;
      return only?.playerId?only:null;
    }
    return id&&profiles.find(p=>p.playerId===id)||null;
  }catch{return null;}
}

export function rememberTraveler(playerId,host=globalThis){
  try{
    host.localStorage.setItem(key,playerId??'');
    return true;
  }catch{
    // Do not reuse a previous student's selection after a failed replacement.
    try{host.localStorage.removeItem(key);}catch{}
    return false;
  }
}
