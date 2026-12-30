/** Speaking instead of typing. The browser's own speech service does the listening; no audio reaches Biodata Mitra. */
const Recognition=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
export const canListen=()=>Boolean(Recognition&&globalThis.isSecureContext);
const latinDigits=text=>text.replace(/[०-९]/g,d=>'०१२३४५६७८९'.indexOf(d));
/** Turn a spoken sentence into what this kind of box expects. */
export function fromSpeech(text,kind){
 text=latinDigits(text.trim());
 if(kind==='tel')return (/^\s*\+/.test(text)?'+':'')+text.replace(/\D/g,'');
 if(kind==='number')return text.match(/\d+/)?.[0]||'';
 if(kind==='email')return text.toLowerCase().replace(/\s*(?:\bat the rate(?: of)?\b|\bat\b|एट द रेट|ऐट द रेट|एट)\s*/g,'@').replace(/\s*(?:\bdot\b|डॉट)\s*/g,'.').replace(/\s+/g,'').replace(/\.$/,'');
 return kind==='long'?text:text.replace(/\s*[.।]+$/,'');
}
/** Names typed in small letters get capitals; capitals a person chose stay. */
export const nameCase=text=>text.replace(/(^|[\s.'’-])([a-z])/g,(_,before,letter)=>before+letter.toUpperCase());
let active=null;
export const listeningTo=()=>active?.field||null;
export function stopListening(){const now=active;active=null;if(now){now.recognition.abort();now.done('');}}
/** `heard(text)` receives words as they arrive; `done(problem)` ends with '' or a reason. */
export function listen(field,language,{heard,done}){
 stopListening();
 const recognition=new Recognition(),session={field,recognition,done};let final='',problem='';
 recognition.lang=language==='hi'?'hi-IN':'en-IN';recognition.interimResults=true;recognition.maxAlternatives=1;
 recognition.onresult=event=>{
  if(active!==session)return;
  const results=[...event.results];final=results.filter(r=>r.isFinal).map(r=>r[0].transcript).join(' ').trim();
  heard(final||results.map(r=>r[0].transcript).join(' ').trim(),Boolean(final));
 };
 recognition.onerror=event=>{problem=event.error;};
 recognition.onend=()=>{if(active!==session)return;active=null;done(problem==='aborted'?'':problem||(final?'':'no-speech'));};
 active=session;
 try{recognition.start();}catch{active=null;done('unavailable');}
}
