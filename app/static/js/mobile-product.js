/** A separate presentation below 768px, sharing the editor's normalized profile and services.
 * Transient views/sheets use browser history; optional-field and progress metadata stay local.
 * No mobile UI state is added to the profile sent to preview/export endpoints.
 */
import { canListen, fromSpeech, listen, listeningTo, nameCase, stopListening } from './voice.js';
import {escapeHTML as esc,icon} from './editor-ui.js';
import {mountPreviewPage} from './document-studio.js';
import {mobileEvent} from './mobile-analytics.js';
import {pickers,optionsFor,searchOptions,startingOptions,isChosen,listsReady,loadLists,ageOn,parentParts,parentText,isWork,siblingsText,parseSiblings,noSiblings} from './choices.js';
export const mobileSteps=[0,3,4,5,7,6,8,9,10];
const media=matchMedia('(max-width:767px)');
export const isMobileProduct=()=>media.matches;
const names={en:{0:'Start',3:'Personal details',4:'Education & work',5:'Family',7:'About you',6:'Optional details',8:'Photos',9:'Choose a design',10:'Review'},hi:{0:'शुरुआत',3:'व्यक्तिगत विवरण',4:'शिक्षा और काम',5:'परिवार',7:'आपके बारे में',6:'वैकल्पिक जानकारी',8:'फ़ोटो',9:'डिज़ाइन चुनें',10:'समीक्षा'}};
const core={personal:['name','age','height','city'],education:['degree','institution','year'],career:['role','company','location']};
const months=[['January','जनवरी'],['February','फ़रवरी'],['March','मार्च'],['April','अप्रैल'],['May','मई'],['June','जून'],['July','जुलाई'],['August','अगस्त'],['September','सितंबर'],['October','अक्टूबर'],['November','नवंबर'],['December','दिसंबर']];
export function createMobileProduct(api){
 const $=id=>document.getElementById(id),get=()=>api.profile(),say=(en,hi)=>get().language==='hi'?hi:en;
 const chosen=new Set();let completed=new Set(),skipped=new Set(),workOnly={},siblingsOwn=false,birth=null,view=null,lastStep=null,consent=false,pending=null,sheetKind='',sheetData=null,surfaceOrigin=0,sheetFocus=null,leaving=null;
 const root=$('step-content');
 const hasIncludedDetails=()=>{const doc=api.document();return Boolean(doc.name||doc.sections.length);};
 const sheet=document.createElement('dialog');sheet.id='m-sheet';sheet.className='m-sheet';sheet.setAttribute('aria-labelledby','m-sheet-title');document.body.append(sheet);
 const header=document.createElement('header');header.className='m-app-header';header.innerHTML=`<button class="icon-button" id="m-back" aria-label="Back">${icon('arrow-left')}</button><strong>parichay</strong><button class="icon-button" id="m-options" aria-label="Draft options">${icon('more')}</button>`;document.querySelector('.app-header').after(header);
 const progress=document.createElement('div');progress.id='m-progress';document.querySelector('.editor-main').prepend(progress);
 const footer=document.createElement('div');footer.className='m-primary-dock';footer.innerHTML='<button id="m-preview-action" class="button secondary">Preview</button><button id="m-primary-action" class="button primary">Continue</button>';document.body.append(footer);
 const previewActions=document.createElement('div');previewActions.className='m-preview-actions';previewActions.innerHTML='<button class="button secondary" data-m="preview-design">Change design</button><button class="button primary" data-m="preview-continue">Continue</button>';$('preview-panel').append(previewActions);
  const fieldSpec=(section,key)=>api.config.sections.find(s=>s.key===section)?.fields.find(f=>f.key===key);
 const value=(section,key,i=0)=>{const spec=api.config.sections.find(s=>s.key===section);return (spec.repeat?get().sections[section][i]:get().sections[section])?.[key]||'';};
 function set(section,key,val,i=0){const spec=api.config.sections.find(s=>s.key===section);(spec.repeat?get().sections[section][i]:get().sections[section])[key]=val;api.change();}
 const button=(text,action,data='',style='m-add')=>`<button type="button" class="${style}" data-m="${action}" ${data}>${esc(text)}${icon(action.includes('edit')?'arrow-right':'plus')}</button>`;
 const intro=(title,description='')=>`<div class="m-heading"><h1 tabindex="-1">${esc(title)}</h1>${description?`<p>${esc(description)}</p>`:''}</div>`;
 const hasField=(s,k,i=0)=>chosen.has(`${s}.${i}.${k}`)||(Boolean(value(s,k,i))&&!get().hiddenFields.includes(`${s}.${i}.${k}`));
 function input(s,k,i=0,optional=false){
  const f=fieldSpec(s,k),id=`${s}.${i}.${k}`,v=value(s,k,i),name=fieldName(s,k),area=f.type==='textarea';
  if(pickers[`${s}.${k}`])return pick(id,name,v,optional?id:'');
  return `<div class="m-field"><div class="m-label"><label for="${id}">${esc(name)}</label>${optional?`<button class="icon-button" data-m="field-options" data-id="${id}" aria-label="${esc(name)} options">${icon('more')}</button>`:''}</div>${area?`<textarea id="${id}" data-field="${id}" maxlength="${f.limit}" rows="${k==='introduction'?5:3}" aria-describedby="${id}-error">${esc(v)}</textarea>`:`<input id="${id}" data-field="${id}" type="${f.type}" ${['age','year'].includes(k)?'inputmode="numeric"':''} ${k==='age'?'min="18" max="120"':''} value="${esc(v)}" maxlength="${f.limit}" aria-describedby="${id}-error" autocomplete="${k==='email'?'email':k==='phone'?'tel':s==='personal'&&k==='name'&&get().forWhom==='myself'?'name':'off'}" placeholder="${esc(example(s,k))}" autocapitalize="${k==='email'?'none':['name','company'].includes(k)?'words':'sentences'}" enterkeyhint="next">`}<p id="${id}-error" class="inline-error" hidden></p></div>`;
 }
// The phone form speaks about the person the biodata is for, not always "you".
 const who=()=>({son:'son',daughter:'daughter',myself:'self'}[get().forWhom]||'other');
 const about4=(self,son,daughter,other)=>({self,son,daughter,other}[who()]);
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
  return names[`${s}.${k}`]||fieldSpec(s,k).label[get().language];
 }
 function example(s,k){return {'personal.name':who()==='daughter'?say('e.g. Ananya Sharma','जैसे, अनन्या शर्मा'):say('e.g. Aarav Mehta','जैसे, आरव मेहता'),'personal.age':say('e.g. 27','जैसे, 27'),'contact.phone':say('10-digit number','10 अंकों का नंबर'),'career.company':say('e.g. Infosys, or your shop’s name','जैसे, इन्फोसिस या अपनी दुकान का नाम')}[`${s}.${k}`]||'';}
 const more=(id,name)=>id?`<button class="icon-button" data-m="field-options" data-id="${id}" aria-label="${esc(name)} options">${icon('more')}</button>`:'';
 function pick(id,name,v,options=''){return `<div class="m-field"><div class="m-label"><span id="${id}-label">${esc(name)}</span>${more(options,name)}</div><button type="button" class="m-pick ${v?'':'is-empty'}" id="${id}" data-m="pick" data-id="${id}" aria-haspopup="dialog" aria-labelledby="${id}-label ${id}-value"><span id="${id}-value">${esc(v||say('Choose','चुनें'))}</span>${icon('arrow-down')}</button></div>`;}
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
 function birthDate(){
  const b=birthParts(),year=new Date().getFullYear(),pad=n=>String(n).padStart(2,'0');
  const years=Array.from({length:63},(_,i)=>String(year-18-i));if(b.year&&!years.includes(b.year))years.push(b.year);
  const box=(part,name,options)=>`<label><span>${name}</span><select id="m-birth-${part}" data-birth="${part}" aria-describedby="m-birth-error"><option value="">—</option>${options.map(([v,text])=>`<option value="${v}" ${b[part]===v?'selected':''}>${text}</option>`).join('')}</select></label>`;
  return `<fieldset class="m-birth"><legend>${say('Date of birth','जन्म तिथि')}</legend><div>${box('day',say('Day','दिन'),Array.from({length:31},(_,i)=>[pad(i+1),i+1]))}${box('month',say('Month','महीना'),months.map((m,i)=>[pad(i+1),say(...m)]))}${box('year',say('Year','साल'),years.map(y=>[y,y]))}</div><p id="m-birth-error" class="inline-error" hidden></p><p class="m-hint">${say('Age fills in by itself. To show only the age, leave this empty.','उम्र अपने आप भर जाएगी। केवल उम्र दिखानी हो तो इसे खाली छोड़ें।')}</p></fieldset>`;
 }
 function birthProblem(){
  const b=birthParts(),given=[b.day,b.month,b.year].filter(Boolean).length;if(!given)return '';
  if(given<3)return say('Choose the day, month and year, or clear all three.','दिन, महीना और साल तीनों चुनें, या तीनों खाली छोड़ें।');
  const age=ageOn(`${b.year}-${b.month}-${b.day}`);
  return age===null?say('This date does not exist. Please check the day and month.','यह तारीख मौजूद नहीं है। दिन और महीना जाँचें।'):age<18||age>120?say('Parichay is for adults aged 18 or over.','परिचय केवल 18 वर्ष या उससे अधिक उम्र के लिए है।'):'';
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
 function optionalFields(s,i=0){return api.config.sections.find(x=>x.key===s).fields.filter(f=>!(core[s]||[]).includes(f.key)&&f.key!=='birthDate').map(f=>input(s,f.key,i,true)).join('');}
 function welcomeBack(){const name=get().sections.personal.name?.trim();return intro(say('Welcome back.','फिर से स्वागत है।'),say('A biodata is already saved on this phone.','इस फ़ोन पर एक बायोडाटा पहले से सहेजा हुआ है।'))+`<div class="m-saved">${icon('file')}<div><strong>${esc(name||say('Biodata without a name','बिना नाम का बायोडाटा'))}</strong><span>${say('Saved on this phone only','सिर्फ़ इसी फ़ोन पर सहेजा है')}</span></div></div><button type="button" class="m-new" data-m="start-new">${icon('plus')}${say('Start a new biodata','नया बायोडाटा शुरू करें')}</button>`;}
 function start(){if(api.resume()!==null)return welcomeBack();return intro(say('Let’s make your biodata.','आइए आपका बायोडाटा बनाएँ।'),say('A few details, in your own time.','कुछ जानकारी, आपके अपने समय पर।'))+`<fieldset class="m-choice-list"><legend>${say('Who is it for?','किसके लिए?')}</legend>${[['myself','Myself','अपने लिए'],['son','My son','मेरे बेटे'],['daughter','My daughter','मेरी बेटी'],['other','Someone else','किसी और के लिए']].map(([id,en,hi])=>`<button data-m="for" data-for="${id}" aria-pressed="${get().forWhom===id}"><span>${say(en,hi)}</span>${icon(get().forWhom===id?'check':'user')}</button>`).join('')}</fieldset><fieldset class="m-language"><legend>${say('Language','भाषा')}</legend><button data-language="en" aria-pressed="${get().language==='en'}">English</button><button data-language="hi" aria-pressed="${get().language==='hi'}">हिन्दी</button></fieldset><p class="m-once-note">${icon('lock')}${say('Your draft saves on this device as you go. Nothing is published.','आपका ड्राफ़्ट इसी डिवाइस पर सहेजा जाता है। कुछ भी प्रकाशित नहीं होता।')}</p>`;}
 function basics(){return intro(about4(say('Let’s start with you.','शुरुआत आपके बारे में।'),say('Let’s start with your son.','शुरुआत बेटे के बारे में।'),say('Let’s start with your daughter.','शुरुआत बेटी के बारे में।'),say('Let’s start with them.','शुरुआत उनके बारे में।')),say('Share what you like. Every detail is optional.','जो चाहें साझा करें। हर जानकारी वैकल्पिक है।'))+input('personal','name')+birthDate()+input('personal','age')+input('personal','height')+input('personal','city')+optionalFields('personal')+`<section class="m-group"><h2>${say('Contact details','संपर्क विवरण')}</h2>${input('contact','relationship',0,true)}${input('contact','name',0,true)}<div id="m-contact-suggestion">${contactSuggestion()}</div>${input('contact','phone',0,true)}${input('contact','email',0,true)}</section>`;}
 function recordCard(title,subtitle,action,data){return `<button class="m-record" data-m="${action}" ${data}><span><strong>${esc(title)}</strong>${subtitle?`<small>${esc(subtitle)}</small>`:''}</span><span class="m-record-edit">${say('Edit','बदलें')}${icon('arrow-right')}</span></button>`;}
 function life(){return intro(about4(say('Education and work.','शिक्षा और काम।'),say('Your son’s education and work.','बेटे की शिक्षा और काम।'),say('Your daughter’s education and work.','बेटी की शिक्षा और काम।'),say('Their education and work.','उनकी शिक्षा और काम।')),say('Add what you’d like to share.','जो साझा करना चाहें, जोड़ें।'))+['education','career'].map(s=>{if(!get().sections[s].length)get().sections[s].push({});return `<section class="m-group"><h2>${say(s==='education'?'Education':'Work',s==='education'?'शिक्षा':'काम')}</h2>${get().sections[s].map((r,i)=>`<section class="m-inline-entry"><h3>${say(s==='education'?'Education':'Work',s==='education'?'शिक्षा':'काम')} ${i+1}</h3>${api.config.sections.find(x=>x.key===s).fields.map(f=>input(s,f.key,i,true)).join('')}<button class="m-settings-link m-danger" data-remove-entry="${s}:${i}">${say('Remove entry','जानकारी हटाएँ')}</button></section>`).join('')}${get().sections[s].length<12?button(say(s==='education'?'Add education':'Add work',s==='education'?'शिक्षा जोड़ें':'काम जोड़ें'),'entry-add',`data-section="${s}"`):''}</section>`;}).join('');}
 function parentFields(k){
  const p=parent(k),father=k==='father',title=say(father?'Father':'Mother',father?'पिता':'माता'),id=`family.0.${k}`;
  // Older or longer descriptions keep their own words in the original box.
  if(!p)return input('family',k,0,true);
  const known=!p.name&&isRelation(value('contact','relationship'),father?'Father':'Mother')?value('contact','name'):'';
  return `<section class="m-group m-parent"><div class="m-label"><h2>${title}</h2>${more(id,title)}</div><div class="m-field"><div class="m-label"><label for="${id}">${say(father?'Father’s name':'Mother’s name',father?'पिता का नाम':'माता का नाम')}</label></div><input id="${id}" data-parent-name="${k}" maxlength="80" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(p.name)}" placeholder="${father?say('e.g. Rajesh Mehta','जैसे, राजेश मेहता'):say('e.g. Neeta Mehta','जैसे, नीता मेहता')}">${useName(`family.0.${k}`,known)}</div>${pick(`${id}.work`,say(father?'Father’s work':'Mother’s work',father?'पिता का काम':'माता का काम'),p.work)}</section>`;
 }
 function siblings(){
  const raw=value('family','siblings'),title=say('Brothers and sisters','भाई-बहन'),none=Object.values(noSiblings).includes(raw),c=none?parseSiblings(''):parseSiblings(raw);
  if(siblingsOwn||!c)return input('family','siblings',0,true)+(!raw||c||none?`<button type="button" class="m-settings-link" data-m="siblings-count">${say('Choose numbers instead','संख्या चुनें')}</button>`:'');
  const row=(part,name,max)=>`<div class="m-count"><span id="m-${part}-label">${name}</span><div role="group" aria-labelledby="m-${part}-label"><button type="button" id="m-${part}-less" data-m="count" data-part="${part}" data-by="-1" aria-label="${name}: ${say('one less','एक कम')}" ${c[part]<=0?'disabled':''}>−</button><output aria-live="polite">${c[part]}</output><button type="button" id="m-${part}-more" data-m="count" data-part="${part}" data-by="1" aria-label="${name}: ${say('one more','एक और')}" ${c[part]>=max?'disabled':''}>+</button></div></div>`;
  return `<section class="m-group"><div class="m-label"><h2>${title}</h2>${more('family.0.siblings',title)}</div>${row('brothers',say('Brothers','भाई'),9)}${c.brothers?row('brothersMarried',say('of them, married','इनमें से विवाहित'),c.brothers):''}${row('sisters',say('Sisters','बहनें'),9)}${c.sisters?row('sistersMarried',say('of them, married','इनमें से विवाहित'),c.sisters):''}<button type="button" class="m-none" data-m="siblings-none" aria-pressed="${none}">${none?icon('check'):''}${say('No brothers or sisters','कोई भाई-बहन नहीं')}</button>${raw?`<p class="m-hint">${say('In the biodata:','बायोडाटा में:')} <strong>${esc(raw)}</strong></p>`:''}<button type="button" class="m-settings-link" data-m="siblings-own">${say('Write names and details myself','नाम और जानकारी खुद लिखें')}</button></section>`;
 }
 function family(){return intro(about4(say('A little about family.','परिवार के बारे में।'),say('Your son’s family.','बेटे का परिवार।'),say('Your daughter’s family.','बेटी का परिवार।'),say('Their family.','उनका परिवार।')),say('Parents, brothers and sisters. Everything is optional.','माता-पिता और भाई-बहन। सब कुछ वैकल्पिक है।'))+parentFields('father')+parentFields('mother')+siblings();}
 function culture(){return intro(say('Only if it matters to you.','सिर्फ़ यदि आप चाहें।'),say('Culture and birth details are entirely optional.','संस्कृति और जन्म विवरण पूरी तरह वैकल्पिक हैं।'))+['culture','astrology'].map(s=>`<section class="m-group"><h2>${say(s==='culture'?'Culture':'Birth & astrology',s==='culture'?'संस्कृति':'जन्म और ज्योतिष')}</h2>${optionalFields(s)}</section>`).join('')+`<button class="m-skip" data-m="skip">${say('Skip for now','अभी छोड़ें')}</button>`;}
 function about(){return intro(say('The person behind the details.','जानकारी के पीछे का इंसान।'),about4(say('What brings you joy? What matters to you?','आपको किससे खुशी मिलती है? आपके लिए क्या ज़रूरी है?'),say('What brings him joy? What matters to him?','बेटे को किससे खुशी मिलती है? उसके लिए क्या ज़रूरी है?'),say('What brings her joy? What matters to her?','बेटी को किससे खुशी मिलती है? उसके लिए क्या ज़रूरी है?'),say('What brings them joy? What matters to them?','उन्हें किससे खुशी मिलती है? उनके लिए क्या ज़रूरी है?')))+input('about','introduction')+`<div class="m-prompts"><span>${say('Need a little help?','कुछ मदद चाहिए?')}</span>${[['Work & life','काम और जीवन'],['Interests','रुचियाँ'],['Values','मूल्य']].map(([en,hi],i)=>`<button data-m="prompt" data-prompt="${i}">${say(en,hi)}</button>`).join('')}</div><p id="m-writing-hint" class="m-hint" role="status"></p>`+api.hobbiesMarkup('about.0.interests',value('about','interests'))+`<section class="m-group"><h2>${say('Make it personal','अपना अंदाज़ जोड़ें')}</h2>${input('partner','preferences',0,true)}${api.customEditor()}</section>`;}
 function photos(){return intro(say('A face to your story.','आपकी कहानी, आपकी तस्वीर।'),say('Choose a natural photo, or continue without one.','एक स्वाभाविक फ़ोटो चुनें, या बिना फ़ोटो आगे बढ़ें।'))+(!get().photos.length?`<div class="m-photo-empty">${icon('image')}<p>${say('Let them see your smile.','अपनी मुस्कान साझा करें।')}</p><button id="add-photo" class="button primary">${say('Choose a photo','फ़ोटो चुनें')}</button></div>`:`<div class="m-photo-main"><img src="${get().photos[0]}" alt="${say('Main profile photo','मुख्य फ़ोटो')}"><span>${say('Main photo','मुख्य फ़ोटो')}</span><button class="icon-button" data-m="photo-options" data-index="0" aria-label="Main photo options">${icon('more')}</button></div><div class="m-photo-actions"><button class="button secondary" data-crop="0">${say('Edit photo','फ़ोटो बदलें')}</button><button class="button secondary" data-replace-photo="0">${say('Replace','दूसरी चुनें')}</button></div><div class="m-photo-strip">${get().photos.slice(1).map((src,i)=>`<button data-m="photo-options" data-index="${i+1}" aria-label="Photo ${i+2} options"><img src="${src}" alt="${say('Additional photo','अतिरिक्त फ़ोटो')} ${i+2}"></button>`).join('')}</div>${get().photos.length<5?'<button id="add-photo" class="m-add">'+icon('plus')+say('Add another photo','एक और फ़ोटो जोड़ें')+'</button>':''}`)+`<p class="m-hint">${say('JPG, PNG or WebP · Up to 8 MB each · 5 photos maximum','JPG, PNG या WebP · हर फ़ोटो 8 MB तक · अधिकतम 5 फ़ोटो')}</p>`;}
 function review(){
  if(api.savedFile())return success();const p=get(),theme=api.config.templates.find(t=>t.id===p.template);
  const groups=[['Personal details',[3]],['Education & work',[4]],['Family',[5]],['About you',[7]],['Culture & birth',[6]],['Photos',[8]]];
  return intro(hasIncludedDetails()?say('Your biodata, ready to review.','आपका बायोडाटा, समीक्षा के लिए तैयार।'):say('Add a little about yourself.','अपने बारे में कुछ जोड़ें।'),hasIncludedDetails()?say('Everything look right?','सब सही लग रहा है?'):api.hasContent()?say('Include at least one detail using the options below.','नीचे दिए विकल्पों से कम से कम एक जानकारी शामिल करें।'):say('Add a name or another detail to make your first page.','पहला पन्ना बनाने के लिए नाम या कोई जानकारी जोड़ें।'))+`<button class="m-review-paper" data-m="preview" aria-label="Open full preview"><div id="m-review-image" class="browser-preview-page" hidden></div><span id="m-review-loading">${say('Preparing your preview…','प्रीव्यू तैयार हो रहा है…')}</span></button><p class="m-review-caption"><strong>${esc(p.language==='hi'?theme.hi:theme.name)}</strong><span id="m-review-pages"></span></p><div class="m-review-list">${groups.filter(([,ids])=>ids.some(id=>api.stepHasDetails(id))).map(([name,[id]])=>`<button data-m="go" data-target="${id}"><span>${get().language==='hi'?names.hi[id]:name}</span><span>${say('Edit','बदलें')} ${icon('arrow-right')}</span></button>`).join('')}</div><button class="m-settings-link" data-m="visibility">${icon('eye')}${say('What appears in your biodata','आपके बायोडाटा में क्या दिखे')}</button><p class="m-hint">${say('Only included details go into your file. Nothing is published.','केवल शामिल जानकारी आपकी फ़ाइल में जाएगी। कुछ भी प्रकाशित नहीं होता।')}</p>`+exportSupport();
 }
 function exportSupport(){return `<input id="export-consent" type="checkbox" hidden ${consent?'checked':''}><div id="export-result" hidden><span id="download-filename"></span></div>`;}
 function success(){const file=api.savedFile(),pages=api.previewResult()?.pageCount;return `<div class="m-complete"><span class="m-complete-icon">${icon('check')}</span>${intro(say('Ready for an introduction.','परिचय के लिए तैयार।'),say('Your biodata has been downloaded.','आपका बायोडाटा डाउनलोड हो गया है।'))}<div class="m-file-card">${icon('file')}<strong>${esc(file.name)}</strong><p><span id="m-file-pages">${pages?`${pages} ${say(pages===1?'page':'pages','पन्ने')} · `:''}</span>${file.size<1048576?Math.ceil(file.size/1024)+' KB':(file.size/1048576).toFixed(1)+' MB'}</p></div><button id="share-file" class="button primary">${say('Share biodata','बायोडाटा साझा करें')}${icon('arrow-up-right')}</button><button id="download-again" class="button secondary">${say('Download again','फिर डाउनलोड करें')}${icon('download')}</button><button data-m="edit-again" class="m-settings-link">${say('Edit biodata','बायोडाटा बदलें')}</button></div>`+exportSupport();}
 function entry(){
  if(view.kind==='entry'){const s=view.section,i=view.index;return intro(say(s==='education'?'Education details':'Work details',s==='education'?'शिक्षा की जानकारी':'काम की जानकारी'))+(core[s]||[]).map(k=>input(s,k,i)).join('')+optionalFields(s,i)+button(say('Add another detail','एक और जानकारी'),'add-details',`data-section="${s}" data-index="${i}"`)+`<button class="m-settings-link m-danger" data-m="record-remove">${say('Delete this entry','यह जानकारी हटाएँ')}</button>`;}
  if(view.kind==='family'){const k=view.key,raw=k==='siblings'?(value('family',k).split('\n')[view.index]||''):value('family',k);return intro(say(k==='father'?'Father’s details':k==='mother'?'Mother’s details':'Sibling’s details',k==='father'?'पिता की जानकारी':k==='mother'?'माता की जानकारी':'भाई-बहन की जानकारी'),say('Name, work, or a few words about them.','नाम, काम, या उनके बारे में कुछ शब्द।'))+`<label class="m-field">${say('Name and details','नाम और जानकारी')}<textarea id="m-family-text" rows="5" data-m-family maxlength="${view.key==='siblings'?Math.max(0,6000-value('family','siblings').length+raw.length-(view.index>0&&!raw?1:0)):6000}">${esc(raw)}</textarea></label><p class="m-hint">${say('For example: Rajesh Mehta · Architect','जैसे: राजेश मेहता · वास्तुकार')}</p><button class="m-settings-link m-danger" data-m="record-remove">${say('Remove these details','यह जानकारी हटाएँ')}</button>`;}
  const s=get().customSections.find(s=>s.id===view.id);if(!s){view=null;return about();}
  return intro(say('Your own section.','आपका अपना सेक्शन।'))+`<label class="m-field">${say('Section title','सेक्शन का नाम')}<input data-custom-title="${s.id}" maxlength="120" value="${esc(s.title)}"></label>${s.fields.map((f,i)=>`<div class="m-custom-pair"><label class="m-field">${say('Detail name','जानकारी का नाम')}<input id="${s.id}-label-${i}" data-custom="${s.id}:${i}:label" value="${esc(f.label)}" maxlength="120"></label><label class="m-field">${say('Your answer','आपका जवाब')}<textarea data-custom="${s.id}:${i}:value" maxlength="3000" rows="3">${esc(f.value)}</textarea></label><button class="m-settings-link" data-m="custom-field-remove" data-index="${i}">${say('Remove this detail','यह जानकारी हटाएँ')}</button></div>`).join('')}${s.fields.length<12?button(say('Add another detail','एक और जानकारी'),'custom-field-add'):''}<button class="m-settings-link m-danger" data-m="record-remove">${say('Delete section','सेक्शन हटाएँ')}</button>`;
 }
 function render(){
  document.body.classList.toggle('mobile-product',media.matches);if(!media.matches)return;
  const focused=document.activeElement,focusSelector=focused?.dataset.template?`[data-template="${focused.dataset.template}"]`:focused?.dataset.designFilter?`[data-design-filter="${focused.dataset.designFilter}"]`:focused?.dataset.unit?`[data-unit="${focused.dataset.unit}"]`:focused?.dataset.for?`[data-for="${focused.dataset.for}"]`:focused?.dataset.language?`[data-language="${focused.dataset.language}"]`:null;
  const step=api.step();if(lastStep!==step){view=null;consent=false;lastStep=step;mobileEvent('section_opened',{section:step});if(step===10)mobileEvent('review_reached',{section:step});}
  document.body.classList.toggle('m-entry-open',Boolean(view));document.body.classList.toggle('m-completion',step===10);
  stopListening();root.innerHTML=view?entry():({0:start,3:basics,4:life,5:family,6:culture,7:about,8:photos,9:()=>intro(say('Choose your design.','अपना डिज़ाइन चुनें।'),say('Swipe to explore. Your details stay the same.','स्वाइप करके देखें। आपकी जानकारी वही रहेगी।'))+api.designChoices(),10:review}[step]||start)();
  root.querySelectorAll('.field-toggle').forEach(el=>el.remove());addVoice(root);
  sync();paint();if(focusSelector)root.querySelector(focusSelector)?.focus({preventScroll:true});
  if(step===9)requestAnimationFrame(()=>{const rail=root.querySelector('.design-grid'),card=rail?.querySelector('[aria-pressed=true]');if(card)rail.scrollLeft=card.offsetLeft-rail.offsetLeft-20;});
 }
 function sync(){if(!media.matches)return;
  const step=api.step(),pos=mobileSteps.indexOf(step)+1,state=api.status(),savingLabel=state==='error'?say('Couldn’t save','सहेज नहीं पाए'):state==='saving'?say('Saving…','सहेज रहे हैं…'):state==='ready'?'':state==='offline'?say('Saved offline','ऑफ़लाइन सहेजा'):say('Saved ✓','सहेजा ✓');
  progress.hidden=step===0||step===10||Boolean(view);
  progress.innerHTML=`<div class="m-progress-row"><button id="m-navigator" aria-haspopup="dialog" aria-label="${say('Open section navigator','सेक्शन नेविगेटर खोलें')}">${pos} ${say('of','/')} ${mobileSteps.length}<span>${names[get().language][step]}</span>${icon('arrow-down')}</button><div class="m-status-actions">${state==='error'?`<button id="m-save-status" class="m-save-state" data-state="error">${savingLabel}</button>`:`<span class="m-save-state" role="status">${savingLabel}</span>`}${api.hasContent()?`<button id="m-quick-preview" class="icon-button" aria-label="${say('Preview biodata','बायोडाटा प्रीव्यू')}">${icon('eye')}</button>`:''}</div></div><div class="m-progress-track"><span style="width:${pos/mobileSteps.length*100}%"></span></div>`;
  $('m-back').setAttribute('aria-label',say(view?'Back to section':'Back','वापस'));
  $('m-options').setAttribute('aria-label',say('Draft options','ड्राफ़्ट विकल्प'));
  $('m-primary-action').textContent=view?say('Done','हो गया'):step===10?say(api.exporting()?'Creating your file…':'Download biodata',api.exporting()?'फ़ाइल बन रही है…':'बायोडाटा डाउनलोड करें'):step===9?say('Use this design','यह डिज़ाइन चुनें'):api.resume()!==null?say('Continue this biodata','इसी बायोडाटा को आगे बढ़ाएँ'):say('Continue','आगे बढ़ें');
  $('m-primary-action').disabled=api.exporting()||step===10&&!hasIncludedDetails();$('m-primary-action').setAttribute('aria-busy',String(api.exporting()));
  $('m-preview-action').hidden=step!==9||Boolean(view);$('m-preview-action').textContent=say('Preview','प्रीव्यू');footer.hidden=step===10&&Boolean(api.savedFile());
 }
 function openView(next,push=true){view=next;if(push)history.pushState({...history.state,section:api.step(),mobileView:next,mobileDepth:(history.state?.mobileDepth||0)+1},'',location.href);render();root.querySelector('h1')?.focus({preventScroll:true});window.scrollTo(0,0);}
 function back(){if(sheet.open){closeSheet();return;}if(history.state?.mobileView||history.state?.mobileDepth>0){history.back();return;}if(view){view=null;render();return;}const i=mobileSteps.indexOf(api.step());if(i>0)api.goTo(mobileSteps[i-1],false);else location.href='/';}
 function primary(){typing()?.blur();if(view){if(!api.validateCurrent())return;back();return;}const step=api.step();if(api.resume()!==null){api.goTo(api.resume());return;}if(step===10){openSheet('download');return;}if(!api.validateCurrent())return;
  if(api.stepHasDetails(step)||step===0||step===9){completed.add(step);skipped.delete(step);mobileEvent(step===0?'start_completed':'section_completed',{section:step});}else{skipped.add(step);mobileEvent('section_skipped',{section:step});}
  api.save();api.goTo(mobileSteps[Math.min(mobileSteps.length-1,mobileSteps.indexOf(step)+1)]);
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
  typing()?.blur();
  const kind=el.tagName==='TEXTAREA'?'long':el.type,before=kind==='long'&&el.value.trim()?el.value.trim()+' ':'';
  let note=box.nextElementSibling;if(!note?.classList.contains('m-voice-note')){note=document.createElement('p');note.className='m-voice-note';note.setAttribute('role','status');box.after(note);}
  const show=(strong,small='')=>{note.innerHTML=`<strong>${esc(strong)}</strong>${small?`<small>${esc(small)}</small>`:''}`;};
  mic.setAttribute('aria-pressed','true');
  show(say('Listening… please speak','सुन रहे हैं… बोलिए'),say('Your phone’s speech service, such as Google or Apple, turns your voice into text. Parichay never receives the recording.','आपके फ़ोन की आवाज़ सेवा, जैसे Google या Apple, आवाज़ को शब्दों में बदलती है। परिचय को रिकॉर्डिंग नहीं मिलती।'));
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
 let pickShown=[],listsFailed=false;
 function pickResults(query=''){
  const id=sheetData.id,key=pickKey(id),{list,search,grid}=pickers[key],current=picked(id),language=get().language,all=optionsFor(list),text=query.trim();
  if(!all.length)return `<p class="m-hint" role="status">${listsFailed?say('Suggestions could not load. You can still write your answer.','सुझाव लोड नहीं हुए। आप अपना जवाब लिख सकते हैं।'):say('Loading suggestions…','सुझाव आ रहे हैं…')}</p>`+ownAnswer(text);
  const used=list==='cities'?['personal.0.city','personal.0.nativePlace','astrology.0.birthPlace'].map(picked).filter(Boolean):[];
  pickShown=text?searchOptions(all,text):startingOptions(key,used,get().gender);
  const familiar=search&&!text&&pickShown.length<all.length;
  return `${familiar?`<p class="m-hint">${say('Common answers. Type above to search more.','आम जवाब। और खोजने के लिए ऊपर लिखें।')}</p>`:text&&!pickShown.length?`<p class="m-hint">${say('Not in the list. Use your own words below.','सूची में नहीं है। नीचे अपना जवाब चुनें।')}</p>`:''}${text&&pickShown.length>3?'':ownAnswer(text)}<div class="m-options ${grid?'is-grid':''}">${pickShown.map((o,i)=>{const on=isChosen(list,o,current);return `<button type="button" data-m="choose" data-index="${i}" aria-pressed="${on}"><span>${esc(o[language])}${o.note?` <small>${esc(o.note)}</small>`:''}</span>${on?icon('check'):''}</button>`;}).join('')}</div>${text&&pickShown.length>3?ownAnswer(text):''}`;
 }
 const ownAnswer=text=>text?`<button type="button" class="m-own" data-m="choose-own">${icon('plus')}<span>${say('Use','यही लिखें:')} “${esc(text)}”</span></button>`:'';
 function pickSheet(id){
  const key=pickKey(id),{search}=pickers[key],current=picked(id),[s,,k,part]=id.split('.');
  const name=part?say(k==='father'?'Father’s work':'Mother’s work',k==='father'?'पिता का काम':'माता का काम'):fieldName(s,k);
  const field=`<label class="m-search"><span class="${search?'sr-only':''}">${search?say('Search or write','खोजें या लिखें'):say('Or write your own','या खुद लिखें')}</span><input id="m-pick-query" maxlength="${fieldSpec(s,k)?.limit>200?80:fieldSpec(s,k).limit}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${search?say('Search or write your own','हिन्दी या English में लिखें'):say('Write here','यहाँ लिखें')}"></label>`;
  const now=current?`<div class="m-current"><span>${say('Chosen:','चुना हुआ:')} <strong>${esc(current)}</strong></span><button type="button" data-m="choose-none">${say('Clear','हटाएँ')}</button></div>`:'';
  return [name,`${search?`<div class="m-search-bar">${field}</div>`:''}${now}<div id="m-pick-results">${pickResults()}</div>${search?'':`<div class="m-write">${field}<button type="button" class="button secondary" data-m="choose-own">${say('Use this','यह चुनें')}</button></div>`}`];
 }
 function finishPick(v){
  const id=sheetData.id,rail=sheetData.id;choose(id,v);
  closeSheet(()=>{if(id==='contact.0.relationship'||id.startsWith('family.'))render();$(rail)?.focus({preventScroll:true});});
 }
 function sheetHTML(kind,data){
  if(kind==='pick')return pickSheet(data.id);
  if(kind==='navigator')return [say('Your biodata','आपका बायोडाटा'),`<nav class="m-section-list">${mobileSteps.map((id,i)=>`<button data-m="nav-go" data-target="${id}" ${id===api.step()?'aria-current="step"':''}><span class="m-nav-dot">${completed.has(id)?icon('check'):i+1}</span><span>${names[get().language][id]}</span><small>${id===api.step()?say('Here','यहाँ'):skipped.has(id)?say('Skipped','छोड़ा'):completed.has(id)?say('Done','पूरा'):''}</small></button>`).join('')}</nav>`];
  if(kind==='details'){
   const s=data.section,i=data.index||0,sections=s==='personal'?['personal','contact']:[s];return [say('Add a detail','जानकारी जोड़ें'),`<p>${say('Choose only what you want to include.','केवल वही चुनें जो आप साझा करना चाहते हैं।')}</p><div class="m-sheet-choices">${sections.map(key=>api.config.sections.find(x=>x.key===key).fields.filter(f=>!(core[key]||[]).includes(f.key)).map(f=>{const id=`${key}.${i}.${f.key}`,added=hasField(key,f.key,i);return `<button data-m="add-field" data-id="${id}" ${added?'disabled':''}><span>${esc(f.label[get().language])}</span>${icon(added?'check':'plus')}</button>`;}).join('')).join('')}${s==='personal'?`<button data-m="custom-add">${say('Your own detail','अपनी जानकारी')}${icon('plus')}</button>`:''}</div>`];
  }
  if(kind==='field-options')return [say('Detail options','जानकारी के विकल्प'),`<p>${say('You can add this detail back later. Its value stays in your draft.','आप इसे बाद में फिर जोड़ सकते हैं। जानकारी ड्राफ़्ट में रहेगी।')}</p><button class="m-sheet-action" data-m="omit-field" data-id="${esc(data.id)}">${say('Remove from biodata','बायोडाटा से हटाएँ')}${icon('eye-off')}</button>`];
  if(kind==='draft')return [say('Draft options','ड्राफ़्ट विकल्प'),`<div class="m-sheet-choices"><button data-m="backup">${say('Save a backup','बैकअप सहेजें')}${icon('download')}</button><button data-m="restore">${say('Restore from backup','बैकअप बहाल करें')}${icon('file')}</button><button data-m="language">${say('Language','भाषा')}<span>${get().language==='en'?'English':'हिन्दी'}</span></button><button data-m="privacy">${say('Privacy & data','निजता और जानकारी')}${icon('shield')}</button><button data-m="sample">${say('Try sample biodata','नमूना बायोडाटा देखें')}${icon('user')}</button><button data-m="delete" class="m-danger">${say('Delete biodata','बायोडाटा हटाएँ')}</button></div>`];
  if(kind==='language')return [say('Language','भाषा'),`<div class="m-sheet-choices"><button data-m="set-language" data-language-choice="en">English ${get().language==='en'?icon('check'):''}</button><button data-m="set-language" data-language-choice="hi">हिन्दी ${get().language==='hi'?icon('check'):''}</button></div>`];
  if(kind==='privacy')return [say('How your information is handled.','आपकी जानकारी कैसे संभाली जाती है।'),`<h3>${say('While you create','बनाते समय')}</h3><ul><li>${say('Your draft saves in this browser. Clearing browser data removes it.','ड्राफ़्ट इस ब्राउज़र में सहेजता है। ब्राउज़र डेटा साफ़ करने पर यह हट जाता है।')}</li><li>${say('Nothing is published or publicly searchable.','कुछ भी प्रकाशित या सार्वजनिक खोज में उपलब्ध नहीं होता।')}</li><li>${say('Included details and photos are processed temporarily to make previews and downloads.','प्रीव्यू और डाउनलोड बनाने के लिए शामिल विवरण और फ़ोटो अस्थायी रूप से संसाधित होते हैं।')}</li></ul><h3>${say('When you share','साझा करते समय')}</h3><p>${say('Only included information goes into your file. Anyone who receives it can save or forward it.','केवल शामिल जानकारी फ़ाइल में जाती है। प्राप्तकर्ता उसे सहेज या आगे भेज सकता है।')}</p><p><a href="/privacy?lang=${get().language==='hi'?'hi':'en'}" target="_blank" rel="noopener">${say('Read the full privacy policy','पूरी निजता नीति पढ़ें')}</a></p><button class="button primary" data-m="close-sheet">${say('Got it','समझ गया')}</button>`];
  if(kind==='download')return [say('Download biodata','बायोडाटा डाउनलोड करें'),`<p>${say('Your file contains only the details you included.','आपकी फ़ाइल में केवल शामिल जानकारी होगी।')}</p><label class="m-consent"><input id="m-export-consent" type="checkbox" ${consent?'checked':''}><span>${say('I’ve reviewed my details and agree to temporary processing for this download.','मैंने जानकारी जाँच ली है और डाउनलोड के लिए अस्थायी संसाधन से सहमत हूँ।')}</span></label><div class="m-format-choices">${[['pdf','PDF','Best for sharing and printing','साझा करने और प्रिंट के लिए'],['jpg','JPG images','Compact images for WhatsApp','WhatsApp के लिए छोटी छवियाँ'],['png','PNG images','Crisp images, one per page','हर पन्ने की स्पष्ट छवि']].map(([kind,name,en,hi])=>`<button data-m="download-format" data-format="${kind}" ${!consent?'disabled':''}>${icon('file')}<span><strong>${name}${kind==='pdf'?`<small>${say('Recommended','सुझाया गया')}</small>`:''}</strong><span>${say(en,hi)}</span></span>${icon('download')}</button>`).join('')}${get().template==='figma-ganesha-maroon'?`<button data-m="download-format" data-format="pdf" data-paper="light" ${!consent?'disabled':''}>${icon('file')}<span><strong>${say('Light-paper PDF','हल्के कागज़ पर PDF')}</strong><span>${say('Ivory paper with maroon text. Uses less ink.','आइवरी कागज़, मैरून लिखावट।')}</span></span></button>`:''}</div><p class="m-hint">${say('Multiple image pages arrive together in a ZIP.','कई पन्नों की छवियाँ एक ZIP में मिलेंगी।')}</p>`];
  if(kind==='photo-options')return [say('Photo options','फ़ोटो विकल्प'),`<div class="m-sheet-choices"><button data-m="photo-adjust" data-index="${data.index}">${say('Edit photo','फ़ोटो बदलें')}</button><button data-m="photo-replace" data-index="${data.index}">${say('Replace photo','दूसरी फ़ोटो चुनें')}</button>${data.index>0?`<button data-m="photo-main" data-index="${data.index}">${say('Make main photo','मुख्य फ़ोटो बनाएँ')}</button>`:''}<button data-m="photo-remove" data-index="${data.index}" class="m-danger">${say('Remove photo','फ़ोटो हटाएँ')}</button></div>`];
  if(kind==='visibility')return [say('What appears in your biodata','बायोडाटा में क्या दिखे'),`<p>${say('Turn details off without losing them from your draft.','जानकारी को ड्राफ़्ट से खोए बिना छिपाएँ।')}</p>${api.config.sections.filter(s=>api.sectionHasDetails(s.key)).map(s=>{const rows=s.repeat?get().sections[s.key]:[get().sections[s.key]],hidden=get().hiddenSections.includes(s.key);return `<section class="m-inclusion"><h3>${esc(s.title[get().language])}<span>${say(hidden?'Not included':'Included',hidden?'शामिल नहीं':'शामिल')}</span></h3><label class="m-inclusion-row"><span>${say('Include this section','यह सेक्शन शामिल करें')}</span><input type="checkbox" data-m-section="${s.key}" ${hidden?'':'checked'}></label>${rows.map((row,i)=>s.fields.filter(f=>row[f.key]).map(f=>`<label class="m-inclusion-row"><span>${esc(f.label[get().language])}${s.repeat?` · ${i+1}`:''}</span><input type="checkbox" data-m-inclusion="${s.key}.${i}.${f.key}" ${get().hiddenFields.includes(`${s.key}.${i}.${f.key}`)?'':'checked'} ${hidden?'disabled':''}></label>`).join('')).join('')}</section>`;}).join('')}${get().customSections.map(s=>`<section class="m-inclusion"><h3>${esc(s.title||say('Custom section','अपना सेक्शन'))}</h3><label class="m-inclusion-row"><span>${say('Include this section','यह सेक्शन शामिल करें')}</span><input type="checkbox" data-m-section="${s.id}" ${get().hiddenSections.includes(s.id)?'':'checked'}></label>${s.fields.filter(f=>f.value).map((f,i)=>`<label class="m-inclusion-row"><span>${esc(f.label)}</span><input type="checkbox" data-m-inclusion="${s.id}.${s.fields.indexOf(f)}" ${get().hiddenFields.includes(`${s.id}.${s.fields.indexOf(f)}`)?'':'checked'}></label>`).join('')}</section>`).join('')}${get().photos.length?`<label class="m-inclusion-row"><span>${say('Include photos','फ़ोटो शामिल करें')}</span><input type="checkbox" data-m-section="photos" ${get().hiddenSections.includes('photos')?'':'checked'}></label>`:''}<button class="button primary" data-m="close-sheet">${say('Done','हो गया')}</button>`];
  if(kind==='share')return [say('Share on WhatsApp','WhatsApp पर भेजें'),`<ol class="m-share-instructions"><li>${say('Open WhatsApp and choose your conversation.','WhatsApp खोलें और बातचीत चुनें।')}</li><li>${say('Tap Attach, then Document or Gallery.','अटैच दबाएँ, फिर दस्तावेज़ या गैलरी चुनें।')}</li><li>${say('Choose your downloaded biodata and send when ready.','डाउनलोड किया बायोडाटा चुनें और जब चाहें भेजें।')}</li></ol><p>${say('For a ZIP of images, extract it first and select the pages in order.','छवियों की ZIP पहले खोलें, फिर पन्ने क्रम में चुनें।')}</p><button class="button primary" data-m="close-sheet">${say('Got it','समझ गया')}</button>`];
  return [say('Draft not saved yet','ड्राफ़्ट अभी नहीं सहेजा'),`<p>${say('Your current details are still here. Retry saving or download a backup before leaving.','आपकी जानकारी अभी मौजूद है। फिर सहेजें या जाने से पहले बैकअप लें।')}</p><button class="button primary" data-m="retry-save">${say('Retry saving','फिर सहेजें')}</button><button class="button secondary" data-m="backup">${say('Save a backup','बैकअप सहेजें')}</button>`];
 }
 function fillSheet(){const [title,html]=sheetHTML(sheetKind,sheetData);sheet.innerHTML=`<div class="m-sheet-header"><h2 id="m-sheet-title">${esc(title)}</h2><button class="icon-button" data-m="close-sheet" aria-label="${say('Close','बंद करें')}">${icon('x')}</button></div><div class="m-sheet-content">${html}</div>`;addVoice(sheet);sheet.classList.toggle('is-search',sheetKind==='pick'&&Boolean(pickers[pickKey(sheetData.id)].search));}
 function openSheet(kind,data={},push=true){if(!sheet.open)sheetFocus=document.activeElement;sheetKind=kind;sheetData=data;fillSheet();if(!sheet.open){if(push)history.pushState({...history.state,section:api.step(),mobileSheet:kind,mobileSheetData:data,mobileDepth:(history.state?.mobileDepth||0)+1},'',location.href);sheet.showModal();}sheet.scrollTop=0;fitSheet();if(kind==='pick'){const start=sheet.querySelector('.m-options [aria-pressed=true]')||(data.id==='personal.0.height'?sheet.querySelectorAll('.m-options button')[7]:data.id.startsWith('education')&&data.id.endsWith('.year')?sheet.querySelectorAll('.m-options button')[4]:null);start?.scrollIntoView({block:'center'});if(!listsReady())loadLists().then(ok=>{listsFailed=!ok;if(sheet.open&&sheetKind==='pick')refreshPick();});}}
 function refreshPick(){const box=$('m-pick-results');if(box)box.innerHTML=pickResults(pickers[pickKey(sheetData.id)].search?$('m-pick-query').value:'');}
 // Phone keyboards cover fixed sheets; keep the answers above the keyboard.
 // A fixed marker shows where the browser really puts the bottom edge, which
 // differs between Android and iPhone once the keyboard or address bar moves.
 const edge=document.createElement('i');edge.className='m-edge';edge.setAttribute('aria-hidden','true');document.body.append(edge);
 const typing=()=>document.activeElement?.matches('textarea,input:not([type=checkbox]):not([type=range]):not([type=file]):not([type=time])')?document.activeElement:null;
 function keyboardGap(){const v=window.visualViewport;return !v||v.scale>1.05?0:Math.max(0,Math.round(edge.getBoundingClientRect().bottom-v.height-v.offsetTop));}
 // Near the end of a page Android slides the view up instead of scrolling, so an
 // open keyboard is recognised by the lost height, not by the gap below the view.
 function keyboardOpen(){const v=window.visualViewport;return Boolean(v&&v.scale<=1.05&&typing()&&edge.getBoundingClientRect().bottom-v.height>120);}
 let settling=0,settleUntil=0,lastHeight=0;
 function fitKeyboard(){
  if(!media.matches)return;const gap=keyboardGap(),open=keyboardOpen(),was=document.body.classList.contains('keyboard-open'),height=Math.round(window.visualViewport?.height||0);
  document.body.classList.toggle('keyboard-open',open);document.body.style.setProperty('--m-keyboard',`${open?gap:0}px`);
  if(open&&(!was||height!==lastHeight||typing()!==settled))showTyping();lastHeight=height;
 }
 let settled=null;
 /** Keep the box being filled, with its question, between the top edge and the button. */
 function showTyping(){
  settled=typing();settleUntil=performance.now()+1500;placeWhenStill();
 }
 // Browsers run their own scroll as the keyboard opens and would undo an earlier one,
 // so act once movement has stopped, and never against the person's own finger.
 function placeWhenStill(){clearTimeout(settling);if(performance.now()<settleUntil)settling=setTimeout(placeTyping,140);}
 function placeTyping(){
   const el=typing(),v=window.visualViewport;if(!el||!root.contains(el)||!document.body.classList.contains('keyboard-open'))return;
   const box=(el.closest('.m-field,.m-custom-pair>label')||el).getBoundingClientRect(),own=el.getBoundingClientRect(),top=v.offsetTop+12,bottom=footer.getBoundingClientRect().top-12;
   if(box.top>=top&&own.bottom<=bottom)return;
   const start=own.bottom-box.top<=bottom-top?box.top:own.top;window.scrollBy({top:start-top,behavior:'instant'});
 }
 window.addEventListener('scroll',placeWhenStill,{passive:true});window.visualViewport?.addEventListener('scroll',placeWhenStill);
 document.addEventListener('touchstart',()=>{settleUntil=0;clearTimeout(settling);},{passive:true});
 window.visualViewport?.addEventListener('scroll',()=>{if(media.matches&&document.body.classList.contains('keyboard-open'))document.body.style.setProperty('--m-keyboard',`${keyboardGap()}px`);});
 // Keep the keyboard, and so the button, still until the tap has been handled.
 footer.addEventListener('mousedown',event=>{if(typing())event.preventDefault();});
 function fitSheet(){const v=window.visualViewport;if(!v||!sheet.open)return;sheet.style.setProperty('--m-keyboard',`${keyboardGap()}px`);sheet.style.setProperty('--m-visible',`${Math.round(v.height)}px`);}
 window.visualViewport?.addEventListener('resize',fitSheet);window.visualViewport?.addEventListener('scroll',fitSheet);
 function closeSheet(after){if(after)pending=after;if(history.state?.mobileSheet){history.back();}else{sheet.close();const fn=pending;pending=null;fn?.();}}
 sheet.addEventListener('cancel',e=>{e.preventDefault();closeSheet();});sheet.addEventListener('click',e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientY<r.top)closeSheet();}});
 function handlePop(){if(!media.matches)return;const closingSheet=sheet.open&&!history.state?.mobileSheet;if(!history.state?.mobileSheet&&sheet.open)sheet.close();else if(history.state?.mobileSheet&&!sheet.open)openSheet(history.state.mobileSheet,history.state.mobileSheetData||{},false);for(const id of ['crop-dialog','info-dialog','export-dialog'])if($(id).open&&history.state?.mobileDialog!==id)$(id).close();const downloaded=leaving==='export-dialog'&&api.savedFile();leaving=null;
  const candidate=history.state?.mobileView;view=candidate&&['entry','family','custom'].includes(candidate.kind)?candidate:null;
  if(view?.kind==='entry'&&!['education','career'].includes(view.section))view=null;
  if(view?.kind==='entry'&&!get().sections[view.section][view.index])view=null;
  if(view?.kind==='family'&&!['father','mother','siblings'].includes(view.key))view=null;
  if(view?.kind==='custom'&&!get().customSections.some(s=>s.id===view.id))view=null;
  render();const fn=pending;pending=null;if(fn)fn();else if(downloaded)root.querySelector('h1')?.focus({preventScroll:true});else if(closingSheet){const replacement=sheetFocus?.id?$(sheetFocus.id):sheetFocus?.dataset.m?[...document.querySelectorAll('[data-m]')].find(el=>['m','id','section','index'].every(key=>el.dataset[key]===sheetFocus.dataset[key])):null;(replacement||$('m-options')).focus({preventScroll:true});}
 }
 function paint(){if(!media.matches)return;const result=api.previewResult();if($('m-file-pages')&&result?.ready)$('m-file-pages').textContent=`${result.pageCount} ${say(result.pageCount===1?'page':'pages','पन्ने')} · `;const img=$('m-review-image'),loading=$('m-review-loading');if(img){const ready=Boolean(result?.ready);img.hidden=!ready;if(ready)mountPreviewPage(img,result);loading.hidden=ready;loading.textContent=!hasIncludedDetails()?say('Add your first details','अपनी पहली जानकारी जोड़ें'):result?.error?say('Preview couldn’t load. Tap to retry.','प्रीव्यू लोड नहीं हुआ। फिर कोशिश करें।'):say('Preparing your preview…','प्रीव्यू तैयार हो रहा है…');if($('m-review-pages'))$('m-review-pages').textContent=ready?`${result.pageCount} ${say(result.pageCount===1?'page':'pages','पन्ने')}`:'';}}
 function decorateDialogs(){if(!media.matches)return;for(const id of ['crop-dialog','info-dialog','export-dialog']){const dialog=$(id);if(dialog.open&&!history.state?.mobileDialog){surfaceOrigin=api.step();history.pushState({...history.state,section:api.step(),mobileDialog:id,mobileDepth:(history.state?.mobileDepth||0)+1},'',location.href);}}
  if($('crop-dialog').open){$('crop-dialog').querySelector('.dialog-close').textContent=say('Cancel','रद्द करें');$('apply-crop').textContent=say('Done','हो गया');}
  if($('preview-dialog').open){previewActions.querySelector('[data-m=preview-design]').textContent=say('Change design','डिज़ाइन बदलें');previewActions.querySelector('[data-m=preview-continue]').textContent=say('Continue','आगे बढ़ें');$('preview-title').textContent=say('Preview','प्रीव्यू');$('expand-preview').innerHTML=icon('arrow-left');$('expand-preview').setAttribute('aria-label',say('Back to editing','संपादन पर वापस'));$('preview-zoom').textContent=api.previewZoom()?say('Fit width','चौड़ाई में फिट'):say('Zoom in','बड़ा करें');}
 }
 for(const id of ['crop-dialog','info-dialog','export-dialog']){
  new MutationObserver(()=>{if(!media.matches)return;const d=$(id);if(d.open)decorateDialogs();else if(history.state?.mobileDialog===id){leaving=id;const current=api.step();if(current!==surfaceOrigin)pending=()=>api.goTo(current,false);history.back();}}).observe($(id),{attributes:true,attributeFilter:['open']});
 }
 function reveal(s,i,k){chosen.add(`${s}.${i}.${k}`);if(['education','career'].includes(s))openView({kind:'entry',section:s,index:i},false);else render();return k==='birthDate'?$('m-birth-day'):$(`${s}.${i}.${k}`);}
 function removeRecord(){
  const target={...view};api.confirmRemove(()=>{
   if(target.kind==='entry'){get().sections[target.section].splice(target.index,1);api.reindexHidden(target.section,target.index);
    for(const id of [...chosen])if(id.startsWith(target.section+'.')){const parts=id.split('.'),index=Number(parts[1]);if(index>=target.index){chosen.delete(id);if(index>target.index){parts[1]=String(index-1);chosen.add(parts.join('.'));}}}
   }
   else if(target.kind==='family'){if(target.key==='siblings'){const rows=value('family','siblings').split('\n');rows.splice(target.index,1);get().sections.family.siblings=rows.join('\n');}else get().sections.family[target.key]='';}
   else {get().customSections=get().customSections.filter(s=>s.id!==target.id);get().hiddenSections=get().hiddenSections.filter(id=>id!==target.id);get().hiddenFields=get().hiddenFields.filter(id=>!id.startsWith(target.id+'.'));}
   api.change();pending=()=>{view=null;history.replaceState({...history.state,mobileView:null},'',location.href);render();};
  });
 }
 document.addEventListener('click',event=>{
  if(!media.matches)return;const b=event.target.closest('button');if(!b)return;
  if(b.id==='m-back')back();if(b.id==='m-options')openSheet('draft');if(b.id==='m-navigator')openSheet('navigator');if(b.id==='m-save-status')openSheet('save');
  if(b.id==='m-primary-action')primary();if(['m-quick-preview','m-preview-action'].includes(b.id)){mobileEvent('preview_opened',{section:api.step()});api.openPreview();}
  if(b.dataset.template)mobileEvent('template_selected',{section:9,template:b.dataset.template});if(b.id==='share-file')mobileEvent('share_started',{section:10});
  const action=b.dataset.m;if(!action)return;
  if(action==='close-sheet')closeSheet();
  if(action==='voice')speak(b);
  if(action==='start-new')api.startNew();
  if(action==='for'){get().forWhom=b.dataset.for;if(b.dataset.for==='son')get().gender='male';if(b.dataset.for==='daughter')get().gender='female';api.change();render();}
  if(action==='go')api.goTo(Number(b.dataset.target));
  if(action==='nav-go')closeSheet(()=>api.goTo(Number(b.dataset.target)));
  if(action==='skip'){skipped.add(api.step());completed.delete(api.step());mobileEvent('section_skipped',{section:api.step()});api.save();api.goTo(mobileSteps[mobileSteps.indexOf(api.step())+1]);}
  if(action==='add-details')openSheet('details',{section:b.dataset.section,index:Number(b.dataset.index||0)});
  if(action==='add-field'){const id=b.dataset.id;chosen.add(id);get().hiddenFields=get().hiddenFields.filter(f=>f!==id);mobileEvent('optional_detail_added',{section:api.step()});api.change();closeSheet(()=>{render();$(id)?.focus();});}
  if(action==='field-options')openSheet('field-options',{id:b.dataset.id});
  if(action==='omit-field'){const id=b.dataset.id;chosen.delete(id);if(!get().hiddenFields.includes(id))get().hiddenFields.push(id);api.change();closeSheet(render);}
  if(action==='pick')openSheet('pick',{id:b.dataset.id});
  if(action==='choose')finishPick(pickShown[Number(b.dataset.index)][get().language]);
  if(action==='choose-own'){const text=$('m-pick-query').value.trim();if(text)finishPick(text);else $('m-pick-query').focus();}
  if(action==='choose-none')finishPick('');
  if(action==='use-name'){const [s,i,k]=b.dataset.target.split('.');if(s==='family')setParent(k,b.dataset.value,parent(k)?.work||'');else set(s,k,b.dataset.value,Number(i));render();$(b.dataset.target)?.focus({preventScroll:true});}
  if(action==='count'){const raw=value('family','siblings'),c=parseSiblings(raw)||parseSiblings(''),part=b.dataset.part;c[part]=Math.max(0,Math.min(9,c[part]+Number(b.dataset.by)));c.brothersMarried=Math.min(c.brothersMarried,c.brothers);c.sistersMarried=Math.min(c.sistersMarried,c.sisters);set('family','siblings',siblingsText(c,get().language));render();const same=$(b.id);(same&&!same.disabled?same:$(`m-${part}-more`))?.focus({preventScroll:true});}
  if(action==='siblings-none'){set('family','siblings',b.getAttribute('aria-pressed')==='true'?'':noSiblings[get().language]);render();root.querySelector('[data-m=siblings-none]')?.focus({preventScroll:true});}
  if(action==='siblings-own'){siblingsOwn=true;render();$('family.0.siblings')?.focus();}
  if(action==='siblings-count'){siblingsOwn=false;render();$('m-brothers-more')?.focus();}
  if(action==='entry-add'){const s=b.dataset.section,i=get().sections[s].length;if(i>=12)return;get().sections[s].push({});api.change();render();root.querySelector(`[data-field="${s}.${i}.${core[s][0]}"]`)?.focus();}
  if(action==='entry-edit')openView({kind:'entry',section:b.dataset.section,index:Number(b.dataset.index)});
  if(action==='family-edit')openView({kind:'family',key:b.dataset.key,index:Number(b.dataset.index)});
  if(action==='record-remove')removeRecord();
  if(action==='add-partner'){chosen.add('partner.0.preferences');render();$('partner.0.preferences')?.focus();api.save();}
  if(action==='custom-add'){const create=()=>{if(get().customSections.length>=8)return;const id='custom-'+crypto.randomUUID();get().customSections.push({id,title:api.step()===3?say('Personal details','व्यक्तिगत विवरण'):'',fields:[{label:'',value:''}]});api.change();openView({kind:'custom',id});};if(sheet.open)closeSheet(create);else create();}
  if(action==='custom-edit')openView({kind:'custom',id:b.dataset.id});
  if(action==='custom-field-add'){const s=get().customSections.find(s=>s.id===view.id);if(s.fields.length>=12)return;s.fields.push({label:'',value:''});api.change();render();}
  if(action==='custom-field-remove'){const index=Number(b.dataset.index);api.confirmRemove(()=>{get().customSections.find(s=>s.id===view.id).fields.splice(index,1);api.reindexHidden(view.id,index);api.change();render();});}
  if(action==='prompt'){const prompts=[say('What do you enjoy about your work? How do you spend a good weekend?','आपको अपने काम में क्या पसंद है? छुट्टी का दिन कैसे बिताते हैं?'),say('Which hobbies make you lose track of time? What would you love to try?','किन रुचियों में समय का पता नहीं चलता? क्या नया करना चाहेंगे?'),say('What matters to you in family, friendship and a shared life?','परिवार, दोस्ती और जीवन में आपके लिए क्या महत्वपूर्ण है?')];$('m-writing-hint').textContent=prompts[Number(b.dataset.prompt)];}
  if(action==='photo-options')openSheet('photo-options',{index:Number(b.dataset.index)});
  if(action==='photo-adjust')closeSheet(()=>api.openCrop(get().photos[Number(b.dataset.index)],Number(b.dataset.index)));
  if(action==='photo-replace')closeSheet(()=>api.replacePhoto(Number(b.dataset.index)));
  if(action==='photo-remove')closeSheet(()=>api.removePhoto(Number(b.dataset.index)));
  if(action==='photo-main')closeSheet(()=>{get().photos.unshift(get().photos.splice(Number(b.dataset.index),1)[0]);api.change();render();});
  if(action==='preview'){mobileEvent('preview_opened',{section:api.step()});api.openPreview();}
  if(action==='preview-design'||action==='preview-continue'){const target=action==='preview-design'?9:10;if(history.state?.preview){pending=()=>api.goTo(target);api.closePreview();}else{api.closePreview();api.goTo(target);}}
  if(action==='visibility')openSheet('visibility');
  if(action==='download-format'){const kind=b.dataset.format;mobileEvent('download_started',{section:10});closeSheet(()=>api.exportFile(kind,b.dataset.paper));}
  if(action==='edit-again'){api.clearFile();render();openSheet('navigator');}
  if(action==='backup')closeSheet(()=>$('backup-button').click());if(action==='restore')closeSheet(()=>$('import-button').click());
  if(action==='delete')closeSheet(()=>$('clear-button').click());if(action==='sample')closeSheet(()=>api.loadSample());
  if(action==='privacy')openSheet('privacy');if(action==='language')openSheet('language');
  if(action==='set-language'){const language=b.dataset.languageChoice;closeSheet(()=>api.setLanguage(language));}
  if(action==='retry-save')closeSheet(()=>api.save());
 });
 document.addEventListener('keydown',event=>{
  if(!media.matches||event.key!=='Enter'||event.isComposing)return;
  if(event.target.id==='m-pick-query'){event.preventDefault();const text=event.target.value.trim(),search=pickers[pickKey(sheetData.id)].search;if(!text)return;if(search&&pickShown.length)event.target.blur();else finishPick(text);}
  if(event.target.dataset.parentName){event.preventDefault();event.target.blur();}
 });
 // Keep focus within mobile task surfaces; visible dismissal restores a meaningful origin.
 document.addEventListener('keydown',event=>{
  if(!media.matches||event.key!=='Tab')return;
  const dialog=document.querySelector('#m-sheet[open],#crop-dialog[open],#info-dialog[open]');if(!dialog)return;
  const items=[...dialog.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),textarea,select,summary,[tabindex="0"]')].filter(el=>el.getClientRects().length);
  if(!items.length)return;const first=items[0],last=items.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 });
 document.addEventListener('input',event=>{
  if(!media.matches)return;const el=event.target;
  if(el.hasAttribute('data-m-family')&&view?.kind==='family'){
   if(view.key==='siblings'){const rows=value('family','siblings')?value('family','siblings').split('\n'):[];rows[view.index]=el.value.replace(/\n/g,' ');set('family','siblings',rows.join('\n'));}else set('family',view.key,el.value);
  }
  if(el.id==='m-pick-query'&&pickers[pickKey(sheetData.id)].search){refreshPick();sheet.scrollTop=0;}
  if(el.dataset.parentName)setParent(el.dataset.parentName,el.value,parent(el.dataset.parentName)?.work||'');
 });
 document.addEventListener('focusout',event=>{
  const el=event.target;if(!media.matches||!el.dataset?.parentName||nameCase(el.value)===el.value)return;
  el.value=nameCase(el.value);setParent(el.dataset.parentName,el.value,parent(el.dataset.parentName)?.work||'');
 });
 sheet.addEventListener('close',stopListening);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopListening();});
 document.addEventListener('change',event=>{
  if(!media.matches)return;const el=event.target;
  if(el.dataset.birth)changeBirth(el.dataset.birth,el.value);
  if(['contact.0.name','personal.0.name'].includes(el.id)&&$('m-contact-suggestion'))$('m-contact-suggestion').innerHTML=contactSuggestion();
  if(el.id==='m-export-consent'){consent=el.checked;if($('export-consent'))$('export-consent').checked=consent;sheet.querySelectorAll('[data-format]').forEach(b=>b.disabled=!consent);}
  if(el.dataset.mInclusion){get().hiddenFields=get().hiddenFields.filter(id=>id!==el.dataset.mInclusion);if(!el.checked)get().hiddenFields.push(el.dataset.mInclusion);api.change();api.renderPreview();}
  if(el.dataset.mSection){get().hiddenSections=get().hiddenSections.filter(id=>id!==el.dataset.mSection);if(!el.checked)get().hiddenSections.push(el.dataset.mSection);const details=el.closest('details');details?.querySelectorAll('[data-m-inclusion]').forEach(input=>input.disabled=!el.checked);const status=details?.querySelector('summary span');if(status)status.textContent=say(el.checked?'Included':'Not included',el.checked?'शामिल':'शामिल नहीं');api.change();api.renderPreview();}
 });
 window.addEventListener('pagehide',()=>{if(media.matches&&api.step()!==10&&!completed.has(api.step())&&!skipped.has(api.step()))mobileEvent('section_abandoned',{section:api.step()});});
 media.addEventListener('change',()=>{if(sheet.open)sheet.close();view=null;document.body.classList.toggle('mobile-product',media.matches);if(!media.matches){document.body.classList.remove('m-entry-open','m-completion');$('crop-dialog').querySelector('.dialog-close').innerHTML=icon('x');}api.breakpoint();});
 if(media.matches)loadLists();
 return {get active(){return media.matches;},order:mobileSteps,render,sync,paint,fitKeyboard,handlePop,reveal,decorateDialogs,
  snapshot:()=>({chosen:[...chosen],completed:[...completed],skipped:[...skipped],workOnly:{...workOnly}}),
  stepFor:(section,field)=>field==='birthDate'?3:undefined,
  restore(data){if(!data)return;(Array.isArray(data.chosen)?data.chosen:[]).filter(id=>typeof id==='string'&&/^[a-z]+\.\d+\.[a-zA-Z]+$/.test(id)).slice(0,150).forEach(id=>chosen.add(id));completed=new Set((Array.isArray(data.completed)?data.completed:[]).filter(id=>mobileSteps.includes(id)));skipped=new Set((Array.isArray(data.skipped)?data.skipped:[]).filter(id=>mobileSteps.includes(id)));for(const key of ['father','mother'])if(typeof data.workOnly?.[key]==='string')workOnly[key]=data.workOnly[key].slice(0,80);},
  inputValue:el=>el.value,
  changed(){consent=false;if($('export-consent'))$('export-consent').checked=false;},
  completedDownload(){mobileEvent('download_successful',{section:10});completed.add(10);render();window.scrollTo(0,0);root.querySelector('h1')?.focus({preventScroll:true});},
  shareHelp:()=>openSheet('share'),
  beforeNavigate(){view=null;if(media.matches){$('toast').hidden=true;if(api.step()!==10&&!completed.has(api.step())&&!skipped.has(api.step()))mobileEvent('section_abandoned',{section:api.step()});}},
  reset(){chosen.clear();completed.clear();skipped.clear();workOnly={};siblingsOwn=false;birth=null;view=null;},
  validateBirth(){if(!$('m-birth-day')||!showBirthProblem())return true;([...root.querySelectorAll('[data-birth]')].find(el=>!el.value)||$('m-birth-day')).focus();return false;}
 };
}
