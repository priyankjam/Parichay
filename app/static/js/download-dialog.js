/** The one thing on screen while a file is made: working, then done or failed. */
import {icon,escapeHTML as esc} from './editor-ui.js';

const SLOW_AFTER=20000,DONE_FOR=1300;

export function createDownloadDialog(t){
 const dialog=document.createElement('dialog');dialog.id='export-dialog';dialog.className='export-dialog';
 dialog.setAttribute('aria-labelledby','export-title');dialog.setAttribute('aria-describedby','export-message');document.body.append(dialog);
 let state='closed',slowTimer,onCancel=null,onRetry=null;
 // A refresh or a swipe down would silently throw the file away.
 const guard=event=>event.preventDefault();
 function show(next,symbol,title,message,actions=''){
  state=next;clearTimeout(slowTimer);window[next==='working'?'addEventListener':'removeEventListener']('beforeunload',guard);
  dialog.dataset.state=next;
  dialog.innerHTML=`<div class="export-symbol" aria-hidden="true">${icon(symbol)}</div><h2 id="export-title" tabindex="-1">${esc(title)}</h2><p id="export-message" role="status">${esc(message)}</p>${next==='working'?`<div class="export-bar" role="progressbar" aria-labelledby="export-title"><span></span></div>`:''}${actions}`;
  if(!dialog.open)dialog.showModal();
  dialog.querySelector('#export-title').focus({preventScroll:true});
 }
 dialog.addEventListener('click',event=>{
  const action=event.target.closest('[data-export-action]')?.dataset.exportAction;
  if(action==='retry')onRetry?.();else if(action==='close')dialog.close();
 });
 // Cancel, Escape and the phone's Back button all end here. Taps outside do nothing.
 dialog.addEventListener('close',()=>{const was=state;state='closed';clearTimeout(slowTimer);window.removeEventListener('beforeunload',guard);if(was==='working')onCancel?.();});
 return {
  working(kind,cancel){
   onCancel=cancel;
   show('working','file',t(kind==='pdf'?'makingPdf':'makingImages'),t('makingWait'),`<button class="text-button" data-export-action="close">${esc(t('cancel'))}</button>`);
   slowTimer=setTimeout(()=>{dialog.querySelector('#export-message').textContent=t('makingSlow');},SLOW_AFTER);
  },
  /** Confirm briefly, then step aside for the share page. */
  done(){
   show('done','check',t('downloadReady'),'');
   return new Promise(resolve=>{const timer=setTimeout(()=>dialog.close(),DONE_FOR);dialog.addEventListener('close',()=>{clearTimeout(timer);resolve();},{once:true});});
  },
  failed(message,retry){
   onRetry=retry;
   show('failed','x',t('downloadFailed'),message,`<div class="export-actions"><button class="button primary" data-export-action="retry">${esc(t('tryAgain'))}</button><button class="button secondary" data-export-action="close">${esc(t('closeDownload'))}</button></div>`);
  }
 };
}
