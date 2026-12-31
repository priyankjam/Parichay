/** One biodata, two languages. Moves answers from one to the other where that is certain, lists what
 * only the person can write, and remembers both versions so nothing typed is lost. Nothing is sent anywhere.
 *
 * profile.formLanguage  the form's own language, only while it differs from the biodata's
 * profile.wordings      [{k,hi,en}] the same answer in both languages, by kind of box
 * profile.earlier       {language, at:{box:text}} what each unfinished box held when the language changed
 */
import {translateAnswers,sameInList,parentParts,parentText,pickers} from './choices.js';
import {selectedHobbies,hobbyText,hobbies} from './hobbies.js';

export const otherOf=language=>language==='hi'?'en':'hi';
/** True when some of this text is written in the script the biodata does not use. */
export function inOther(text,language){
 if(language==='en')return /[\u0900-\u097f]/.test(text);
 // Hindi biodatas often keep MBA or TCS in English letters, and email or web addresses always do.
 return /[a-z]{2}/i.test(String(text).replace(/\S+@\S+|https?:\S+/g,'').replace(/\b[A-Z][A-Z.&]*\b/g,''));
}
const skipped=new Set(['number','email','tel','date','time']);
const people=new Set(['personal.name','contact.name','culture.community','culture.caste','culture.subCaste','culture.gotra','personal.nativePlace','personal.city','astrology.birthPlace','career.location']);
/** Every box holding words, with a way to change each one. */
export function boxes(p,sections){
 const found=[];
 for(const spec of sections){
  const rows=spec.repeat?p.sections[spec.key]:[p.sections[spec.key]];
  rows.forEach((row,i)=>spec.fields.forEach(f=>{
   const id=`${spec.key}.${i}.${f.key}`,k=`${spec.key}.${f.key}`,value=row[f.key];if(!value||skipped.has(f.type))return;
   const hidden=p.hiddenSections.includes(spec.key)||p.hiddenFields.includes(id),add=(more,text,set)=>text&&found.push({id,k,text,set,hidden,row:rows.length>1?i+1:0,limit:f.limit,kind:people.has(k)?'name':f.type==='textarea'?'long':'short',...more});
   if(spec.key==='family'&&f.key!=='siblings'){
    const parts=parentParts(value);
    if(parts){
     add({k:k+'.name',kind:'name',limit:80},parts.name,v=>{const now=parentParts(row[f.key]);row[f.key]=parentText(v,now?.work||'');});
     add({id:id+'.work',k:k+'.work',kind:'short',limit:80},parts.work,v=>{const now=parentParts(row[f.key]);row[f.key]=parentText(now?.name||'',v);});
     return;
    }
   }
   if(k==='about.interests'){
    for(const own of selectedHobbies(value))if(!hobbies.some(h=>h[0]===own))
     {let now=own;add({id:`${id}.${own}`,kind:'short',limit:80},own,v=>{row[f.key]=hobbyText(selectedHobbies(row[f.key]).map(x=>x===now?v:x),p.language);now=v;});}
    return;
   }
   add({},value,v=>{row[f.key]=v;});
  }));
 }
 for(const s of p.customSections){
  const hidden=p.hiddenSections.includes(s.id),shown=s.fields.some((f,i)=>f.value&&!p.hiddenFields.includes(`${s.id}.${i}`));
  if(s.title)found.push({id:`${s.id}.title`,k:'custom.title',text:s.title,set:v=>{s.title=v;},hidden:hidden||!shown,kind:'short',limit:120,own:'title'});
  s.fields.forEach((f,i)=>{
   const gone=hidden||p.hiddenFields.includes(`${s.id}.${i}`);
   if(f.label)found.push({id:`${s.id}.${i}.label`,k:'custom.label',text:f.label,set:v=>{f.label=v;},hidden:gone||!f.value,kind:'short',limit:120,own:'label'});
   if(f.value)found.push({id:`${s.id}.${i}.value`,k:'custom.value',text:f.value,set:v=>{f.value=v;},hidden:gone,kind:f.value.length>60?'long':'short',limit:3000,own:'value',about:f.label||s.title});
  });
 }
 return found;
}
/** What would appear in the file in the other language. */
export const unfinished=(p,sections)=>boxes(p,sections).filter(b=>!b.hidden&&inOther(b.text,p.language));

export function remember(p,k,from,source,target,text){
 const pair={k,[source]:from,[target]:text};
 p.wordings=[...(p.wordings||[]).filter(w=>!(w.k===k&&(w[source]===from||w[target]===text))),pair].slice(-150);
}
/** Someone typed straight over an old answer: keep the two versions together. */
function learn(p,all){
 const before=p.earlier;if(!before?.at||before.language===p.language)return;
 for(const b of all){
  const old=before.at[b.id];if(!old||old===b.text||inOther(b.text,p.language))continue;
  // Picked from a list since then: the list itself knows both languages, and it may be a new answer.
  const list=pickers[b.k]?.list;if(list&&sameInList(list,b.text,before.language))continue;
  remember(p,b.k,old,before.language,p.language,b.text);
 }
}
const customWords=[['व्यक्तिगत विवरण','Personal details'],['पहले सहेजे गए पारिवारिक विवरण','Earlier family details'],['अन्य विवरण','More about me']];
/** Common words outside the lists' exact wording, such as शिक्षिका or "btech". '' when unsure. */
function certain(b,to){
 const list=pickers[b.k]?.list;
 if(b.own)return customWords.find(w=>w.includes(b.text.trim()))?.[to==='hi'?0:1]||'';
 if(list)return sameInList(list,b.text,to);
 // A work written without a name is stored in the name's place.
 if(/^family\.(father|mother)\.name$/.test(b.k))return sameInList('professions',b.text,to);
 return '';
}
/** Change the biodata's language. Returns how many of the person's own earlier words came back. */
export function switchLanguage(p,sections,to){
 const from=p.language;if(from===to)return 0;
 learn(p,boxes(p,sections));p.language=to;delete p.formLanguage;
 const restored=new Set();
 for(const b of boxes(p,sections)){
  const known=(p.wordings||[]).findLast(w=>w.k===b.k&&w[from]===b.text)?.[to];
  if(known){b.set(known);restored.add(b.id);}
 }
 translateAnswers(p,to);
 for(const b of boxes(p,sections)){
  if(restored.has(b.id)||!(to==='en'?inOther(b.text,to):/[a-z]/i.test(b.text)))continue;
  const next=certain(b,to);if(next&&next!==b.text){b.set(next);remember(p,b.k,b.text,from,to,next);}
 }
 p.earlier={language:from,at:Object.fromEntries(boxes(p,sections).filter(b=>inOther(b.text,to)).map(b=>[b.id,b.text]))};
 return restored.size;
}
/** Rows were removed or moved: `to(i)` gives a row's new place, or null when it is gone. */
export function followRows(p,section,to){
 if(!p.earlier?.at)return;
 p.earlier.at=Object.fromEntries(Object.entries(p.earlier.at).flatMap(([id,text])=>{
  const parts=id.split('.');if(parts[0]!==section||!/^\d+$/.test(parts[1]))return [[id,text]];
  const next=to(Number(parts[1]));if(next===null)return [];parts[1]=String(next);return [[parts.join('.'),text]];
 }));
}
/** For a file that leaves this device: drop remembered words whose answer has since been removed. */
export function tidied(p,sections){
 const copy=structuredClone(p),now=boxes(p,sections),ids=new Set(now.map(b=>b.id));
 if(copy.wordings)copy.wordings=copy.wordings.filter(w=>now.some(b=>b.k===w.k&&(b.text===w.hi||b.text===w.en)));
 if(copy.earlier?.at)copy.earlier.at=Object.fromEntries(Object.entries(copy.earlier.at).filter(([id])=>ids.has(id)));
 return copy;
}
/** Read these extras from a saved draft or file, ignoring anything that does not look right. */
export function readExtras(raw){
 const out={},ok=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n;
 if(['en','hi'].includes(raw.formLanguage)&&raw.formLanguage!==raw.language)out.formLanguage=raw.formLanguage;
 if(Array.isArray(raw.wordings))out.wordings=raw.wordings.filter(w=>w&&ok(w.k,60)&&ok(w.hi,6000)&&ok(w.en,6000)).slice(-150).map(({k,hi,en})=>({k,hi,en}));
 const at=raw.earlier?.at;
 if(['en','hi'].includes(raw.earlier?.language)&&at&&typeof at==='object'&&!Array.isArray(at))
  out.earlier={language:raw.earlier.language,at:Object.fromEntries(Object.entries(at).filter(([id,v])=>id.length<=200&&ok(v,6000)).slice(0,300))};
 return out;
}
