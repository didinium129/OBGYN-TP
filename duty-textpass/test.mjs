import w from './dist/server/index.js'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_drafts.sql','utf8'))
const DB={prepare(sql){let s=db.prepare(sql);return {bind(...args){return {first:()=>s.get(...args),run:()=>({meta:s.run(...args)})}}}}}
async function call(path,rev,v){return w.fetch(new Request('https://test/'+path,rev===undefined?{}:{method:'POST',headers:{'X-Draft':'1'},body:JSON.stringify({rev,body:JSON.stringify(v)})}),{DB})}
for(let m of ['er','ward']){
const html=await (await call(m)).text()
new Function(html.split('<script>')[1].split('</script>')[0])
let path='draft/'+m
assert.equal((await (await call(path)).json()).rev,0)
assert.equal((await call(path,0,m)).status,200)
assert.equal((await call(path,1,m+'2')).status,200)
assert.equal((await call(path,1,'old')).status,409)
assert.equal((await (await call(path)).json()).body,JSON.stringify(m+'2'))
}
console.log('passed')
