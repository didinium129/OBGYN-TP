const mode=location.pathname==='/ward'?'ward':'er', api='/draft/'+mode
let rev=0,last='',busy=false,ready=false,blocked=false,timer
const data=()=>JSON.stringify(snapshot())
function report(t,retry=false){$('sync').textContent=t;$('retry').hidden=!retry}
async function loadDraft(){
 try{
 const res=await fetch(api,{cache:'no-store'})
 if(!res.ok)throw Error()
 const s=await res.json()
 if(s.body)restore(JSON.parse(s.body))
 rev=s.rev;last=data();ready=true;$('work').inert=false;report(s.body?'☁ Saved':'☁ Ready to save')
 }catch{report('Cannot load cloud draft',true)}
}
function changed(){
 if(!ready||blocked||busy)return
 clearTimeout(timer)
 if(last===data()){report('☁ Saved');return}
 report('Saving…');timer=setTimeout(save,350)
}
async function save(){
 if(!ready||blocked||busy||data()===last)return
 busy=true;report('Saving…')
 const body=data()
 try{
 const res=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json','X-Draft':'1'},body:JSON.stringify({rev,body}),keepalive:true})
 if(res.status===409){blocked=true;report('Newer cloud draft. Copy your changes before reloading.');$('reload').hidden=false;return}
 if(!res.ok)throw Error()
 rev=(await res.json()).rev;last=body;report('☁ Saved')
 }catch{report('Unsaved • keep open',true);return}
 finally{busy=false}
 if(last!==data())save()
}
$('retry').onclick=()=>ready?save():loadDraft()
$('reload').onclick=()=>{if(confirm('Discard unsaved changes and load the cloud draft?')){ready=false;location.reload()}}
for(let type of ['input','change','click','submit'])$('work').addEventListener(type,changed)
window.addEventListener('online',()=>ready?save():loadDraft())
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
window.onbeforeunload=e=>{if(ready&&(last!==data()||busy)){e.preventDefault();e.returnValue=true}}
document.querySelectorAll('nav a').forEach(a=>a.onclick=e=>{if(ready&&(busy||data()!==last)){e.preventDefault();save();report(blocked?'Copy changes before reloading':'Wait for Saved, then switch',!blocked)}})
loadDraft()
window.addEventListener('pageshow',e=>{if(e.persisted&&ready&&!busy&&data()===last)location.reload()})
