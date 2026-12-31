/** The questions themselves, shared by the phone and computer forms: wording for the
 * person the biodata is for, parents, brothers and sisters, birth date, saved-draft
 * greeting and speaking. Each form supplies only its own way of drawing a box.
 */
import { canListen, fromSpeech, listen, listeningTo, nameCase, stopListening } from './voice.js';
import {escapeHTML as esc,icon} from './editor-ui.js';
import {pickers,optionsFor,searchOptions,exactOption,startingOptions,ageOn,parentParts,parentText,isWork,siblingsText,parseSiblings,noSiblings,loadLists} from './choices.js';
const months=[['January','जनवरी'],['February','फ़रवरी'],['March','मार्च'],['April','अप्रैल'],['May','मई'],['June','जून'],['July','जुलाई'],['August','अगस्त'],['September','सितंबर'],['October','अक्टूबर'],['November','नवंबर'],['December','दिसंबर']];
export function createAnswers(api){
 const $=id=>document.getElementById(id),get=()=>api.profile(),lang=()=>api.language(),say=(en,hi)=>lang()==='hi'?hi:en; // lang(): the form's language. get().language: the biodata's.
 const root=$('step-content');let workOnly={},siblingsOwn=false,birth=null,readyUsed='';
  const fieldSpec=(section,key)=>api.config.sections.find(s=>s.key===section)?.fields.find(f=>f.key===key);
 const value=(section,key,i=0)=>{const spec=api.config.sections.find(s=>s.key===section);return (spec.repeat?get().sections[section][i]:get().sections[section])?.[key]||'';};
 function set(section,key,val,i=0){const spec=api.config.sections.find(s=>s.key===section);(spec.repeat?get().sections[section][i]:get().sections[section])[key]=val;api.change();}
// The phone form speaks about the person the biodata is for, not always "you".
 const who=()=>({son:'son',daughter:'daughter',myself:'self'}[get().forWhom]||(get().forWhom==='sibling'&&{male:'brother',female:'sister'}[get().gender])||'other');
 // A brother is asked about as a son is, and a sister as a daughter is, with the relation changed.
 const asBrother=text=>text.replace(/\bson\b/g,'brother').replace(/\bSon\b/g,'Brother').replace(/बेटे|बेटा/g,'भाई');
 const asSister=text=>text.replace(/\bdaughter\b/g,'sister').replace(/\bDaughter\b/g,'Sister').replace(/बेटी/g,'बहन');
 const about4=(self,son,daughter,other)=>{const w=who();return w==='brother'?asBrother(son):w==='sister'?asSister(daughter):{self,son,daughter,other}[w];};
 /** The choices for "Who is it for?". Brothers and sisters are stored as a sibling with a gender. */
 const people=()=>[['myself',say('Myself','अपने लिए')],['son',say('My son','मेरे बेटे के लिए')],['daughter',say('My daughter','मेरी बेटी के लिए')],['brother',say('My brother','मेरे भाई के लिए')],['sister',say('My sister','मेरी बहन के लिए')],['other',say('Someone else','किसी और के लिए')]].map(([id,name])=>({id,name,on:id===({self:'myself'}[who()]||who())}));
 function setPerson(id){
  const gender={son:'male',daughter:'female',brother:'male',sister:'female'}[id],p=get();
  p.forWhom=['brother','sister'].includes(id)?'sibling':id;if(gender)p.gender=gender;
 }
 /** "About me" is only right when people write about themselves. */
 const sectionTitle=spec=>spec.key==='about'&&get().forWhom!=='myself'?say('Introduction','परिचय'):spec.title[lang()];
 const genderKnown=()=>['son','daughter','brother','sister'].includes(who());
 /** One privacy sentence, the same wherever it matters. */
 const privacyNote=()=>api.phone()?say('Your draft stays on this phone. We use our server briefly to make your pages, and keep no copy.','आपका ड्राफ़्ट इसी फ़ोन पर रहता है। पन्ना बनाने के लिए जानकारी थोड़ी देर हमारे सर्वर पर जाती है। हम कोई कॉपी नहीं रखते।'):say('Your draft stays on this computer. We use our server briefly to make your pages, and keep no copy.','आपका ड्राफ़्ट इसी कंप्यूटर पर रहता है। पन्ना बनाने के लिए जानकारी थोड़ी देर हमारे सर्वर पर जाती है। हम कोई कॉपी नहीं रखते।');
 const consentText=()=>say('I have checked my details. It is fine to send them to the server to make the file.','मैंने जानकारी देख ली है। फ़ाइल बनाने के लिए इसे सर्वर पर भेजना ठीक है।');
 const freeNote=()=>say('Free to the last step. No payment, no OTP, no watermark.','आख़िर तक मुफ़्त। न पेमेंट, न OTP, न वॉटरमार्क।');
 const freeDownload=()=>say('This download is free.','यह डाउनलोड मुफ़्त है।');
 const startNotes=()=>`<p class="m-once-note">${icon('check')}<span>${freeNote()}</span></p><p class="m-once-note">${icon('lock')}<span>${privacyNote()}</span></p>`;
 const exampleButton=()=>`<button type="button" class="m-example" data-m="see-example">${icon('eye')}${say('See a finished example','एक तैयार बायोडाटा देखें')}</button>`;
 const importButton=()=>`<button type="button" class="m-settings-link m-import" data-m="import-file">${icon('file')}${say('I have a saved file','मेरे पास सहेजी हुई फ़ाइल है')}</button>`;
 /** Other biodatas on this device, shown only when there are some. */
 function savedList(){
  const others=api.others();if(!others.length)return '';
  const when=at=>at?new Date(at).toLocaleDateString(lang()==='hi'?'hi-IN':'en-IN',{day:'numeric',month:'long'}):'';
  return `<section class="m-saved-list"><h2>${say('Saved biodatas','सहेजे हुए बायोडाटा')}</h2>${others.map(o=>{const name=esc(o.name.trim()||say('Biodata without a name','बिना नाम का बायोडाटा'));return `<div><button type="button" class="m-open-saved" data-m="open-saved" data-id="${esc(o.id)}"><strong>${name}</strong><span>${when(o.at)}</span></button><button type="button" class="icon-button" data-m="delete-saved" data-id="${esc(o.id)}" aria-label="${say('Delete','मिटाएँ')}: ${name}">${icon('x')}</button></div>`;}).join('')}</section>`;
 }
 /** Help that belongs under one question, whichever way the form draws it. */
 const fieldHelp=(s,k)=>`${s}.${k}`==='astrology.rashi'?say('Usually the moon sign. Leave it blank if you are not sure.','आमतौर पर चंद्र राशि लिखी जाती है। पक्का न हो तो खाली छोड़ दें।'):'';
 function fieldName(s,k){
  const names={
   'personal.name':about4(say('Full name','पूरा नाम'),say('Son’s full name','बेटे का पूरा नाम'),say('Daughter’s full name','बेटी का पूरा नाम'),say('Their full name','उनका पूरा नाम')),
   'contact.name':say('Contact person’s name','संपर्क व्यक्ति का नाम'),
   'contact.relationship':about4(say('Relation to you','आपसे रिश्ता'),say('Relation to your son','बेटे से रिश्ता'),say('Relation to your daughter','बेटी से रिश्ता'),say('Relation to them','उनसे रिश्ता')),
   'education.degree':say('Qualification','योग्यता (पढ़ाई)'),'education.institution':say('College, university or school','कॉलेज, विश्वविद्यालय या स्कूल'),'education.specialization':say('Subject','विषय'),'education.year':say('Year of passing','पास होने का वर्ष'),
   'career.role':say('Work or profession','काम या पेशा'),'career.company':say('Company, office or business','कंपनी, दफ़्तर या व्यवसाय का नाम'),'career.location':say('Work city','काम का शहर'),'career.income':say('Yearly income','सालाना आय'),'career.description':say('A little about the work','काम के बारे में'),
   'astrology.manglik':say('Manglik','मांगलिक'),
   'about.introduction':about4(say('Your introduction','आपका परिचय'),say('About your son','बेटे का परिचय'),say('About your daughter','बेटी का परिचय'),say('About them','उनका परिचय')),
   'partner.preferences':about4(say('What matters to you in a partner?','आप जीवनसाथी में क्या चाहते हैं?'),say('What matters to him in a partner?','बेटा जीवनसाथी में क्या चाहता है?'),say('What matters to her in a partner?','बेटी जीवनसाथी में क्या चाहती है?'),say('What matters to them in a partner?','वे जीवनसाथी में क्या चाहते हैं?'))
  };
  return names[`${s}.${k}`]||fieldSpec(s,k).label[lang()];
 }
 function example(s,k){return {'personal.name':['daughter','sister'].includes(who())?say('e.g. Ananya Sharma','जैसे, अनन्या शर्मा'):say('e.g. Aarav Mehta','जैसे, आरव मेहता'),'personal.age':say('e.g. 27','जैसे, 27'),'contact.phone':say('10-digit number','10 अंकों का नंबर'),'career.company':say('e.g. Infosys, or your shop’s name','जैसे, इन्फोसिस या अपनी दुकान का नाम')}[`${s}.${k}`]||'';}
 /** Headings that speak about the right person, for the steps with questions. */
 function heading(step){return {
  3:[about4(say('Let’s start with you.','शुरुआत आपके बारे में।'),say('Let’s start with your son.','शुरुआत बेटे के बारे में।'),say('Let’s start with your daughter.','शुरुआत बेटी के बारे में।'),say('Let’s start with them.','शुरुआत उनके बारे में।')),say('Share what you like. Every detail is optional.','जो चाहें साझा करें। हर जानकारी वैकल्पिक है।')],
  4:[about4(say('Education and work.','शिक्षा और काम।'),say('Your son’s education and work.','बेटे की शिक्षा और काम।'),say('Your daughter’s education and work.','बेटी की शिक्षा और काम।'),say('Their education and work.','उनकी शिक्षा और काम।')),say('Add what you’d like to share.','जो साझा करना चाहें, जोड़ें।')],
  5:[about4(say('A little about family.','परिवार के बारे में।'),say('Your son’s family.','बेटे का परिवार।'),say('Your daughter’s family.','बेटी का परिवार।'),say('Their family.','उनका परिवार।')),say('Parents, brothers and sisters. Everything is optional.','माता-पिता और भाई-बहन। सब कुछ वैकल्पिक है।')],
  6:[say('Only if it matters to you.','सिर्फ़ यदि आप चाहें।'),say('Culture and birth details are entirely optional.','संस्कृति और जन्म विवरण पूरी तरह वैकल्पिक हैं।')],
  7:[say('The person behind the details.','जानकारी के पीछे का इंसान।'),about4(say('What brings you joy? What matters to you?','आपको किससे खुशी मिलती है? आपके लिए क्या ज़रूरी है?'),say('What brings him joy? What matters to him?','बेटे को किससे खुशी मिलती है? उसके लिए क्या ज़रूरी है?'),say('What brings her joy? What matters to her?','बेटी को किससे खुशी मिलती है? उसके लिए क्या ज़रूरी है?'),say('What brings them joy? What matters to them?','उन्हें किससे खुशी मिलती है? उनके लिए क्या ज़रूरी है?'))]
 }[step];}
 const pickKey=id=>{const p=id.split('.');return [p[0],...p.slice(2)].join('.');};
 const parent=key=>parentParts(value('family',key),workOnly[key]);
 function setParent(key,name,work){if(!name.trim()&&work&&!isWork(work))workOnly[key]=work;else delete workOnly[key];set('family',key,parentText(name,work));}
 function picked(id){const [s,i,k,part]=id.split('.');return part?parent(k)?.work||'':value(s,k,Number(i));}
 function choose(id,v){const [s,i,k,part]=id.split('.');if(part)setParent(k,parent(k)?.name||'',v);else set(s,k,v,Number(i));}
 /** A name already given once is offered as a tap; it is never copied silently. */
 const useName=(target,name)=>name?`<button type="button" class="m-suggest" data-m="use-name" data-target="${target}" data-value="${esc(name)}">${icon('plus')}${esc(name)}</button>`:'';
 const isRelation=(v,en)=>optionsFor('relation').some(o=>o.en===en&&(o.en===v||o.hi===v));
 function contactSuggestion(){
  if(value('contact','name'))return '';const r=value('contact','relationship');
  return useName('contact.0.name',isRelation(r,'Self')?value('personal','name'):isRelation(r,'Father')?parent('father')?.name:isRelation(r,'Mother')?parent('mother')?.name:'');
 }
 function birthParts(){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value('astrology','birthDate'));return birth||(m?{year:m[1],month:m[2],day:m[3]}:{day:'',month:'',year:''});}
 function birthDate(more='',state=''){
  const b=birthParts(),year=new Date().getFullYear(),pad=n=>String(n).padStart(2,'0');
  const years=Array.from({length:63},(_,i)=>String(year-18-i));if(b.year&&!years.includes(b.year))years.push(b.year);
  const box=(part,name,options)=>`<label><span>${name}</span><select id="m-birth-${part}" data-birth="${part}" aria-describedby="m-birth-error"><option value="">—</option>${options.map(([v,text])=>`<option value="${v}" ${b[part]===v?'selected':''}>${text}</option>`).join('')}</select></label>`;
  return `<fieldset class="m-birth ${state}"><legend>${say('Date of birth','जन्म तिथि')}</legend>${more}<div>${box('day',say('Day','दिन'),Array.from({length:31},(_,i)=>[pad(i+1),i+1]))}${box('month',say('Month','महीना'),months.map((m,i)=>[pad(i+1),say(...m)]))}${box('year',say('Year','साल'),years.map(y=>[y,y]))}</div><p id="m-birth-error" class="inline-error" hidden></p><p class="m-hint">${say('Age fills in by itself. To show only the age, leave this empty.','उम्र अपने आप भर जाएगी। केवल उम्र दिखानी हो तो इसे खाली छोड़ें।')}</p></fieldset>`;
 }
 function birthProblem(){
  const b=birthParts(),given=[b.day,b.month,b.year].filter(Boolean).length;if(!given)return '';
  if(given<3)return say('Choose the day, month and year, or clear all three.','दिन, महीना और साल तीनों चुनें, या तीनों खाली छोड़ें।');
  const age=ageOn(`${b.year}-${b.month}-${b.day}`);
  return age===null?say('This date does not exist. Please check the day and month.','यह तारीख मौजूद नहीं है। दिन और महीना जाँचें।'):age<18||age>120?say('Biodata Mitra is for adults aged 18 or over.','बायोडाटा मित्र केवल 18 वर्ष या उससे अधिक उम्र के लिए है।'):'';
 }
 function showBirthProblem(){const text=birthProblem(),note=$('m-birth-error');if(note){note.textContent=text;note.hidden=!text;root.querySelectorAll('[data-birth]').forEach(el=>el.setAttribute('aria-invalid',String(Boolean(text))));}return text;}
 function changeBirth(part,v){
  const before=ageOn(value('astrology','birthDate'));birth={...birthParts(),[part]:v};
  const complete=birth.day&&birth.month&&birth.year;
  const iso=complete&&!birthProblem()?`${birth.year}-${birth.month}-${birth.day}`:'';
  // Replace only an age this form worked out; an age typed by a person is theirs.
  const age=value('personal','age'),after=ageOn(iso);
  if(after!==null&&(!age||age===String(before))){set('personal','age',String(after));const field=$('personal.0.age');if(field)field.value=String(after);}
  set('astrology','birthDate',iso);if(iso)birth=null;
  if(complete)showBirthProblem();else if($('m-birth-error'))$('m-birth-error').hidden=true;
 }
 function welcomeBack(intro){const phone=api.phone();const name=get().sections.personal.name?.trim();return intro(say('Welcome back.','फिर से स्वागत है।'),phone?say('A biodata is already saved on this phone.','इस फ़ोन पर एक बायोडाटा पहले से सहेजा हुआ है।'):say('A biodata is already saved on this computer.','इस कंप्यूटर पर एक बायोडाटा पहले से सहेजा हुआ है।'))+`<div class="m-saved">${icon('file')}<div><strong>${esc(name||say('Biodata without a name','बिना नाम का बायोडाटा'))}</strong><span>${phone?say('Saved on this phone only','सिर्फ़ इसी फ़ोन पर सहेजा है'):say('Saved on this computer only','सिर्फ़ इसी कंप्यूटर पर सहेजा है')}</span></div></div><button type="button" class="m-new" data-m="start-new">${icon('plus')}${say('Start a new biodata','नया बायोडाटा शुरू करें')}</button>${savedList()}`;}
 function parentFields(k,form){
  const p=parent(k),father=k==='father',title=say(father?'Father':'Mother',father?'पिता':'माता'),id=`family.0.${k}`;
  // Older or longer descriptions keep their own words in the original box.
  if(!p)return form.input('family',k);
  const known=!p.name&&isRelation(value('contact','relationship'),father?'Father':'Mother')?value('contact','name'):'';
  return `<section class="m-group m-parent ${form.state(id)}"><div class="m-label"><h2>${title}</h2>${form.more(id,title)}</div><div class="m-field"><div class="m-label"><label for="${id}">${say(father?'Father’s name':'Mother’s name',father?'पिता का नाम':'माता का नाम')}</label></div><input id="${id}" data-parent-name="${k}" maxlength="80" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(p.name)}" placeholder="${father?say('e.g. Rajesh Mehta','जैसे, राजेश मेहता'):say('e.g. Neeta Mehta','जैसे, नीता मेहता')}">${useName(`family.0.${k}`,known)}</div>${form.pick(`${id}.work`,say(father?'Father’s work':'Mother’s work',father?'पिता का काम':'माता का काम'),p.work)}</section>`;
 }
 function siblings(form){
  const raw=value('family','siblings'),title=say('Brothers and sisters','भाई-बहन'),none=Object.values(noSiblings).includes(raw),c=none?parseSiblings(''):parseSiblings(raw);
  if(siblingsOwn||!c)return form.input('family','siblings')+(!raw||c||none?`<button type="button" class="m-settings-link" data-m="siblings-count">${say('Choose numbers instead','संख्या चुनें')}</button>`:'');
  const row=(part,name,max)=>`<div class="m-count"><span id="m-${part}-label">${name}</span><div role="group" aria-labelledby="m-${part}-label"><button type="button" id="m-${part}-less" data-m="count" data-part="${part}" data-by="-1" aria-label="${name}: ${say('one less','एक कम')}" ${c[part]<=0?'disabled':''}>−</button><output aria-live="polite">${c[part]}</output><button type="button" id="m-${part}-more" data-m="count" data-part="${part}" data-by="1" aria-label="${name}: ${say('one more','एक और')}" ${c[part]>=max?'disabled':''}>+</button></div></div>`;
  return `<section class="m-group m-siblings ${form.state('family.0.siblings')}"><div class="m-label"><h2>${title}</h2>${form.more('family.0.siblings',title)}</div>${row('brothers',say('Brothers','भाई'),9)}${c.brothers?row('brothersMarried',say('of them, married','इनमें से विवाहित'),c.brothers):''}${row('sisters',say('Sisters','बहनें'),9)}${c.sisters?row('sistersMarried',say('of them, married','इनमें से विवाहित'),c.sisters):''}<button type="button" class="m-none" data-m="siblings-none" aria-pressed="${none}">${none?icon('check'):''}${say('No brothers or sisters','कोई भाई-बहन नहीं')}</button>${raw?`<p class="m-hint">${say('In the biodata:','बायोडाटा में:')} <strong>${esc(raw)}</strong></p>`:''}<button type="button" class="m-settings-link" data-m="siblings-own">${say('Write names and details myself','नाम और जानकारी खुद लिखें')}</button></section>`;
 }
  /** Ready paragraphs in the right voice. Nothing is sent anywhere: the words are already here. */
 function readyParagraphs(){
  const w=who(),p=get(),hidden=p.hiddenSections.includes('personal')||p.hiddenFields.includes('personal.0.name'),name=hidden?'':value('personal','name').trim();
  if(p.language==='hi'){
   const self=w==='self',N=name||{son:'मेरे बेटे',daughter:'मेरी बेटी',brother:'मेरे भाई',sister:'मेरी बहन'}[w];
   const of=self?'मेरा':N?`${N} का`:'उनका',to=self?'मुझे':N?`${N} को`:'उन्हें',by=self?'मेरे लिए':N?`${N} के लिए`:'उनके लिए';
   const of2=self?'मेरा':'उनका',to2=self?'मुझे':'उन्हें',by2=self?'मेरे लिए':'उनके लिए';
   return [['पारंपरिक',`${of} स्वभाव शांत और मिलनसार है। परिवार के संस्कार और बड़ों का सम्मान ${by2} सबसे पहले है।`],
    ['आधुनिक',`${to} नई बातें सीखना और नई जगहें देखना पसंद है। बराबरी और खुली बातचीत पर ${of2} भरोसा है।`],
    ['काम',`${by} अपना काम बहुत मायने रखता है। काम के साथ परिवार को समय देना भी उतना ही ज़रूरी है।`],
    ['परिवार',`${of} अपने परिवार से गहरा लगाव है। सबके साथ समय बिताना और त्योहार मनाना ${to2} अच्छा लगता है।`],
    ['सादा',`${of} स्वभाव सरल और हँसमुख है। ${to2} सादगी, ईमानदारी और अपनापन पसंद है।`]];
  }
  if(w==='self')return [['Traditional','I am calm and easy to get along with. Family values and respect for elders come first for me.'],
   ['Modern','I enjoy learning new things and seeing new places. I believe in equality and open conversation.'],
   ['Work','My work matters a great deal to me. Making time for family matters just as much.'],
   ['Family','I am very close to my family. I enjoy spending time together and celebrating festivals.'],
   ['Simple','I am easy-going and cheerful. I value simplicity, honesty and warmth.']];
  const g={son:'male',brother:'male',daughter:'female',sister:'female'}[w]||p.gender,[he,him,his]={male:['He','him','his'],female:['She','her','her']}[g]||['They','them','their'];
  const N=name||{son:'My son',daughter:'My daughter',brother:'My brother',sister:'My sister'}[w]||he,many=N==='They',they=he==='They',s=many?'':'s',s2=they?'':'s',is=many?'are':'is';
  return [['Traditional',`${N} ${is} calm and easy to get along with. Family values and respect for elders come first for ${him}.`],
   ['Modern',`${N} enjoy${s} learning new things and seeing new places. ${he} believe${s2} in equality and open conversation.`],
   ['Work',`Work matters a great deal to ${N===he?him:N.replace(/^My /,'my ')}. Making time for family matters just as much.`],
   ['Family',`${N} ${is} very close to ${his} family. ${he} enjoy${s2} spending time together and celebrating festivals.`],
   ['Simple',`${N} ${is} easy-going and cheerful. ${he} value${s2} simplicity, honesty and warmth.`]];
 }
 const prompts=()=>`<section class="m-ready"><h3>${say('Pick a ready paragraph, then change it as you like','तैयार वाक्य चुनें, फिर अपने हिसाब से बदलें')}</h3>${readyParagraphs().map(([label,text],i)=>`<button type="button" data-m="ready" data-index="${i}"><strong>${label}</strong><span>${esc(text)}</span></button>`).join('')}</section>`;
 /** Words the person typed are never replaced without asking; an untouched ready paragraph is. */
 function useReady(index){
  const [,text]=readyParagraphs()[index],now=value('about','introduction').trim();
  const fill=()=>{set('about','introduction',text);readyUsed=text;api.render();$('about.0.introduction')?.focus({preventScroll:true});$('about.0.introduction')?.scrollIntoView({block:'center'});};
  if(!now||now===text||now===readyUsed)fill();else api.confirmReplace(fill);
 }
 /** Every box that can be typed in can also be spoken to, where the browser allows it. */
 function addVoice(area){
  if(!canListen())return;
  for(const el of area.querySelectorAll('textarea,input:not([type]),input[type=text],input[type=tel],input[type=email],input[type=number]')){
   const box=document.createElement('span');box.className='m-voice';el.before(box);
   const mic=document.createElement('button');mic.type='button';mic.className='m-mic';mic.dataset.m='voice';mic.setAttribute('aria-label',say('Speak your answer','बोलकर भरें'));mic.setAttribute('aria-pressed','false');mic.innerHTML=icon('mic');box.append(el,mic);
  }
 }
 function speak(mic){
  const box=mic.closest('.m-voice'),el=box.querySelector('input,textarea');if(listeningTo()===el){stopListening();return;}
  if(document.activeElement?.matches('input,textarea'))document.activeElement.blur();
  const kind=el.tagName==='TEXTAREA'?'long':el.type,before=kind==='long'&&el.value.trim()?el.value.trim()+' ':'';
  let note=box.nextElementSibling;if(!note?.classList.contains('m-voice-note')){note=document.createElement('p');note.className='m-voice-note';note.setAttribute('role','status');box.after(note);}
  const show=(strong,small='')=>{note.innerHTML=`<strong>${esc(strong)}</strong>${small?`<small>${esc(small)}</small>`:''}`;};
  mic.setAttribute('aria-pressed','true');
  show(say('Listening… please speak','सुन रहे हैं… बोलिए'),api.phone()?say('Your phone’s speech service, such as Google or Apple, turns your voice into text. Biodata Mitra never receives the recording.','आपके फ़ोन की आवाज़ सेवा, जैसे Google या Apple, आवाज़ को शब्दों में बदलती है। बायोडाटा मित्र को रिकॉर्डिंग नहीं मिलती।'):say('Your browser’s speech service, such as Google or Apple, turns your voice into text. Biodata Mitra never receives the recording.','आपके ब्राउज़र की आवाज़ सेवा, जैसे Google या Apple, आवाज़ को शब्दों में बदलती है। बायोडाटा मित्र को रिकॉर्डिंग नहीं मिलती।'));
  listen(el,get().language,{
   heard(text,final){
    if(!final){show(`“${text}”`);return;}
    const words=fromSpeech(text,kind);if(!words){show(`“${text}”`,say('That didn’t fit here. Please try again.','यह यहाँ ठीक नहीं बैठा। फिर बोलें।'));return;}
    el.value=(before+words).slice(0,el.maxLength>0?el.maxLength:undefined);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new FocusEvent('focusout',{bubbles:true}));note.remove();
   },
   done(problem){
    mic.setAttribute('aria-pressed','false');
    if(problem==='no-speech')show(say('Nothing was heard. Tap the mic and try again.','कुछ सुनाई नहीं दिया। माइक दबाकर फिर बोलें।'));
    else if(problem==='not-allowed')show(say('The microphone is turned off for this site.','इस साइट के लिए माइक बंद है।'),say('Allow it in your browser’s settings, or type here.','ब्राउज़र की सेटिंग में अनुमति दें, या यहाँ लिखें।'));
    else if(problem)show(say('Voice isn’t working here right now.','अभी यहाँ आवाज़ से लिखना नहीं चल रहा।'),say('Check your internet, open this page in Chrome or Safari, or type here.','इंटरनेट जाँचें, पेज Chrome या Safari में खोलें, या यहाँ लिखें।'));
    else if(!el.value)note.remove();else if(note.isConnected&&note.textContent.includes(say('Listening','सुन रहे')))note.remove();
   }
  });
 }
 /** Which answers to offer for one box, before and while something is typed. */
 function suggestions(id,query=''){
  const key=pickKey(id),{list,search}=pickers[key],all=optionsFor(list),text=query.trim();
  const used=list==='cities'?['personal.0.city','personal.0.nativePlace','astrology.0.birthPlace'].map(picked).filter(Boolean):[];
  const shown=text?searchOptions(all,text):startingOptions(key,used,get().gender);
  // Open tall and long lists near the usual answers instead of at their very top.
  const start=text?-1:id==='personal.0.height'?7:id.startsWith('education')&&id.endsWith('.year')?4:-1;
  return {all,shown,best:text?exactOption(all,text):null,familiar:Boolean(search&&!text&&shown.length<all.length),start};
 }
 const fieldLabel=id=>{const [s,,k,part]=id.split('.');return part?say(k==='father'?'Father’s work':'Mother’s work',k==='father'?'पिता का काम':'माता का काम'):fieldName(s,k);};
 document.addEventListener('click',event=>{
  const b=event.target.closest('button[data-m]');if(!b)return;const action=b.dataset.m,render=api.render;
  if(action==='voice')speak(b);
  if(action==='start-new')api.startNew();
  if(action==='see-example')api.seeExample();
  if(action==='use-name'){const [s,i,k]=b.dataset.target.split('.');if(s==='family')setParent(k,b.dataset.value,parent(k)?.work||'');else set(s,k,b.dataset.value,Number(i));render();$(b.dataset.target)?.focus({preventScroll:true});}
  if(action==='count'){const raw=value('family','siblings'),c=parseSiblings(raw)||parseSiblings(''),part=b.dataset.part;c[part]=Math.max(0,Math.min(9,c[part]+Number(b.dataset.by)));c.brothersMarried=Math.min(c.brothersMarried,c.brothers);c.sistersMarried=Math.min(c.sistersMarried,c.sisters);set('family','siblings',siblingsText(c,get().language));render();const same=$(b.id);(same&&!same.disabled?same:$(`m-${part}-more`))?.focus({preventScroll:true});}
  if(action==='siblings-none'){set('family','siblings',b.getAttribute('aria-pressed')==='true'?'':noSiblings[get().language]);render();root.querySelector('[data-m=siblings-none]')?.focus({preventScroll:true});}
  if(action==='siblings-own'){siblingsOwn=true;render();$('family.0.siblings')?.focus();}
  if(action==='siblings-count'){siblingsOwn=false;render();$('m-brothers-more')?.focus();}
  if(action==='ready')useReady(Number(b.dataset.index));
  if(action==='import-file')$('import-button').click();
  if(action==='open-saved')api.openSaved(b.dataset.id);
  if(action==='delete-saved')api.deleteSaved(b.dataset.id);
 });
 document.addEventListener('input',event=>{
  const key=event.target.dataset?.parentName;if(key)setParent(key,event.target.value,parent(key)?.work||'');
 });
 document.addEventListener('focusout',event=>{
  const el=event.target;if(!el.dataset?.parentName||nameCase(el.value)===el.value)return;
  el.value=nameCase(el.value);setParent(el.dataset.parentName,el.value,parent(el.dataset.parentName)?.work||'');
 });
 document.addEventListener('change',event=>{
  const el=event.target;if(el.dataset.birth)changeBirth(el.dataset.birth,el.value);
  if(['contact.0.name','personal.0.name','contact.0.relationship'].includes(el.id)&&$('m-contact-suggestion'))$('m-contact-suggestion').innerHTML=contactSuggestion();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopListening();});
 loadLists();
 return {say,sectionTitle,people,setPerson,genderKnown,privacyNote,consentText,freeDownload,startNotes,exampleButton,importButton,savedList,readyParagraphs,fieldHelp,fieldSpec,value,set,who,about4,fieldName,fieldLabel,example,heading,pickKey,picked,choose,contactSuggestion,birthDate,parentFields,siblings,prompts,welcomeBack,suggestions,addVoice,
  validateBirth(){if(!$('m-birth-day')||!showBirthProblem())return true;([...root.querySelectorAll('[data-birth]')].find(el=>!el.value)||$('m-birth-day')).focus();return false;},
  snapshot:()=>({...workOnly}),
  restore(data){for(const key of ['father','mother'])if(typeof data?.[key]==='string')workOnly[key]=data[key].slice(0,80);},
  reset(){workOnly={};siblingsOwn=false;birth=null;}
 };
}
