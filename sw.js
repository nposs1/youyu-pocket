const KEY='youyu-shell-__HASH__'
const files=['/','/app.js','/style.css','/logo.svg','/coast.svg','/manifest.webmanifest','/icon-180.png','/icon-192.png','/icon-512.png']
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(KEY)
 await Promise.all(files.map(async path=>{
  const r=await fetch(path,{cache:'reload',credentials:'same-origin',redirect:'error'})
  if(!r.ok||r.redirected)throw Error('安装未完成')
  if(path==='/'&&!(await r.clone().text()).includes('youyu-pocket-app'))throw Error('页面尚未加载')
  if(path!=='/'&&r.headers.get('content-type')?.includes('text/html'))throw Error('资源未完成')
  await cache.put(path,r)
 }))
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('youyu-shell-')&&key!==KEY)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==location.origin||!files.includes(url.pathname))return
 if(url.search&&!['?action=details','?action=record'].includes(url.search))return
 event.respondWith((async()=>{
  const saved=await (await caches.open(KEY)).match(url.pathname)
  return saved||fetch(req)
 })())
})
