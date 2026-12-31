/** Answers people can tap instead of type. Drafts still store plain text, so saved
 * drafts, backups, previews and exports need no new format. Nothing here is a limit:
 * the picker always accepts a person's own words.
 */
import {hobbyText,selectedHobbies} from './hobbies.js';
const list=text=>text.trim().split('\n').map(line=>{const [en,hi,find='']=line.split('|');return {en,hi,find};});
const short={
 marital:list(`
Never married|अविवाहित|single unmarried kunwara
Divorced|तलाकशुदा|talak
Widower|विधुर|widowed
Widow|विधवा|widowed
Awaiting divorce|तलाक प्रक्रिया में|talak
Separated|अलग रह रहे हैं|`),
 nationality:list(`
Indian|भारतीय|bharatiya
Nepali|नेपाली|
American|अमेरिकी|usa
British|ब्रिटिश|uk
Canadian|कनाडाई|
Australian|ऑस्ट्रेलियाई|`),
 tongue:list(`
Hindi|हिन्दी|
Marwari|मारवाड़ी|
Rajasthani|राजस्थानी|
Punjabi|पंजाबी|
Gujarati|गुजराती|
Marathi|मराठी|
Bhojpuri|भोजपुरी|
Maithili|मैथिली|
Haryanvi|हरियाणवी|
Awadhi|अवधी|
Urdu|उर्दू|
English|अंग्रेज़ी|angrezi
Bengali|बंगाली|bangla बांग्ला
Odia|ओड़िया|oriya
Assamese|असमिया|
Sindhi|सिंधी|
Tamil|तमिल|
Telugu|तेलुगु|
Kannada|कन्नड़|
Malayalam|मलयालम|
Konkani|कोंकणी|
Kashmiri|कश्मीरी|
Dogri|डोगरी|
Garhwali|गढ़वाली|
Kumaoni|कुमाऊंनी|
Chhattisgarhi|छत्तीसगढ़ी|
Magahi|मगही|
Tulu|तुलु|
Nepali|नेपाली|
Manipuri|मणिपुरी|
Santali|संथाली|`),
 relation:list(`
Father|पिता|papa pitaji
Mother|माता|maa mummy
Self|स्वयं|myself khud
Brother|भाई|bhai
Sister|बहन|behan
Paternal uncle|चाचा|kaka
Father’s elder brother|ताऊ|tau uncle
Maternal uncle|मामा|
Paternal aunt|बुआ|
Maternal aunt|मौसी|
Uncle (Phupha)|फूफा|
Uncle (Mausa)|मौसा|
Aunt (Chachi)|चाची|
Aunt (Tai)|ताई|
Aunt (Mami)|मामी|
Grandfather|दादा|
Grandmother|दादी|
Maternal grandfather|नाना|
Maternal grandmother|नानी|
Cousin|चचेरे/ममेरे भाई-बहन|
Brother-in-law|जीजा|
Sister-in-law|भाभी|
Guardian|अभिभावक|
Family friend|पारिवारिक मित्र|`),
 degree:list(`
10th pass|10वीं पास|class dasvi secondary matric मैट्रिक दसवीं
12th pass|12वीं पास|class barahvi intermediate senior secondary inter इंटर बारहवीं
ITI|आईटीआई|
Diploma|डिप्लोमा|polytechnic
B.A.|बी.ए.|bachelor of arts graduate snatak स्नातक
B.Com.|बी.कॉम.|bachelor commerce graduate
B.Sc.|बी.एससी.|bachelor science graduate
B.Tech.|बी.टेक.|engineering bachelor technology
B.E.|बी.ई.|engineering bachelor
BBA|बीबीए|
BCA|बीसीए|computer
B.Ed.|बी.एड.|teaching
D.El.Ed. / BSTC|डी.एल.एड. / बीएसटीसी|teaching btc jbt बीटीसी
LL.B.|एलएल.बी.|law
B.A. LL.B.|बी.ए. एलएल.बी.|law
MBBS|एमबीबीएस|doctor
BDS|बीडीएस|dentist
BAMS|बीएएमएस|ayurveda
BHMS|बीएचएमएस|homeopathy
B.V.Sc.|बी.वी.एससी.|veterinary
B.Sc. Nursing|बी.एससी. नर्सिंग|
GNM / ANM|जीएनएम / एएनएम|nursing
B.Pharm.|बी.फार्म.|pharmacy
D.Pharm.|डी.फार्म.|pharmacy
BPT|बीपीटी|physiotherapy
B.Arch.|बी.आर्क.|architecture
B.Des.|बी.डिज़ाइन|design
BHM|बीएचएम|hotel management
M.A.|एम.ए.|master post graduate snatakottar स्नातकोत्तर
M.Com.|एम.कॉम.|master
M.Sc.|एम.एससी.|master
M.Tech.|एम.टेक.|master engineering
MBA|एमबीए|management
PGDM|पीजीडीएम|management
MCA|एमसीए|computer
M.Ed.|एम.एड.|teaching
LL.M.|एलएल.एम.|law
MSW|एमएसडब्ल्यू|social work
M.Des.|एम.डिज़ाइन|design
M.Pharm.|एम.फार्म.|pharmacy
M.D.|एम.डी.|doctor
M.S.|एम.एस.|doctor surgery
MDS|एमडीएस|dentist
CA|सीए|chartered accountant
CS|सीएस|company secretary
CMA|सीएमए|cost accountant
M.Phil.|एम.फिल.|
Ph.D.|पीएच.डी.|doctorate`),
 income:list(`
Up to ₹3 lakh / year|₹3 लाख प्रति वर्ष तक|
₹3–5 lakh / year|₹3–5 लाख प्रति वर्ष|
₹5–7 lakh / year|₹5–7 लाख प्रति वर्ष|
₹7–10 lakh / year|₹7–10 लाख प्रति वर्ष|
₹10–15 lakh / year|₹10–15 लाख प्रति वर्ष|
₹15–20 lakh / year|₹15–20 लाख प्रति वर्ष|
₹20–30 lakh / year|₹20–30 लाख प्रति वर्ष|
₹30–50 lakh / year|₹30–50 लाख प्रति वर्ष|
₹50 lakh–1 crore / year|₹50 लाख–1 करोड़ प्रति वर्ष|
Above ₹1 crore / year|₹1 करोड़ प्रति वर्ष से अधिक|`),
 religion:list(`
Hindu|हिन्दू|
Muslim|मुस्लिम|islam
Sikh|सिख|
Jain|जैन|
Christian|ईसाई|isai
Buddhist|बौद्ध|
Parsi|पारसी|zoroastrian
Jewish|यहूदी|`),
 rashi:list(`
Mesh (Aries)|मेष|
Vrishabh (Taurus)|वृषभ|
Mithun (Gemini)|मिथुन|
Kark (Cancer)|कर्क|
Singh (Leo)|सिंह|
Kanya (Virgo)|कन्या|
Tula (Libra)|तुला|
Vrishchik (Scorpio)|वृश्चिक|
Dhanu (Sagittarius)|धनु|
Makar (Capricorn)|मकर|
Kumbh (Aquarius)|कुंभ|
Meen (Pisces)|मीन|`),
 nakshatra:list(`
Ashwini|अश्विनी|
Bharani|भरणी|
Krittika|कृत्तिका|
Rohini|रोहिणी|
Mrigashira|मृगशिरा|
Ardra|आर्द्रा|
Punarvasu|पुनर्वसु|
Pushya|पुष्य|
Ashlesha|आश्लेषा|
Magha|मघा|
Purva Phalguni|पूर्वा फाल्गुनी|
Uttara Phalguni|उत्तरा फाल्गुनी|
Hasta|हस्त|
Chitra|चित्रा|
Swati|स्वाति|
Vishakha|विशाखा|
Anuradha|अनुराधा|
Jyeshtha|ज्येष्ठा|
Mula|मूल|
Purva Ashadha|पूर्वाषाढ़ा|
Uttara Ashadha|उत्तराषाढ़ा|
Shravana|श्रवण|
Dhanishta|धनिष्ठा|
Shatabhisha|शतभिषा|
Purva Bhadrapada|पूर्वा भाद्रपद|
Uttara Bhadrapada|उत्तरा भाद्रपद|
Revati|रेवती|`),
 manglik:list(`
No|नहीं|
Yes|हाँ|
Partial (Anshik)|आंशिक|
Don’t know|पता नहीं|`),
 height:Array.from({length:31},(_,i)=>i+54).map(n=>({en:`${Math.floor(n/12)} ft ${n%12} in`,hi:`${Math.floor(n/12)} फ़ीट ${n%12} इंच`,find:'',note:`${Math.round(n*2.54)} cm`,inches:n})),
 year:Array.from({length:66},(_,i)=>String(new Date().getFullYear()+5-i)).map(y=>({en:y,hi:y,find:''}))
};
const work={list:'professions',search:true};
/** Which list answers which field, and what to offer before anything is typed. */
export const pickers={
 'personal.height':{list:'height'},'personal.maritalStatus':{list:'marital'},'personal.nationality':{list:'nationality'},
 'personal.motherTongue':{list:'tongue',search:true},
 'personal.city':{list:'cities',search:true},'personal.nativePlace':{list:'cities',search:true},
 'contact.relationship':{list:'relation'},
 'education.degree':{list:'degree',search:true},'education.institution':{list:'colleges',search:true},
 'education.specialization':{list:'subjects',search:true},'education.year':{list:'year',grid:true},
 'career.role':{...work,popular:['Private Sector Employee','Government Employee','Business Owner','Software Engineer','Teacher','Engineer','Doctor','Bank Employee','Chartered Accountant (CA)','Lawyer','Farmer','Student','Preparing for Government Exams','Homemaker']},
 'career.location':{list:'cities',search:true},'career.income':{list:'income'},
 'family.father.work':{...work,popular:['Business Owner','Farmer','Government Employee','Private Sector Employee','Retired','Retired Government Employee','Teacher','Shopkeeper','Bank Employee','Engineer','Doctor','Lawyer']},
 'family.mother.work':{...work,popular:['Homemaker','Teacher','Government Employee','Private Sector Employee','Business Owner','Retired','Retired Teacher','Nurse','Doctor','Bank Employee','Anganwadi Worker','Farmer']},
 'culture.religion':{list:'religion'},'culture.gotra':{list:'gotras',search:true},
 'astrology.birthPlace':{list:'cities',search:true},'astrology.rashi':{list:'rashi'},
 'astrology.nakshatra':{list:'nakshatra',search:true},'astrology.manglik':{list:'manglik'}
};
const popularCities=['Delhi','Mumbai, Maharashtra','Jaipur, Rajasthan','Lucknow, Uttar Pradesh','Bengaluru, Karnataka','Pune, Maharashtra','Hyderabad, Telangana','Ahmedabad, Gujarat','Kolkata, West Bengal','Indore, Madhya Pradesh','Patna, Bihar','Noida, Uttar Pradesh','Gurugram, Haryana','Chandigarh'];

let long=null,loading=null;
export const listsReady=()=>Boolean(long);
export function loadLists(){
 return loading??=import('./choice-lists.js').then(m=>{long=m;return true;}).catch(()=>{loading=null;return false;});
}
export const optionsFor=name=>short[name]||long?.[name]||[];

/** Forgiving comparison: ignores nukta, nasal and vowel-length spelling, and common Roman variants. */
export function fold(text){
 return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u093c]/g,'')
  .replace(/ँ/g,'ं').replace(/[ङञणनम]्(?=[क-ह])/g,'ं').replace(/ी/g,'ि').replace(/ू/g,'ु').replace(/ष/g,'श')
  .replace(/w/g,'v').replace(/ph/g,'f').replace(/y/g,'i').replace(/ee/g,'i').replace(/oo/g,'u').replace(/z/g,'j')
  .replace(/([a-z])\1+/g,'$1').replace(/sh/g,'s');
}
const tokens=text=>fold(text).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
// ड़ is typed as both r and d (Marwari, Marwadi), so that is a second attempt only.
const loose=words=>words.map(w=>w.replace(/d/g,'r'));
const indexed=new WeakMap();
function index(o){
 if(!indexed.has(o)){
  const build=change=>{const names=[o.en,o.hi].map(n=>change(tokens(n)));return {names,compact:names.map(n=>n.join('')),all:[...names.flat(),...change(tokens(o.find))]};};
  indexed.set(o,{strict:build(w=>w),loose:build(loose)});
 }
 return indexed.get(o);
}
/** The one answer a typed word names in full, such as "sikar" for सीकर, राजस्थान. */
export function exactOption(options,query){
 const words=tokens(query);if(!words.length)return null;const compact=words.join('');
 const named=options.filter(o=>{const x=index(o).strict;return x.compact.includes(compact)||words.length===1&&x.all.includes(compact);});
 return named.find(o=>index(o).strict.compact.includes(compact))||(named.length===1?named[0]:null);
}
export function searchOptions(options,query,limit=40){
 const words=tokens(query);if(!words.length)return options.slice(0,limit);
 const strict=match(options,words,'strict',limit);
 return strict.length||words.join('').length<3?strict:match(options,loose(words),'loose',limit);
}
function match(options,words,kind,limit){
 const compact=words.join('');
 return options.map((o,order)=>{
  const x=index(o)[kind];let rank=9;
  if(x.compact.includes(compact))rank=0;
  else if(words.length===1&&x.all.includes(compact))rank=.5;
  else if(x.compact.some(c=>c.startsWith(compact)))rank=1;
  else if(words.every(w=>x.names.some(n=>n.some(t=>t.startsWith(w)))))rank=2;
  else if(words.every(w=>x.all.some(t=>t.startsWith(w))))rank=3;
  else if(compact.length>2&&x.compact.some(c=>c.includes(compact)))rank=4;
  return {o,rank,order};
 }).filter(r=>r.rank<9).sort((a,b)=>a.rank-b.rank||a.order-b.order).slice(0,limit).map(r=>r.o);
}
/** Suggestions before typing: this draft's own answers first, then familiar ones. */
export function startingOptions(key,used,gender){
 const {list:name,popular=name==='cities'?popularCities:null}=pickers[key];let all=optionsFor(name);
 if(name==='marital'&&gender)all=all.filter(o=>o.en!==(gender==='male'?'Widow':'Widower'));
 if(!popular)return all;
 const mine=used.map(v=>all.find(o=>o.en===v||o.hi===v)).filter(Boolean);
 return [...new Set([...mine,...popular.map(en=>all.find(o=>o.en===en)).filter(Boolean)])];
}

export function parseHeight(value){
 const raw=String(value||'').trim();if(!raw)return null;
 const cm=raw.match(/^(\d+(?:\.\d+)?)\s*(?:cm|cms|centimet(?:er|re)s?|सेमी)?$/i);if(cm)return Number(cm[1]);
 const feet=raw.match(/^(\d+)\s*(?:ft|feet|'|फ़ीट|फीट|फुट)\s*(?:(\d+(?:\.\d+)?)\s*(?:in|inches|"|”|इंच)?\s*)?$/i);return feet?(Number(feet[1])*12+Number(feet[2]||0))*2.54:null;
}
export function isChosen(name,option,value){
 if(name==='height'){const cm=parseHeight(value);return cm!==null&&cm>100&&Math.round(cm/2.54)===option.inches;}
 return option.en===value||option.hi===value;
}

/** Age on a given day from an ISO date, or null when the date does not exist. */
export function ageOn(iso,now=new Date()){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');if(!m)return null;
 const [y,month,day]=m.slice(1).map(Number),d=new Date(y,month-1,day);
 if(d.getMonth()!==month-1||d.getDate()!==day)return null;
 return now.getFullYear()-y-(now.getMonth()+1<month||now.getMonth()+1===month&&now.getDate()<day?1:0);
}

const dot=' · ';
export const isWork=value=>optionsFor('professions').some(o=>o.en===value||o.hi===value);
/** "Name · work" is how families were already written. Anything richer stays as free text (null). */
export function parentParts(raw,workOnly=''){
 const text=raw||'';if(!text)return {name:'',work:''};
 if(text===workOnly||isWork(text))return {name:'',work:text};
 const parts=text.split(dot);
 return text.includes('\n')||parts.length>2||parts.some(p=>p.length>80)?null:{name:parts[0],work:parts[1]||''};
}
export const parentText=(name,work)=>[name.trim(),work.trim()].filter(Boolean).join(dot);

function siblingGroup(total,married,hi,one,many){
 if(!total)return '';
 const note=!married?'':married===total?(hi?' (विवाहित)':' (married)'):(hi?` (${married} विवाहित)`:` (${married} married)`);
 return `${total} ${total===1?one:many}${note}`;
}
export const noSiblings={en:'No siblings',hi:'कोई भाई-बहन नहीं'};
export function siblingsText(c,language){
 const hi=language==='hi';
 return [siblingGroup(c.brothers,c.brothersMarried,hi,hi?'भाई':'brother',hi?'भाई':'brothers'),
  siblingGroup(c.sisters,c.sistersMarried,hi,hi?'बहन':'sister',hi?'बहनें':'sisters')].filter(Boolean).join(', ');
}
let siblingIndex;
/** Reads back only wording this file wrote; a person's own sentence returns null. */
export function parseSiblings(text){
 if(!siblingIndex){
  siblingIndex=new Map([['',{brothers:0,brothersMarried:0,sisters:0,sistersMarried:0}]]);
  for(let brothers=0;brothers<=9;brothers++)for(let brothersMarried=0;brothersMarried<=brothers;brothersMarried++)
   for(let sisters=0;sisters<=9;sisters++)for(let sistersMarried=0;sistersMarried<=sisters;sistersMarried++)
    for(const language of ['en','hi'])siblingIndex.set(siblingsText({brothers,brothersMarried,sisters,sistersMarried},language),{brothers,brothersMarried,sisters,sistersMarried});
 }
 const found=siblingIndex.get(text||'');return found?{...found}:null;
}

/** Everyday ways of writing a listed answer. The left side is what people type. */
const alsoWritten={
 professions:{'शिक्षिका':'Teacher','अध्यापक':'Teacher','अध्यापिका':'Teacher','टीचर':'Teacher','मास्टर':'Teacher','सरकारी शिक्षिका':'Government Teacher','सरकारी अध्यापक':'Government Teacher','सरकारी अध्यापिका':'Government Teacher','सेवानिवृत्त शिक्षिका':'Retired Teacher','रिटायर्ड टीचर':'Retired Teacher','प्राध्यापक':'Professor','प्राध्यापिका':'Professor','प्रिंसिपल':'Principal','प्रधानाचार्या':'Principal','चिकित्सक':'Doctor','डेंटिस्ट':'Dentist','अभियंता':'Engineer','सॉफ्टवेयर डेवलपर':'Software Engineer','आर्किटेक्ट':'Architect','एडवोकेट':'Lawyer','अधिवक्ता':'Lawyer','जज':'Judge','सरकारी नौकरी':'Government Employee','सरकारी सेवा':'Government Employee','सरकारी नौकर':'Government Employee','प्राइवेट नौकरी':'Private Sector Employee','निजी नौकरी':'Private Sector Employee','बिज़नेस':'Business Owner','बिज़नेसमैन':'Business Owner','व्यापार':'Business Owner','व्यवसाय':'Business Owner','बैंक में नौकरी':'Bank Employee','बैंकर':'Bank Employee','खेती':'Farmer','कृषि':'Farmer','कृषक':'Farmer','हाउसवाइफ':'Homemaker','हाउस वाइफ':'Homemaker','गृहणी':'Homemaker','ग्रहणी':'Homemaker','घरेलू महिला':'Homemaker','छात्र':'Student','छात्रा':'Student','रिटायर्ड':'Retired','रिटायर':'Retired','सेवानिवृत':'Retired','लेखाकार':'Accountant','प्रबंधक':'Manager','लेखिका':'Writer','चालक':'Driver','पंडित':'Priest','सिपाही':'Police Constable','फ़ौजी':'Army','भारतीय थल सेना':'Army'},
 degree:{'बी.डेस':'B.Des.','एम.डेस':'M.Des.','बीटेक':'B.Tech.','एमटेक':'M.Tech.','बीकॉम':'B.Com.','एमकॉम':'M.Com.','बीएससी':'B.Sc.','एमएससी':'M.Sc.','बीएड':'B.Ed.','एमएड':'M.Ed.','पीएचडी':'Ph.D.','एलएलबी':'LL.B.','दसवीं':'10th pass','दसवीं पास':'10th pass','10वीं':'10th pass','बारहवीं':'12th pass','बारहवीं पास':'12th pass','12वीं':'12th pass','इंटरमीडिएट':'12th pass'},
 subjects:{'इंटरेक्शन डिज़ाइन':'Interaction Design','कम्युनिकेशन डिज़ाइन':'Communication Design'},
 tongue:{'हिंदी':'Hindi','अंग्रेजी':'English'},religion:{'हिंदू':'Hindu'},marital:{'कुंवारा':'Never married','कुंवारी':'Never married','अविवाहिता':'Never married'}
};
const alsoWrittenEn={professions:{'house wife':'Homemaker','housewife':'Homemaker','home maker':'Homemaker','businessman':'Business Owner','business man':'Business Owner','business':'Business Owner','govt job':'Government Employee','government job':'Government Employee','govt employee':'Government Employee','private job':'Private Sector Employee','advocate':'Lawyer','farming':'Farmer','agriculture':'Farmer','govt teacher':'Government Teacher'},degree:{'phd':'Ph.D.','10th':'10th pass','12th':'12th pass'}};
const joinedUp=text=>tokens(text).join('');
const same=new WeakMap();
/** Folded wording → its one listed answer. Wording that fits two answers fits neither. */
function wordings(options,name){
 if(!same.has(options)){
  const map=new Map(),put=(text,o)=>{const key=joinedUp(text);if(key)map.set(key,map.has(key)&&map.get(key)!==o&&(map.get(key)?.en!==o.en)?null:o);};
  for(const o of options){put(o.en,o);put(o.hi,o);}
  for(const [text,en] of [...Object.entries(alsoWritten[name]||{}),...Object.entries(alsoWrittenEn[name]||{})]){const o=options.find(x=>x.en===en)||(name==='subjects'?{en,hi:text}:null);if(o)for(const way of [text,name==='subjects'?en:text])if(!map.has(joinedUp(way)))map.set(joinedUp(way),o);}
  same.set(options,map);
 }
 return same.get(options);
}
let placeNames;
/** A city or a state on its own, without the other half. */
function place(text,language){
 if(!placeNames){
  placeNames=new Map();const put=(key,o)=>{key=joinedUp(key);if(key)placeNames.set(key,placeNames.has(key)&&placeNames.get(key)?.en!==o.en?null:o);};
  for(const o of optionsFor('cities')){const en=o.en.split(', '),hi=o.hi.split(', ');en.forEach((name,i)=>{const one={en:name,hi:hi[i]||hi[0]};put(one.en,one);put(one.hi,one);});}
  if(!placeNames.size){placeNames=undefined;return '';}
 }
 for(const [en,hi] of [['India','भारत'],['Bharat','भारत']])if([en,hi].some(n=>joinedUp(n)===joinedUp(text)))return language==='hi'?hi:'India';
 return placeNames.get(joinedUp(text))?.[language]||'';
}
const money=[['लाख','lakh'],['करोड़','crore'],['हज़ार','thousand'],['प्रति वर्ष','per year'],['प्रति माह','per month'],['सालाना','per year'],['महीना','per month'],['रुपये','rupees'],['रुपए','rupees']];
/** The same answer in the chosen language when the lists are sure of every word; otherwise ''. */
export function sameInList(name,text,language){
 const options=optionsFor(name),whole=options.length&&wordings(options,name).get(joinedUp(text));if(whole)return whole[language];
 if(name==='cities'){const parts=text.split(/\s*,\s*/).filter(Boolean).map(part=>place(part,language));return parts.length&&parts.every(Boolean)?parts.join(', '):'';}
 if(name==='income'){
  let out=text.normalize('NFC');for(const [hi,en] of money){const [a,b]=language==='hi'?[en,hi]:[hi.normalize('NFC'),en];out=out.replaceAll(a,b);}
  return out!==text&&!(language==='en'?/[\u0900-\u097f]/:/[a-z]/i).test(out)?out:'';
 }
 if(name==='degree'){
  const parts=text.split(/\s*,\s*/).filter(Boolean);if(parts.length<2)return '';
  const out=parts.map(part=>['degree','subjects'].map(list=>{const all=optionsFor(list);return all.length&&wordings(all,list).get(joinedUp(part))?.[language];}).find(Boolean));
  return out.every(Boolean)?out.join(', '):'';
 }
 return '';
}

/** After a language change, tapped answers follow the language. Typed words are never altered. */
export function translateAnswers(profile,language){
 let changed=false;
 const put=(row,key,next)=>{if(next&&next!==row[key]){row[key]=next;changed=true;}};
 const swap=(name,value)=>{const o=value&&optionsFor(name).find(o=>isChosen(name,o,value)&&(name!=='height'||/ft|फ़ीट/.test(value)));return o?o[language]:value;};
 for(const [key,{list:name}] of Object.entries(pickers)){
  const [section,field,part]=key.split('.');if(part)continue;
  const rows=profile.sections[section];for(const row of Array.isArray(rows)?rows:[rows])if(row)put(row,field,swap(name,row[field]));
 }
 const family=profile.sections.family;
 for(const key of ['father','mother']){const p=parentParts(family[key]);if(p?.work)put(family,key,parentText(p.name,swap('professions',p.work)));}
 const counts=family.siblings&&parseSiblings(family.siblings);
 if(counts)put(family,'siblings',siblingsText(counts,language));
 else if(Object.values(noSiblings).includes(family.siblings))put(family,'siblings',noSiblings[language]);
 const about=profile.sections.about;if(about.interests)put(about,'interests',hobbyText(selectedHobbies(about.interests),language));
 return changed;
}
