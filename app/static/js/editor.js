import {createDownloadDialog} from './download-dialog.js';
import {loadLists,pickers} from './choices.js';
import {boxes,unfinished,otherOf,switchLanguage,remember,followRows,tidied,readExtras} from './two-languages.js';
import {suggestSpelling} from './spelling.js';
import {createAnswers} from './answers.js';
import {createChoiceBoxes} from './choice-boxes.js';
import {createMobileProduct, isMobileProduct, mobileSteps} from './mobile-product.js';
import { hobbies, hobbyLabel, selectedHobbies, hobbyText } from './hobbies.js';
import { DocumentStudio, mountPreviewPage } from './document-studio.js';
import { escapeHTML, disclosure, personalGroups, sectionSteps, fieldError, moveEntry, icon, localeDirection } from './editor-ui.js';
import { words } from './locales.js';
import { migrateProfile } from './migrations.js';
import { openDraftStore } from './storage.js';
import { nameCase } from './voice.js';
import { suggestDesigns } from './suggest.js';
import { picturesIn } from './unzip.js';

const config = JSON.parse(document.getElementById('app-config').textContent);
const $ = (id) => document.getElementById(id);
const esc = escapeHTML;
const clone = value => structuredClone(value);
let profile = clone(config.empty), step = 0, visited = new Set([0]), store, previewTimer, previewDeadline, noticeTimer, exporting = false, savedFile = null;
let saving = false, saveVersion = 0;
let exportingRevision = 0, revision = 0, cropSource = null, rotation = 0, cropIndex = -1;
let designRequested = false, resumeStep = null; // Where a returning visitor left off, until they choose what to do.
let savedRevision = 0; // The last edit known to be in the shared draft.
let failedStorage = false, restoring = true, recoveryBlocked = false, deleting = false;
let previewFocus = null, replacementPhoto = -1;
let previewZoom = false, designFilter='all', spotlight=false;
let studio, mobile, answers;
const demoPortraits=new Map();
let genderChange=0;
let allDesigns=false, savedPages=[]; // savedPages: what WhatsApp receives.
let others=[]; // others: biodatas saved on this device besides this one.
async function demoPortrait(gender=profile.gender){
 const key=gender==='female'?'female':'male';
 if(!demoPortraits.has(key))demoPortraits.set(key,fetch(config.demoPhotos[key]).then(r=>{if(!r.ok)throw new Error('Sample photo unavailable');return r.blob();}).then(blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);})).catch(e=>{demoPortraits.delete(key);throw e;}));
 return demoPortraits.get(key);
}
async function sampleProfile(){
 const sample=clone(profile.language==='hi'?config.demoHindi:config.demo);sample.forWhom=profile.forWhom;sample.gender=profile.gender;sample.language=profile.language;if(profile.formLanguage)sample.formLanguage=profile.formLanguage;sample.template=profile.template;sample.presentation=clone(profile.presentation);
 if(profile.gender==='female'){sample.sections.personal.name=profile.language==='hi'?'अनन्या मेहता':'Ananya Mehta';sample.sections.contact={name:sample.sections.personal.name,email:'ananya@example.com'};}
 sample.photos=[await demoPortrait(sample.gender)];return sample;
}
const disclosureState=new Map(), activeEntries=new Map();
const previewHome = document.createComment('Desktop preview position');
$('preview-panel').before(previewHome);
const errorHome=document.createComment('Form message position');$('form-error').before(errorHome);


const steps = [
 ['A thoughtful beginning.','Let’s get started.','Tell us who the biodata is for, and choose a language.','शुरुआत एक परिचय से।','आइए शुरुआत करें।','बताएँ कि बायोडाटा किसके लिए है, और भाषा चुनें।'],
 ['FIND YOUR EXPRESSION','A style that feels right.','Choose a starting point. You can change designs at any time.','अपनी शैली चुनें','आपकी पसंद की शैली।','यह शुरुआत है। आप डिज़ाइन कभी भी बदल सकते हैं।'],
 ['IN YOUR OWN WORDS','A familiar language.','Create comfortably in the language you prefer.','आपकी अपनी भाषा में','एक परिचित भाषा।','अपनी पसंद की भाषा में सहजता से बायोडाटा बनाएँ।'],
 ['THE ESSENTIALS','Let’s start with you.','Just the details you’d like someone to know. Everything is optional.','ज़रूरी बातें','शुरुआत आपके बारे में।','केवल वह जानकारी भरें जो आप बताना चाहते हैं। सब वैकल्पिक है।'],
 ['YOUR JOURNEY','Education and work.','Add qualifications and work experience for this biodata.','आपकी यात्रा','शिक्षा और काम।','जिनका बायोडाटा है, उनकी पढ़ाई और काम के बारे में बताएँ।'],
 ['THE PEOPLE AROUND YOU','A little about family.','Add the family details you want this biodata to include.','आपके अपने','परिवार के बारे में।','जिनका बायोडाटा है, उनके परिवार का परिचय दें।'],
 ['YOUR ROOTS, YOUR CHOICE','Traditions, if they matter to you.','These details are entirely optional. Leave anything out, or skip this step.','आपकी जड़ें, आपकी पसंद','परंपराएँ, यदि आप चाहें।','ये विवरण पूरी तरह वैकल्पिक हैं। आप यह चरण छोड़ सकते हैं।'],
 ['BEYOND THE BASICS','The things that make you, you.','A few honest lines often say more than a long list of facts.','जानकारी से आगे','जो आपको आप बनाता है।','कुछ सच्चे शब्द लंबी सूची से अधिक कह सकते हैं।'],
 ['PUT A FACE TO THE NAME','A face to your story.','A natural photo is all you need. Add up to five, or let your words do the talking.','आपकी एक झलक','आपकी कहानी, आपकी तस्वीर।','एक स्वाभाविक फ़ोटो पर्याप्त है। पाँच तक जोड़ें, या बिना फ़ोटो आगे बढ़ें।'],
 ['YOUR DESIGN','Choose a style.','Compare designs with your details. Find the one that feels right.','आपका डिज़ाइन','अपनी पसंद का डिज़ाइन चुनें।','अपनी जानकारी के साथ डिज़ाइन देखें और मनपसंद चुनें।'],
 ['A NEW BEGINNING','Ready to make an introduction.','Take one last look. Then choose the format that works for you.','एक नई शुरुआत','परिचय के लिए तैयार।','एक बार फिर देख लें। फिर अपनी पसंद का प्रारूप चुनें।']
];
const navNames = {en:{0:'Start',3:'Personal & contact',4:'Education & work',5:'Family & culture',7:'About & photos',9:'Design',10:'Download'},hi:{0:'शुरुआत',3:'व्यक्तिगत और संपर्क',4:'शिक्षा और काम',5:'परिवार और संस्कृति',7:'परिचय और फ़ोटो',9:'डिज़ाइन',10:'डाउनलोड'}};
// Keep section IDs stable for existing drafts and bookmarked editor links.
// A computer has room for seven larger steps, so some older IDs open the step that now holds them.
const stepOrder=[0,3,4,5,7,9,10],joinedSteps={6:5,8:7};
/** On a computer every topic is one card on a single scrolling page. `step` is then the topic being read. */
const formSections={3:['personal','contact'],4:['education','career'],5:['family','culture','astrology'],7:['about','partner','photos','custom']};
const drawn=new Map(); // What each card was last drawn from, so typing elsewhere never redraws it.
let held=null,drawing=false,pressed=null,placeTimer,lastScroller; // held: the topic someone chose, until they scroll away from it.
const normalizeStep=id=>id===2?0:id===1?9:!isMobileProduct()&&joinedSteps[id]||Math.max(0,Math.min(10,id));
/** The form can be read in one language while the biodata is written in the other. */
const ui=()=>profile.formLanguage||profile.language;
const t = key => {
 if(mobile?.active&&ui()==='en'&&key==='thumbnailSampleUpdating')return 'Preparing your design…';
 if(mobile?.active&&ui()==='en'&&key==='thumbnailSampleError')return 'Couldn’t load. Tap a design, then Preview to retry.';
 return words[ui()][key] || words.en[key] || key;
};
const label = item => item.label[ui()];
const title = item => answers.sectionTitle(item);

function translatePage(){
 document.documentElement.lang=ui(); document.documentElement.dir=localeDirection(ui()); $('language').value=ui();
 document.querySelectorAll('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));
 $('mobile-preview').textContent=t('previewShort');
 $('expand-preview').textContent=t($('preview-dialog').open?'backToEditing':'readPreview');
 $('expand-preview').setAttribute('aria-label', $('expand-preview').textContent);
 $('preview-zoom').textContent=t(previewZoom?'fitPreview':'zoomIn');
 for(const [id,key] of Object.entries({language:'languageLabel','more-button':'draftOptions',steps:'stepsLabel','info-dialog':'draftInformation','preview-panel':'preview'}))$(id).setAttribute('aria-label',t(key));
 document.querySelector('.skip-link').textContent=t('skipEditor');
 $('preview-previous').setAttribute('aria-label',t('previousPage'));$('preview-next').setAttribute('aria-label',t('nextPage'));$('preview-text').setAttribute('aria-label',t('biodataText'));
 document.querySelector('#info-dialog .dialog-close').setAttribute('aria-label',t('closeDialog'));
 document.querySelector('#crop-dialog .dialog-close').setAttribute('aria-label',t('cancelCrop'));mobile?.decorateDialogs();
}
function hasContent(of=profile){return Object.values(of.sections).some(v=>JSON.stringify(v).replace(/[\[\]{},:"\s]/g,'').length>0 && (Array.isArray(v)?v:[v]).some(row=>Object.values(row).some(Boolean))) || of.photos.length || of.customSections.some(s=>s.fields.some(f=>f.value));}
function updateStatus(){ const state=failedStorage?'error':saving?'saving':!navigator.onLine?'offline':hasContent()?'saved':'ready';$('save-status').dataset.state=state;$('save-status').textContent=t(state==='error'?'savedError':state);$('storage-warning').hidden=!failedStorage;mobile?.sync(); }
function change(){
 revision++; savedFile=null;mobile?.changed();if(!mobile?.active&&$('export-result'))$('export-result').hidden=true;clearTimeout(previewTimer);
 // Start the durable transaction in this event, before a refresh can cancel a timer.
 // IndexedDB handles photos asynchronously; only visual rendering is debounced.
 save();
 const refresh=()=>{clearTimeout(previewTimer);clearTimeout(previewDeadline);previewDeadline=null;refreshRelated();renderPreview();renderNav();};
 previewTimer=setTimeout(refresh,500);
 // A continuous stream of keystrokes must not postpone the preview indefinitely.
 if(!previewDeadline)previewDeadline=setTimeout(refresh,1500);
}
async function save(){
 if(restoring||recoveryBlocked||deleting)return;
 const version=++saveVersion,at=revision;saving=true;updateStatus();
 try{
  if(!store)throw new Error();
  if(await store.put(draftRecord(),{edited:at!==savedRevision})){savedRevision=Math.max(savedRevision,at);if(version===saveVersion)failedStorage=false;}
  else{if(version===saveVersion)failedStorage=true;settleTabs();}
 }
 catch{if(version===saveVersion)failedStorage=true;}
 finally{if(version===saveVersion){saving=false;updateStatus();}}
}
function draftRecord(){return {profile:clone(profile),step:resumeStep??step,visited:[...visited],mobile:mobile?.snapshot(),filled:Boolean(hasContent())};}
/** Two tabs hold different versions of the one saved draft: never choose for the person. */
let settling=false;
async function settleTabs(){
 // A hidden tab waits until someone is looking; an open dialog is finished first.
 if(settling||restoring||recoveryBlocked||deleting||!store||document.hidden||document.querySelector('dialog[open]'))return;
 settling=true;
 try{
  // An empty tab opened before anything was saved simply shows what has been saved since.
  if(!hasContent()&&store.untouched()){const latest=await store.latest();if(!latest||latest.filled===false)return;const draft=validateBackup(clone(latest.profile));if(hasContent(draft))showOtherDraft(latest,draft);return;}
  if(!await store.changedElsewhere())return;
  const other=await store.peek();let theirs=null;
  try{if(other)theirs=validateBackup(clone(other.profile));}catch{failedStorage=true;updateStatus();return;}
  const filled=Boolean(theirs&&hasContent(theirs));
  // Nothing typed here, or only the welcome-back screen is showing: simply show the latest.
  if(!hasContent()||resumeStep!==null){if(filled||resumeStep!==null)showOtherDraft(other,theirs);else await keepThisDraft();return;}
  // Nothing was saved when this tab started, and the other tab is still empty.
  if(!filled&&other&&store.isNew()){await keepThisDraft();return;}
  if(document.querySelector('dialog[open]'))return;
  const name=p=>esc(p.sections.personal?.name?.trim()||t('tabsNoName'));
  openInfo(`<h2>${t(filled?'tabsTitle':'tabsDeletedTitle')}</h2><p>${t(filled?'tabsBody':'tabsDeletedBody')}</p>${filled?`<dl class="tab-drafts"><div><dt>${t('tabsHere')}</dt><dd>${name(profile)}</dd></div><div><dt>${t('tabsThere')}</dt><dd>${name(theirs)}</dd></div></dl>`:''}<p><button id="tabs-copy" class="text-button">${t('tabsCopy')}</button></p><div class="dialog-actions"><button id="tabs-other" class="button secondary">${t(filled?'tabsUseOther':'tabsDeletedOk')}</button><button id="tabs-keep" class="button primary">${t('tabsKeep')}</button></div>`);
  $('tabs-copy').onclick=()=>$('backup-button').click();
  $('tabs-keep').onclick=async()=>{try{await keepThisDraft();$('info-dialog').close();}catch{toast(t('savedError'));}};
  $('tabs-other').onclick=async()=>{
   try{
    const latest=await store.peek(),draft=latest?validateBackup(clone(latest.profile)):null;
    await closeInfo();showOtherDraft(latest,draft);
   }catch{toast(t('savedError'));}
  };
 }catch{failedStorage=true;updateStatus();}
 finally{settling=false;}
}
async function keepThisDraft(){const at=revision;await store.put(draftRecord(),{force:true});savedRevision=at;failedStorage=false;updateStatus();}
function showOtherDraft(record,theirs){
 const language=ui();drawn.clear();store.accept(record);studio.clear();mobile?.reset();
 profile=theirs||clone(config.empty);if(!theirs)profile.language=language;else mobile?.restore(record.mobile);
 step=0;resumeStep=hasContent()?(Number.isInteger(record.step)&&normalizeStep(record.step))||3:null;
 visited=new Set(Array.isArray(record?.visited)?record.visited.filter(i=>Number.isInteger(i)&&i>=0&&i<=10).map(normalizeStep):[0]);
 savedFile=null;savedRevision=++revision;failedStorage=false;renderStep();updateStatus();window.scrollTo(0,0);
}
function toast(message){clearTimeout(noticeTimer);$('toast').textContent=message;$('toast').hidden=false;noticeTimer=setTimeout(()=>$('toast').hidden=true,5000);}
function error(message,focus=false,card=''){const note=$('form-error'),beside=card&&cardFor(card);if(beside)beside.after(note);else errorHome.after(note);note.textContent=message;note.hidden=!message;if(message&&focus){note.tabIndex=-1;note.focus({preventScroll:true});note.scrollIntoView({block:'center',behavior:'instant'});}}
/** The top of a card: its title, and one line of help when it needs one. */
const cardHead=(name,note='',level='h2')=>`<div class="section-editor-header"><${level}>${name}</${level}></div>${note?`<p class="card-note">${note}</p>`:''}`;
function stepWords(id){const s=steps[id],o=ui()==='hi'?3:0;return [s[o+1].replace(/[.।]$/,''),s[o+2]];}
function sectionHasDetails(key){
 if(key==='photos')return profile.photos.length>0;
 return (Array.isArray(profile.sections[key])?profile.sections[key]:[profile.sections[key]||{}]).some(row=>Object.values(row).some(v=>String(v).trim()));
}
function stepHasDetails(i){return Object.entries(sectionSteps).some(([key,target])=>target===i&&sectionHasDetails(key));}
function renderNav(){
 // A tick means something was filled in, not merely scrolled past.
 const complete=i=>formSections[i]?formSections[i].some(key=>key==='custom'?profile.customSections.some(c=>c.fields.some(f=>f.value)):sectionHasDetails(key)):i!==step&&i!==10&&visited.has(i);
 $('section-jump').innerHTML=stepOrder.map((i,position)=>`<option value="${i}" ${i===step?'selected':''}>${String(position+1).padStart(2,'0')}${complete(i)?' ✓':''} · ${navNames[ui()][i]}</option>`).join('');
 const navFocus=document.activeElement?.closest('#steps [data-step]')?.dataset.step;
 $('steps').innerHTML=stepOrder.map((i,position)=>`<button class="step-link ${i===step?'active':''} ${complete(i)?'visited':''}" data-step="${i}" ${i===step?'aria-current="step"':''}><span class="step-number" aria-hidden="true">${String(position+1).padStart(2,'0')}</span><span class="step-label">${navNames[ui()][i]}</span>${complete(i)?`<span class="step-check" aria-hidden="true">${icon('check')}</span><span class="sr-only">${answers.say('Filled','भरा हुआ')}</span>`:''}</button>`).join('');

 const count=[3,4,5,6,7,8].filter(stepHasDetails).length;
 $('progress-fill').style.width=`${count/6*100}%`;$('content-progress').textContent=`${count} / 6 ${t('withDetails')}`;
 if(navFocus)$('steps').querySelector(`[data-step="${navFocus}"]`)?.focus({preventScroll:true});
}
function languageChoices(){return `<div class="choice-grid">${[['en','English','Create in English'],['hi','हिन्दी','हिन्दी में बनाएँ']].map(([id,name,desc])=>`<button class="choice-card ${ui()===id?'selected':''}" data-language="${id}" aria-pressed="${ui()===id}"><span class="choice-icon">${id==='hi'?'अ':'A'}</span><strong>${name}</strong><small>${desc}</small>${ui()===id?`<span class="selection-tick">${icon('check')}</span>`:''}</button>`).join('')}</div>${languageStatus()}<div class="help-card"><span>अ</span><p>${t('languageNote')}</p></div>`;}
function startChoices(){
 const {say}=answers,known=answers.genderKnown();
 return `<section class="setup-group"><h2>${say('Who is it for?','किसके लिए?')}</h2><div class="choice-grid person-choices" role="group" aria-label="${say('Who is it for?','किसके लिए?')}">${answers.people().map(({id,name,on})=>`<button class="choice-card ${on?'selected':''}" data-for-whom="${id}" aria-pressed="${on}"><strong>${name}</strong>${on?`<span class="selection-tick">${icon('check')}</span>`:''}</button>`).join('')}</div></section>${known?'':`<section class="setup-group"><h2>${t('genderLabel')}</h2><div class="choice-grid gender-choices" role="group" aria-label="${t('genderLabel')}">${[['male','male'],['female','female']].map(([id,key])=>`<button class="choice-card ${profile.gender===id?'selected':''}" data-gender="${id}" aria-pressed="${profile.gender===id}"><span class="choice-icon" aria-hidden="true">${icon('user')}</span><strong>${t(key)}</strong><small>${t('sampleGenderHint')}</small>${profile.gender===id?`<span class="selection-tick">${icon('check')}</span>`:''}</button>`).join('')}</div><p class="muted-note">${t('genderOptional')}</p></section>`}<section class="setup-group setup-language"><h2>${ui()==='hi'?'भाषा':'Language'}</h2>${languageChoices()}</section>${answers.exampleButton()}<button id="use-demo" class="demo-button">${t('demo')}</button>${answers.startNotes()}${answers.importButton()}${answers.savedList()}`;
}
function designChoices(){
 const groups=['all','floral','simple','royal','regional','devotional','faith'];
 const {say}=answers,every=allDesigns||step===9&&spotlight,offered=config.templates.filter(d=>!d.retired);
 const designs=every?offered.filter(d=>step===9&&spotlight||designFilter==='all'||d.group===designFilter):suggestDesigns(offered,profile);
 return `<div class="design-library">${every?'':`<h2 class="suggested-title">${say('Good choices for you','आपके लिए अच्छे डिज़ाइन')}</h2>`}<div class="design-filters" ${every?'':'hidden'} role="group" aria-label="${t('designCategories')}">${groups.map(id=>`<button class="design-filter" data-design-filter="${id}" aria-pressed="${designFilter===id}">${t('category_'+id)}</button>`).join('')}</div><p class="library-caption">${t(hasContent()?'yourDetailsInDesigns':'sampleDesigns')}</p><div class="design-grid">${designs.map(item=>`<button class="design-card ${profile.template===item.id?'selected':''}" data-template="${item.id}" aria-pressed="${profile.template===item.id}"><div class="design-thumbnail" data-thumbnail="${item.id}" data-state="loading" aria-hidden="true"><img alt="" width="300" height="424" hidden><span class="thumbnail-note">${t('previewLoading')}</span></div><div class="design-card-title"><strong>${item.number}. ${esc(ui()==='hi'?item.hi:item.name)}</strong></div><div class="design-card-meta"><small>${esc(t('category_'+item.group))}</small><span class="selected-label" ${profile.template===item.id?'':'hidden'}>${icon('check')} ${t('selectedDesign')}</span></div></button>`).join('')}</div>${every?'':`<button type="button" id="all-designs" class="button secondary all-designs">${say(`See all ${offered.length}`,`सभी ${offered.length} देखें`)}${icon('arrow-right')}</button>`}</div>`;
}
function fieldVisibility(id,name){
 if(mobile?.active)return '';
 const excluded=profile.hiddenFields.includes(id);
 return `<button type="button" class="field-toggle" data-field-visibility="${esc(id)}" data-field-name="${esc(name)}" aria-label="${esc(name)}: ${t(excluded?'restoreBiodata':'removeBiodata')}" title="${t(excluded?'restoreBiodata':'removeBiodata')}">${icon(excluded?'eye':'eye-off')}<span>${t(excluded?'addBack':'remove')}</span></button>`;
}
function fieldMarkup(section,field,entry,index){
 const id=`${section.key}.${index}.${field.key}`, key=`${section.key}.${field.key}`, name=answers.fieldName(section.key,field.key), value=entry[field.key]||'', isArea=field.type==='textarea'&&(section.key!=='family'||value.includes('\n')||value.length>200);
 if(section.key==='about'&&field.key==='interests')return hobbiesMarkup(id,value);
 const hint=field.key==='introduction'?t('aboutHelp'):field.key==='income'?t('incomeHelp'):answers.fieldHelp(section.key,field.key);
 const placeholder=field.key==='introduction'&&answers.who()==='self'?(ui()==='hi'?'आपके स्वभाव, खुशियों और मूल्यों के बारे में…':'What brings you joy? What do you value? What does a good weekend look like?'):section.key==='family'?t('family_'+field.key):answers.example(section.key,field.key);
 const described=`aria-describedby="${id}-error${hint?' '+id+'-hint':''}"`;
 const box=pickers[key]?choiceBox(id,value,field.limit,described):isArea?`<textarea id="${id}" data-field="${id}" ${described} maxlength="${field.limit}" placeholder="${esc(placeholder)}" rows="${field.key==='introduction'?5:3}">${esc(value)}</textarea>`:`<input id="${id}" data-field="${id}" ${described} type="${field.type==='textarea'?'text':field.type}" ${field.type==='time'&&!value?'data-empty':''} enterkeyhint="next" value="${esc(value)}" maxlength="${field.limit}" ${field.type==='number'?'min="18" max="120" inputmode="numeric"':''} autocomplete="${field.type==='email'?'email':field.type==='tel'?'tel':key==='personal.name'&&answers.who()==='self'?'name':'off'}" placeholder="${esc(placeholder)}">`;
 return `<div class="field ${fieldState(id)} ${isArea||['family.siblings','personal.name'].includes(key)?'wide':''}"><div class="field-heading"><label for="${id}">${esc(name)}${field.sensitive?`<span class="sensitive-tag">${t('optional')}</span>`:''}</label>${fieldVisibility(id,name)}</div>${box}${key==='contact.name'?`<div id="m-contact-suggestion">${answers.contactSuggestion()}</div>`:''}${hint?`<p class="field-hint" id="${id}-hint">${esc(hint)}</p>`:''}<p class="inline-error" id="${id}-error" hidden></p></div>`;
}
const fieldState=id=>profile.hiddenFields.includes(id)?'field-excluded':'';
/** A box to type in that also offers answers; anything typed is kept as it is. */
function choiceBox(id,value,limit,described=''){
 const field=id.split('.').length===3?`data-field="${id}"`:'';
 return `<div class="choice-box"><input id="${id}" ${field} data-pick="${id}" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" ${described} autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(value)}" maxlength="${limit}" placeholder="${answers.say('Choose or type','चुनें या लिखें')}"><button type="button" class="choice-open" data-open-choices tabindex="-1" aria-label="${esc(answers.fieldLabel(id))}: ${answers.say('show answers','जवाब दिखाएँ')}">${icon('chevron-down')}</button></div>`;
}
/** How this form draws the family questions it shares with the phone form. */
const familyForm={
 input:(section,key)=>{const spec=config.sections.find(s=>s.key===section);return `<div class="field-grid">${fieldMarkup(spec,spec.fields.find(f=>f.key===key),profile.sections[section],0)}</div>`;},
 pick:(id,name,value)=>`<div class="m-field field"><label for="${id}">${esc(name)}</label>${choiceBox(id,value,80)}</div>`,
 more:fieldVisibility,state:fieldState
};
function hobbiesMarkup(id,value){
 const chosen=selectedHobbies(value),extra=chosen.filter(v=>!hobbies.some(h=>h[0]===v));
 const choices=[...hobbies.map(h=>h[0]),...extra];
 return `<div class="field wide hobby-field ${profile.hiddenFields.includes(id)?'field-excluded':''}"><div class="hobby-heading"><span id="hobby-label">${t('hobbiesLabel')}</span><span id="hobby-count" role="status">${chosen.length} / 5</span>${fieldVisibility(id,t('hobbiesLabel'))}</div><p class="field-hint" id="hobby-help">${t('hobbiesHelp')}</p><div class="hobby-options" role="group" aria-labelledby="hobby-label" aria-describedby="hobby-help">${choices.map(v=>`<button class="hobby-chip" data-hobby="${esc(v)}" aria-pressed="${chosen.includes(v)}" ${chosen.length>=5&&!chosen.includes(v)?'disabled':''}>${chosen.includes(v)?icon('check'):''}${esc(hobbyLabel(v,ui()))}</button>`).join('')}</div><div class="custom-hobby"><label class="sr-only" for="custom-hobby">${t('customHobby')}</label><input id="custom-hobby" maxlength="80" placeholder="${t('customHobby')}" ${chosen.length>=5?'disabled':''}><button class="button secondary" id="add-hobby" ${chosen.length>=5?'disabled':''}>${t('addHobby')}</button></div></div>`;
}
function updateHobbies(values,focusValue){
 profile.sections.about.interests=hobbyText(values,profile.language);change();
 const container=document.querySelector('.hobby-field');container.outerHTML=hobbiesMarkup('about.0.interests',profile.sections.about.interests);answers.addVoice(document.querySelector('.hobby-field'));
 const button=[...document.querySelectorAll('[data-hobby]')].find(b=>b.dataset.hobby===focusValue);
 (button||$('custom-hobby'))?.focus({preventScroll:true});
}
function addCustomHobby(){
 const value=$('custom-hobby').value.trim(),chosen=selectedHobbies(profile.sections.about.interests);
 if(!value||value.length>80||chosen.length>=5)return;
 const normalized=selectedHobbies(value);
 if(normalized.length!==1){toast(t('oneHobby'));return;}
 if(!chosen.includes(normalized[0]))chosen.push(normalized[0]);
 updateHobbies(chosen,normalized[0]);
}
function entryName(key,entry,i){return entry.degree||entry.role||entry.institution||entry.company||`${t('newEntry')} ${i+1}`;}
function sectionEditor(key,note=''){
 const spec=config.sections.find(s=>s.key===key),hidden=profile.hiddenSections.includes(key),value=profile.sections[key];
 const entries=spec.repeat?value:[value];
 const grid=(fields,entry,i)=>`<div class="field-grid">${fields.map(f=>fieldMarkup(spec,f,entry,i)+(key==='personal'&&f.key==='name'?answers.birthDate(fieldVisibility('astrology.0.birthDate',answers.say('Date of birth','जन्म तिथि')),`wide ${fieldState('astrology.0.birthDate')}`):'')).join('')}</div>`;
 return `<section class="section-editor" data-section="${key}"><div class="section-editor-header"><h2>${title(spec)}</h2><label class="hide-section"><input type="checkbox" data-hide="${key}" ${hidden?'checked':''}>${t('hide')}</label></div>${note?`<p class="card-note">${note}</p>`:''}<p class="muted-note section-hidden-note" ${hidden?'':'hidden'}>${t('sectionHidden')}</p>${entries.map((entry,i)=>{
 let fields;
 if(key==='personal')fields=personalGroups.map(g=>`<div class="field-group"><h3>${t(g.title)}</h3>${grid(g.fields.map(k=>spec.fields.find(f=>f.key===k)),entry,i)}</div>`).join('');
 else if(key==='career')fields=grid(spec.fields.filter(f=>!['income','description'].includes(f.key)),entry,i)+disclosure(`work-${i}`,ui()==='hi'?'काम और आय के बारे में और':'More about your work & income',grid(spec.fields.filter(f=>['income','description'].includes(f.key)),entry,i),disclosureState.get(`work-${i}`)??true,t('optionalGroup'));
 else if(key==='family')fields=answers.parentFields('father',familyForm)+answers.parentFields('mother',familyForm)+answers.siblings(familyForm);
 else if(key==='contact')fields=grid(['relationship','name','phone','email'].map(k=>spec.fields.find(f=>f.key===k)),entry,i);
 else if(key==='about')fields=grid(spec.fields.slice(0,1),entry,i)+answers.prompts()+grid(spec.fields.slice(1),entry,i);
 else fields=grid(spec.fields.filter(f=>f.key!=='birthDate'),entry,i);
 if(!spec.repeat)return fields;
 return `<details class="entry-card" data-entry="${key}:${i}" ${(activeEntries.get(key)??0)===i?'open':''}><summary><span><small>${title(spec)} ${i+1}</small><strong class="entry-name">${esc(entryName(key,entry,i))}</strong></span><span class="disclosure-chevron" aria-hidden="true">${icon('plus')}</span></summary><div class="entry-content">${fields}${entries.length>1?`<div class="entry-actions"><button class="text-button" data-move-entry="${key}:${i}:-1" ${i===0?'disabled':''}>${icon('arrow-up')} ${t('moveUp')}</button><button class="text-button" data-move-entry="${key}:${i}:1" ${i===entries.length-1?'disabled':''}>${icon('arrow-down')} ${t('moveDown')}</button><button class="remove-entry" data-remove-entry="${key}:${i}">${t('remove')}</button></div>`:''}</div></details>`;
 }).join('')}${spec.repeat&&entries.length<12?`<button class="add-entry" data-add-entry="${key}">${icon('plus')} ${t(key==='education'?'addEducation':'addCareer')}</button>`:''}</section>`;
}
function customEditor(bare=false){return `${bare?'':`<div class="section-divider"></div><h3>${t('custom')}</h3><p class="muted-note">${t('customHint')}</p>`}${profile.customSections.map(s=>`<section class="custom-editor"><div class="section-editor-header"><label class="hide-section"><input type="checkbox" data-hide="${s.id}" ${profile.hiddenSections.includes(s.id)?'checked':''}>${t('hide')}</label><button class="remove-entry" data-remove-custom="${s.id}">${t('remove')}</button></div><label class="field"><span class="muted-note">${t('sectionName')}</span><input class="custom-title" aria-label="${t('sectionName')}" data-custom-title="${s.id}" value="${esc(s.title)}" maxlength="120"></label>${s.fields.map((f,i)=>`<div class="custom-row"><div class="field-grid"><div class="field ${profile.hiddenFields.includes(`${s.id}.${i}`)?'field-excluded':''}"><div class="field-heading"><label for="${s.id}-label-${i}">${t('fieldName')}</label>${fieldVisibility(`${s.id}.${i}`,f.label||t('fieldName'))}</div><input id="${s.id}-label-${i}" data-custom="${s.id}:${i}:label" value="${esc(f.label)}" maxlength="120"></div><div class="field ${profile.hiddenFields.includes(`${s.id}.${i}`)?'field-excluded':''}"><div class="field-heading"><label for="${s.id}-value-${i}">${t('fieldValue')}</label>${fieldVisibility(`${s.id}.${i}`,f.label||t('fieldValue'))}</div><textarea id="${s.id}-value-${i}" data-custom="${s.id}:${i}:value" maxlength="3000" rows="2">${esc(f.value)}</textarea></div></div>${s.fields.length>1?`<div class="entry-header"><button class="remove-entry" data-remove-field="${s.id}:${i}">${t('remove')}</button></div>`:''}</div>`).join('')}${s.fields.length<12?`<button class="add-entry" data-add-field="${s.id}">${t('addField')}</button>`:''}</section>`).join('')}<button id="add-custom" class="add-entry" ${profile.customSections.length>=8?'disabled':''}>${t('addSection')}</button>`;}
function photosEditor(){return `<label class="hide-section"><input type="checkbox" data-hide="photos" ${profile.hiddenSections.includes('photos')?'checked':''}>${t('hidePhotos')}</label><div class="photo-grid">${profile.photos.map((photo,i)=>`<div class="photo-card"><img src="${photo}" alt="${t('photos')} ${i+1}">${i===0?`<span class="photo-badge">${t('photoPrimary')}</span>`:''}<button type="button" class="photo-remove" data-remove-photo="${i}" aria-label="${answers.say('Remove photo','फ़ोटो हटाएँ')} ${i+1}" title="${answers.say('Remove photo','फ़ोटो हटाएँ')}">${icon('x')}</button><div class="photo-actions"><button data-crop="${i}">${t('edit')}</button><button data-replace-photo="${i}">${t('replacePhoto')}</button></div>${i>0?`<button data-main-photo="${i}">${t('makeMain')}</button>`:''}</div>`).join('')}</div>${profile.photos.length<5?`<button id="add-photo" class="upload-card"><span aria-hidden="true">${icon('image')}</span><strong>${t('upload')}</strong><small>${t('uploadNote')}</small></button>`:''}<p class="muted-note">${answers.privacyNote()}</p><div class="help-card"><span aria-hidden="true">${icon('image')}</span><p>${t('photoTip')}</p></div>`;}
function exportEditor(){
 const doc=buildDocument(profile),theme=config.templates.find(x=>x.id===profile.template);
 const {say}=answers,choices=[['pdf','PDF',say('Best for printing','प्रिंट के लिए अच्छा')],['jpg','JPEG',say('Best for WhatsApp','वॉट्सऐप के लिए अच्छा')],['png','PNG',say('Sharpest picture','सबसे साफ़ तस्वीर')]];
 return `<section class="export-review"><h2>${t('reviewDetails')}</h2><p>${esc(ui()==='hi'?theme.hi:theme.name)} · ${profile.language==='hi'?'हिन्दी':'English'}</p><ul class="review-list">${[...(doc.name&&!doc.sections.some(x=>x.key==='personal')?[{key:'personal',title:t('details')}]:[]),...doc.sections,...(doc.photos.length?[{key:'photos',title:t('photos')+' · '+doc.photos.length}]:[])].map(section=>`<li><span>${esc(section.title)}</span><button class="text-button" data-step="${sectionSteps[section.key]??7}" data-part="${section.key in sectionSteps?section.key:'custom'}">${t('editSection')}<span class="sr-only"> ${esc(section.title)}</span> ${icon('arrow-right')}</button></li>`).join('')}</ul>${!doc.name&&!doc.sections.length?`<p class="muted-note">${t('noExportDetails')}</p><button class="button secondary" data-step="3">${t('startDetails')}</button>`:''}<button class="button secondary" data-open-preview>${t('reviewPreview')} ${icon('eye')}</button></section>${languageStatus()}<label class="consent-row"><input type="checkbox" id="export-consent">${answers.consentText()}</label><h2 class="format-title" id="format-title">${say('Download as','किस रूप में डाउनलोड करें?')}</h2><div class="format-choices" role="group" aria-labelledby="format-title">${choices.map(([kind,name,note])=>`<button type="button" data-export="${kind}" disabled>${icon(kind==='pdf'?'file':'image')}<strong>${name}</strong><small>${note}</small></button>`).join('')}</div>${profile.template==='figma-ganesha-maroon'?`<button class="export-option" data-export="pdf" data-paper="light" disabled>${icon('file')}<span><strong>${ui()==='hi'?'हल्के कागज़ पर PDF':'Light-paper PDF'}</strong><small>${ui()==='hi'?'आइवरी कागज़, मैरून लिखावट':'Ivory paper with maroon text. Uses less ink.'}</small></span></button>`:''}<div id="export-result" tabindex="-1" hidden><div class="message success" role="status">${t('downloadReady')}</div><p id="download-filename" class="download-filename"></p><p class="muted-note">${t('shareHint')}</p><p id="zip-help" class="muted-note" hidden>${t('multiPage')}</p><div class="dialog-actions"><button id="download-again" class="button secondary">${t('downloadAgain')}</button><button id="share-file" class="button primary">${t('share')}</button></div><p class="shared-computer">${answers.say('Is this a shared computer? Delete your draft before you leave.','यह साझा कंप्यूटर है? जाने से पहले अपना ड्राफ़्ट मिटा दें।')} <button type="button" id="delete-after" class="text-button">${answers.say('Delete my draft','मेरा ड्राफ़्ट मिटाएँ')}</button></p><div id="share-help" class="help-card share-help" tabindex="-1" hidden><div><h3>${t('shareHelpTitle')}</h3><ol><li>${t('shareHelpOne')}</li><li>${t('shareHelpTwo')}</li><li>${t('shareHelpThree')}</li></ol><p>${t('shareImageHelp')}</p></div></div></div><button class="text-button" data-step="9">${icon('arrow-left')} ${t('changeDesign')}</button>`;
}
function placePreview(){
 const slot=step===9&&spotlight?$('spotlight-stage'):null;
 if(!$('preview-dialog').open){if(slot)slot.append($('preview-panel'));else previewHome.after($('preview-panel'));}
}
function centerSelectedDesign(){
 if(step!==9||!spotlight||mobile?.active)return;
 const rail=document.querySelector('.design-grid'),card=rail?.querySelector('.selected');
 if(card){const vertical=getComputedStyle(rail).display==='grid';rail.scrollTo(vertical?{top:card.offsetTop-rail.offsetTop-(rail.clientHeight-card.clientHeight)/2,behavior:'instant'}:{left:card.offsetLeft-rail.offsetLeft-(rail.clientWidth-card.clientWidth)/2,behavior:'instant'});}
}
function renderStep(focus=false,part=''){
 if(mobile?.active){
  if(!$('preview-dialog').open)previewHome.after($('preview-panel'));
  spotlight=false;document.body.classList.remove('spotlight-mode');document.body.classList.toggle('design-stage',step===9);
  history.replaceState({...history.state,section:step},'',`#section-${step}`);
  translatePage();renderNav();error('');mobile.render();updateKeyHints();
  if(focus){$('step-content').querySelector('h1')?.focus({preventScroll:true});window.scrollTo(0,0);}
  renderPreview();updateStatus();return;
 }

 // Move the shared pane out before replacing the stage that may contain it.
 if(!$('preview-dialog').open)previewHome.after($('preview-panel'));
 const single=resumeStep!==null||spotlight&&step===9;if(!single)spotlight=false;
 document.body.classList.toggle('spotlight-mode',spotlight);document.body.classList.toggle('design-stage',spotlight);
 document.body.classList.toggle('one-card',resumeStep!==null);
 history.replaceState({...history.state,section:step},'',`#section-${step}`);
 let fresh=false;
 keepStill(()=>{translatePage();renderNav();error('');if(single)drawSingle();else fresh=drawCards();});
 if(!single&&(fresh||focus))showCard(part,{smooth:!fresh,focus});
 updateKeyHints();placePreview();
 renderPreview();updateStatus();scrollSelectedCategory();requestAnimationFrame(()=>{centerSelectedDesign();scalePreview();});
}
/** The welcome-back question, or the large design comparison: one thing at a time, without the form. */
function drawSingle(){
 drawn.clear();held=null;const root=$('step-content');
 if(resumeStep!==null){
  root.innerHTML=`<section class="topic-card">${answers.welcomeBack((name,note)=>`<h1 class="step-heading">${name}</h1><p class="step-description">${note}</p>`)}</section>`;
  root.querySelector('.m-saved').insertAdjacentHTML('afterend',`<button type="button" id="resume-draft" class="button primary">${answers.say('Continue this biodata','इसी बायोडाटा को आगे बढ़ाएँ')}${icon('arrow-right')}</button>`);
 }else root.innerHTML=`<h1 class="step-heading">${stepWords(9)[0]}</h1>${spotlightToggle()}<div id="spotlight-stage"></div>${designChoices()}`;
 answers.addVoice(root);root.querySelector('h1').tabIndex=-1;
}
const spotlightToggle=()=>`<button id="spotlight-toggle" class="button secondary design-mode-toggle" aria-pressed="${spotlight}">${t(spotlight?'galleryMode':'spotlightMode')}</button>`;
function cards(){
 const section=(key,at,note)=>({key,at,body:()=>sectionEditor(key,note)}),free=answers.say('Share this only if you like.','यह तभी भरें जब आप चाहें।');
 return [
  {key:'start',at:0,body:()=>cardHead(...stepWords(0),'h1')+startChoices()},
  section('personal',3),section('contact',3,t('contactHint')),
  section('education',4),section('career',4),
  section('family',5),section('culture',5,free),section('astrology',5,free),
  section('about',7),section('partner',7,free),
  {key:'photos',at:7,body:()=>`<section class="photos-section" data-section="photos">${cardHead(t('photos'))}${photosEditor()}</section>`},
  {key:'custom',at:7,body:()=>cardHead(t('custom'),t('customHint'))+customEditor(true)},
  {key:'design',at:9,body:()=>cardHead(...stepWords(9))+spotlightToggle()+designChoices()},
  {key:'download',at:10,body:()=>cardHead(...stepWords(10))+exportEditor()}
 ];
}
const cardFor=key=>$('step-content').querySelector(`[data-card="${key}"]`);
const firstCard=id=>$('step-content').querySelector(`[data-at="${id}"]`);
/** Draws only the cards that changed. Returns true when the whole page of cards is new. */
function drawCards(only){
 const root=$('step-content'),fresh=!drawn.size||!root.querySelector('[data-card]');
 if(fresh){drawn.clear();root.innerHTML=cards().map(c=>`<section class="topic-card" data-card="${c.key}" data-at="${c.at}"></section>`).join('');}
 for(const {key,body} of cards()){
  if(only&&!only.includes(key))continue;
  const card=cardFor(key),html=body();if(drawn.get(key)===html)continue;
  const active=card.contains(document.activeElement)?document.activeElement:null;
  const again=active&&(active.id?`[id="${active.id}"]`:['template','gender','forWhom','language'].filter(k=>active.dataset[k]).map(k=>`[data-${k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${active.dataset[k]}"]`)[0]);
  const agreed=!fresh&&$('export-consent')?.checked;
  drawing=true;card.innerHTML=html;drawn.set(key,html);answers.addVoice(card);
  const name=card.querySelector('h1,h2');name.tabIndex=-1;name.id=`card-${key}`;card.setAttribute('aria-labelledby',name.id);
  card.querySelectorAll('[data-disclosure]').forEach(el=>el.addEventListener('toggle',()=>disclosureState.set(el.dataset.disclosure,el.open)));
  card.querySelectorAll('[data-entry]').forEach(el=>el.addEventListener('toggle',()=>{if(el.open){const [name,i]=el.dataset.entry.split(':');activeEntries.set(name,Number(i));}}));
  if(key==='download'&&agreed){$('export-consent').checked=true;card.querySelectorAll('[data-export]').forEach(b=>b.disabled=exporting);}
  if(again)card.querySelector(again)?.focus({preventScroll:true});
  drawing=false;
 }
 return fresh;
}
/** Whatever is being read or clicked stays exactly where it is, even if something above it grows. */
function keepStill(change,still=document.activeElement?.closest?.('[data-card]')||cardInView()){
 const top=still?.getBoundingClientRect().top;change();
 if(still?.isConnected){const moved=still.getBoundingClientRect().top-top;if(Math.abs(moved)>1)scroller().scrollTop+=moved;}
}
/** Some cards repeat or suggest from answers given in others. Never touch the one being used. */
function refreshRelated(){
 if(mobile?.active||!drawn.size)return;
 const only=['start','family','about','design','download'].filter(key=>{const card=cardFor(key);return card&&!card.contains(document.activeElement)&&!card.querySelector('.m-mic[aria-pressed=true]');});
 keepStill(()=>drawCards(only));
}
/** The form column scrolls by itself on a wide screen; otherwise the page does. */
const scroller=()=>{const main=$('editor-main');return getComputedStyle(main).overflowY==='auto'?main:document.scrollingElement;};
function cardInView(){
 const area=scroller(),list=[...$('step-content').querySelectorAll('[data-card]')];if(!list.length)return null;
 if(area.scrollTop<=2)return list[0];
 if(area.scrollTop+area.clientHeight>=area.scrollHeight-3)return list.at(-1);
 const top=area===$('editor-main')?area.getBoundingClientRect().top:0,line=top+area.clientHeight*.3;
 return list.findLast(card=>card.getBoundingClientRect().top<=line)||list[0];
}
/** The menu, the address and the preview follow the topic being read. */
function follow(id){
 if(!Number.isInteger(id)||id===step||mobile?.active||!drawn.size)return;
 step=id;visited.add(id);history.replaceState({...history.state,section:id},'',`#section-${id}`);
 renderNav();renderPreview();clearTimeout(placeTimer);placeTimer=setTimeout(save,600);
}
let followFrame;
function onScroll(){if(mobile?.active||!drawn.size||held!==null)return;cancelAnimationFrame(followFrame);followFrame=requestAnimationFrame(()=>{if(held===null&&drawn.size)follow(Number(cardInView()?.dataset.at));});}
const letGo=()=>{held=null;};
function showCard(part,{smooth=true,focus=true}={}){
 const card=part&&cardFor(part)||firstCard(step);if(!card)return;
 held=step;lastScroller=scroller();
 const gentle=smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(card.dataset.card==='start')scroller().scrollTo({top:0,behavior:gentle?'smooth':'instant'});
 else card.scrollIntoView({block:'start',behavior:gentle?'smooth':'instant'});
 if(focus)card.querySelector('h1,h2')?.focus({preventScroll:true});
}
function buildDocument(p){
 const result=[], lang=p.language, hidden=new Set(p.hiddenFields);
 for(const spec of config.sections){
  if(p.hiddenSections.includes(spec.key))continue;
  const entries=spec.repeat?p.sections[spec.key]:[p.sections[spec.key]];
  const groups=entries.map((entry,i)=>spec.fields.filter(f=>entry[f.key]&&!hidden.has(`${spec.key}.${i}.${f.key}`)&&!(spec.key==='personal'&&f.key==='name')).map(f=>({label:f.label[lang],value:entry[f.key],prose:f.type==='textarea'}))).filter(g=>g.length);
  if(groups.length)result.push({key:spec.key,title:spec.key==='about'&&p.forWhom!=='myself'?(lang==='hi'?'परिचय':'Introduction'):spec.title[lang],groups});
 }
 for(const s of p.customSections){
  if(p.hiddenSections.includes(s.id))continue;
  const rows=s.fields.filter((f,i)=>f.value&&!hidden.has(`${s.id}.${i}`)).map(f=>({label:f.label,value:f.value,prose:false}));
  if(rows.length)result.push({key:s.id,title:s.title||(lang==='en'?'More about me':'अन्य विवरण'),groups:[rows]});
 }
 return {name:!p.hiddenSections.includes('personal')&&!hidden.has('personal.0.name')?p.sections.personal.name||'':'',sections:result,photos:p.hiddenSections.includes('photos')?[]:p.photos,language:lang,template:p.template,eyebrow:lang==='en'?'A personal introduction':'एक व्यक्तिगत परिचय'};
}
let previewRequest=0;
async function renderPreview(){
 if(!studio)return;
 // Refresh the selected document on every step and at every viewport size.
 // The mobile viewer must already reflect edits when it opens.
 const request=++previewRequest,library=step===9;
 let payload=exportPayload();
 if(library&&!hasContent()){studio.showSamples(payload,true);try{payload=exportPayload(await sampleProfile());}catch{if(request===previewRequest)toast(t('samplePhotoError'));}}
 if(request!==previewRequest)return;
 studio.update(payload,{render:true,library,sample:(library||!mobile?.active)&&!hasContent()});
}
function scalePreview(){
 mobile?.paint();
 const panel=$('preview-panel');if(getComputedStyle(panel).display==='none')return;
 const scroll=panel.querySelector('.preview-scroll'),modal=$('preview-dialog').open;
 let second=$('spotlight-next-page');
 if(!second){second=document.createElement('div');second.id='spotlight-next-page';second.hidden=true;scroll.append(second);}
 const result=studio?.cache.get(studio.selected);
 const spread=spotlight&&step===9&&!modal&&scroll.clientWidth>=580&&result?.ready&&studio.page+1<result.pageCount;
 second.hidden=!spread;
 const count=spread?2:1;
 let width=previewZoom&&modal?794:mobile?.active&&modal?Math.min(794,Math.max(1,scroll.clientWidth-16)):Math.min(794,Math.max(1,(scroll.clientWidth-16-(spread?24:0))/count),Math.max(1,scroll.clientHeight-16)*210/297);
 $('preview-scale').style.width=`${width}px`;
 $('preview-scale').style.height=`${width*297/210}px`;
 if(spread){
  mountPreviewPage(second,result,studio.page+1);
  second.style.width=`${width}px`;second.style.height=`${width*297/210}px`;
  second.setAttribute('aria-label',t('pageOf').replace('{page}',studio.page+2).replace('{total}',result.pageCount));
 }
 if(result?.ready)$('preview-page-number').textContent=t('pageOf').replace('{page}',spread?`${studio.page+1}–${studio.page+2}`:studio.page+1).replace('{total}',result.pageCount);
}

function goTo(index,push=true,part=''){
 const target=normalizeStep(index);
 mobile?.beforeNavigate();
 if(push&&target!==step)history.pushState({section:target,...(mobile?.active?{mobileDepth:(history.state?.mobileDepth||0)+1}:{})},'',`#section-${target}`);
 if(!mobile?.active&&$('step-content').contains(document.activeElement))document.activeElement.blur(); // Finish the answer being typed first.
 resumeStep=null;step=target;visited.add(step);
 if(mobile?.active)savedFile=null;else spotlight=false;
 renderStep(true,part||(target!==index?{6:'culture',8:'photos'}[index]:''));save();
}
window.addEventListener('popstate',()=>{
 const match=location.hash.match(/^#section-(\d+)$/);if(!match)return;
 if(!history.state?.preview&&$('preview-dialog').open)$('preview-dialog').close();
 if(Number(match[1])!==step)goTo(Number(match[1]),false);
 if(history.state?.preview&&!$('preview-dialog').open)openPreview(false);
 if(mobile?.active)mobile.handlePop();
});
function syncMobileAction(){if(mobile?.active)mobile.sync();}
function showFieldError(el){
 const key=el.dataset.field?.split('.').at(-1),message=fieldError(key,el.value,t);
 el.setCustomValidity(message);el.setAttribute('aria-invalid',String(Boolean(message)));
 const note=$(el.id+'-error');if(note){note.textContent=message;note.hidden=!message;}
 return message;
}
function focusField(el){
 for(let parent=el.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
 el.focus();el.scrollIntoView({block:'center',behavior:'instant'});
}
const nameOf=language=>language==='hi'?answers.say('Hindi','हिन्दी'):answers.say('English','अंग्रेज़ी');
const leftToFinish=()=>profile.earlier?unfinished(profile,config.sections):[];
/** Replaces what an open dialog says, or opens one. */
function fillInfo(html){if($('info-dialog').open){$('dialog-content').innerHTML=html;$('info-dialog').scrollTop=0;}else openInfo(html);}
/** Close, and on a phone wait for Back history to settle before anything else opens. */
async function leaveInfo(){
 const waits=mobile?.active&&history.state?.mobileDialog==='info-dialog';$('info-dialog').close();
 if(waits)await new Promise(done=>{const go=()=>{clearTimeout(limit);setTimeout(done,0);},limit=setTimeout(done,800);window.addEventListener('popstate',go,{once:true});});
}
/** One switch used to change the form and the biodata together. Once there are answers, ask which. */
async function setLanguage(language){
 if(language===ui())return;
 if(language===profile.language){delete profile.formLanguage;change();renderStep();return;}
 if(!boxes(profile,config.sections).length){profile.language=language;delete profile.formLanguage;change();renderStep();return;}
 // Asked in the language just chosen, which is the one this person can surely read.
 const say=(en,hi)=>language==='hi'?hi:en,to=language==='hi'?'हिन्दी':'English';
 openInfo(`<h2>${say('What should change to English?','हिन्दी में क्या बदलना है?')}</h2><div class="language-ask"><button type="button" id="language-both"><strong>${say('My biodata and the form','मेरा बायोडाटा और फ़ॉर्म')}</strong><span>${say('Common answers change by themselves. You check the names and sentences next.','आम जवाब अपने आप बदल जाएँगे। नाम और वाक्य आप आगे देख लेंगे।')}</span></button><button type="button" id="language-form"><strong>${say('Only the form','सिर्फ़ फ़ॉर्म')}</strong><span>${say('Questions and buttons in English. Your biodata stays in Hindi.','सवाल और बटन हिन्दी में। आपका बायोडाटा अंग्रेज़ी में ही रहेगा।')}</span></button></div>`);
 $('info-dialog').addEventListener('close',()=>{$('language').value=ui();},{once:true});
 $('language-form').onclick=()=>{profile.formLanguage=language;change();renderStep();leaveInfo();};
 $('language-both').onclick=()=>changeBiodata(language);
}
async function changeBiodata(language){
 document.querySelectorAll('.language-ask button').forEach(b=>b.disabled=true);
 const of=profile;await loadLists();if(profile!==of)return;
 const again=switchLanguage(profile,config.sections,language);change();renderStep();
 if(leftToFinish().length)showFinishList(again);else{if($('info-dialog').open)await leaveInfo();toast(answers.say(`Your biodata is now in ${nameOf(language)}.`,`आपका बायोडाटा अब ${nameOf(language)} में है।`)+(again?' '+checkRestored():''));}
}
const checkRestored=()=>answers.say('Your earlier words are back. Please check them once.','आपके पहले लिखे शब्द वापस आ गए हैं। एक बार देख लें।');
/** Where the two languages stand, shown beside the language choice and before downloading. */
function languageStatus(){
 const {say}=answers;
 if(profile.formLanguage)return `<div class="language-status"><p>${say(`The form is in English. Your biodata is in ${nameOf(profile.language)}.`,`फ़ॉर्म हिन्दी में है। आपका बायोडाटा ${nameOf(profile.language)} में है।`)}</p><button type="button" class="text-button" data-match-language>${say('Change my biodata to English','बायोडाटा भी हिन्दी में करें')}</button></div>`;
 const count=finishRows().length;if(!count)return '';
 return `<div class="language-status"><p>${stillIn(count)}</p><button type="button" class="text-button" data-finish-language>${say(`Finish in ${nameOf(profile.language)}`,`${nameOf(profile.language)} में पूरा करें`)}</button></div>`;
}
const stillIn=count=>{const old=nameOf(otherOf(profile.language));return answers.say(count===1?`1 detail is still in ${old}.`:`${count} details are still in ${old}.`,count===1?`1 जानकारी अभी ${old} में है।`:`${count} जानकारियाँ अभी ${old} में हैं।`);};
/** The same words in several boxes, such as a father who is also the contact, are asked for once. */
function finishRows(){
 const rows=new Map();
 for(const b of leftToFinish()){const key=b.kind+'\n'+b.text;if(rows.has(key))rows.get(key).boxes.push(b);else rows.set(key,{...b,boxes:[b]});}
 return [...rows.values()];
}
function boxName(b){
 const {say}=answers;if(b.own)return b.own==='title'?say('Section title','सेक्शन का शीर्षक'):b.own==='label'?say('Name of your own detail','आपकी जानकारी का नाम'):b.about||say('Your own detail','आपकी जानकारी');
 const [section,,field,part]=b.id.split('.');
 if(section==='family'&&field!=='siblings')return part==='work'?answers.fieldLabel(b.id):b.k.endsWith('.name')?say(field==='father'?'Father’s name':'Mother’s name',field==='father'?'पिता का नाम':'माता का नाम'):label(answers.fieldSpec(section,field));
 if(b.k==='about.interests')return t('hobbiesLabel');
 return answers.fieldName(section,field)+(b.row?` · ${b.row}`:'');
}
function showFinishList(again=0){
 const {say}=answers,rows=finishRows(),to=profile.language,from=otherOf(to),of=profile;
 if(!rows.length){toast(say('Nothing is left to change.','अब कुछ बदलना बाकी नहीं है।'));renderStep();return;}
 fillInfo(`<h2>${say(`Finish in ${nameOf(to)}`,`${nameOf(to)} में पूरा करें`)}</h2><p>${stillIn(rows.length)} ${say('Write them below. Leave a box empty to keep the old words.','नीचे लिखें। पुराने शब्द रखने हों तो बॉक्स खाली छोड़ दें।')}</p>${again?`<p>${checkRestored()}</p>`:''}<div class="finish-list">${rows.map((b,i)=>{const guess=b.kind==='name'?suggestSpelling(b.text,to):'';return `<div class="finish-row"><label for="finish-${i}">${esc([...new Set(b.boxes.map(boxName))].join(', '))}</label><p class="finish-old" lang="${from}">${esc(b.text)}</p>${b.kind==='long'?`<textarea id="finish-${i}" lang="${to}" rows="3" maxlength="${b.limit}"></textarea>`:`<input id="finish-${i}" lang="${to}" maxlength="${b.limit}" autocomplete="off" ${b.kind==='name'?'autocapitalize="words"':''}>`}${guess?`<button type="button" class="m-suggest" data-spelling="${i}">${icon('check')}<span>${say('Use','यह लिखें:')} <b lang="${to}">${esc(guess)}</b></span></button>`:''}</div>`;}).join('')}</div><div class="dialog-actions"><button type="button" id="finish-done" class="button primary">${say('Done','हो गया')}</button></div>`);
 const list=document.querySelector('.finish-list'),now=rows.map(b=>b.text);let changed=false;
 // Each answer is saved as soon as its box is left, so closing the list never loses one.
 const keep=i=>{
  if(profile!==of)return;const row=rows[i],el=$(`finish-${i}`);if(!el)return;
  let text=el.value.trim();if(to==='en'&&row.kind==='name')text=nameCase(text);el.value=text;const next=text||row.text;if(next===now[i])return;
  const ids=new Set(row.boxes.map(b=>b.id));
  for(const b of boxes(profile,config.sections))if(ids.has(b.id)||b.k==='about.interests'&&b.text===now[i])b.set(next);
  if(text)for(const b of row.boxes)remember(profile,b.k,row.text,from,to,text);
  now[i]=next;changed=true;change();
 };
 list.addEventListener('change',event=>{const i=event.target.id?.match(/^finish-(\d+)$/)?.[1];if(i)keep(Number(i));});
 list.addEventListener('click',event=>{const b=event.target.closest('[data-spelling]');if(!b)return;const i=Number(b.dataset.spelling),el=$(`finish-${i}`);el.value=b.querySelector('b').textContent;keep(i);b.hidden=true;el.focus({preventScroll:true});});
 $('finish-done').onclick=()=>leaveInfo();
 $('info-dialog').addEventListener('close',()=>{if(!list.isConnected)return;rows.forEach((_,i)=>keep(i));if(changed&&!mobile?.active)renderStep();},{once:true});
}
/** Asked once for each set of leftover words: some families want both languages. */
let mixedAccepted='';
const mixedWords=()=>finishRows().map(b=>b.text).join('\n');
const mixedLanguages=()=>{const left=mixedWords();return Boolean(left)&&left!==mixedAccepted;};
function remindLanguage(download){
 const {say}=answers;
 openInfo(`<h2>${stillIn(finishRows().length)}</h2><p>${say(`The rest of your biodata is in ${nameOf(profile.language)}. Do you want to finish these first?`,`बाकी बायोडाटा ${nameOf(profile.language)} में है। क्या पहले इन्हें पूरा करना है?`)}</p><div class="dialog-actions"><button type="button" id="language-anyway" class="button secondary">${say('Download anyway','ऐसे ही डाउनलोड करें')}</button><button type="button" id="language-fix" class="button primary">${say('Fix now','अभी ठीक करें')}</button></div>`);
 $('language-fix').onclick=()=>showFinishList();
 $('language-anyway').onclick=async()=>{mixedAccepted=mixedWords();await leaveInfo();download();};
}
function validateCurrent(){
 if(!answers.validateBirth())return false;
 const invalid=[...$('step-content').querySelectorAll('[data-field]')].filter(el=>showFieldError(el));
 if(invalid.length){error(t('checkFields'));focusField(invalid[0]);return false;}return true;
}
function validateForExport(){
 if(!mobile?.active&&!validateCurrent())return false;
 const payload=exportPayload();
 for(const spec of config.sections){const rows=spec.repeat?payload.sections[spec.key]:[payload.sections[spec.key]];
  for(let i=0;i<rows.length;i++)for(const field of spec.fields){if(fieldError(field.key,rows[i][field.key]||'',t)){
   if(spec.repeat)activeEntries.set(spec.key,i);goTo(field.key==='birthDate'?3:sectionSteps[spec.key],true,field.key==='birthDate'?'personal':spec.key);const el=mobile?.active?mobile.reveal(spec.key,i,field.key):$(field.key==='birthDate'?'m-birth-day':`${spec.key}.${i}.${field.key}`);showFieldError(el);error(t('checkFields'));focusField(el);return false;
  }}
 }
 const doc=buildDocument(profile);if(!doc.name&&!doc.sections.length){error(t('noExportDetails'));$('form-error').scrollIntoView({block:'center'});return false;}
 return true;
}
function removeSafely(hasValue,action){if(hasValue)confirmAction('removeTitle','removeBody','remove',action);else action();}
function focusEntry(key,i){const el=document.querySelector(`[data-entry="${key}:${i}"]`);if(el){el.open=true;el.querySelector('[data-field]')?.focus();}}

function toggleList(key,value,add){profile[key]=profile[key].filter(x=>x!==value);if(add)profile[key].push(value);change();}
/** On a phone, closing a dialog also steps Back once. Resolves when that has settled. */
function closeInfo(){
 const back=mobile?.active&&history.state?.mobileDialog?new Promise(ok=>{window.addEventListener('popstate',()=>setTimeout(ok),{once:true});setTimeout(ok,600);}):Promise.resolve();
 $('info-dialog').close();return back;
}
function openInfo(html){$('dialog-content').innerHTML=html;$('info-dialog').showModal();}
function confirmAction(titleKey,bodyKey,buttonKey,action,{backup=true}={}){openInfo(`<h2>${t(titleKey)}</h2><p>${t(bodyKey)}</p>${backup&&['clearConfirm','newConfirm'].includes(buttonKey)?`<button id="confirm-backup" class="button secondary">${icon('download')} ${t('backupFirst')}</button>`:''}<div class="dialog-actions"><button id="confirm-cancel" class="button secondary">${t('cancel')}</button><button id="confirm-action" class="button ${['remove','clearConfirm','newConfirm'].includes(buttonKey)?'destructive':'primary'}">${t(buttonKey)}</button></div>`);$('confirm-cancel').onclick=()=>$('info-dialog').close();if($('confirm-backup'))$('confirm-backup').onclick=()=>{$('backup-button').click();$('confirm-backup').textContent=t('backupSaved');};$('confirm-action').onclick=async()=>{$('confirm-action').disabled=true;try{await action();$('info-dialog').close();requestAnimationFrame(()=>{if(document.activeElement===document.body)(mobile?.active?$('step-content').querySelector('h1'):cardInView()?.querySelector('h1,h2')||$('step-content').querySelector('h1'))?.focus({preventScroll:true});});}catch(e){if(e===tabsDiffer){await closeInfo();settleTabs();return;}toast(t('savedError'));$('confirm-action').disabled=false;}};}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function showPrivacy(){openInfo(`<h2>${t('privacyTitle')}</h2><p>${t('privacyBody')}</p><p>${t('privacyExport')}</p><p>${t('privacyThird')}</p><p><a href="/privacy?lang=${ui()==='hi'?'hi':'en'}" target="_blank" rel="noopener">${t('privacyPolicy')}</a></p>`);}
function togglePreview(){
 if($('preview-dialog').open){closePreview();return;}
 openPreview();
}
function closePreview(){
 // The history transition dismisses the popup. Never launch a delayed Back
 // from its close event, which could interrupt the user's next navigation.
 if(history.state?.preview)history.back();else $('preview-dialog').close();
}
function openPreview(push=true){
 const dialog=$('preview-dialog'),panel=$('preview-panel');
 if(push)history.pushState({section:step,preview:true,...(mobile?.active?{mobileDepth:(history.state?.mobileDepth||0)+1}:{})},'',location.href);
 previewFocus=document.activeElement;
 previewZoom=false;
 dialog.append(panel);
 const documentRegion=panel.querySelector('.preview-scroll');documentRegion.tabIndex=0;documentRegion.setAttribute('role','region');documentRegion.setAttribute('aria-label',t('preview'));
 document.body.classList.add('preview-open');
 $('expand-preview').innerHTML=icon('x');
 dialog.showModal();$('expand-preview').focus();renderPreview();
 translatePage();requestAnimationFrame(()=>{scalePreview();document.fonts.ready.then(scalePreview);});
}
$('preview-dialog').addEventListener('keydown',event=>{
 if(event.key!=='Tab'||event.ctrlKey||event.altKey||event.metaKey)return;
 const controls=[...event.currentTarget.querySelectorAll('button:not([disabled]),select:not([disabled]),[tabindex="0"]')].filter(el=>el.getClientRects().length);
 if(!controls.length)return;
 event.preventDefault();
 const index=controls.indexOf(document.activeElement),next=(index+(event.shiftKey?-1:1)+controls.length)%controls.length;
 controls[next].focus();
});
$('preview-dialog').addEventListener('close',()=>{
 if($('preview-dialog').open)return; // Ignore a queued close after rapid Forward.
 placePreview();$('preview-panel').querySelector('.preview-scroll').tabIndex=-1;
 document.body.classList.remove('preview-open');
 previewZoom=false;
 $('preview-zoom').setAttribute('aria-pressed','false');
 $('expand-preview').textContent=t('readPreview');
 translatePage();requestAnimationFrame(()=>{scalePreview();document.fonts.ready.then(scalePreview);});previewFocus?.focus({preventScroll:true});
});
$('preview-dialog').addEventListener('cancel',event=>{event.preventDefault();closePreview();});
$('preview-dialog').addEventListener('click',event=>{
 if(event.target!==$('preview-dialog'))return;
 const r=$('preview-dialog').getBoundingClientRect();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closePreview();
});
$('preview-zoom').onclick=()=>{
 previewZoom=!previewZoom;$('preview-zoom').setAttribute('aria-pressed',String(previewZoom));translatePage();scalePreview();
};
$('section-jump').onchange=event=>goTo(Number(event.target.value));

// One event path for reusable field components, including entries added at runtime.
const typedFields=()=>[...$('step-content').querySelectorAll(mobile?.active?'[data-field]':'[data-field],[data-pick],[data-parent-name]')].filter(el=>el.getClientRects().length);
function updateKeyHints(){
 const fields=typedFields();
 fields.forEach((el,i)=>el.setAttribute('enterkeyhint',i===fields.length-1?'done':'next'));
}
$('step-content').addEventListener('toggle',updateKeyHints,true);
$('step-content').addEventListener('input',event=>{
 const el=event.target;if(el.type==='time')el.toggleAttribute('data-empty',!el.value);
 if(el.dataset.field){const [key,i,name]=el.dataset.field.split('.');const spec=config.sections.find(s=>s.key===key);(spec.repeat?profile.sections[key][Number(i)]:profile.sections[key])[name]=mobile?.active?mobile.inputValue(el):el.value;if(spec.repeat){const summary=el.closest('[data-entry]')?.querySelector('.entry-name');if(summary)summary.textContent=entryName(key,profile.sections[key][Number(i)],Number(i));}if(el.getAttribute('aria-invalid')==='true')showFieldError(el);change();}
 if(el.dataset.customTitle){profile.customSections.find(s=>s.id===el.dataset.customTitle).title=el.value;change();}
 if(el.dataset.custom){const [id,i,key]=el.dataset.custom.split(':');profile.customSections.find(s=>s.id===id).fields[Number(i)][key]=el.value;change();}
});
// A box someone typed in no longer matches what was drawn, so the next drawing must replace it.
for(const kind of ['input','change'])$('step-content').addEventListener(kind,event=>{const card=event.target.closest('[data-card]');if(card&&card.dataset.card!=='download')drawn.set(card.dataset.card,null);},true);
// Using a card makes it the current topic; scrolling away hands that back to the page.
for(const kind of ['focusin','pointerdown'])$('step-content').addEventListener(kind,event=>{if(event.type==='pointerdown')pressed=event.target;const card=event.target.closest('[data-card]');if(card&&!mobile?.active&&!drawing){held=Number(card.dataset.at);follow(held);}},true);
for(const kind of ['wheel','touchmove'])document.addEventListener(kind,letGo,{passive:true});
document.addEventListener('pointerdown',event=>{if(event.target===$('editor-main')||event.target===document.documentElement)letGo();},true);
document.addEventListener('keydown',event=>{if(['PageDown','PageUp','Home','End','ArrowDown','ArrowUp',' '].includes(event.key)&&!event.target.closest('input,select,textarea,button,summary'))letGo();});
$('editor-main').addEventListener('scroll',onScroll,{passive:true});window.addEventListener('scroll',onScroll,{passive:true});
/** Widening or narrowing the window can change which part scrolls: stay on the same topic. */
function keepPlace(){if(mobile?.active||!drawn.size)return;const area=scroller();if(lastScroller&&lastScroller!==area)showCard('',{smooth:false,focus:false});lastScroller=area;}
$('step-content').addEventListener('keydown',event=>{
 if(spotlight&&step===9&&event.target.matches('[data-template]')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)){
  event.preventDefault();const cards=[...document.querySelectorAll('[data-template]')],i=cards.indexOf(event.target);
  const next=event.key==='Home'?0:event.key==='End'?cards.length-1:Math.max(0,Math.min(cards.length-1,i+({ArrowRight:1,ArrowLeft:-1,ArrowDown:2,ArrowUp:-2}[event.key]||0)));
  cards[next].focus({preventScroll:true});cards[next].scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});return;
 }
 if(event.defaultPrevented)return;
 if(event.key==='Enter'&&event.target.id==='custom-hobby'&&!event.isComposing){event.preventDefault();addCustomHobby();return;}
 if(event.key!=='Enter'||event.isComposing||event.ctrlKey||event.altKey||event.metaKey||!event.target.matches(mobile?.active?'input[data-field]:not([type=time])':'input:is([data-field],[data-pick],[data-parent-name]):not([type=time])'))return;
 const fields=typedFields(),index=fields.indexOf(event.target);
 event.preventDefault();if(showFieldError(event.target))return;
 if(fields[index+1])focusField(fields[index+1]);else event.target.blur();
});
$('step-content').addEventListener('focusout',event=>{
 const el=event.target;if(!el.dataset.field)return;
 if(/^(personal|contact)\.0\.name$/.test(el.id)&&nameCase(el.value)!==el.value){el.value=nameCase(el.value);el.dispatchEvent(new Event('input',{bubbles:true}));}
 // The message must not push away what is being clicked next.
 if(mobile?.active)showFieldError(el);else keepStill(()=>showFieldError(el),event.relatedTarget||pressed);
});
$('step-content').addEventListener('change',event=>{
 const el=event.target;
 if(el.dataset.hide){toggleList('hiddenSections',el.dataset.hide,el.checked);const note=el.closest('[data-section]')?.querySelector('.section-hidden-note');if(note)note.hidden=!el.checked;renderPreview();}
 if(el.id==='export-consent'){document.querySelectorAll('[data-export]').forEach(b=>b.disabled=!el.checked||exporting);syncMobileAction();}
});
document.addEventListener('click',async event=>{
 const b=event.target.closest('button');if(!b)return;
 if(b.dataset.step!==undefined)goTo(Number(b.dataset.step),true,b.dataset.part);
 if(b.id==='resume-draft')goTo(resumeStep??3);
 if(b.id==='spotlight-toggle'){spotlight=!spotlight;renderStep();$('spotlight-toggle').focus({preventScroll:true});}
 if(b.id==='all-designs'){allDesigns=true;designFilter='all';renderStep();document.querySelector('.design-filter')?.focus({preventScroll:true});}
 if(b.dataset.designFilter){designFilter=b.dataset.designFilter;renderStep();document.querySelector(`[data-design-filter="${designFilter}"]`)?.focus({preventScroll:true});}
 if(b.dataset.forWhom)answers.setPerson(b.dataset.forWhom);
 if(b.dataset.gender||b.dataset.forWhom){
  const token=++genderChange;profile.gender=b.dataset.gender||profile.gender;change();renderStep();
  if(profile.photos.length){try{
   const [male,female]=await Promise.all([demoPortrait('male'),demoPortrait('female')]);
   if(token!==genderChange)return;
   const replacement=profile.gender==='female'?female:male;
   if(profile.photos.some(p=>(p===male||p===female)&&p!==replacement)){
    profile.photos=profile.photos.map(p=>p===male||p===female?replacement:p);change();renderPreview();
   }
  }catch{toast(t('samplePhotoError'));}}
 }
 if(b.dataset.hobby){const chosen=selectedHobbies(profile.sections.about.interests),value=b.dataset.hobby;if(chosen.includes(value))updateHobbies(chosen.filter(v=>v!==value),value);else if(chosen.length<5)updateHobbies([...chosen,value],value);}
 if(b.id==='add-hobby')addCustomHobby();
 if(b.dataset.template){profile.presentation={sacred_art:'default',direction:'ltr',salutation:false};profile.template=b.dataset.template;change();document.querySelectorAll('[data-template]').forEach(card=>{const selected=card.dataset.template===profile.template;card.classList.toggle('selected',selected);card.setAttribute('aria-pressed',String(selected));card.querySelector('.selected-label').hidden=!selected;});renderPreview();centerSelectedDesign();}
 if(b.dataset.language)setLanguage(b.dataset.language);
 if(b.hasAttribute('data-finish-language'))showFinishList();
 if(b.hasAttribute('data-match-language'))changeBiodata(ui());
 if(b.hasAttribute('data-open-preview'))togglePreview();
 if(b.dataset.fieldVisibility){
  const id=b.dataset.fieldVisibility,excluded=!profile.hiddenFields.includes(id);
  toggleList('hiddenFields',id,excluded);
  document.querySelectorAll('[data-field-visibility]').forEach(control=>{
   if(control.dataset.fieldVisibility!==id)return;
   control.closest('.field,.m-birth,.m-parent,.m-siblings')?.classList.toggle('field-excluded',excluded);
   const focused=document.activeElement===control,name=control.dataset.fieldName;
   control.innerHTML=`${icon(excluded?'eye':'eye-off')}<span>${t(excluded?'addBack':'remove')}</span>`;
   control.setAttribute('aria-label',`${name}: ${t(excluded?'restoreBiodata':'removeBiodata')}`);
   control.title=t(excluded?'restoreBiodata':'removeBiodata');
   if(focused)control.focus({preventScroll:true});
  });
  renderPreview();
 }
 if(b.dataset.addEntry){const key=b.dataset.addEntry,i=profile.sections[key].length;profile.sections[key].push({});activeEntries.set(key,i);change();renderStep();focusEntry(key,i);}
 if(b.dataset.moveEntry){const [key,index,direction]=b.dataset.moveEntry.split(':'),to=Number(index)+Number(direction);{const from=Number(index),last=profile.sections[key].length;moveEntry(profile,key,from,to);if(to>=0&&to<last)followRows(profile,key,i=>i===from?to:i===to?from:i);}activeEntries.set(key,to);change();renderStep();focusEntry(key,to);}
 if(b.dataset.removeEntry){const [key,index]=b.dataset.removeEntry.split(':');removeSafely(Object.values(profile.sections[key][Number(index)]).some(Boolean),()=>{profile.sections[key].splice(Number(index),1);reindexHidden(key,Number(index));activeEntries.set(key,Math.max(0,Number(index)-1));change();renderStep();document.querySelector(`[data-add-entry="${key}"]`)?.focus();});}
 if(b.dataset.hide!==undefined)return;
 if(b.dataset.removeCustom)removeSafely(profile.customSections.some(s=>s.id===b.dataset.removeCustom&&(s.title||s.fields.some(f=>f.label||f.value))),()=>{profile.customSections=profile.customSections.filter(s=>s.id!==b.dataset.removeCustom);profile.hiddenSections=profile.hiddenSections.filter(id=>id!==b.dataset.removeCustom);profile.hiddenFields=profile.hiddenFields.filter(id=>!id.startsWith(b.dataset.removeCustom+'.'));change();renderStep();$('add-custom')?.focus();});
 if(b.dataset.addField){const fields=profile.customSections.find(s=>s.id===b.dataset.addField).fields;fields.push({label:'',value:''});change();renderStep();$(`${b.dataset.addField}-label-${fields.length-1}`)?.focus();}
 if(b.dataset.removeField){const [id,index]=b.dataset.removeField.split(':');removeSafely(Object.values(profile.customSections.find(s=>s.id===id).fields[Number(index)]).some(Boolean),()=>{profile.customSections.find(s=>s.id===id).fields.splice(Number(index),1);reindexHidden(id,Number(index));change();renderStep();});}
 if(b.id==='add-custom'){const id='custom-'+crypto.randomUUID();profile.customSections.push({id,title:'',fields:[{label:'',value:''}]});change();renderStep();document.querySelector(`[data-custom-title="${id}"]`)?.focus();}
 if(b.id==='delete-after')$('clear-button').click();
 if(b.id==='use-demo')confirmAction('demoTitle','demoBody','demoConfirm',async()=>{profile=await sampleProfile();step=3;revision++;change();renderStep(true);});
 if(b.id==='add-photo'||b.dataset.replacePhoto!==undefined){replacementPhoto=b.dataset.replacePhoto===undefined?-1:Number(b.dataset.replacePhoto);$('photo-input').value='';$('photo-input').click();}
 if(b.dataset.crop!==undefined)openCrop(profile.photos[Number(b.dataset.crop)],Number(b.dataset.crop));
 if(b.dataset.removePhoto!==undefined)removeSafely(true,()=>{profile.photos.splice(Number(b.dataset.removePhoto),1);change();renderStep();$('add-photo')?.focus();});
 if(b.dataset.mainPhoto!==undefined){profile.photos.unshift(profile.photos.splice(Number(b.dataset.mainPhoto),1)[0]);change();renderStep();}
 if(b.dataset.export)await exportFile(b.dataset.export,b.dataset.paper);
 if(b.id==='download-again'&&savedFile)downloadBlob(savedFile,savedFile.name);
 if(b.id==='share-file'&&savedFile){try{if(navigator.canShare?.({files:savedPages}))await navigator.share({files:savedPages,title:'Biodata'});else showShareHelp();}catch(e){if(e.name!=='AbortError')showShareHelp();}}
});
function reindexHidden(section,removed){followRows(profile,section,i=>i===removed?null:i>removed?i-1:i);profile.hiddenFields=profile.hiddenFields.flatMap(id=>{if(!id.startsWith(section+'.'))return[id];const parts=id.split('.'),i=Number(parts[1]);if(i===removed)return[];if(i>removed)parts[1]=String(i-1);return[parts.join('.')];});}
$('language').onchange=e=>setLanguage(e.target.value);
$('mobile-preview').onclick=togglePreview;$('expand-preview').onclick=togglePreview;
function closeDraftMenu(){$('draft-menu').hidden=true;$('more-button').setAttribute('aria-expanded','false');}
 document.addEventListener('pointerdown',event=>{if(!event.target.closest('#draft-menu,#more-button'))closeDraftMenu();});
$('more-button').onclick=()=>{const menu=$('draft-menu');menu.hidden=!menu.hidden;$('more-button').setAttribute('aria-expanded',String(!menu.hidden));};
$('privacy-button').onclick=showPrivacy;$('menu-privacy').onclick=showPrivacy;
 $('storage-backup').onclick=()=>$('backup-button').click();
 $('import-button').onclick=()=>$('import-file').click();
const fileStem=()=>(profile.sections.personal.name||'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}-]+/gu,'-').replace(/^-|-$/g,'').slice(0,60);
/** Named and dated, so a helper can tell two families' backups apart. */
function backupName(){const d=new Date(),day=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');return fileStem()?`${fileStem()}-biodata-backup-${day}.json`:'biodata-mitra-private-backup.json';}
$('backup-button').onclick=()=>{downloadBlob(new Blob([JSON.stringify(tidied(profile,config.sections),null,2)],{type:'application/json'}),backupName());closeDraftMenu();};
const tabsDiffer=new Error('Another tab has a newer draft');
async function emptyDraft(){const language=ui();deleting=true;let cleared=true;try{if(store)cleared=await store.clear();}catch{deleting=false;throw new Error('Delete failed');}if(!cleared){deleting=false;throw tabsDiffer;}others=await store?.others().catch(()=>[])||[];blankPage(language);deleting=false;}
function blankPage(language=ui()){drawn.clear();studio.clear();profile=clone(config.empty);allDesigns=false;profile.language=language;mobile?.reset();resumeStep=null;step=0;visited=new Set([0]);savedFile=null;recoveryBlocked=false;failedStorage=false;savedRevision=++revision;renderStep();updateStatus();}
$('clear-button').onclick=()=>{closeDraftMenu();confirmAction('clearTitle','clearBody','clearConfirm',emptyDraft);};
document.querySelectorAll('.dialog-close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.addEventListener('keydown',event=>{
 if(event.key==='Escape')closeDraftMenu();
});
function scrollSelectedCategory(){const filter=document.querySelector('.design-filter[aria-pressed="true"]');if(filter)filter.parentElement.scrollLeft=filter.offsetLeft-4;}
const stepNavigation=document.querySelector('.mobile-step-navigation');
new ResizeObserver(()=>{document.body.style.setProperty('--step-nav-height',`${stepNavigation.getBoundingClientRect().height}px`);}).observe(stepNavigation);
window.addEventListener('resize',()=>{keepPlace();renderPreview();scalePreview();scrollSelectedCategory();});
 const keyboardState=()=>{
  if(mobile?.active){mobile.fitKeyboard();return;}
  const viewport=window.visualViewport,editing=document.activeElement?.matches('textarea,input:not([type=checkbox]):not([type=range]):not([type=file])');
  document.body.classList.toggle('keyboard-open',Boolean(editing&&viewport&&viewport.scale<1.05&&innerHeight-viewport.height>150));
 };
 window.visualViewport?.addEventListener('resize',keyboardState);
 document.addEventListener('focusin',keyboardState);document.addEventListener('focusout',()=>requestAnimationFrame(keyboardState));
 // Text enlargement can exhaust the fixed sidebar even at a wide viewport.
 // Reuse the compact workspace instead of clipping or adding a scrolling rail.
 const textProbe=document.createElement('span');textProbe.className='text-size-probe';textProbe.setAttribute('aria-hidden','true');document.body.append(textProbe);
 const textLayout=()=>{document.body.classList.toggle('compact-workspace',textProbe.getBoundingClientRect().height>18);keepPlace();scalePreview();};
 new ResizeObserver(textLayout).observe(textProbe);textLayout();
 window.addEventListener('offline',updateStatus);window.addEventListener('online',updateStatus);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')save();else settleTabs();});
window.addEventListener('pageshow',event=>{if(event.persisted)settleTabs();});
// The question waited for this dialog; the pause lets the phone's Back history settle.
document.addEventListener('close',event=>{if(failedStorage&&event.target.id!=='info-dialog')setTimeout(settleTabs,350);},true);

function showShareHelp(){if(mobile?.active){mobile.shareHelp();return;}const help=$('share-help');help.hidden=false;help.focus({preventScroll:true});help.scrollIntoView({block:'center',behavior:'instant'});}

/** A failure with its own explanation; anything else is a connection problem. */
class ExportProblem extends Error{}
const downloadDialog=createDownloadDialog(t);
async function exportFile(kind,paper='original'){
 if(exporting||!$('export-consent')?.checked)return;
 if(!validateForExport())return;
 if(mixedLanguages()){remindLanguage(()=>exportFile(kind,paper));return;}
 exporting=true;exportingRevision=revision;$('export-result').hidden=true;document.querySelectorAll('[data-export]').forEach(b=>b.disabled=true);syncMobileAction();error('');
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),60000);let cancelled=false;
 downloadDialog.working(kind,()=>{cancelled=true;abort.abort();});
 try{
  let blob=kind==='pdf'&&paper==='original'?studio.pdf(exportPayload()):null,ext=kind;
  if(!blob){
   const response=await fetch('/api/export/'+kind+'?paper='+encodeURIComponent(paper),{method:'POST',headers:{'Content-Type':'application/json','X-CSRFToken':document.querySelector('meta[name="csrf-token"]').content},body:JSON.stringify(exportPayload()),signal:abort.signal});
   if(!response.ok){const payload=await response.json().catch(()=>({}));throw new ExportProblem(({busy:'exportBusy',pages:'exportPages'})[payload.code]||({400:'exportRefresh',413:'exportTooLarge',429:'exportWait'})[response.status]||'exportFailed');}
   blob=await response.blob();ext=response.headers.get('Content-Type').includes('zip')?'zip':kind;
  }
  if(cancelled)return;
  const name=buildDocument(profile).name.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}-]+/gu,'-').replace(/^-|-$/g,'').slice(0,60),stem=`${name||'marriage'}-biodata`;
  const file=new File([blob],`${stem}${paper==='light'?'-light-paper':''}.${ext}`,{type:blob.type});
  const shown=downloadDialog.done();downloadBlob(file,file.name);
  if(revision===exportingRevision&&(!mobile?.active||step===10)){
   savedPages=[file];if(ext==='zip')try{const pages=await picturesIn(blob,stem);if(pages.length)savedPages=pages;}catch{/* The ZIP itself can still be sent. */}
   savedFile=file;$('export-result').hidden=false;$('download-filename').textContent=file.name;if($('zip-help'))$('zip-help').hidden=ext!=='zip';mobile?.active&&mobile.completedDownload();
   await shown;if(!mobile?.active){$('export-result').focus({preventScroll:true});$('export-result').scrollIntoView({block:'center',behavior:'instant'});}
  }
 }catch(e){if(cancelled)toast(t('downloadCancelled'));else downloadDialog.failed(t(e instanceof ExportProblem?e.message:'errorNetwork'),()=>exportFile(kind,paper));}
 finally{clearTimeout(timer);exporting=false;syncMobileAction();document.querySelectorAll('[data-export]').forEach(b=>b.disabled=!$('export-consent')?.checked);}
}

// Omit hidden values before transmission, not only before rendering on the server.
function exportPayload(source=profile){
 const p=clone(source);
 // Only this language's words are needed to make the pages.
 delete p.formLanguage;delete p.wordings;delete p.earlier;
 p.sections.about.interests=hobbyText(selectedHobbies(p.sections.about.interests),p.language);
 for(const spec of config.sections){
  const entries=spec.repeat?p.sections[spec.key]:[p.sections[spec.key]];
  entries.forEach((row,i)=>spec.fields.forEach(f=>{
   if(p.hiddenSections.includes(spec.key)||p.hiddenFields.includes(`${spec.key}.${i}.${f.key}`))row[f.key]='';
  }));
 }
 p.customSections.forEach(s=>s.fields.forEach((f,i)=>{if(p.hiddenSections.includes(s.id)||p.hiddenFields.includes(`${s.id}.${i}`)){f.label='';f.value='';}}));
 p.customSections=p.customSections.filter(s=>!p.hiddenSections.includes(s.id));
 if(p.hiddenSections.includes('photos'))p.photos=[];
 return p;
}

$('photo-input').onchange=async event=>{
 const file=event.target.files[0];if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){error(t('photoTypeError'),true,'photos');return;}
 try{
  error('');toast(t('photoReading'));$('add-photo')?.setAttribute('disabled','');
  const bitmap=await createImageBitmap(file);if(bitmap.width*bitmap.height>24_000_000){bitmap.close();throw new Error('Please choose a photo under 24 megapixels.');}
  const lowQuality=bitmap.width<600||bitmap.height<750;
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  openCrop(canvas.toDataURL('image/jpeg',.9),replacementPhoto,lowQuality);
 }catch{error(t('photoError'),true,'photos');}finally{$('add-photo')?.removeAttribute('disabled');$('toast').hidden=true;}
};
function openCrop(src,index,lowQuality=false){$('crop-quality').textContent=t('lowPhoto');$('crop-quality').hidden=!lowQuality;cropIndex=index;rotation=0;cropSource=new Image();cropSource.onload=async()=>{
 $('crop-zoom').value='1';$('crop-x').value='0';$('crop-y').value='0';drawCrop();$('crop-dialog').showModal();
 // Optional browser-native detection stays on the device. Unsupported browsers
 // retain manual positioning; document frames contain the entire approved crop.
 if(!('FaceDetector' in window))return;
 const source=cropSource;
 try{const faces=await new FaceDetector({fastMode:true,maxDetectedFaces:1}).detect(source);if(source!==cropSource||!$('crop-dialog').open||rotation!==0||!faces.length||$('crop-zoom').value!=='1'||$('crop-x').value!=='0'||$('crop-y').value!=='0')return;
  const box=faces[0].boundingBox,scale=Math.max(600/source.width,750/source.height),dx=source.width*scale-600,dy=source.height*scale-750;
  const clamp=v=>Math.max(-1,Math.min(1,v));
  if(dx>0)$('crop-x').value=String(clamp((source.width/2-box.x-box.width/2)*scale*2/dx));
  if(dy>0)$('crop-y').value=String(clamp((source.height/2-box.y-box.height/2)*scale*2/dy));
  drawCrop();
 }catch{/* The manual crop remains available. */}
};cropSource.src=src;}
function drawCrop(){if(!cropSource)return;const canvas=$('crop-canvas'),ctx=canvas.getContext('2d'),swap=rotation%180!==0,w=swap?cropSource.height:cropSource.width,h=swap?cropSource.width:cropSource.height,scale=Math.max(600/w,750/h)*Number($('crop-zoom').value);ctx.fillStyle='#fff';ctx.fillRect(0,0,600,750);ctx.save();ctx.translate(300+Number($('crop-x').value)*(w*scale-600)/2,375+Number($('crop-y').value)*(h*scale-750)/2);ctx.rotate(rotation*Math.PI/180);ctx.scale(scale,scale);ctx.drawImage(cropSource,-cropSource.width/2,-cropSource.height/2);ctx.restore();}
['crop-zoom','crop-x','crop-y'].forEach(id=>$(id).oninput=drawCrop);
$('rotate-photo').onclick=()=>{rotation=(rotation+90)%360;drawCrop();};
$('apply-crop').onclick=()=>{const image=$('crop-canvas').toDataURL('image/jpeg',.92);if(cropIndex<0&&profile.photos.length<5)profile.photos.push(image);else if(cropIndex>=0)profile.photos[cropIndex]=image;$('crop-dialog').close();change();renderStep();toast(t(cropIndex<0?'photoAdded':'photoReplaced'));document.querySelector(`[data-crop="${cropIndex<0?profile.photos.length-1:cropIndex}"]`)?.focus();};

function validateBackup(raw){
 raw=migrateProfile(raw);
 if(!raw||raw.schemaVersion!==2||!['en','hi'].includes(raw.language)||!config.templates.some(x=>x.id===raw.template)||!['myself','son','daughter','sibling','relative','client','other'].includes(raw.forWhom))throw new Error(t('invalidBackup'));
 const p=clone(config.empty);if(!['','male','female'].includes(raw.gender??''))throw new Error(t('invalidBackup'));p.gender=raw.gender??'';p.language=raw.language;Object.assign(p,readExtras(raw));p.template=raw.template;p.forWhom=raw.forWhom;
 const settings=raw.presentation||{};if(typeof settings!=='object'||Array.isArray(settings)||!['default','none','krishna','ganesha','rama','ambedkar','ik-onkar','khanda','cross','dhamma-wheel'].includes(settings.sacred_art??'default')||!['auto','ltr','rtl'].includes(settings.direction??'auto')||typeof (settings.salutation??false)!=='boolean')throw new Error(t('invalidBackup'));
 const design=config.templates.find(d=>d.id===p.template);
 if(design?.base_template_id===p.template){
  const candidates=config.templates.filter(d=>d.base_template_id===p.template);
  const choice=candidates.some(d=>d.variant_sacred_art===settings.sacred_art)?settings.sacred_art:design.variant_sacred_art;
  const salutation=p.template==='craft-ambedkarite-blue'&&Boolean(settings.salutation);
  p.template=candidates.find(d=>d.variant_sacred_art===choice&&d.variant_salutation===salutation)?.id||p.template;
 }
 p.presentation={sacred_art:'default',direction:'ltr',salutation:false};
 const text=(s,limit)=>{if(typeof s!=='string'||s.length>limit)throw new Error(t('invalidBackup'));return s;};
 for(const spec of config.sections){const input=raw.sections?.[spec.key];const list=spec.repeat?input:[input];if(!Array.isArray(list)||list.length>12)throw new Error(t('invalidBackup'));const values=list.map(row=>{if(!row||typeof row!=='object'||Array.isArray(row))throw new Error(t('invalidBackup'));return Object.fromEntries(spec.fields.map(f=>[f.key,text(row[f.key]??'',f.limit)]));});p.sections[spec.key]=spec.repeat?values:values[0];}
 for(const key of ['hiddenFields','hiddenSections']){if(!Array.isArray(raw[key])||raw[key].length>300)throw new Error(t('invalidBackup'));p[key]=raw[key].map(x=>text(x,120));}
 if(!Array.isArray(raw.customSections)||raw.customSections.length>8)throw new Error(t('invalidBackup'));
 const ids=new Set();p.customSections=raw.customSections.map(s=>{if(!s||!/^custom-[a-zA-Z0-9-]+$/.test(s.id)||s.id.length>60||ids.has(s.id)||!Array.isArray(s.fields)||s.fields.length>12)throw new Error(t('invalidBackup'));ids.add(s.id);return{id:s.id,title:text(s.title,120),fields:s.fields.map(f=>({label:text(f.label,120),value:text(f.value,3000)}))};});
 if(!Array.isArray(raw.photos)||raw.photos.length>5)throw new Error(t('invalidBackup'));p.photos=raw.photos.map(image=>{if(typeof image!=='string'||image.length>12*1024*1024||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image))throw new Error(t('invalidBackup'));return image;});
 if(JSON.stringify({...p,photos:[]}).length>150000)throw new Error(t('invalidBackup'));
 return p;
}
$('import-file').onchange=async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>18*1024*1024)throw new Error(t('invalidBackup'));const draft=validateBackup(JSON.parse(await file.text()));confirmAction('restoreTitle','restoreBody','restoreConfirm',async()=>{if(store&&!recoveryBlocked&&hasContent()){await save();if(failedStorage)throw new Error('Not saved');store.fresh();}profile=draft;mobile?.reset();resumeStep=null;step=3;visited=new Set([0,3]);recoveryBlocked=false;change();renderStep(true);others=await store?.others().catch(()=>[])||[];});}catch(e){toast(e.message||t('invalidBackup'));}event.target.value='';closeDraftMenu();};

/** A picture only: looking at the example never touches the person's own draft. */
function seeExample(){
 const {say}=answers,girl=profile.gender==='female',lang=ui();
 openInfo(`<h2>${say('A finished example','एक तैयार बायोडाटा')}</h2><p>${say('Fictional sample. Your own draft is not changed.','काल्पनिक नमूना। आपका ड्राफ़्ट नहीं बदलता।')}</p><div class="example-scroll" tabindex="0" role="region" aria-label="${say('A finished example','एक तैयार बायोडाटा')}"><img class="example-page" src="/static/artwork/design-gallery-v3/hero-${girl?`female-${lang}-figma-lavender-floral`:`male-${lang}-figma-peach-floral`}.webp" width="800" height="1132" alt="${girl?say('Ananya Sharma’s fictional biodata','अनन्या शर्मा का काल्पनिक बायोडाटा'):say('Aarav Mehta’s fictional biodata','आरव मेहता का काल्पनिक बायोडाटा')}"></div><div class="dialog-actions"><button id="example-close" class="button primary">${say('Close','बंद करें')}</button></div>`);
 $('example-close').onclick=()=>$('info-dialog').close();
}
/** The open biodata stays saved; a new one begins beside it. */
async function startNew(){
 const design=profile.template;await save();
 if(!store||failedStorage||recoveryBlocked){startOver();return;}
 store.fresh();others=await store.others();blankPage();if(designRequested){profile.template=design;renderStep();}
 window.scrollTo(0,0);toast(answers.say('Your earlier biodata is saved on this device.','पहले वाला बायोडाटा इसी डिवाइस पर सहेजा है।'));
}
async function openSaved(id){
 try{
  if(hasContent()){await save();if(failedStorage)return;}
  const record=await store.open(id);if(!record){others=await store.others();renderStep();return;}
  const draft=validateBackup(clone(record.profile));allDesigns=false;showOtherDraft(record,draft);
  await save();others=await store.others();goTo(resumeStep??3);
 }catch{toast(t('savedError'));}
}
function deleteSaved(id){confirmAction('clearTitle','clearBody','clearConfirm',async()=>{await store.remove(id);others=await store.others();renderStep();},{backup:false});}
/** For another phone or a relative: the whole draft in one file, sent by the person themselves. */
function moveDraft(){
 closeDraftMenu();const {say}=answers,text=JSON.stringify(tidied(profile,config.sections),null,2),name=backupName();
 // Phones refuse to share .json files, so the same words travel as a plain text file.
 const files=[new File([text],name,{type:'application/json'}),new File([text],name.replace(/json$/,'txt'),{type:'text/plain'})],shareable=files.find(f=>navigator.canShare?.({files:[f]}));
 openInfo(`<h2>${say('Move to another phone or person','दूसरे फ़ोन या व्यक्ति को भेजें')}</h2><p>${say('Send this file. On the other phone, open Biodata Mitra and tap “I have a saved file”.','यह फ़ाइल भेजें। दूसरे फ़ोन पर बायोडाटा मित्र खोलकर “मेरे पास सहेजी हुई फ़ाइल है” दबाएँ।')}</p><p class="move-warning">${say('This file also holds hidden details and photos. Send it only to someone you trust.','इस फ़ाइल में छिपाई हुई जानकारी और फ़ोटो भी हैं। सिर्फ़ भरोसेमंद व्यक्ति को भेजें।')}</p><div class="dialog-actions"><button id="move-save" class="button ${shareable?'secondary':'primary'}">${say('Save the file here','फ़ाइल यहीं सहेजें')}</button>${shareable?`<button id="move-send" class="button primary">${say('Send the file','फ़ाइल भेजें')}</button>`:''}</div>`);
 $('move-save').onclick=()=>{$('backup-button').click();$('info-dialog').close();};
 if(shareable)$('move-send').onclick=async()=>{try{await navigator.share({files:[shareable]});$('info-dialog').close();}catch(e){if(e.name!=='AbortError'){$('backup-button').click();$('info-dialog').close();}}};
}
$('move-button').onclick=moveDraft;
function startOver(){confirmAction('newTitle',isMobileProduct()?'newBody':'newBodyComputer','newConfirm',async()=>{const design=profile.template;await emptyDraft();if(designRequested){profile.template=design;renderStep();}window.scrollTo(0,0);});}
async function initialize(){
 const arrival=performance.getEntriesByType('navigation')[0]?.type,blank=config.startBlank&&arrival!=='back_forward';
 try{store=await openDraftStore();const saved=await store.latest();store.accept(saved);if(blank){await store.clearAll();if(['en','hi'].includes(saved?.profile?.language))profile.language=saved.profile.language;}else if(saved){mobile?.restore(saved.mobile);profile=validateBackup(saved.profile);step=Number.isInteger(saved.step)?normalizeStep(saved.step):0;visited=new Set(Array.isArray(saved.visited)?saved.visited.filter(i=>Number.isInteger(i)&&i>=0&&i<=10).map(normalizeStep):[0]);}}
 catch{failedStorage=true;recoveryBlocked=Boolean(store);}
 if(!blank)others=await store?.others().catch(()=>[])||[];
 const preferredDesign=new URLSearchParams(location.search).get('design');
 if(config.templates.some(d=>!d.retired&&d.id===preferredDesign)){profile.template=preferredDesign;designRequested=true;}
 const preferredLanguage=new URLSearchParams(location.search).get('lang');
 // A link in one language opens the form in it, but never rewrites a biodata already begun.
 if(['en','hi'].includes(preferredLanguage)){if(preferredLanguage===profile.language||!boxes(profile,config.sections).length){delete profile.formLanguage;profile.language=preferredLanguage;}else profile.formLanguage=preferredLanguage;}
 // Refresh restarts the flow, not the draft. Normal return visits and browser
 // Back/Forward still retain their existing navigation behavior.
 const reloading=arrival==='reload'||blank,leftOff=step;
 const sectionHash=location.hash.match(/^#section-(\d+)$/);
 if(reloading)step=0;else if(sectionHash)step=normalizeStep(Number(sectionHash[1]));
 // Never reopen earlier answers unasked: offer to continue or start new.
 if(arrival!=='back_forward'&&!recoveryBlocked&&hasContent()){resumeStep=leftOff||3;step=0;}
 const entryURL=new URL(location.href);entryURL.searchParams.delete('design');entryURL.searchParams.delete('lang');entryURL.hash=`section-${step}`;
 history.replaceState({section:step,...(isMobileProduct()?{mobileDepth:0}:{})},'',entryURL.pathname+entryURL.search+entryURL.hash);
 restoring=false;renderStep();
 if(reloading)window.scrollTo(0,0);
 if(failedStorage)toast(t('savedError'));
 if(recoveryBlocked){
  openInfo(`<h2>${ui()==='hi'?'ड्राफ़्ट बहाल नहीं हो सका':'Your saved draft needs attention'}</h2><p>${ui()==='hi'?'पुराने ड्राफ़्ट को बदला नहीं गया है। पहले उसकी प्रति डाउनलोड करें।':'Your existing draft has not been overwritten. Download a recovery copy before starting again.'}</p><div class="dialog-actions"><button id="recover-copy" class="button secondary">${t('saveCopy')}</button><button id="recover-reset" class="button primary">${ui()==='hi'?'नया ड्राफ़्ट शुरू करें':'Start a new draft'}</button></div>`);
  $('recover-copy').onclick=async()=>{const raw=await store.peek();downloadBlob(new Blob([JSON.stringify(raw)],{type:'application/json'}),'biodata-mitra-recovery.json');};
  $('recover-reset').onclick=async()=>{await store.clear({force:true});recoveryBlocked=false;failedStorage=false;$('info-dialog').close();updateStatus();};
 }
 document.fonts.ready.then(scalePreview);
}
answers=createAnswers({config,profile:()=>profile,language:ui,change,phone:isMobileProduct,render:()=>mobile?.active?mobile.render():renderStep(),startNew,seeExample,openSaved,deleteSaved,others:()=>others,confirmReplace:fill=>confirmAction('readyTitle','readyBody','readyConfirm',fill)});
createChoiceBoxes({root:$('step-content'),answers,language:()=>profile.language});
mobile=createMobileProduct({
 config,answers,language:ui,languageStatus,profile:()=>profile,step:()=>step,savedFile:()=>savedFile,exporting:()=>exporting,
 status:()=>$('save-status').dataset.state||'ready',previewResult:()=>studio?.cache.get(studio.selected),previewZoom:()=>previewZoom,
 document:()=>buildDocument(profile),moveDraft,hasContent,sectionHasDetails,stepHasDetails:i=>stepHasDetails(i)||i===7&&profile.customSections.some(s=>s.fields.some(f=>f.value)),change,save,goTo,setLanguage,render:renderStep,renderPreview,paintDesigns:()=>studio?.paintThumbnails(),
 designChoices,hobbiesMarkup,customEditor,validateCurrent,openPreview,closePreview,openCrop,exportFile,reindexHidden,
 clearFile:()=>{savedFile=null;},confirmRemove:action=>removeSafely(true,action),
 replacePhoto:index=>{replacementPhoto=index;$('photo-input').value='';$('photo-input').click();},
 removePhoto:index=>removeSafely(true,()=>{profile.photos.splice(index,1);change();renderStep();}),
 resume:()=>resumeStep,
 loadSample:()=>confirmAction('demoTitle','demoBody','demoConfirm',async()=>{profile=await sampleProfile();mobile?.reset();resumeStep=null;step=3;revision++;change();renderStep(true);}),
 breakpoint:()=>{drawn.clear();step=normalizeStep(step);spotlight=false;renderStep();}
});
studio=new DocumentStudio({t,templates:config.templates,onPaint:scalePreview,language:ui});
$('step-content').addEventListener('pointerdown',event=>{const card=event.target.closest('[data-template]');if(card)studio.warm(card.dataset.template);});
initialize();
