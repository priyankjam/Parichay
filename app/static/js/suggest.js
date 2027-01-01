/** Six designs to look at first, chosen on the device from what the person has already decided to show. */
const faiths=[
 [/sikh|सिख/i,['craft-phulkari-ik-onkar','craft-phulkari-khanda']],
 [/muslim|islam|मुस्लिम|इस्लाम/i,['craft-nikah-nocturne']],
 [/christian|ईसाई|क्रिश्चियन/i,['craft-christian-cathedral-ivory','craft-cathedral-cross']],
 [/jain|जैन/i,['craft-jain-ahimsa']],
 [/parsi|zoroastrian|पारसी|ज़रथुश्त/i,['mitra-parsi-gara']],
 [/ambedkar|अंबेडकर|अम्बेडकर|आंबेडकर/i,['craft-ambedkarite-blue','craft-equality-blue']],
 [/buddh|बौद्ध/i,['craft-dhamma-lotus','craft-dhamma-wheel']],
 [/hindu|हिंदू|हिन्दू/i,['figma-ganesha-ivory','craft-braj-krishna']]
];
/** The religion only if it was typed and will appear in the biodata. Names are never used to guess it. */
function shownReligion(profile){
 return profile.hiddenSections.includes('culture')||profile.hiddenFields.includes('culture.0.religion')?'':profile.sections.culture?.religion||'';
}
function isLong(profile){
 const rows=Object.values(profile.sections).flat().flatMap(row=>Object.values(row||{})).filter(v=>String(v).trim());
 return rows.length>22||rows.join('').length>700;
}
export function suggestDesigns(templates,profile,count=6){
 const offered=templates.filter(d=>!d.retired),picked=[];
 const add=d=>{if(d&&picked.length<count&&!picked.includes(d))picked.push(d);};
 const selected=offered.find(d=>d.id===profile.template);add(selected);
 const faith=faiths.find(([name])=>name.test(shownReligion(profile)));
 for(const id of faith?.[1]||[])add(offered.find(d=>d.id===id));
 const photo=profile.photos.length&&!profile.hiddenSections.includes('photos'),long=isLong(profile);
 const suits=offered.filter(d=>(photo||!d.needsPhoto)&&!(long&&d.tight));
 const groups=['floral','simple','royal','regional'].map(group=>suits.filter(d=>d.group===group));
 for(let round=0;picked.length<count&&round<count;round++)for(const group of groups)add(group[round]);
 for(const d of offered)add(d);
 return picked;
}
