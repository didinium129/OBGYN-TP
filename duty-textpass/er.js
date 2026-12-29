const $=id=>document.getElementById(id), groups=['🌺 SERVICE','💰PAY','📩 REFERRALS','📞 CONSULTS'],fields=['cat','dept','patient','age','dx'].map($)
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
function busy(){return fields.slice(2).some(e=>e.value.trim())||($('cat').value==='2'&&$('dept').value.trim())||nums.some(e=>e.value)}
function diagnosis(){
 const [g,p,t,w,d]=nums.map(e=>e.value)
 const history=(g?'G'+g:'')+(p?'P'+p:'')+(t?' ('+t+')':'')
 const aog=w?'Pregnancy Uterine '+w+(d?' '+d+'/7':'')+' weeks AOG':''
 return [history.trim(),aog,$('dx').value.trim()].filter(Boolean).join(', ')
}
function update(){
 if(!modern)return
 const pm=$('shift').value==='PM', pending=busy()
 document.querySelectorAll('[data-shift]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.shift===$('shift').value))
 Array.from($('cats').children).forEach((b,k)=>b.setAttribute('aria-pressed',k===$('cat').selectedIndex))
 $('range').textContent=pm?'7 PM – 7 AM next day · Manila':'7 AM – 7 PM · Manila'
 $('formTitle').textContent=edit<0?'New patient':'Edit patient'
 $('review').textContent='Review ('+rows.length+') ↓'
 $('stats').textContent=rows.length?['Service','Pay','Referrals','Consults'].map((n,k)=>n+' '+rows.filter(r=>+r[0]===k).length).join(' · '):'Added patients will appear here.'
 $('discard').hidden=edit>=0||!pending
 $('draft').hidden=!diagnosis()
 $('draft').textContent=diagnosis()
 $('copy').disabled=!$('day').value||edit>=0||!rows.length||!!pending
 $('hint').textContent=edit>=0?'Save or cancel the edit before copying.':pending?'Add or discard the draft before copying.':rows.length?'Review the shift and entries before copying.':'Add your first patient to enable copying.'
 $('notice').textContent=''
}
if(modern){
 if(today.getUTCHours()>=7&&today.getUTCHours()<19)$('shift').value='AM'
 buttons('cats',['Service','Pay','Referrals','Consults'],(_,k)=>{
  $('cat').value=String(k);category();update()
  if(k===2)$('dept').focus()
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
 buttons('phrases',['Cephalic','Breech','In labor','CNIL',';'],name=>{
  const a=$('dx'),v=a.value.trimEnd()
  a.value=v+(v&&name!==';'?(/[,;.]$/.test(v)?' ':', '):'')+name+(name===';'?' ':'')
  update();a.focus();a.setSelectionRange(a.value.length,a.value.length)
 })
 $('f').oninput=update
 $('review').onclick=()=>$('roster').scrollIntoView()
 $('discard').onclick=()=>{if(confirm('Discard this unfinished entry?'))reset()}
 nums.forEach(e=>e.oninput=()=>{e.value=e.value.replace(/[^0-9]/g,'')})
}
function category(){$('dept').hidden=$('cat').value!='2';if(modern)$('referral').hidden=$('dept').hidden}
$('cat').onchange=category
function reset(){edit=-1;nums.forEach(e=>e.value='');if(modern)$('helper').open=false;fields.slice(1).forEach(e=>e.value='');$('cancel').hidden=true;$('add').textContent='＋ Add patient';render()}
$('cancel').onclick=reset
$('f').onsubmit=e=>{
e.preventDefault()
let r=fields.map(e=>e.value.trim())
if(r.slice(2).some(x=>!x)){if(modern)$('notice').textContent='Enter name, age and diagnosis.';return}
if(modern){
 const [g,p,t,w,d]=nums.map(e=>e.value)
 const issue=t&&t.length!==4?'Enter all four TPAL digits or leave TPAL blank.':d&&(!w||+d>6)?'Enter weeks and use 0–6 for days.':(g||p)&&/^G\d/i.test(r[4])?'G/P appears twice. Use either the OB fields or the diagnosis box.':''
 if(issue){$('helper').open=true;$('notice').textContent=issue;return}
 r[4]=diagnosis()
 if(r[0]!=='2')r[1]=''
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
let title=(k==2&&s?s.toUpperCase()+': ':'')+p.toUpperCase()+' '+h.toUpperCase()
msg+=(n?'\n\n':'\n')+'✅ '+(++n)+'. '+title+'\n'+x
let item=document.createElement('article'),bar=document.createElement('div')
item.textContent=(modern?['🌺','💰','📩','📞'][k]:g.split(' ')[0])+' '+title
if(modern){const note=document.createElement('p');note.textContent=x;item.append(note)}
for(let name of ['Edit','Remove']){
let btn=document.createElement('button');btn.textContent=name;btn.disabled=edit>=0
btn.onclick=()=>{
if(name=='Remove'){if(confirm('Remove this entry?'))rows.splice(i,1)}
else{if(busy()){if(modern){$('f').scrollIntoView();$('notice').textContent='Add or discard your draft first.'}return}edit=i;fields.forEach((e,j)=>e.value=rows[i][j]);category();$('cancel').hidden=false;$('add').textContent='Save changes';$('patient').focus()}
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
function snapshot(){return {rows,edit,ob:nums.map(e=>e.value),values:fields.map(e=>e.value),day:$('day').value,shift:$('shift').value}}
function restore(s){nums.forEach((e,j)=>e.value=s.ob?.[j]||'');if(modern)$('helper').open=nums.some(e=>e.value);rows=s.rows;edit=s.edit;fields.forEach((e,j)=>e.value=s.values[j]);category();$('day').value=s.day;$('shift').value=s.shift;$('cancel').hidden=edit<0;$('add').textContent=edit<0?'＋ Add patient':'Save changes';render()}
