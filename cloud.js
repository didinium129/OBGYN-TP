'use strict'
const base='https://ibbakrgszizfqfrkmbkc.supabase.co',key='sb_publishable_Bb8HKgY3Og_3oLQ8nVvKoQ_yCG__6_a'
const el=id=>document.getElementById(id), modes=['er','ward','nst']
let cloudEnabled=false
let session,refreshing,renewTimer,states=[],closing=false
async function request(path,payload,token){
 const headers={apikey:key,'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 const r=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(18000)})
 const result=await r.json().catch(()=>null)
 if(!r.ok)throw Object.assign(new Error('Request failed'),{status:r.status,code:result?.error_code})
 return result
}
function accept(s){
 session=s
 clearTimeout(renewTimer)
 renewTimer=setTimeout(()=>renew().catch(()=>warn('Session refresh failed. Keep this tab open and retry.')),Math.max(30000,(s.expires_in-120)*1000))
}
function renew(){
 if(!refreshing)refreshing=request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token}).then(accept).finally(()=>refreshing=null)
 return refreshing
}
async function rpc(body){
 const call=()=>request('/rest/v1/rpc/ob_duty_sync',body,session.access_token)
 try{return await call()}catch(e){if(e.status!==401)throw e;await renew();return call()}
}
function warn(message){el('status').textContent=message;el('retry').hidden=false}
function switchForm(){
 const target=location.hash==='#lr'?'nst':location.hash.slice(1)
 const current=modes.includes(target)?target:'er'
 const tool=['nicu','transfer'].includes(target)?target:null
 document.body.classList.add('clinical')
 document.querySelector('meta[name="theme-color"]').content='#edf4f8'
 for(const s of states){s.frame.hidden=s.mode!==current;el(s.mode==='nst'?'lr':s.mode).setAttribute('aria-pressed',String(!tool&&!s.frame.hidden))}
 for(const id of ['nicu','transfer'])el(id).setAttribute('aria-pressed',String(tool===id))
 const er=states.find(s=>s.mode==='er')?.frame.contentWindow
 show()
 const panel=er?.document.getElementById('handoff')
 if(!panel)return
 panel.onclose=()=>{if(!panel.open&&['#nicu','#transfer'].includes(location.hash)){
  history.replaceState(null,'','#er');switchForm()
 }}
 if(tool){
  if(panel.open)er.setPane(tool==='transfer')
  else er.openHandoff(tool==='transfer')
 }else if(panel.open)panel.close()
}
for(const mode of ['er','ward','lr','nicu','transfer'])el(mode).onclick=()=>location.hash=mode
window.onhashchange=switchForm
function show(){
 if(!db&&(!session||['#lr','#nst'].includes(location.hash)))return warn('Device storage unavailable. Copy before leaving.')
 const conflict=states.find(s=>s.conflict)
 if(conflict)return warn(conflict.mode.toUpperCase()+' changed elsewhere. Copy unsaved work before reloading.')
 const error=states.find(s=>s.error)
 if(error)return warn(error.mode.toUpperCase()+' unsaved. Keep this tab open and retry.')
 el('retry').hidden=true
 el('status').textContent=states.some(s=>s.busy||s.data()!==s.last)?'Saving…':session?'☁ ER & Ward saved · LR on device only':'✓ Saved on this device'
}
async function save(s){
 if(closing||s.busy||s.conflict||s.data()===s.last)return
 s.busy=true;s.error=false;show()
 const body=s.data()
 try{
 const result=session&&s.mode!=='nst'?await rpc({p_mode:s.mode,p_rev:s.rev,p_body:JSON.parse(body)}):await localWrite(s,body)
 if(!result.rev)s.conflict=true
 else{s.rev=result.rev;s.last=body}
 }catch{s.error=true}
 finally{s.busy=false;show()}
 if(!s.error&&!s.conflict&&s.data()!==s.last)save(s)
}
function attach(mode,record){
 return new Promise((resolve,reject)=>{
 const frame=document.createElement('iframe')
 frame.title=mode==='nst'?'CTG / NST and post-partum monitoring':mode==='er'?'ER admissions':'Ward vital signs';frame.allow='clipboard-write';frame.hidden=true
 frame.onload=()=>{
 try{
 const w=frame.contentWindow
 if(record)w.restore(record.body)
 const s={frame,mode,rev:record?.rev||0,data:()=>JSON.stringify(w.snapshot())}
 s.last=s.data()
 const changed=()=>{
 clearTimeout(s.timer)
 if(s.data()===s.last)s.error=false
 show();if(session)s.timer=setTimeout(()=>save(s),300);else save(s)
 }
 for(const event of ['input','change','submit','click'])w.document.addEventListener(event,changed)
 w.document.body.style.marginTop='4px'
 resolve(s)
 }catch(e){reject(e)}
 }
 frame.src='./duty-textpass/'+mode+'.html?v='+(mode==='nst'?'pp1':mode==='er'?'caps1':'round4');el('forms').append(frame)
 })
}
async function login(create){
 if(dirty())return
 if(!el('login').reportValidity())return
 if(!cloudEnabled)return
 const credentials={email:el('email').value.trim(),password:el('pass').value}
 if(create&&credentials.password.length<12){el('msg').textContent='Choose a password with at least 12 characters.';return}
 el('signin').disabled=el('register').disabled=true
 el('msg').textContent='Connecting…'
 try{
 const s=await request(create?'/auth/v1/signup':'/auth/v1/token?grant_type=password',credentials)
 el('pass').value=''
 if(!s?.access_token){el('msg').textContent='Check your email to confirm your account, then return here to sign in. If already registered, sign in.';return}
 accept(s)
 const drafts=await rpc({})
 const tracker=states.find(s=>s.mode==='nst')
 for(const s of states)if(s!==tracker)s.frame.remove()
 states=[...await Promise.all(['er','ward'].map(m=>attach(m,drafts[m]))),tracker]
 el('logout').textContent='Sign out'
 switchForm();el('login').hidden=true;el('bar').hidden=el('forms').hidden=false;show()
 }catch(e){
 clearTimeout(renewTimer)
 if(session)request('/auth/v1/logout?scope=local',{},session.access_token).catch(()=>{})
 session=null
 el('msg').textContent=e.status===403?'Access restricted to the verified owner.':e.status===429?'Too many requests. Please wait before retrying.':e.status===400||e.status===422?'Check your email, password and email confirmation.':'Could not connect or load drafts. Try again.'
 }finally{el('signin').disabled=el('register').disabled=false}
}
el('login').onsubmit=e=>{e.preventDefault();login(false)}
el('register').onclick=()=>login(true)
const dirty=()=>states.some(s=>s.busy||s.data()!==s.last)
window.onbeforeunload=e=>{if(!closing&&dirty()){e.preventDefault();e.returnValue=true}}
el('logout').onclick=async()=>{
 if(!session){
 let offline=false
 el('logout').disabled=true
 try{cloudEnabled=(await request('/rest/v1/rpc/ob_duty_available',{}))===true}catch{cloudEnabled=false;offline=true}
 el('logout').disabled=false
 el('login').querySelector('p').textContent=offline?'Cannot reach Supabase. Return to the forms and try again later.':cloudEnabled?'Sign in with an authorized email.':'Cloud saving is off. No account is authorized. Autosave uses this browser on this device. Clear drafts after handoff.'
 el('bar').hidden=el('forms').hidden=true;el('login').hidden=false
 el('login').querySelectorAll('label').forEach(l=>l.hidden=!cloudEnabled);el('signin').hidden=!cloudEnabled;el('register').hidden=!cloudEnabled
 el('signin').disabled=!cloudEnabled||dirty()
 el('msg').textContent=dirty()?'Return to your forms and copy your work before switching.':''
 return
 }
 if(dirty()&&!confirm('Unsaved changes will be lost. Sign out anyway?'))return
 closing=true;clearTimeout(renewTimer);el('forms').hidden=true
 try{await request('/auth/v1/logout?scope=local',{},session.access_token)}catch{}finally{location.reload()}
}
async function retry(){
 if(!session&&!db){if(!dirty())location.reload();else warn('Copy unsaved work before reloading.');return}
 if(states.some(s=>s.conflict)){if(confirm('Discard unsaved changes and reload?')){closing=true;location.reload()}return}
 if(!session){states.forEach(save);show();return}
 try{await renew();states.forEach(save);show()}catch{warn('Could not reconnect. Copy unsaved work before signing in again.')}
}
el('retry').onclick=retry
window.addEventListener('online',()=>states.forEach(save))
document.addEventListener('visibilitychange',()=>{if(document.hidden)states.forEach(save)})
window.addEventListener('pageshow',e=>{if(e.persisted&&!dirty())location.reload()})

el('back').onclick=()=>{el('login').hidden=true;el('bar').hidden=el('forms').hidden=false;el('pass').value=''}
let db,deviceKey
const bytes=str=>new TextEncoder().encode(str)
function tx(id,update){
 return new Promise((resolve,reject)=>{
 const transaction=db.transaction('drafts',update?'readwrite':'readonly')
 const table=transaction.objectStore('drafts')
 const read=table.get(id)
 let result
 read.onsuccess=()=>{
 result=read.result
 if(update)result=update(result,value=>table.put(value,id))
 }
 transaction.oncomplete=()=>resolve(result)
 transaction.onabort=()=>reject(transaction.error)
 })
}
async function localWrite(s,body){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(s.mode)},deviceKey,bytes(body))
 return tx(s.mode,(old,put)=>{
 if((old?.rev||0)!==s.rev)return {rev:null}
 const rev=s.rev+1
 put({iv,cipher,rev})
 return {rev}
 })
}
async function start(){
 let records={}
 try{
 db=await new Promise((resolve,reject)=>{
 const req=indexedDB.open('obgyn-tp-device-v1',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('drafts')
 req.onsuccess=()=>resolve(req.result)
 req.onerror=req.onblocked=()=>reject(req.error)
 })
 const fresh=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 deviceKey=await tx('key',(old,put)=>{if(!old)put(fresh);return old||fresh})
 for(const mode of modes){
 const r=await tx(mode)
 if(!r)continue
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:r.iv,additionalData:bytes(mode)},deviceKey,r.cipher)
 records[mode]={rev:r.rev,body:JSON.parse(new TextDecoder().decode(plain))}
 }
 }catch{db=null}
 return Promise.all(modes.map(m=>attach(m,records[m])))
}
window.addEventListener('pagehide',()=>states.forEach(save))
start().then(local=>{
 states=local;switchForm();show()
 el('bar').hidden=el('forms').hidden=false
}).catch(()=>{el('forms').hidden=false;el('forms').textContent='Unable to load forms. Refresh to try again.'})

