/** IndexedDB stores photos without blocking the main thread or localStorage quotas.
 * 'current' is the biodata last worked on; any others on this device wait under 'saved:<id>'.
 */
const newId=()=>crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`;
/** Biodatas saved before several were possible have no name of their own. */
const idOf=draft=>draft?draft.id??'first':null;
const filled=draft=>Boolean(draft)&&draft.filled!==false;
export function openDraftStore(){
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(new Error('Storage unavailable'));return;}
  // The site's first name. Renaming this would hide every biodata people have already saved.
  const request=indexedDB.open('parichay-local');
  request.onupgradeneeded=()=>request.result.createObjectStore('drafts');
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(new Error('Storage blocked by another tab'));
  request.onsuccess=()=>{
   const db=request.result;
   db.onversionchange=()=>db.close();
   // Each edit gives a biodata a new mark, and a tab may only write over the mark it
   // last saw, so an older tab can never replace newer work unnoticed.
   let seen=null,mine=newId(),begun=false;
   const mark=draft=>draft?draft.mark??'unmarked':null;
   /** One transaction holding every saved biodata: work(drafts, all) decides what to change. */
   const transact=(mode,work)=>new Promise((done,fail)=>{
    const tx=db.transaction('drafts',mode),drafts=tx.objectStore('drafts'),keys=drafts.getAllKeys(),values=drafts.getAll();let result;
    values.onsuccess=()=>{const all=new Map(keys.result.map((key,i)=>[key,values.result[i]]).filter(([key])=>key==='current'||String(key).startsWith('saved:')));result=work(drafts,all);};
    tx.oncomplete=()=>done(result);tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error);
   });
   const find=(all,id)=>[...all].find(([,draft])=>idOf(draft)===id)||[];
   /** Keep whatever is 'current' before something else takes its place. */
   const setAside=(drafts,all,id)=>{const current=all.get('current');if(current&&idOf(current)!==id&&filled(current))drafts.put({...current,id:idOf(current)},'saved:'+idOf(current));};
   const guarded=async(id,write,force)=>{
    let next;
    const written=await transact('readwrite',(drafts,all)=>{const [,draft]=find(all,id);if(!force&&mark(draft)!==seen)return false;next=write(drafts,all,draft);if(id===mine)seen=next;return true;});
    return written;
   };
   resolve({
    /** This tab's biodata as saved now; before one is open, the last one worked on. */
    peek:()=>transact('readonly',(_,all)=>find(all,mine)[1]),
    latest:()=>transact('readonly',(_,all)=>{
     const current=all.get('current'),others=[...all.values()].filter(filled).sort((a,b)=>(b.at||0)-(a.at||0));
     return filled(current)?current:others[0]||current;
    }),
    /** Every other biodata on this device, newest first. */
    others:()=>transact('readonly',(_,all)=>[...all.values()].filter(d=>filled(d)&&idOf(d)!==mine).sort((a,b)=>(b.at||0)-(a.at||0)).map(d=>({id:idOf(d),at:d.at,name:d.profile?.sections?.personal?.name||''}))),
    open:id=>transact('readonly',(_,all)=>find(all,id)[1]),
    changedElsewhere:()=>transact('readonly',(_,all)=>mark(find(all,mine)[1])!==seen),
    /** True when nothing was saved the last time this tab looked. */
    isNew:()=>seen===null,
    /** Opened with nothing saved, and the person has not asked for a new biodata. */
    untouched:()=>seen===null&&!begun,
    accept:draft=>{begun=false;seen=mark(draft);mine=idOf(draft)||newId();},
    /** Leave the open biodata saved, and begin another. */
    fresh:()=>{seen=null;mine=newId();begun=true;},
    put:(value,{edited=true,force=false}={})=>{
     const id=mine;
     return guarded(id,(drafts,all,own)=>{
      // An untouched new page must not push aside the biodata someone was working on.
      if(value.filled===false&&!own&&filled(all.get('current')))return null;
      // Moving between steps is not an edit, and must not make other tabs ask.
      const next=!edited&&own?mark(own):newId();
      setAside(drafts,all,id);drafts.delete('saved:'+id);drafts.put({...value,id,mark:next,at:Date.now()},'current');return next;
     },force);
    },
    /** Delete this tab's biodata only. */
    clear:async({force=false}={})=>{
     const cleared=await guarded(mine,(drafts,all)=>{const [key]=find(all,mine);if(key)drafts.delete(key);return null;},force);
     if(cleared)mine=newId();return cleared;
    },
    remove:id=>transact('readwrite',(drafts,all)=>{const [key]=find(all,id);if(key)drafts.delete(key);}),
    clearAll:()=>transact('readwrite',(drafts,all)=>{for(const key of all.keys())drafts.delete(key);seen=null;mine=newId();})
   });
  };
 });
}
