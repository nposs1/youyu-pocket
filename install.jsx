import React,{useState,useEffect} from 'react'
import {Smartphone,X} from 'lucide-react'
import {android,scripted} from './store.js'

let promptEvent=null,available=false
const standalone=()=>!!navigator.standalone||window.matchMedia?.('(display-mode: standalone)').matches
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)
const notify=()=>window.dispatchEvent(new Event('installstate'))
export function installApp(){
 if(android||scripted)return
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;notify()})
 window.addEventListener('appinstalled',()=>{promptEvent=null;notify()})
 if(navigator.serviceWorker){
  navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
   available=true;notify()
  }).catch(()=>{})
 }
}
export function Install({compact=false}){
 const [,redraw]=useState(0)
 const [hidden,dismiss]=useState(()=>{try{return sessionStorage.getItem('later')==='1'}catch{return false}})
 useEffect(()=>{
  const repaint=()=>redraw(i=>i+1)
  window.addEventListener('installstate',repaint)
  return ()=>window.removeEventListener('installstate',repaint)
 },[])
 if(android||scripted)return null
 const installed=standalone()
 if(compact&&(installed||hidden||!apple&&!promptEvent))return null
 async function install(){
  if(!promptEvent)return
  const prompt=promptEvent
  promptEvent=null
  try{await prompt.prompt();await prompt.userChoice}finally{notify()}
 }
 return <section className="install">
  <div className="head"><h2><Smartphone size={19}/>{installed?'主屏幕应用':'添加到主屏幕'}</h2>
  {compact&&<button aria-label="稍后提醒" onClick={()=>{dismiss(true);try{sessionStorage.setItem('later','1')}catch{}}}><X size={19}/></button>}</div>
  {!installed&&<p>{apple?'先在 Safari 点「分享」并选「添加到主屏幕」，再从图标打开记账。Safari 和主屏幕的账本可能分开保存。':'在浏览器菜单中点「安装应用」或「添加到主屏幕」。'}</p>}
  {!installed&&promptEvent&&<button className="soft" onClick={install}>安装有余记账</button>}
  {!compact&&<p>{available?'离线资源已就绪，请保留网站数据并定期导出备份。':'离线资源尚未就绪，请联网重新打开检查。'}</p>}
 </section>
}
export async function download(book,name){
 const text=JSON.stringify(book)
 if(android){window.YouyuAndroid.exportBackup(text);return}
 if(scripted){await window.youyuIOS('export',{name,text});return}
 const file=new File([text],name,{type:'application/json'})
 if(navigator.canShare?.({files:[file]})){
  try{await navigator.share({files:[file]});return}
  catch(e){if(e.name==='AbortError')return}
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file);a.download=name;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
