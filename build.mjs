import {mkdir,copyFile,rm} from 'node:fs/promises'
await rm('dist',{recursive:true,force:true})
for(const path of ['index.html','duty-textpass/nst.html','cloud.js','manifest.webmanifest','sw.js','assets/ward-app-192.png','assets/ward-app-512.png','duty-textpass/hospital.css','duty-textpass/autumn.css','duty-textpass/orchard.css','duty-textpass/er.html','duty-textpass/er.js','duty-textpass/ward.html','duty-textpass/ward.js']){
 await mkdir('dist/'+path.split('/').slice(0,-1).join('/'),{recursive:true})
 await copyFile(path,'dist/'+path)
}
