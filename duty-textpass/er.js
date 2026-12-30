const $=id=>document.getElementById(id), groups=['🌺 SERVICE','💰 PAY','📩 REFERRALS','📞 CONSULTS','🌸 CO-MANAGED','⏳ PENDING'],fields=['cat','dept','patient','age','dx'].map($)
let rows=[],edit=-1
const today=new Date(Date.now()+28800000)
if(today.getUTCHours()<7)today.setUTCDate(today.getUTCDate()-1)
$('day').value=today.toISOString().slice(0,10)
groups.forEach((g,i)=>$('cat').add(new Option(g,i)))
const modern=!!$('cats'), nums=Array.from(document.querySelectorAll('.num'))
const buttons=(id,names,fn)=>names.forEach((name,k)=>{
 const b=document.createElement('button')
 b.type='button';b.textContent=name;b.onclick=()=>fn(name,k);$(id).append(b)
})
const DAY=86400000
const manilaDate=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10)
const dayNumber=v=>Date.parse(v+'T00:00:00Z')/DAY
const displayDay=n=>new Date(n*DAY).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const ageText=n=>Math.floor(n/7)+' '+n%7+'/7 weeks'
function datePregnancy({asOf,lmp,unsure,scan,sw,sd,fixed}){
 const at=dayNumber(asOf),L=dayNumber(lmp),S=dayNumber(scan)
 const hold=(reason,lines=[])=>({reason,lines})
 if(!Number.isInteger(at))return hold('Choose the date for AOG.')
 const lines=[]
 function result(source,age,reason){
  if(!Number.isInteger(age)||age<0||age>314)return hold('Check dates. The calculated AOG is outside the wheel range (0–44 6/7 weeks).')
  return {age,source,reason,lines,edd:at+280-age}
 }
 if(fixed)return result('Chart EDD',at+280-dayNumber(fixed),'Using the established due date. LMP and scan comparisons are off.')
 if(!lmp&&!scan&&!sw&&!sd)return hold('Enter LMP, ultrasound date with measured age, or an established EDD.')
 if(lmp&&(!Number.isInteger(L)||L>at||at-L>314))return hold('Check the LMP date or clear it if unknown.')
 const row=(label,n)=>label+' · '+ageText(n)+' · EDD '+displayDay(at+280-n)
 if(lmp)lines.push(row('LMP',at-L))
 if(!scan&&!sw&&!sd){
  if(unsure)return hold('LMP is unreliable. Obtain the earliest accurate scan or a documented EDD.',lines)
  return result('LMP',at-L,'Provisional. Confirm with ultrasound.'+(at-L>=154?' Suboptimally dated if no ultrasound confirmed or revised dating before 22 weeks.':''))
 }
 if(!Number.isInteger(S)||S>at)return hold('Enter a scan date on or before the AOG date.',lines)
 if(!/^\d{1,2}$/.test(sw)||! /^[0-6]$/.test(sd)||+sw<1||+sw>44)return hold('Enter scan weeks and days (0–6). Use the measured gestational age.',lines)
 const measured=7*Number(sw)+Number(sd),u=at-S+measured
 if(u>314)return hold('Check the scan year and gestational age. Result exceeds 44 6/7 weeks.',lines)
 lines.push(row('US',u))
 const reliable=lmp&&!unsure,stage=reliable?S-L:measured,gap=Math.abs(at-L-u)
 if(stage<0)return hold('Scan predates LMP. Check dates and LMP reliability.',lines)
 const limit=stage<63?5:stage<112?7:stage<154?10:stage<196?14:21
 if(reliable)lines.push('At scan by LMP · '+ageText(stage)+'\nDifference · '+gap+' days. Redating threshold > '+limit+' days.')
 const late=' Suboptimally dated if no confirming or dating scan before 22 weeks.'
 if(stage>=196||measured>=196){
  const cue=reliable?(gap>limit?'Discrepancy exceeds the cutoff. ':'Within cutoff. Favor reliable LMP. '):'Late ultrasound is a provisional estimate. '
  return hold(cue+'Third-trimester dating needs clinician review. Check earlier records and possible growth restriction before redating.'+late,lines)
 }
 const caution=stage>=154||measured>=154?late:''
 if(!reliable)return result('US',u,(lmp?'LMP uncertain. ':'No LMP. ')+'Using earliest accurate ultrasound.'+caution)
 if(stage>=154&&gap>=10&&gap<=14)return hold('Within the 14-day cutoff, but review scan timing and LMP reliability with the clinician.'+late,lines)
 return gap>limit?result('US',u,'Difference exceeds the cutoff. Ultrasound supports redating.'+caution):result('LMP',at-L,'Difference is within the cutoff. Keep reliable LMP.'+caution)
}
const wheel=document.getElementById('wheel')
const dateFields=['asOf','lmp','scan','sw','sd','fixed']
let applied=''
const modalWheel=typeof wheel?.showModal==='function'
function showWheel(){
 if(!modalWheel){wheel.open=true;return}
 if(!hasDates())$('asOf').value=manilaDate()
 paintWheel();wheel.showModal();wheel.querySelector('.wheelBody').scrollTop=0
}
function readWheel(){
 if(!wheel)return null
 return {...Object.fromEntries(dateFields.map(id=>[id,$(id).value])),unsure:$('unsure').checked,applied}
}
function hasDates(){return !!wheel&&dateFields.slice(1).some(id=>$(id).value)}
function paintWheel(){
 if(!wheel)return
 const r=datePregnancy(readWheel()),valid=r.age!=null
 if($('scanFields'))$('scanFields').hidden=!($('scan').value||$('sw').value||$('sd').value)
 if($('chartDate')&&$('fixed').value)$('chartDate').open=true
 $('calc').hidden=!hasDates()
 if(modalWheel){
  $('wheelIntro').hidden=hasDates()
  $('wheelStatus').textContent=applied?ageText(r.age)+' by '+applied:hasDates()?'Resume dating draft':''
  $('mobileAge').textContent=valid?ageText(r.age)+' · '+r.source:hasDates()?'Review dates':''
 }
 $('source').textContent=valid?'By '+r.source:'Dating guide'
 $('ga').textContent=valid?ageText(r.age)+(modalWheel?'\nEDD ':' · EDD ')+displayDay(r.edd):''
 $('compare').textContent=valid&&r.lines.length===1?'':r.lines.join(modalWheel?'\n\n':'\n')
 $('reason').textContent=r.reason
 $('applyAge').disabled=!valid||!!applied
 $('applyAge').textContent=applied?'AOG applied ✓':'Use AOG'
}
function loadWheel(s){
 if(!wheel)return
 dateFields.forEach(id=>$(id).value=s?.[id]??(id==='asOf'?manilaDate():''))
 $('unsure').checked=!!s?.unsure
 if($('chartDate'))$('chartDate').open=!!s?.fixed
 applied=s?.applied||''
 if(!modalWheel)wheel.open=hasDates()&&!applied
 paintWheel()
}
if(wheel){
 const invalidate=()=>{
  if(applied){nums[3].value='';nums[4].value='';applied=''}
  paintWheel();update()
 }
 wheel.oninput=e=>{
  if(e?.target===$('scan')&&!$('scan').value){$('sw').value='';$('sd').value=''}
  invalidate()
 }
 if(modalWheel){
  $('openWheel').onclick=showWheel
  $('closeWheel').onclick=()=>wheel.close()
 }else wheel.ontoggle=()=>{if(wheel.open&&!hasDates())$('asOf').value=manilaDate()}
 $('nowDate').onclick=()=>{$('asOf').value=manilaDate();invalidate()}
 $('clearWheel').onclick=()=>{invalidate();loadWheel();update()}
 $('applyAge').onclick=()=>{
  const r=datePregnancy(readWheel())
  if(r.age==null)return
  if((nums[3].value||nums[4].value)&&!confirm('Replace manually entered AOG?'))return
  nums[3].value=String(Math.floor(r.age/7));nums[4].value=String(r.age%7)
  applied=r.source;$('helper').open=true;paintWheel();update();if(modalWheel)wheel.close();else wheel.open=false;$('helper').scrollIntoView({block:'nearest'})
 }
 loadWheel()
}
const phrasesByTopic={
 'Labor':['CIL','CNIL','CIBL','Cephalic','Breech','Transverse lie','Face presentation','In labor','In beginning labor','Not in labor','In preterm labor','In threatened preterm labor','PROM','PPROM','Twin pregnancy','Breech-cephalic','Dichorionic-diamniotic twinning'],
 'Risks':['GDM-NIR','GDM-IR','Overt DM-IR','Gestational hypertension','Chronic HTN','Preeclampsia','Preeclampsia with severe features','Placenta previa','Placenta previa not in hemorrhage','Placental abruption','Short cervix','Hyperthyroidism not in storm','Advanced maternal age','Teenage pregnancy','S/P previous CS'],
 'Early pregnancy':['Pregnancy of unknown location','Threatened abortion','Incomplete abortion','Complete abortion','Ectopic pregnancy','Unruptured ectopic pregnancy','Ruptured tubal pregnancy','Nausea and vomiting of pregnancy','S/P methotrexate therapy'],
 'Gyne':['AUB','AUB - T/C ovulatory dysfunction','Endometrial polyp','Endocervical polyp','Myoma uteri','Adnexal mass','Ovarian cyst','Ovarian new growth','Cervical mass','Cervical new growth','R/O pregnancy','R/O gynecologic pathology'],
 'Postpartum':['Postpartum','Delivered via NSVD','Delivered via CS','S/P episiotomy and repair','S/P bilateral salpingectomy'],
 'Other':['T/C','R/O','S/P','UTI','URTI','VAWC','For medicolegal evaluation','Right','Left']
}
const expand={CIL:'Cephalic in labor',CNIL:'Cephalic not in labor',CIBL:'Cephalic in beginning labor',PUL:'Pregnancy of unknown location'}
const catalog=Object.values(phrasesByTopic).flat()
const normalize=s=>s.toLowerCase().replace(/[-\s]/g,'')
function appendFinding(text){
 const a=$('dx'),v=a.value.trimEnd()
 const linked=/\b(?:T\/C|R\/O|S\/P)$/i.test(v)||(/\b(?:cephalic|breech|face presentation)$/i.test(v)&&/^(?:not )?in /i.test(text))
 const sep=!v?'':linked||/[,;:]$/.test(v)?' ':'; '
 a.value=v+sep+text
 update()
}
function showChoices(topic){
 const q=normalize($('findDx').value)
 const names=q?catalog.filter(s=>normalize(s+' '+(expand[s]||'')+' '+(s.startsWith('GDM')?'gestational diabetes':'')+(s==='AUB'?'abnormal uterine bleeding':'')).includes(q)||normalize(Object.keys(expand).find(k=>expand[k]===s)||'').includes(q)):phrasesByTopic[topic]
 Array.from($('topics').children).forEach(b=>b.setAttribute('aria-pressed',!q&&b.textContent===topic))
 $('choices').replaceChildren()
 if(!names.length)$('choices').textContent='No match. You can type directly in Diagnosis & findings.'
 buttons('choices',names,appendFinding)
 $('choices').scrollTop=0
}
function formatDx(raw){
 // Only rewrite complete shorthand fragments. Keep free text and qualifiers intact.
 const parts=[]
 for(const token of raw.split(/[,;]\s*/)){
  let s=token.trim()
  if(!s)return raw
  const gp=s.match(/^G(\d+)\s*P(\d+)(?:\s+(\d{4})|\s*\((\d{4})\))?$/i)
  const ga=s.match(/^(PU\s+)?(\d{1,2})\+([0-6])(?:\s+(?:by )?(LMP|UTZ|US))?$/i)
  if(gp)s='G'+gp[1]+'P'+gp[2]+(gp[3]||gp[4]?' ('+(gp[3]||gp[4])+')':'')
  else if(ga)s=(ga[1]?'PU ':'')+ga[2]+' '+ga[3]+'/7 WEEKS AOG'+(ga[4]?' BY '+ga[4].toUpperCase():'')
  else if(/^(?:GDM|OVERT DM)[ -]+(?:NIR|IR)$/i.test(s))s=s.toUpperCase().replace(/[ -]+(N?IR)$/,'-$1')
  else if(/^(cephalic|breech|face presentation)$/i.test(parts.at(-1)||'')&&/^(?:not in labor|(?:in )?(?:beginning |preterm |threatened preterm )?labor)$/i.test(s)){
   parts[parts.length-1]+=' '+(/^(in |not )/i.test(s)?'':'IN ')+s.toUpperCase();continue
  }else if(Object.hasOwn(expand,s.toUpperCase()))s=expand[s.toUpperCase()]
  else if(!catalog.some(x=>x.toUpperCase()===s.toUpperCase())&&!/^(?:PU|T\/C|R\/O|S\/P|(?:PU )?\d+ [0-6]\/7 WEEKS AOG(?: BY (?:US|UTZ|LMP))?)$/i.test(s))return raw
  parts.push(s.toUpperCase())
 }
 return parts.join('; ').replace(/^(G\d+P\d+(?: \(\d{4}\))?); /,'$1 ')
}
function reviewDx(){
 const raw=$('dx').value.trim(),line=diagnosis(),flags=[]
 const match=line.match(/\bG(\d+)\s*P(\d+)(?:\s*\(?(\d{4})\)?)?/i)
 if(match){
  const [,g,p,t]=match
  if(+p>+g)flags.push('Parity exceeds gravidity.')
  if(t&&+p!==Number(t[0])+Number(t[1]))flags.push('Check parity against the term and preterm counts in TPAL.')
  if(t&&![+g,+g-1].includes(+t[0]+ +t[1]+ +t[2]))flags.push('Check gravidity against TPAL and current pregnancy status.')
 }
 const age=parseInt($('age').value,10)
 if(age>=20&&/teenage pregnancy/i.test(line))flags.push('Check age against the teenage pregnancy label.')
 if(/\b\d+\s*\+\s*(?:[7-9]|\d{2,})\b|\b(?:[7-9]|\d{2,})\/7\b/.test(raw))flags.push('Check AOG days (0–6).')
 if((line.match(/\b(?:AOG|\d{1,2}\+[0-6])\b/gi)||[]).length>1)flags.push('Multiple gestational ages. Verify dating before saving.')
 if(/\bGDM[- ]IR\b/i.test(line)&&/\bGDM[- ]NIR\b/i.test(line))flags.push('Check the conflicting GDM labels.')
 if(/\b(CNIL|not in labor)\b/i.test(line)&&/\b(CIL|CIBL|CBIL|in (?:beginning |preterm )?labor)\b/i.test(line.replace(/not in labor/gi,'')))flags.push('Check conflicting labor statuses.')
 $('checks').hidden=!flags.length;$('checks').textContent=flags.join(' ')
 const proposed=raw&&!raw.includes('\n')?formatDx(raw):''
 $('proposal').hidden=!proposed||proposed===raw||raw===declined
 $('suggested').textContent=proposed
 return flags
}
let declined=''
function initBuilder(){
 buttons('phrases',['PU','CIL','CNIL','CIBL','T/C','R/O','S/P'],appendFinding)
 buttons('topics',Object.keys(phrasesByTopic),topic=>{$('findDx').value='';showChoices(topic)})
 $('findDx').oninput=()=>showChoices('Labor')
 $('findDx').onkeydown=e=>{if(e.key==='Enter')e.preventDefault()}
 showChoices('Labor')
 $('acceptDx').onclick=()=>{$('dx').value=$('suggested').textContent;update()}
 $('keepDx').onclick=()=>{declined=$('dx').value.trim();update()}
}

function busy(){return hasDates()||fields.slice(2).some(e=>e.value.trim())||(['2','4'].includes($('cat').value)&&$('dept').value.trim())||nums.some(e=>e.value)}
function diagnosis(){
 const [g,p,t,w,d]=nums.map(e=>e.value)
 const history=(g?'G'+g:'')+(p?'P'+p:'')+(t?' ('+t+')':'')
 const aog=w?w+(d?' '+d+'/7':'')+' weeks AOG'+(applied?' by '+applied:''):''
 const note=$('dx').value.trim()
 const pu=aog&&/^PU(?:$|[,; ]+)/i.test(note)
 return [history.trim(),(pu?'PU ':'')+aog].filter(Boolean).join(' ')+
  ((history.trim()||aog)&&(!pu||note.length>2)?'; ':'')+(pu?note.replace(/^PU[,; ]*/i,''):note)
}
function update(){
 if(!modern)return
 const pm=$('shift').value==='PM', pending=busy()
 document.querySelectorAll('[data-shift]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.shift===$('shift').value))
 Array.from($('cats').children).forEach((b,k)=>b.setAttribute('aria-pressed',k===$('cat').selectedIndex))
 $('range').textContent=pm?'7 PM – 7 AM next day · Manila':'7 AM – 7 PM · Manila'
 $('formTitle').textContent=edit<0?'New patient':'Edit patient'
 $('review').textContent='Review ('+rows.length+') ↓'
 $('stats').textContent=rows.length?['Service','Pay','Referrals','Consults','Co-managed','Pending'].map((n,k)=>n+' '+rows.filter(r=>+r[0]===k).length).join(' · '):'Added patients will appear here.'
 $('discard').hidden=edit>=0||!pending
 if($('builder'))reviewDx()
 $('draft').hidden=!diagnosis()
 $('draft').textContent=diagnosis()
 $('copy').disabled=!$('day').value||edit>=0||!rows.length||!!pending
 $('hint').textContent=edit>=0?'Save or cancel the edit before copying.':pending?'Add or discard the draft before copying.':rows.length?'Review the shift and entries before copying.':'Add your first patient to enable copying.'
 $('notice').textContent=''
}
if(modern){
 if(today.getUTCHours()>=7&&today.getUTCHours()<19)$('shift').value='AM'
 buttons('cats',['Service','Pay','Referrals','Consults','Co-managed','Pending'],(_,k)=>{
  $('cat').value=String(k);category();update()
  if(k===2||k===4)$('dept').focus()
 })
 buttons('services',['IM','Surgery','Pedia','FM'],name=>{$('dept').value=name;update();$('patient').focus()})
 document.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>{$('shift').value=b.dataset.shift;render()})
 document.querySelectorAll('[data-status]').forEach(b=>b.onclick=()=>{
  const a=$('age'),v=a.value.trim()
  if(!/^\d{1,3}(?:\/F)?(?:\/[MS])?$/i.test(v)){
   a.focus();$('notice').textContent='Enter age first. Use ABC for a custom status.';return
  }
  a.value=v.replace(/\/[MS]$/i,'')+'/'+b.dataset.status;update()
 })
 $('keyboard').onclick=()=>{
  const a=$('age'), letters=a.inputMode==='numeric'
  a.inputMode=letters?'text':'numeric';$('keyboard').textContent=letters?'123':'ABC';a.focus()
 }
 if($('builder'))initBuilder()
 $('f').oninput=update
 $('review').onclick=()=>$('roster').scrollIntoView()
 $('discard').onclick=()=>{if(confirm('Discard this unfinished entry?'))reset()}
 nums.forEach((e,j)=>e.oninput=()=>{if(j>=3&&applied){applied='';paintWheel()}e.value=e.value.replace(/[^0-9]/g,'')})
}
function category(){$('dept').hidden=!['2','4'].includes($('cat').value);if(modern)$('referral').hidden=$('dept').hidden}
$('cat').onchange=category
function reset(){declined='';if($('builder')){$('builder').open=false;$('findDx').value='';showChoices('Labor')}edit=-1;loadWheel();nums.forEach(e=>e.value='');if(modern)$('helper').open=false;fields.slice(1).forEach(e=>e.value='');$('cancel').hidden=true;$('add').textContent='＋ Add patient';render()}
$('cancel').onclick=reset
$('f').onsubmit=e=>{
e.preventDefault()
let r=fields.map(e=>e.value.trim())
if(r.slice(2).some(x=>!x)){if(modern)$('notice').textContent='Enter name, age and diagnosis.';return}
if(modern){
 const [g,p,t,w,d]=nums.map(e=>e.value)
 const issue=t&&t.length!==4?'Enter all four TPAL digits or leave TPAL blank.':d&&(!w||+d>6)?'Enter weeks and use 0–6 for days.':(g||p)&&/^G\d/i.test(r[4])?'G/P appears twice. Use either the OB fields or the diagnosis box.':''
 if(issue){$('helper').open=true;$('notice').textContent=issue;return}
 if(hasDates()&&!applied){
  showWheel();$('notice').textContent='Apply the calculated age or reset the wheel to use a manual diagnosis.';return
 }
 if(applied&&/\b(?:AOG|weeks?)\b/i.test(r[4])&&!confirm('The diagnosis also mentions gestational age. Keep both?'))return
 if($('builder')&&reviewDx().length&&!confirm($('checks').textContent+' Save as entered?'))return
 if(applied)r[5]={wheel:readWheel(),ob:nums.map(e=>e.value),dx:r[4]}
 r[4]=diagnosis()
 if(!['2','4'].includes(r[0]))r[1]=''
}
rows[edit<0?rows.length:edit]=r
reset();$('patient').focus()
}
function render(){
update()
let pm=$('shift').value=='PM',d=$('day').valueAsDate
$('list').replaceChildren()
$('count').textContent=rows.length+' total'
$('copy').textContent='Copy textpass'
$('copy').disabled=!d||edit>=0||!rows.length||!!busy()
if(!d){$('out').value='Choose a shift date';return}
const fmt=t=>t.toISOString().slice(2,10).split('-').slice(1).concat(t.toISOString().slice(2,4)).join('/')
let a=pm?'PM':'AM',b=pm?'AM':'PM'
let msg='Good '+(pm?'morning':'evening')+', docs!\n\nRespectfully sending the summary of admissions at the ER this '+a+' shift ('+fmt(d)+' 7:00 '+a+' to '+fmt(new Date(+d+pm*86400000))+' 7:00 '+b+'):'
groups.forEach((g,k)=>{
let n=0
rows.forEach(([c,s,p,h,x],i)=>{
if(c!=k)return
if(!n)msg+='\n\n'+g
let title=((k==2||k==4)&&s?s.toUpperCase()+': ':'')+p.toUpperCase()+' '+h.toUpperCase()
msg+=(n?'\n\n':'\n')+'✅ '+(++n)+'. '+title+'\n'+x
let item=document.createElement('article'),bar=document.createElement('div')
item.textContent=(modern?['🌺','💰','📩','📞','🌸','⏳'][k]:g.split(' ')[0])+' '+title
if(modern){const note=document.createElement('p');note.textContent=x;item.append(note)}
for(let name of ['Edit','Remove']){
let btn=document.createElement('button');btn.textContent=name;btn.disabled=edit>=0
btn.onclick=()=>{
if(name=='Remove'){if(confirm('Remove this entry?'))rows.splice(i,1)}
else{if(busy()){if(modern){$('f').scrollIntoView();$('notice').textContent='Add or discard your draft first.'}return}edit=i;fields.forEach((e,j)=>e.value=rows[i][j]);const m=rows[i][5];if(wheel&&m?.wheel){loadWheel(m.wheel);nums.forEach((n,k)=>n.value=m.ob[k]);$('dx').value=m.dx;$('helper').open=true;if(!modalWheel)wheel.open=true}category();$('cancel').hidden=false;$('add').textContent='Save changes';$('patient').focus()}
render()}
bar.append(btn)}
item.append(bar);$('list').append(item)
})})
$('out').value=msg
}
$('shift').onchange=$('day').onchange=render
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('out').value);$('copy').textContent='Copied ✓'}catch{$('out').focus();$('out').select();$('copy').textContent='Select and copy the preview manually'}}
$('clearAll').onclick=()=>{if(confirm('Clear all entries and unfinished notes?')){rows=[];reset()}}
render()
function snapshot(){return {rows,edit,wheel:hasDates()?readWheel():null,ob:nums.map(e=>e.value),values:fields.map(e=>e.value),day:$('day').value,shift:$('shift').value}}
function restore(s){loadWheel(s.wheel);nums.forEach((e,j)=>e.value=s.ob?.[j]||'');if(modern)$('helper').open=nums.some(e=>e.value);rows=s.rows;edit=s.edit;fields.forEach((e,j)=>e.value=s.values[j]);category();$('day').value=s.day;$('shift').value=s.shift;$('cancel').hidden=edit<0;$('add').textContent=edit<0?'＋ Add patient':'Save changes';render()}

