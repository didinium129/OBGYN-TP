const $=id=>document.getElementById(id), groups=['🌺 SERVICE','💰PAY','📩 REFERRALS','📞 CONSULTS'],fields=['cat','dept','patient','age','dx'].map($)
let rows=[],edit=-1
const today=new Date(Date.now()+28800000)
if(today.getUTCHours()<7)today.setUTCDate(today.getUTCDate()-1)
$('day').value=today.toISOString().slice(0,10)
groups.forEach((g,i)=>$('cat').add(new Option(g,i)))
function category(){$('dept').hidden=$('cat').value!='2'}
$('cat').onchange=category
function reset(){edit=-1;fields.slice(1).forEach(e=>e.value='');$('cancel').hidden=true;$('add').textContent='＋ Add patient';render()}
$('cancel').onclick=reset
$('f').onsubmit=e=>{
e.preventDefault()
let r=fields.map(e=>e.value.trim())
if(r.slice(2).some(x=>!x))return
rows[edit<0?rows.length:edit]=r
reset();$('patient').focus()
}
function render(){
let pm=$('shift').value=='PM',d=$('day').valueAsDate
$('list').replaceChildren()
$('count').textContent=rows.length+' total'
$('copy').textContent='Copy textpass'
$('copy').disabled=!d||edit>=0||!rows.length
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
item.textContent=g.split(' ')[0]+' '+title
for(let name of ['Edit','Remove']){
let btn=document.createElement('button');btn.textContent=name;btn.disabled=edit>=0
btn.onclick=()=>{
if(name=='Remove'){if(confirm('Remove this entry?'))rows.splice(i,1)}
else{edit=i;fields.forEach((e,j)=>e.value=rows[i][j]);category();$('cancel').hidden=false;$('add').textContent='Save changes';$('patient').focus()}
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
function snapshot(){return {rows,edit,values:fields.map(e=>e.value),day:$('day').value,shift:$('shift').value}}
function restore(s){rows=s.rows;edit=s.edit;fields.forEach((e,j)=>e.value=s.values[j]);category();$('day').value=s.day;$('shift').value=s.shift;$('cancel').hidden=edit<0;$('add').textContent=edit<0?'＋ Add patient':'Save changes';render()}
