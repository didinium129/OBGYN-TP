import json,pathlib
read=lambda f:pathlib.Path(f).read_text()
p={}
for m in ['er','ward']:
 h=read(m+'.html').split('<script')[0].replace('Entries stay in this tab. Copy before refreshing or closing.','Clear shift removes the saved ER draft.').replace('Only in this tab. Refreshing or closing clears entries. Copy before starting another round.','Copy before starting another round. Clear all resets the saved ward census.')
 nav="""<style>nav{position:sticky;top:0;background:#f7f5ef;z-index:5;padding:8px 0 12px;display:flex;align-items:center;gap:5px;flex-wrap:wrap}nav a{color:#176554;text-decoration:none;padding:10px 14px;border-radius:12px;font-weight:600}nav a.current{background:#176554;color:white}nav span{margin-left:auto;font-size:13px}nav button{width:auto}#editor{scroll-margin-top:80px}body{margin-top:0}</style><nav><a href="/er">ER</a><a href="/ward">Ward</a><span id=sync role=status>Loading draft…</span><button hidden id=retry>Retry</button><button hidden id=reload>Reload</button></nav><div id=work inert style="display:block">""".replace('href="/'+m+'"','class=current href="/'+m+'"')
 h=h.replace('</style>','</style>'+nav,1)
 p[m]=h+'</div><script>'+read(m+'.js')+'\n'+read('sync.js')+'</script>'
pathlib.Path('dist/server/index.js').write_text('const pages='+json.dumps(p)+';\n'+read('worker.js'))
