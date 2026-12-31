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
// Endorsements are independent copies. Never infer findings or advance a transfer.
const handoff=$('handoff')
let notes=[],activeNote=-1,journey=false
const noteKeys='n a c ad cc gp hx risk bt hb rpr lab fh fhr efw dil eff st pres bow assess plan heading surname from to greet'.split(' ')
const blankNote=()=>({heading:'ER to LR 🤰',from:'ER'})
const valueOf=(note,k)=>String(note[k]??'').trim()
const hBold=(text,base=0x1d400)=>text.toUpperCase().replace(/[A-Z]/g,c=>String.fromCodePoint(base+c.charCodeAt(0)-65))
function nicuMessage(note){
 const v=k=>valueOf(note,k)
 const lines=(...items)=>items.filter(Boolean).join('\n')
 const group=(name,text)=>text?lines(hBold(name),text):''
 const field=(key,title)=>v(key)?title+': '+v(key):''
 const unit=(key,suffix)=>v(key)&&/^\d+(?:[.,]\d+)?$/.test(v(key))?v(key)+suffix:v(key)
 const ie=(key,suffix,word)=>v(key)&&/^[\d., –-]+(?:cm|%)?$/i.test(v(key))?unit(key,suffix)+' '+word:v(key)
 const score=lines(v('gp')&&hBold('OB SCORE')+': '+v('gp'),v('hx'))
 return [
 v('heading'),
 group('PATIENT INFO',lines(field('n','Name'),field('a','Age/CS'),field('c','Accommodation'),field('ad','Address'))),
 group('CHIEF COMPLAINT',v('cc')),
 v('gp')?score:group('OB SCORE:',v('hx')),
 group('MATERNAL RISK FACTORS:',v('risk')),
 lines(field('bt','BT'),field('hb','HbsAg'),field('rpr','RPR'),field('lab','Lab test')),
 lines(v('fh')&&'FH: '+unit('fh',' cm'),v('fhr')&&'FHB: '+unit('fhr',' bpm'),field('efw','sEFW')),
 group('IE:',lines(ie('dil',' cm','dilated'),ie('eff','%','effaced'),field('st','St'),v('pres'),v('bow'))),
 group('ASSESSMENT',v('assess')),group('PLAN',v('plan'))
 ].filter(Boolean).join('\n\n')
}
const manilaHour=()=>new Date(Date.now()+8*3600000).getUTCHours()
function transferMessages(note,hour=manilaHour()){
 const v=k=>valueOf(note,k)
 const patient=v('surname').toUpperCase()
 const src=v('from').toUpperCase(),dest=v('to').toUpperCase()
 if(!patient||!dest)return ['','','']
 const greeting=(v('greet')||(hour<12?'morning':hour<18?'afternoon':'evening')).toLowerCase()
 const to=hBold(dest,0x1d5d4),route=hBold(src,0x1d5d4)+' ➤ '+to
 const msg=(icon,text)=>icon+' Good '+greeting+', Docs.\nPatient '+patient+' '+text+'.\nThank you, Docs.'
 const ok=src&&src!==dest
 return [ok?msg('🚦🚑','is now being prepared for transfer from '+route):'',
 ok?msg('🚑💨','is now wheeling in from '+route):'',
 src===dest?'':msg('📍✅','has arrived at '+to)]
}
function surnameOf(s){
 return s.includes(',')?s.split(',')[0].trim():/\s/.test(s.trim())?'':s.trim()
}
function fromER([category,,name,age,dx]){
 const gp=dx.match(/^G\d+\s*P\d+(?:\s*\(\d{4}\))?/i)
 return {...blankNote(),n:name.toUpperCase(),surname:surnameOf(name).toUpperCase(),a:age,
 c:['Service','Pay'][category]||'',assess:standardDx(dx),gp:gp?.[0]||''}
}
function readNote(){
 return Object.fromEntries(noteKeys.map(k=>[k,$('h'+k).value]))
}
function listNotes(){
 const list=$('hDraft')
 list.replaceChildren()
 notes.forEach((n,i)=>list.add(new Option((i+1)+' · '+(n.n||n.surname||'Unnamed draft'),i)))
 if(activeNote<0)list.add(new Option('New draft',-1))
 list.value=String(activeNote)
}
function previewNote(){
 const note=readNote()
 $('hPreview').value=nicuMessage(note)
 $('hCopy').disabled=!note.n.trim()||!noteKeys.slice(1,noteKeys.indexOf('heading')).some(k=>valueOf(note,k))
 const messages=transferMessages(note)
 messages.forEach((text,i)=>{
  $('hMsg'+i).value=text
  $('hBtn'+i).disabled=!text
 })
 $('hStatus').textContent=journey&&!messages[2]?'Enter a surname and destination. Check that the units differ.':!journey&&$('hCopy').disabled?'Enter a name and endorsement details.':''
}
function switchNote(i,seed){
 activeNote=i
 const note=seed||notes[i]||blankNote()
 for(const k of noteKeys)$('h'+k).value=note[k]??''
 listNotes()
 previewNote()
 $('hScroll').scrollTop=0
}
function updateNote(){
 const note=readNote()
 if(activeNote<0)activeNote=notes.length
 notes[activeNote]=note
 listNotes()
 previewNote()
}
function setPane(transfer){
 journey=transfer
 $('hClinical').hidden=$('hActions').hidden=transfer
 $('hJourney').hidden=!transfer
 $('hNICU').setAttribute('aria-pressed',!transfer)
 $('hTransfer').setAttribute('aria-pressed',transfer)
 $('hTitle').textContent=transfer?'Transfer updates':'NICU endorsement'
 $('hScroll').scrollTop=0
 previewNote()
}
function openHandoff(transfer){
 const picker=$('hImport')
 picker.replaceChildren()
 picker.add(new Option('Start from ER…',''))
 if($('patient').value.trim())picker.add(new Option('Current entry · '+$('patient').value.trim(),'current'))
 rows.forEach((r,i)=>picker.add(new Option(groups[r[0]]+' · '+r[2]+' '+r[3],i)))
 picker.value=''
 picker.hidden=picker.options.length<2
 switchNote(activeNote)
 setPane(transfer)
 handoff.showModal()
 $('hScroll').scrollTop=0
}
async function copyNote(area){
 const text=area.value
 if(!text)return
 try{
  await navigator.clipboard.writeText(text)
  if(area.value===text)$('hStatus').textContent='Copied ✓'
 }catch{
  area.focus();area.select();$('hStatus').textContent='Select and copy the preview manually.'
 }
}
function initHandoff(){
 $('hOpen').onclick=()=>openHandoff(false)
 $('hMove').onclick=()=>openHandoff(true)
 $('hClose').onclick=()=>handoff.close()
 $('hNICU').onclick=()=>setPane(false)
 $('hTransfer').onclick=()=>setPane(true)
 $('hNew').onclick=()=>switchNote(-1)
 $('hDraft').onchange=e=>switchNote(+e.target.value)
 $('hImport').onchange=e=>{
  const id=e.target.value
  if(!id)return
  const row=id==='current'?[...fields.slice(0,4).map(x=>x.value.trim()),diagnosis()]:rows[+id]
  e.target.value=''
  notes.push(fromER(row));switchNote(notes.length-1)
  $('hStatus').textContent='New draft from ER. Verify the copied details.'
 }
 $('hDelete').onclick=()=>{
  if(activeNote>=0&&!confirm('Remove this endorsement and its transfer draft? The shift list stays unchanged.'))return
  if(activeNote>=0)notes.splice(activeNote,1)
  switchNote(-1)
 }
 for(const k of noteKeys)$('h'+k).oninput=()=>{
  if(k==='n')$('hsurname').value=surnameOf($('hn').value)
  updateNote()
 }
 $('hCurrent').onclick=()=>{
  const g=$('hgp').value.trim().match(/^G(\d+)(?=P|\b)/i)
  const n=g&&Number(g[1])
  if(!n){$('hStatus').textContent='Enter the OB score first.';$('hgp').focus();return}
  const a=$('hhx'),line='G'+n+' - Current Pregnancy'
  if(new RegExp('^\\s*G'+n+'\\b','im').test(a.value)){$('hStatus').textContent='There is already a G'+n+' entry.';return}
  a.value=[a.value.trimEnd(),line].filter(Boolean).join('\n');updateNote()
 }
 $('hToLR').onclick=()=>{
  if($('hplan').value.trim()&&!confirm('Replace the current plan with TO LR?'))return
  $('hplan').value='TO LR';updateNote()
 }
 $('hReview').onclick=()=>$('hPreviewLabel').scrollIntoView({block:'start'})
 $('hCopy').onclick=()=>copyNote($('hPreview'))
 buttons('hDestinations',['LR','SGW','NICU','Ward','OR'],name=>{$('hto').value=name;updateNote()})
 ;['Preparing','Wheeling in','Arrived'].forEach((name,i)=>{
  const box=document.createElement('div'),label=document.createElement('label'),area=document.createElement('textarea'),btn=document.createElement('button')
  box.className='hMessage';label.textContent=(i+1)+' · '+name
  area.id='hMsg'+i;area.readOnly=true;area.placeholder='Complete the transfer details above.'
  btn.id='hBtn'+i;btn.type='button';btn.textContent='Copy · '+name
  btn.onclick=()=>{
   const next=transferMessages(readNote())[i]
   if(next!==area.value){previewNote();$('hStatus').textContent='Greeting updated. Review and copy again.';return}
   copyNote(area)
  }
  label.append(area);box.append(label,btn);$('hMessages').append(box)
 })
}
if(handoff)initHandoff()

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
// Only expand an explicit pregnancy-location label. Do not infer location from age.
const gpPrefix=/^(G\s*\d+\s*P\s*\d+(?:\s*\(\d{4}\))?)(?=\s|[,;]|$)[\s,;]*/i
const locationPrefix=/^(?:PU|PREGNANCY UTERINE)(?=\s|[,;]|$)[\s,;]*/i
function standardDx(raw){
 let line=raw.trim().toUpperCase()
 const gp=line.match(gpPrefix)
 const head=gp?gp[1].replace(/^G\s*(\d+)\s*P\s*(\d+)\s*/, 'G$1P$2 ').trim():''
 let body=gp?line.slice(gp[0].length):line
 if(locationPrefix.test(body)){
  const rest=body.replace(locationPrefix,'')
  body='PREGNANCY UTERINE'+(rest?' '+rest:'')
 }
 body=body.replace(/(^|[;,]\s*|^PREGNANCY UTERINE\s+)(CIL|CNIL|CIBL)(?=\s*(?:[;,]|$))/g,(_,before,code)=>before+expand[code].toUpperCase())
 return [head,body].filter(Boolean).join(' ')
}
function withPregnancyUterine(raw){
 const gp=raw.match(gpPrefix), body=gp?raw.slice(gp[0].length):raw
 if(locationPrefix.test(body))return standardDx(raw)
 const rest=body.trim()
 return standardDx((gp?gp[1]+' ':'')+'PREGNANCY UTERINE'+(rest?(/^\d/.test(rest)?' ':'; ')+rest:''))
}
function offerLocation(line){
 return /\bG\d+\s*P\d+\b/i.test(line)&&/\b(?:\d+\s+WEEKS?|AOG|\d+\+[0-6])\b/i.test(line)
  &&! /\b(?:PU|PREGNANCY UTERINE|INTRAUTERINE (?:TWIN |TRIPLET )?PREGNANCY|IUP|PUL|UNKNOWN LOCATION|ECTOPIC|ABORTION|MISCARRIAGE|POSTPARTUM|POST PARTUM|DELIVERED|FETAL DEATH|MOLAR|TWIN|TRIPLET|R\/O PREGNANCY)\b/i.test(line)
}
function appendFinding(text){
 const a=$('dx'),v=a.value.trimEnd()
 if(text==='Pregnancy uterine'){a.value=withPregnancyUterine(v);update();return}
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
  const ga=s.match(/^((?:PU|PREGNANCY UTERINE)\s+)?(\d{1,2})\+([0-6])(?:\s+(?:by )?(LMP|UTZ|US))?$/i)
  if(gp)s='G'+gp[1]+'P'+gp[2]+(gp[3]||gp[4]?' ('+(gp[3]||gp[4])+')':'')
  else if(ga)s=(ga[1]?'PREGNANCY UTERINE ':'')+ga[2]+' '+ga[3]+'/7 WEEKS AOG'+(ga[4]?' BY '+ga[4].toUpperCase():'')
  else if(/^(?:GDM|OVERT DM)[ -]+(?:NIR|IR)$/i.test(s))s=s.toUpperCase().replace(/[ -]+(N?IR)$/,'-$1')
  else if(/^(cephalic|breech|face presentation)$/i.test(parts.at(-1)||'')&&/^(?:not in labor|(?:in )?(?:beginning |preterm |threatened preterm )?labor)$/i.test(s)){
   parts[parts.length-1]+=' '+(/^(in |not )/i.test(s)?'':'IN ')+s.toUpperCase();continue
  }else if(Object.hasOwn(expand,s.toUpperCase()))s=expand[s.toUpperCase()]
  else if(!catalog.some(x=>x.toUpperCase()===s.toUpperCase())&&!/^(?:PU|PREGNANCY UTERINE|T\/C|R\/O|S\/P|(?:(?:PU|PREGNANCY UTERINE) )?\d+ [0-6]\/7 WEEKS AOG(?: BY (?:US|UTZ|LMP))?)$/i.test(s))return raw
  parts.push(s.toUpperCase())
 }
 return standardDx(parts.join('; '))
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
 let proposed=raw&&!raw.includes('\n')?standardDx(formatDx(raw)):''
 const suggestPU=!!raw&&offerLocation(line)&&raw!==declined
 if(suggestPU)proposed=withPregnancyUterine(proposed||raw)
 $('acceptDx').textContent=suggestPU?'Confirm PU & use wording':'Use wording'
 $('puNote').hidden=!suggestPU
 $('proposal').hidden=!proposed||proposed===raw||raw===declined
 $('suggested').textContent=proposed
 return flags
}
let declined=''
function initBuilder(){
 buttons('phrases',['Pregnancy uterine','CIL','CNIL','CIBL','T/C','R/O','S/P'],appendFinding)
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
 const aog=w?w+(d?' '+d+'/7':'')+' WEEKS AOG'+(applied?' BY '+applied:''):''
 const note=$('dx').value.trim()
 const pu=locationPrefix.test(note)
 const rest=pu?note.replace(locationPrefix,''):note
 if(!aog)return standardDx([history.trim(),pu?'PREGNANCY UTERINE'+(rest?' '+rest:''):rest].filter(Boolean).join(' '))
 const first=[history.trim(),pu?'PREGNANCY UTERINE':'',aog].filter(Boolean).join(' ')
 return standardDx(first+(rest?'; '+rest:''))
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
msg=msg.toUpperCase()
groups.forEach((g,k)=>{
let n=0
rows.forEach(([c,s,p,h,x],i)=>{
if(c!=k)return
if(!n)msg+='\n\n'+g
let title=((k==2||k==4)&&s?s.toUpperCase()+': ':'')+p.toUpperCase()+' '+h.toUpperCase()
msg+=(n?'\n\n':'\n')+'✅ '+(++n)+'. '+title+'\n'+standardDx(x)
let item=document.createElement('article'),bar=document.createElement('div')
item.textContent=(modern?['🌺','💰','📩','📞','🌸','⏳'][k]:g.split(' ')[0])+' '+title
if(modern){const note=document.createElement('p');note.textContent=standardDx(x);item.append(note)}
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
$('clearAll').onclick=()=>{if(confirm('Clear this shift, all endorsements, transfer drafts and unfinished entries?')){rows=[];notes=[];activeNote=-1;reset()}}
render()
function snapshot(){return {rows,edit,notes,activeNote,wheel:hasDates()?readWheel():null,ob:nums.map(e=>e.value),values:fields.map(e=>e.value),day:$('day').value,shift:$('shift').value}}
function restore(s){notes=Array.isArray(s.notes)?s.notes:[];activeNote=Number.isInteger(s.activeNote)&&notes[s.activeNote]?s.activeNote:-1;loadWheel(s.wheel);nums.forEach((e,j)=>e.value=s.ob?.[j]||'');if(modern)$('helper').open=nums.some(e=>e.value);rows=s.rows;edit=s.edit;fields.forEach((e,j)=>e.value=s.values[j]);category();$('day').value=s.day;$('shift').value=s.shift;$('cancel').hidden=edit<0;$('add').textContent=edit<0?'＋ Add patient':'Save changes';render()}


