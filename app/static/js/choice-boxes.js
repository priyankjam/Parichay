/** Computer form: boxes that offer answers as a list while still accepting any words.
 * Follows the usual keyboard pattern: arrows move, Enter chooses, Escape closes.
 */
import {pickers,isChosen,listsReady,loadLists} from './choices.js';
import {escapeHTML as esc,icon} from './editor-ui.js';
export function createChoiceBoxes({root,answers,language}){
 const {say}=answers;let open=null,failed=false,choosing=false; // open: {input,list,shown,active,typed}
 /** English letters typed for a listed answer: offer it in Hindi, and change nothing unless it is tapped. */
 function offer(input){
  const box=input.closest('.choice-box');box.parentElement.querySelector('.choice-offer')?.remove();
  const text=input.value.trim();if(language()!=='hi'||!/^[a-z .,&()/-]+$/i.test(text)||!listsReady())return;
  const best=answers.suggestions(input.dataset.pick,text).best;if(!best||best.hi===text)return;
  const button=document.createElement('button');button.type='button';button.className='m-suggest choice-offer';button.dataset.value=best.hi;button.innerHTML=`${icon('check')}${say('Use','हिन्दी में लिखें:')} ${esc(best.hi)}`;box.after(button);
 }
 function close(){if(!open)return;open.input.setAttribute('aria-expanded','false');open.input.removeAttribute('aria-controls');open.input.removeAttribute('aria-activedescendant');open.list.remove();open=null;}
 function show(input,typed=false){
  if(open?.input!==input){close();const list=document.createElement('div');list.className='choice-list';list.id='choice-list';input.closest('.choice-box').append(list);open={input,list};}
  open.typed=typed;draw();
  if(!listsReady())loadLists().then(ok=>{failed=!ok;if(open?.input===input)draw();});
 }
 function draw(){
  const {input,list,typed}=open,id=input.dataset.pick,text=typed?input.value.trim():'',{list:name,grid}=pickers[answers.pickKey(id)],{all,shown,familiar,start,best}=answers.suggestions(id,text),current=answers.picked(id);
  Object.assign(open,{shown,active:-1});
  const note=!all.length?failed?say('Suggestions could not load. You can still type your answer.','सुझाव लोड नहीं हुए। आप अपना जवाब लिख सकते हैं।'):say('Loading suggestions…','सुझाव आ रहे हैं…')
   :text&&!shown.length?say('Not in the list. Your own words will be used.','सूची में नहीं है। आपके लिखे शब्द ही रहेंगे।')
   :familiar?say('Common answers. Type to search more, in English or Hindi.','आम जवाब। और खोजने के लिए हिन्दी या English में लिखें।'):'';
  list.innerHTML=`${note?`<p class="choice-note" role="status">${note}</p>`:''}${shown.length?`<div role="listbox" id="choice-options" class="${grid?'is-grid':''}" aria-label="${esc(answers.fieldLabel(id))}">${shown.map((o,i)=>{const on=isChosen(name,o,current);return `<div role="option" id="choice-${i}" ${text&&o===best?'class="is-best"':''} data-choice="${i}" aria-selected="${on}"><span>${esc(o[language()])}${o.note?` <small>${esc(o.note)}</small>`:''}</span>${on?icon('check'):''}</div>`;}).join('')}</div>`:''}`;
  input.setAttribute('aria-expanded',String(shown.length>0));
  if(shown.length)input.setAttribute('aria-controls','choice-options');else input.removeAttribute('aria-controls');
  input.removeAttribute('aria-activedescendant');place();
  // Scroll only the list itself, never the page under it.
  const at=list.querySelector('[aria-selected=true]')||list.querySelector(`#choice-${start}`);
  list.scrollTop=at&&!text?at.offsetTop-list.clientHeight/2:0;
 }
 /** Open upwards only when the answers would not fit below, and never past what can be seen. */
 function place(){
  const {input,list}=open,box=input.getBoundingClientRect(),area=root.closest('.editor-main').getBoundingClientRect();
  const bars=[...document.querySelectorAll('.step-footer,.mobile-action-dock')].filter(el=>el.getClientRects().length&&['sticky','fixed'].includes(getComputedStyle(el).position)).map(el=>el.getBoundingClientRect().top);
  const top=Math.max(document.querySelector('.app-header').getBoundingClientRect().bottom,area.top),bottom=Math.min(innerHeight,area.bottom,...bars);
  list.style.maxBlockSize='';
  const below=bottom-box.bottom-12,above=box.top-top-12,upwards=below<list.offsetHeight&&above>below;
  list.classList.toggle('is-above',upwards);list.style.maxBlockSize=`${Math.max(140,Math.min(320,upwards?above:below))}px`;
 }
 function move(to){
  const {input,list,shown}=open;if(!shown.length)return;
  list.querySelector('.is-active')?.classList.remove('is-active');open.active=(to+shown.length)%shown.length;
  const option=list.querySelector(`#choice-${open.active}`);option.classList.add('is-active');input.setAttribute('aria-activedescendant',option.id);
  if(option.offsetTop<list.scrollTop)list.scrollTop=option.offsetTop-8;else if(option.offsetTop+option.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=option.offsetTop+option.offsetHeight-list.clientHeight+8;
 }
 function choose(index){
  const {input,shown}=open;input.value=shown[index][language()];close();choosing=true;
  input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));choosing=false;input.closest('.choice-box').parentElement.querySelector('.choice-offer')?.remove();input.focus({preventScroll:true});
 }
 root.addEventListener('input',event=>{
  const el=event.target;if(!el.dataset?.pick)return;
  if(!el.dataset.field)answers.choose(el.dataset.pick,el.value);
  if(!choosing)show(el,true);
 });
 root.addEventListener('change',event=>{if(event.target.dataset?.pick&&!choosing)offer(event.target);});
 root.addEventListener('click',event=>{
  const hindi=event.target.closest('.choice-offer');
  if(hindi){const input=hindi.parentElement.querySelector('.choice-box input');input.value=hindi.dataset.value;choosing=true;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));choosing=false;hindi.remove();input.focus({preventScroll:true});return;}
  const option=event.target.closest('[data-choice]');if(option&&open){choose(Number(option.dataset.choice));return;}
  const button=event.target.closest('[data-open-choices]'),input=button?button.closest('.choice-box').querySelector('input'):event.target.dataset?.pick?event.target:null;
  if(!input)return;if(button&&open?.input===input){close();return;}
  if(button)input.focus({preventScroll:true});if(open?.input!==input)show(input);
 });
 // Keep the cursor in the box while the mouse is on its list or arrow.
 root.addEventListener('mousedown',event=>{if(event.target.closest('.choice-list,[data-open-choices]'))event.preventDefault();});
 document.addEventListener('pointerdown',event=>{if(open&&!open.input.closest('.choice-box').contains(event.target))close();});
 root.addEventListener('focusout',event=>{if(open&&event.isTrusted&&event.target===open.input)close();});
 root.addEventListener('keydown',event=>{
  const el=event.target;if(!el.dataset?.pick||event.isComposing)return;const mine=open?.input===el;
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();const down=event.key==='ArrowDown',across=mine&&open.list.querySelector('.is-grid')?4:1;
   if(!mine){show(el);const on=open.shown.findIndex(o=>isChosen(pickers[answers.pickKey(el.dataset.pick)].list,o,el.value));move(on>=0?on:0);return;}
   move(open.active<0?(down?0:-1):Math.max(0,Math.min(open.shown.length-1,open.active+(down?across:-across))));
  }else if(mine&&event.key==='Enter'){if(open.active>=0){event.preventDefault();choose(open.active);}else close();}
  else if(mine&&event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}
 },true);
}
