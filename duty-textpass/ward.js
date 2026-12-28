const $=id=>document.getElementById(id), fields='loc name bp temp hr rr o2 status iv notes'.split(' '),groups=[[1,7,'GYNE WARD'],[8,19,'ISOLATION WARD'],[20,21,'HIGH RISK WARD'],[22,24,'HALLWAY'],[25,Infinity,'PERIPHS']],hours=[20,0,4,8]
const blank=i=>({icon:i<12||i>24?'🔆':'☀️'}),fresh=()=>Array.from({length:25},(_,i)=>blank(i))
let beds=fresh(),i=1
function select(j,scroll=true){
i=j;let r=beds[i]
$('title').textContent=i>24?'Peripheral '+(i-24):'Bed '+i
$('loc').hidden=i<=24
$('vacant').textContent=i>24?'Remove':'Vacant'
$('next').textContent=i===beds.length-1?'Review ↓':'Next bed →'
for(let f of [...fields,'icon'])$(f).value=r[f]||''
render()
if(scroll)$('editor').scrollIntoView()
}
for(let f of [...fields,'icon'])$(f).oninput=()=>{beds[i][f]=$(f).value.trim();if(f!='icon')beds[i].vac=false;render()}
function filled(r){return fields.some(f=>r[f])}
function render(){
let [h,m]=$('time').value.split(':'),stamp=(h%12||12)+':'+m+(h>=12?' PM':' AM')
Array.from($('times').children).forEach((el,n)=>el.className=hours[n]===+h&&m==='00'?'active':'')
let parts=[$('greet').value+' Docs, sending the latest\nOB WARD VS🤰🩺 as of '+($('time').value?stamp:'—')],missing=[],partial=[],unchecked=0
$('map').replaceChildren()
for(let [start,end,title] of groups){
let head=document.createElement('h3'),grid=document.createElement('div'),lines=[]
head.textContent=title;grid.className='grid';$('map').append(head,grid)
for(let j=start;j<=end&&j<beds.length;j++){
let r=beds[j],key=j<=24?j:'P'+(j-24),button=document.createElement('button'),sub=document.createElement('span')
let ok=r.name&&(j<=24||r.loc)&&fields.slice(2).some(f=>r[f])
if(!r.vac&&!ok){missing.push(key);if(!filled(r)&&j<=24)unchecked++}
let vs=[r.bp,r.temp,r.hr,r.rr,r.o2?r.o2.replace(/%+$/,'')+'%':'']
if(vs.some(Boolean)&&!vs.every(Boolean))partial.push(key)
button.textContent=key;sub.textContent=r.vac?'Vacant':r.name|| (filled(r)?'Edit':'—')
button.append(sub);button.className=(r.vac?'vac':ok?'done':'')+(i===j?' selected':'')
button.onclick=()=>select(j);grid.append(button)
let who=r.vac?'VACANT':r.name?.toUpperCase()||'[Unchecked]'
lines.push([r.icon+' '+(j<=24?j+' - ':(r.loc||'[Location]')+' ')+who,r.status,...vs,r.iv,r.notes].filter(Boolean).join('\n'))
}
if(lines.length)parts.push(title+'\n'+lines.join('\n\n'))
}
$('count').textContent=(beds.length-1-missing.length)+' / '+(beds.length-1)+' ready'
$('bulk').disabled=!unchecked
$('preview').value=parts.join('\n\n')+'\n\nThank you, docs!'
$('warning').textContent=[!$('time').value?'Choose a time.':'',missing.length?'Unchecked or incomplete: '+missing.join(', '):'',partial.length?'Check partial VS: '+partial.join(', '):''].filter(Boolean).join(' · ')||'Review before copying.'
$('copy').disabled=!!missing.length||!$('time').value
$('copy').textContent='Copy textpass'
}
function setTime(t){$('time').value=t;let h=parseInt(t);$('greet').selectedIndex=h<12?1:h<18?2:0;render()}
Array.from($('times').children).forEach((el,n)=>el.onclick=()=>setTime(String(hours[n]).padStart(2,'0')+':00'))
$('time').onchange=()=>setTime($('time').value)
$('greet').onchange=render
$('extra').onclick=()=>{beds.push(blank(25));select(beds.length-1)}
$('next').onclick=()=>i<beds.length-1?select(i+1):$('result').scrollIntoView()
$('vacant').onclick=()=>{
if(filled(beds[i])&&!confirm('Clear this entry?'))return
if(i>24){beds.splice(i,1);select(Math.min(i,beds.length-1));return}
beds[i]={icon:beds[i].icon,vac:true};select(Math.min(i+1,beds.length-1))}
$('bulk').onclick=()=>{let ids=beds.map((r,j)=>j&&j<=24&&!r.vac&&!filled(r)?j:null).filter(Boolean)
if(confirm('Confirm these beds are vacant: '+ids.join(', ')+'?')){ids.forEach(j=>beds[j].vac=true);render()}}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('preview').value);$('copy').textContent='Copied ✓'}catch{$('preview').focus();$('preview').select();$('copy').textContent='Copy selected text manually'}}
$('round').onclick=()=>{if(!confirm('Keep names, locations and icons only? All observations and vacancy checks will clear.'))return
beds=beds.map(({name,loc,icon})=>({name,loc,icon}));let t=$('time').value
setTime(t?String((parseInt(t)+4)%24).padStart(2,'0')+t.slice(2):'');select(1,false);window.scrollTo(0,0)}
$('reset').onclick=()=>{if(confirm('Erase the entire census and readings?')){beds=fresh();select(1,false);window.scrollTo(0,0)}}
select(1,false)
function snapshot(){return {beds,selected:i,time:$('time').value,greeting:$('greet').selectedIndex}}
function restore(s){beds=s.beds;$('time').value=s.time;$('greet').selectedIndex=s.greeting;select(beds[s.selected]?s.selected:1,false)}
