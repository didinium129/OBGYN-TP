export default {async fetch(req,env){
const path=new URL(req.url).pathname,headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
const json=(obj,status=200)=>Response.json(obj,{headers,status})
if(['/','/er','/ward'].includes(path))return new Response(pages[path==='/ward'?'ward':'er'],{headers:{...headers,'Content-Type':'text/html;charset=UTF-8'}})
if(!/^\/draft\/(ward|er)$/.test(path))return json({},404)
const mode=path.slice(7),db=env.DB
const read=async()=>await db.prepare('SELECT rev,body FROM drafts WHERE mode=?').bind(mode).first()||{rev:0,body:null}
if(req.method==='GET')return json(await read())
if(req.method!=='POST'||req.headers.get('X-Draft')!=='1')return json({},403)
const {rev,body}=await req.json()
if(!Number.isSafeInteger(rev)||typeof body!=='string'||body.length>100000)return json({},400)
JSON.parse(body)
const q=rev===0?db.prepare('INSERT OR IGNORE INTO drafts (mode,rev,body) VALUES (?,1,?)').bind(mode,body):db.prepare('UPDATE drafts SET body=?,rev=rev+1 WHERE mode=? AND rev=?').bind(body,mode,rev)
const result=await q.run()
if(result.meta.changes)return json({rev:rev+1})
const current=await read()
return current.body===body?json({rev:current.rev}):json({},409)
}}
