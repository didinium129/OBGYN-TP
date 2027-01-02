const $=id=>document.getElementById(id), fields='loc name bp temp hr rr o2 status iv notes'.split(' '),groups=[[1,7,'GYNE WARD'],[8,9,'ISOLATION WARD'],[10,19,'OB WARD'],[20,21,'HIGH RISK WARD'],[22,24,'HALLWAY'],[25,Infinity,'PERIPHERALS']],hours=[20,0,4,8]
const blank=i=>({icon:i<12||i>24?'🔆':'☀️'}),fresh=()=>Array.from({length:25},(_,i)=>blank(i))
const vsFields=['bp','temp','hr','rr','o2'];
let waiting=[],origin=''
$('icon').add(new Option('🔅 OB','🔅'))
const panel=document.createElement('section')
const editor=$('editor'),roomy=typeof editor.showModal==='function'
panel.innerHTML='<details><summary>Ward board · Import &amp; export JSON</summary><label>Merge ward board<input type="file" id="boardFile" accept=".json,application/json"></label><details><summary>Paste JSON instead</summary><textarea id="jsonText" rows="4" autocomplete="off" spellcheck="false" aria-label="Ward JSON"></textarea><button id="pasteBoard">Merge pasted JSON</button></details><button id="exportBoard" class="main">Export JSON</button><p>Includes patient details and readings. Keep the file private. Restore on an empty board to resume the same round.</p></details><p id="origin"></p><p id="feedback" role="status"></p><div id="queue"></div>'
$('times').before(panel)
const ref=document.createElement('p')
if(roomy){
 $('prior').append(ref)
 $('done').onclick=()=>editor.close()
 $('review').onclick=()=>$('result').scrollIntoView()
 $('nextPatient').onclick=()=>{const j=nextOccupied();if(j>0)select(j)}
 editor.onclose=()=>document.querySelector('#map .selected')?.focus({preventScroll:true})
}else $('name').after(ref)
function nextOccupied(){
 for(let n=1;n<beds.length-1;n++){
  const j=1+(i-1+n)%(beds.length-1)
  if(beds[j].name&&!beds[j].vac)return j
 }
 return 0
}
function drawQueue(){
 $('origin').textContent=origin||'Only occupied beds appear in the textpass.'
 $('queue').replaceChildren()
 for(const group of ['Incoming','Reference']){
 const list=waiting.filter(x=>x.group===group)
 if(!list.length)continue
 const head=document.createElement('h3')
 head.textContent=group+' · '+list.length+' · excluded from textpass'
 $('queue').append(head)
 for(const item of list){
 const row=document.createElement('div'),label=document.createElement('p'),go=document.createElement('button')
 label.textContent=[item.name,item.loc,item.hint,item.base].filter(Boolean).join(' · ')
 go.textContent='Assign bed or location'
 go.onclick=()=>{
 const name=prompt('Confirm the surname before assigning',item.name)?.trim()
 if(!name)return
 const dest=prompt('Bed 1–24 or location (e.g. Annex 300)',item.loc||'')?.trim()
 if(!dest)return
 const numbered=/^\d+$/.test(dest),j=numbered?Number(dest):beds.length
 if(numbered&&(j<1||j>24||filled(beds[j])))return alert('Choose an empty bed from 1 to 24.')
 if(!numbered&&beds.some(b=>b.loc?.toLowerCase()===dest.toLowerCase()))return alert('Location already in use.')
 beds[j]={name,loc:numbered?'':dest,icon:j<=7?'🌺':'🔅',base:item.base}
 waiting=waiting.filter(x=>x!==item)
 select(j)
 }
 row.append(label,go);$('queue').append(row)
 }
 }
}
$('boardFile').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 let raw
 try{
 raw=await file.text()
 }catch{
 $('feedback').textContent='Cannot read this file. Download it to your device or use Paste JSON instead.'
 return
 }
 mergeText(raw)
}
$('pasteBoard').onclick=()=>{if(mergeText($('jsonText').value))$('jsonText').value=''}
$('exportBoard').onclick=()=>{
 const now=new Date(),stamp=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,19).replace(/:/g,'-')
 const a=document.createElement('a')
 try{
 const json=JSON.stringify({format:'ward-backup-1',saved:now.toISOString(),draft:snapshot()},null,2)
 const url=URL.createObjectURL(new Blob([json],{type:'application/json'}))
 a.href=url;a.download='Ward-'+stamp+'.json'
 document.body.append(a);a.click()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
 $('feedback').textContent='Download requested. Check Downloads or Files for '+a.download
 }catch{$('feedback').textContent='Download failed. Allow downloads and try again.'}
 finally{a.remove()}
}
function loadBackup(d){
 const s=d.draft
 if(!s||!Array.isArray(s.beds)||s.beds.length<25||!Array.isArray(s.waiting)||!Number.isInteger(s.selected)||s.selected<1||!s.beds[s.selected]||typeof s.origin!=='string'||typeof s.time!=='string'||!/^((?:[01]\d|2[0-3]):[0-5]\d)?$/.test(s.time)||![0,1,2].includes(s.greeting)||!Number.isFinite(Date.parse(d.saved)))throw Error('Invalid backup header.')
 for(const r of [...s.beds,...s.waiting]){
 if(!r||typeof r!=='object'||Array.isArray(r)||[...fields,'icon','base','hint'].some(k=>r[k]!=null&&typeof r[k]!=='string'))throw Error('Invalid patient entry.')
 }
 if(s.waiting.some(x=>!['Incoming','Reference'].includes(x.group)))throw Error('Invalid queue.')
 const when=new Date(d.saved).toLocaleString()
 if(!beds.some(b=>filled(b)||b.base||b.vac)&&!waiting.length){
 if(!confirm('Resume the saved round from '+when+'? It includes previous readings. Check the time before copying.'))return
 restore(s)
 $('feedback').textContent='Resumed backup from '+when+'. Check the readings and time before copying.'
 }else{
 const next=beds.map(b=>({...b})),q=waiting.slice(),key=v=>v?.trim().toUpperCase()
 const used=x=>[...next,...q].some(b=>key(b.name)===key(x.name))
 let skipped=0
 s.beds.forEach((x,j)=>{
 if(!j||!filled(x))return
 const existing=next.find(b=>key(b.name)&&key(b.name)===key(x.name));
 if(existing&&x.tagged===true)existing.tagged=true
 if(existing&&x.epo===true)existing.epo=true
 if(!key(x.name)||used(x)||(j<=24?(filled(next[j])||next[j].vac||next[j].base):(!key(x.loc)||next.some(b=>key(b.loc)===key(x.loc))))){skipped++;return}
 const prev=fields.slice(2).filter(f=>x[f]).map(f=>f.toUpperCase()+' '+x[f]).join(' · ')
 const row={name:x.name,loc:x.loc,icon:x.icon,tagged:x.tagged===true,epo:x.epo===true,base:[prev&&('Backup '+when+' · Round '+s.time+' · '+prev),x.base].filter(Boolean).join('\n')}
 if(j<=24)next[j]=row;else next.push(row)
 })
 for(const x of s.waiting)if(key(x.name)&&!used(x))q.push(x)
 const msg='Existing entries kept. '+skipped+' duplicate or conflicting beds skipped. Imported readings are reference only.'
 if(!confirm('Merge backup from '+when+'? '+msg))return
 beds=next;waiting=q;select(i,false);$('feedback').textContent=msg
 }
 $('time').dispatchEvent(new Event('input',{bubbles:true}))
 return true
}
function mergeText(raw){
 let d
 try{d=JSON.parse(raw.trim())}catch{
 $('feedback').textContent='This is not valid JSON. Choose the downloaded .json file or paste the complete JSON text.'
 return
 }
 try{
 if(d?.format==='ward-backup-1')return loadBackup(d)
 if(!d||!['ward-board-1','ward-board-2'].includes(d.format)){
 $('feedback').textContent='Unrecognized board format. Choose a Ward JSON file.'
 return
 }
 if(typeof d.date!=='string'||!Array.isArray(d.active)||!Array.isArray(d.waiting)||!d.active.length)throw Error()
 const next=fresh()
 for(const x of [...d.active,...d.waiting])if(!x||typeof x.name!=='string'||Object.values(x).some(v=>!['string','number'].includes(typeof v)))throw Error()
 for(const x of d.active){
 if(!Number.isInteger(x.bed)||x.bed<1||x.bed>24||next[x.bed].name||!x.name)throw Error()
 next[x.bed]={name:x.name,icon:x.bed<=7?'🌺':'🔅',base:x.base}
 }
 if(d.waiting.some(x=>!['Incoming','Reference'].includes(x.group)))throw Error()
 const key=x=>(x.name||'').trim().toUpperCase()
 const append=(a,b)=>[...new Set([...(a||'').split('\n'),b].filter(Boolean))].join('\n')
 const merged=beds.map(b=>({...b})),queue=waiting.map(x=>({...x})),skip=[]
 const empty=!beds.some(filled)&&!waiting.length
 for(const x of d.active){
 const old=merged[x.bed]
 if(key(old)&&key(old)===key(x)){
 old.base=append(old.base,x.base)
 }else if(filled(old)||merged.some(b=>key(b)===key(x))||queue.some(b=>key(b)===key(x))){
 skip.push(x.bed+' – '+x.name)
 }else merged[x.bed]=next[x.bed]
 }
 for(const x of d.waiting){
 if(!key(x)||merged.some(b=>key(b)===key(x)))continue
 const old=queue.find(b=>key(b)===key(x)&&b.group===x.group)
 if(!old)queue.push(x)
 else{
 old.base=append(old.base,x.base)
 if(!old.loc&&x.loc)old.loc=x.loc
 if(!old.hint&&x.hint)old.hint=x.hint
 }
 }
 const warning=skip.length?' Skipped conflicts: '+skip.join(', ')+'.':''
 if(!confirm('Merge '+d.date+'? Current entries stay in place.'+warning))return
 beds=merged;waiting=queue;origin=d.date
 if(empty)$('time').value=''
 select(empty?d.active[0].bed:i,false)
 $('feedback').textContent='Merged. Previous entries kept. Review the census before copying.'+warning
  $('time').dispatchEvent(new Event('input',{bubbles:true}))
 return true
 }catch(err){$('feedback').textContent='Could not merge board. '+(err.message||'Check bed numbers, names and incoming entries.')}
}
let beds=fresh(),i=1
function select(j,scroll=true){
i=j;let r=beds[i]
ref.hidden=!r.base;ref.textContent=r.base||''
if(roomy){
 $('unit').textContent=groups.find(([a,b])=>i>=a&&i<=b)[2]
 $('prior').hidden=!r.base;$('prior').open=false
 $('locLabel').hidden=i<=24
 $('nextPatient').disabled=!nextOccupied()
}
$('title').textContent=i>24?'Peripheral '+(i-24):'Bed '+i
$('loc').hidden=i<=24
$('vacant').textContent=i>24?'Remove':'Vacant'
$('next').textContent=i===beds.length-1?'Review ↓':'Next bed →'
for(let f of [...fields,'icon'])$(f).value=r[f]||''
render()
if(scroll&&roomy){
 if(!editor.open)editor.showModal()
 $('chartBody').scrollTop=0
 $('done').focus({preventScroll:true})
}else if(scroll)editor.scrollIntoView()
}
for(let f of [...fields,'icon'])$(f).oninput=()=>{if(f==='name'&&beds[i].name!==$(f).value.trim()){delete beds[i].tagged;delete beds[i].epo;delete beds[i].prevVS;delete beds[i].priorTime;delete beds[i].carryStatus;delete beds[i].carryDetails;if(beds[i].base){delete beds[i].base;ref.hidden=true;if(roomy)$('prior').hidden=true}}
beds[i][f]=$(f).value.trim();if(f==='status')beds[i].carryStatus=false;if(f!='icon')beds[i].vac=false;render()}
function filled(r){return fields.some(f=>r[f])}
$('ieTag').onclick=()=>{const r=beds[i];if(!r.name||r.vac)return;r.tagged=!r.tagged;render()}
$('epoTag').onchange=()=>{const r=beds[i];if(!r.name||r.vac)return;r.epo=$('epoTag').checked;render()}
$('confirmStatus').onclick=()=>{beds[i].carryStatus=false;render()}
function render(){
const current=beds[i],previous=current.prevVS||{};
for(const f of vsFields)$('prev-'+f).textContent=typeof previous[f]==='string'&&previous[f]?previous[f]:'—';
$('previousHeading').textContent='Previous'+(current.priorTime?' '+current.priorTime:'');
$('carryHint').hidden=!current.carryDetails;$('confirmStatus').hidden=!(current.carryStatus&&current.status);
const epo=$('epoTag');epo.disabled=!beds[i].name||beds[i].vac;epo.checked=beds[i].epo===true;
const ie=$('ieTag'),marked=beds[i].tagged===true;ie.disabled=!beds[i].name||beds[i].vac;ie.setAttribute('aria-pressed',String(marked));ie.textContent=marked?'🔴 For IE — tap to clear':'Mark for IE';
let [h,m]=$('time').value.split(':')
Array.from($('times').children).forEach((el,n)=>el.className=hours[n]===+h&&m==='00'?'active':'')
drawQueue()
let parts=[$('greet').value+', docs! Respectfully sending Q4h VS of our patients at the wards.'],missing=[],partial=[],unchecked=0
$('map').replaceChildren()
for(let [start,end,title] of groups){
let head=document.createElement('h3'),grid=document.createElement('div'),lines=[]
head.textContent=title;grid.className='grid';$('map').append(head,grid)
for(let j=start;j<=end&&j<beds.length;j++){
let r=beds[j],key=j<=24?j:'P'+(j-24),button=document.createElement('button'),sub=document.createElement('span')
let ok=r.name&&(j<=24||r.loc)&&!r.carryStatus&&(r.status||vsFields.every(f=>r[f]))
if(!r.vac&&!ok&&(filled(r)||j>24))missing.push(key)
let vs=[r.bp,r.temp,r.hr,r.rr,r.o2?r.o2.replace(/%+$/,'')+'%':'']
if(vs.some(Boolean)&&!vs.every(Boolean))partial.push(key)
if(!r.vac&&!filled(r)&&j<=24)unchecked++
button.textContent=key;sub.textContent=r.vac?'Vacant':r.name|| (filled(r)?'Edit':'—')
button.append(sub);button.className=(r.vac?'vac':ok?'done':'')+(i===j?' selected':'')+(r.name&&!r.vac&&r.tagged===true?' ie-due':'')+(r.name&&!r.vac&&r.epo===true?' epo-due':'');if(r.name&&!r.vac&&(r.tagged===true||r.epo===true)){const flags=[r.tagged===true?'IE':'',r.epo===true?'EPO':''].filter(Boolean).join(' and ');button.title='For '+flags;button.setAttribute('aria-label',key+' '+r.name+' — for '+flags)}
button.onclick=()=>select(j);grid.append(button)
if(r.vac||!filled(r))continue
let who=r.vac?'VACANT':r.name?.toUpperCase()||'[Unchecked]'
lines.push([r.icon+' '+(j<=24?j+' - ':(r.loc||'[Location]')+' - ')+who,r.status,...vs,r.iv&&!/^IVF\s*:/i.test(r.iv)?'IVF: '+r.iv:r.iv,r.notes].filter(Boolean).join('\n'))
}
if(lines.length){
if(start===25&&parts.some(p=>p.startsWith('📍OB WARD')))parts[parts.findIndex(p=>p.startsWith('📍OB WARD'))]+='\n\n'+lines.join('\n\n')
else parts.push('📍'+(start===25?'OB WARD':title)+'\n'+lines.join('\n\n'))
}
}
let total=beds.slice(1).filter((b,k)=>!b.vac&&(filled(b)||k>=24)).length
$('count').textContent=(total-missing.length)+' / '+total+' ready'
$('bulk').disabled=!unchecked
$('preview').value=parts.join('\n\n')+'\n\nThank you, docs!'
$('warning').textContent=[!$('time').value?'Choose a time.':'',missing.length?'Unchecked or incomplete: '+missing.join(', '):'',partial.length?'Check partial VS: '+partial.join(', '):'',beds.some(b=>b.name&&!b.vac&&b.carryDetails)?'Review carried-forward status, IVF and notes before copying.':''].filter(Boolean).join(' · ')||'Review before copying.'
$('copy').disabled=!total||!!partial.length||!!missing.length||!$('time').value
$('copy').textContent='Copy textpass'
}
function setTime(t){$('time').value=t;let h=parseInt(t);$('greet').selectedIndex=h<12?1:h<18?2:0;render()}
Array.from($('times').children).forEach((el,n)=>el.onclick=()=>setTime(String(hours[n]).padStart(2,'0')+':00'))
$('time').onchange=()=>setTime($('time').value)
$('greet').onchange=render
$('extra').onclick=()=>{beds.push(blank(25));select(beds.length-1)}
$('next').onclick=()=>{
 if(i<beds.length-1)return select(i+1)
 if(roomy)editor.close()
 $('result').scrollIntoView()
}
$('vacant').onclick=()=>{
if(filled(beds[i])&&!confirm('Clear this entry?'))return
if(i>24){beds.splice(i,1);select(Math.min(i,beds.length-1));return}
beds[i]={icon:beds[i].icon,vac:true};select(Math.min(i+1,beds.length-1))}
$('bulk').onclick=()=>{let ids=beds.map((r,j)=>j&&j<=24&&!r.vac&&!filled(r)?j:null).filter(Boolean)
if(confirm('Confirm these beds are vacant: '+ids.join(', ')+'?')){ids.forEach(j=>beds[j].vac=true);render()}}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('preview').value);$('copy').textContent='Copied ✓'}catch{$('preview').focus();$('preview').select();$('copy').textContent='Copy selected text manually'}}
$('round').onclick=()=>{if(!confirm('Start next round? Only current vital signs will be cleared. Previous readings will remain beside the new fields. Status, IVF and notes carry forward; review them before copying.'))return
let t=$('time').value
beds=beds.map(r=>{
 const {name,loc,icon,vac,tagged,epo,status,iv,notes}=r
 const labels=['BP','T','HR','RR','SpO₂','Status','IVF','Notes']
 const values=fields.slice(2).map((f,k)=>r[f]?labels[k]+' '+r[f]:'').filter(Boolean)
 const entry=values.length?'Previous round · '+(t||'time unset')+' · '+values.join(' · '):''
 const prevVS=Object.fromEntries(vsFields.map(f=>[f,r[f]||'']));
 return {name,loc,icon,vac,tagged,epo,status,iv,notes,prevVS,priorTime:t,carryStatus:!!status,carryDetails:!!(status||iv||notes),base:[entry,r.base].filter(Boolean).join('\n')}
})
setTime(t?String((parseInt(t)+4)%24).padStart(2,'0')+t.slice(2):'');select(1,false);window.scrollTo(0,0)}
$('reset').onclick=()=>{if(confirm('Erase the entire census and readings?')){waiting=[];origin="";beds=fresh();select(1,false);window.scrollTo(0,0)}}
select(1,false)
function snapshot(){return {beds,waiting,origin,selected:i,time:$('time').value,greeting:$('greet').selectedIndex}}
function restore(s){waiting=s.waiting||[];origin=s.origin||"";beds=s.beds;$('time').value=s.time;$('greet').selectedIndex=s.greeting;select(beds[s.selected]?s.selected:1,false)}
