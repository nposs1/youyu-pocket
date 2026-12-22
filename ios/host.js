// 有余记账。账本仅写入这台 iPhone 的 Scriptable 本地目录。
const fm=FileManager.local()
const root=fm.joinPath(fm.libraryDirectory(),'YouyuPocketV1')
if(!fm.fileExists(root))fm.createDirectory(root,true)
const path=name=>fm.joinPath(root,name+'.json')
function save(name,value){
 const raw=JSON.stringify(value)
 fm.writeString(path(name),raw)
 if(fm.readString(path(name))!==raw)throw Error('未能保存')
}
function read(name){
 if(!fm.fileExists(path(name)))return null
 return JSON.parse(fm.readString(path(name)))
}
function latest(){
 const items=[]
 let broken=false
 for(const name of ['a','b']){
  if(!fm.fileExists(path(name)))continue
  try{
   const item=read(name)
   if(!item||!item.book||!(item.serial>0)||!Array.isArray(item.history))throw Error()
   items.push(item)
  }catch{broken=true}
 }
 if(!items.length&&broken)throw Error('无法读取原账本')
 return items.sort((a,b)=>b.serial-a.serial)[0]||null
}
const valid=name=>typeof name==='string'&&/^[0-9a-f-]{8,48}$/i.test(name)
async function handle(action,data){
 if(action==='read')return latest()
 if(action==='snapshot'&&valid(data))return read(data)
 if(action==='write'&&valid(data.snapshot)){
  const old=latest()
  if((old?old.serial:0)!==data.expect||data.head.serial!==data.expect+1)return 'conflict'
  save(data.snapshot,old?old.book:data.initial)
  save(data.head.serial%2?'a':'b',data.head)
  const keep=new Set(data.head.history.concat(old?old.history:[]).map(x=>x.id))
  for(const file of fm.listContents(root)){
   const key=file.slice(0,-5)
   if(valid(key)&&file.endsWith('.json')&&!keep.has(key)){
    try{fm.remove(path(key))}catch{}
   }
  }
  return 'saved'
 }
 if(action==='export'){
  if(!/^有余记账-[0-9-]+-v[0-9]+[.]json$/.test(data.name))throw Error()
  await DocumentPicker.exportString(data.text,data.name)
  return true
 }
 throw Error()
}
const page=new WebView()
const html=__POCKET_HTML__
await page.loadHTML(html)
page.shouldAllowRequest=req=>/^(about:blank|data:|blob:)/.test(req.url)
let active=true
async function serve(){
 while(active){
  const raw=await page.evaluateJavaScript('window.youyuTake(completion)',true)
  if(!active||typeof raw!=='string')break
  const request=JSON.parse(raw)
  let value=null,problem=''
  try{value=await handle(request.action,request.data)}
  catch(e){problem='请检查本机可用空间及文件权限'}
  const args=JSON.stringify([request.id,value,problem])
  await page.evaluateJavaScript('window.youyuReceive.apply(null,'+args+')',false)
 }
}
const worker=serve().catch(()=>{})
await page.present(false)
active=false
Script.complete()
