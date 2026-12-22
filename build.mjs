import {build} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=p=>readFileSync(p,'utf8')
const write=(p,s)=>writeFileSync(p,s)
const svg=p=>'data:image/svg+xml;base64,'+readFileSync(p).toString('base64')
mkdirSync('dist',{recursive:true})
mkdirSync('release',{recursive:true})
const files=['icon-180.png','icon-192.png','icon-512.png','logo.svg','coast.svg','manifest.webmanifest','index.html','style.css']
for(const p of files)copyFileSync(p,'dist/'+p)
await build({entryPoints:['app.jsx'],bundle:true,target:['chrome90','safari15.4'],minify:true,outfile:'dist/app.js',define:{'process.env.NODE_ENV':'"production"'}})
const app=read('dist/app.js')
const hash=createHash('sha256')
for(const path of [...files,'app.js','sw.js'])hash.update(readFileSync('dist/'+(path==='sw.js'?'../':'')+path))
write('dist/sw.js',read('sw.js').replace('__HASH__',hash.digest('hex').slice(0,14)))
const js=(read('ios/bridge.js')+';\n'+app).replaceAll('/logo.svg',svg('logo.svg')).replace(/<\/script/gi,'<\\/script')
const css=read('style.css').replaceAll('/coast.svg',svg('coast.svg'))
const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark">'+
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'+
 '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">'+
 '<style>'+css+'</style><title>有余记账</title></head><body><div id="root"></div><script>'+js+'</script></body></html>'
const script=read('ios/host.js').replace('__POCKET_HTML__',()=>JSON.stringify(html))
write('release/Youyu.scriptable',JSON.stringify({name:'有余记账',icon:{color:'blue',glyph:'wallet'},script,always_run_in_app:true,share_sheet_inputs:[]}))
write('release/Youyu.js',script)

mkdirSync('build/assets',{recursive:true})
write('build/assets/index.html',html.replace('<script>'+read('ios/bridge.js')+';\n','<script>'))
