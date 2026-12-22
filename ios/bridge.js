(()=>{
 const queue=[],callbacks=new Map()
 let pending=null,counter=0
 function send(){
  if(!pending||!queue.length)return
  const callback=pending;pending=null
  callback(JSON.stringify(queue.shift()))
 }
 window.youyuTake=cb=>{pending=cb;send()}
 window.youyuReceive=(id,result,error)=>{
  const task=callbacks.get(id)
  if(!task)return
  callbacks.delete(id)
  error?task.reject(Error(error)):task.resolve(result)
 }
 window.youyuIOS=(action,data)=>new Promise((resolve,reject)=>{
  const id=++counter
  callbacks.set(id,{resolve,reject})
  queue.push({id,action,data});send()
 })
})()
