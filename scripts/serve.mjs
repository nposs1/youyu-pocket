import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const names=['index.html','app.js','style.css','icon-180.png','icon-192.png','icon-512.png','logo.svg','coast.svg','manifest.webmanifest','sw.js']
const mime={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'}
const files=new Map(names.map(name=>['/'+name,readFileSync('dist/'+name)]))
const server=createServer((req,res)=>{
  let path=req.url.split('?')[0]
  if(path==='/')path='/index.html'
  if(!files.has(path)||!['GET','HEAD'].includes(req.method)){
    res.writeHead(404).end()
    return
  }
  res.writeHead(200,{'Content-Type':mime[path.split('.').pop()],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
  res.end(req.method==='HEAD'?null:files.get(path))
})
server.listen(Number(process.env.PORT||4170),'127.0.0.1',()=>{
  console.log('有余记账 · 本机预览 http://127.0.0.1:'+server.address().port)
})
