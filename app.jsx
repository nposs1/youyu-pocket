import {bindViewport} from './viewport.js'
import {api,android,scripted} from './store.js'
import {Install,download,installApp} from './install.jsx'
import React,{useState as state,useEffect,useLayoutEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,ArrowLeftRight,Wallet,CalendarClock,CreditCard,Target,ChartPie,Settings,CloudCheck,ChevronDown,ChevronRight,Plus,Eye,EyeOff,Bell,CalendarDays,X,Utensils,TrainFront,ShoppingBag,House,Gamepad2,Smartphone,Hospital,GraduationCap,Ellipsis,Banknote,BriefcaseBusiness,Gift,TrendingUp,Coins,ArrowDownLeft,ArrowUpRight,Scale,CloudUpload,Download,Upload,Check,Pencil,Trash2,TriangleAlert,Landmark,BookOpen,RefreshCw,SlidersHorizontal,Menu,LogOut,Info,WalletCards,PiggyBank,Clock3,ChartNoAxesCombined,Cloud,ReceiptText,Search,ArrowRightLeft} from 'lucide-react'
import {day,id,shift,monthly,fmt,cash,blank,cats,incomes,sum,schedule,paid,balance,validate,diff} from './model.js'
installApp()
const pages=['财务总览','收支明细','账户资产','固定支出','债务还款','存钱目标','预算管理','设置与备份']
const icons=[LayoutDashboard,ArrowLeftRight,Wallet,CalendarClock,CreditCard,Target,ChartPie,Settings]
const colors=['#3666fa','#29c6ac','#ffab54','#9577f8','#ff7991','#53b3ff','#5983d0','#f27455','#87b342','#de75ca','#a2afc7']
const catIcons=[Utensils,TrainFront,ShoppingBag,House,Gamepad2,Smartphone,House,CreditCard,Hospital,GraduationCap,Ellipsis,Banknote,Gift,BriefcaseBusiness,TrendingUp,Gift,Coins]
const mm=d=>+d.slice(5,7)+'月'+ +d.slice(8)+'日'
const current=()=>day().slice(0,7)
const cnMonth=s=>s.slice(0,4)+'年'+ +s.slice(5,7)+'月'
const signed=t=>t.type==='收入'?'+':t.type==='支出'?'-':''
const types=['支出','收入','转账']
function KeyboardDismiss(){
 return <button type="button" className="keyboardDismiss" aria-label="收起键盘" onPointerDown={e=>e.preventDefault()} onClick={e=>{
  const dialog=e.currentTarget.closest('dialog')
  dialog.querySelector('input:focus,textarea:focus,select:focus')?.blur()
 }}>收起</button>
}
function SymbolBox({icon:I,color='#3166fc'}){return <span className="symbol" style={{color,background:color+'17'}}><I size={20}/></span>}
function Category({name}){let i=[...cats,...incomes].indexOf(name);return <SymbolBox icon={catIcons[i]||ArrowLeftRight} color={i<0?'#647bba':i>10?'#12af88':colors[i]}/>}
function Seg({options,value,on}){return <div className="seg">{options.map(x=><button type="button" key={x} aria-pressed={value===x} onClick={()=>on(x)} className={value===x?'on':''}>{x}</button>)}</div>}
function Progress({v,color}){return <div className="track"><i style={{width:Math.min(100,Math.max(0,v))+'%',background:color}}/></div>}
function Empty({text='暂无记录'}){return <div className="empty"><ReceiptText size={30}/>{text}</div>}
function Dialog({children,title,close}){
 const ref=useRef()
 useLayoutEffect(()=>{
  const el=ref.current
  if(el.showModal)el.showModal();else el.setAttribute('open','')
  if(title==='记一笔')el.querySelector('[name=amount]')?.focus({preventScroll:true})
  const release=bindViewport(el)
  return ()=>{release();el.close?.()}
 },[])
 useEffect(()=>{
  const el=ref.current
  const alert=el.querySelector('.dialog > [role=alert]')
  if(!alert)return
  el.querySelector('input:focus,select:focus')?.blur()
  el.scrollTop=el.scrollHeight
 },[children])
 return <dialog aria-label={title} ref={ref} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget&&!e.currentTarget.querySelector("form"))close()}}><div className="dialog"><div className="head"><h2>{title}</h2><button aria-label="关闭" onClick={close}><X size={22}/></button></div>{children}</div></dialog>
}
function Chart({end,list,hide}){
 let [range,set]=state('近7天'),[tip,hover]=state(-1)
 const n=range==='近7天'?7:30, days=Array.from({length:n},(_,i)=>shift(end,i-n+1))
 const data=['收入','支出'].map(type=>days.map(d=>sum(list.filter(t=>t.date===d&&t.type===type))/100))
 let max=Math.max(4,...data.flat()),base=10**Math.floor(Math.log10(max/4)),step=Math.ceil(max/4/base)*base
 const x=i=>i*550/(n-1),y=v=>172-v*168/(step*4)
 function line(arr){
  return arr.map((v,i)=>i?'C'+(x(i)-x(1)*.52)+' '+y(arr[i-1])+' '+(x(i)-x(1)*.48)+' '+y(v)+' '+x(i)+' '+y(v):'M0 '+y(v)).join(' ')
 }
 return <section className="trend"><div className="head"><h2>收支趋势</h2><Seg value={range} options={['近7天','近30天']} on={v=>{hover(-1);set(v)}}/></div>
 <div className="legend"><span><i/>收入</span><span><i/>支出</span></div>
 <div className="plot" onPointerLeave={()=>hover(-1)} onPointerMove={e=>{let r=e.currentTarget.getBoundingClientRect();hover(Math.max(0,Math.min(n-1,Math.round((e.clientX-r.left)/r.width*(n-1)))))}}>
 {[0,1,2,3,4].map(i=><div className="gridLine" key={i} style={{bottom:(i*168/4/176*100+2.27)+'%'}}><span>{hide?'***':step*i>=10000?+(step*i/10000).toFixed(2)+'万':(step*i).toLocaleString()}</span></div>)}
 <svg viewBox="0 0 550 176" preserveAspectRatio="none">{data.map((arr,j)=>{
  let c=j?'var(--orange)':'var(--series)'
  return <g key={j}><defs><linearGradient id={'g'+j} x2="0" y2="1"><stop stopColor={c} stopOpacity=".20"/><stop offset="1" stopColor={c} stopOpacity=".012"/></linearGradient></defs><path d={line(arr)+' L550 172H0Z'} fill={'url(#g'+j+')'}/><path d={line(arr)} stroke={c} strokeWidth="3" fill="none" vectorEffect="non-scaling-stroke"/></g>
 })}</svg>
 {data.map((arr,j)=>arr.map((v,i)=>(n===7||tip===i)&&<i key={j+'-'+i} style={{left:x(i)/5.5+'%',top:y(v)/1.76+'%',borderColor:j?'var(--orange)':'var(--series)'}}/>))}
 {days.map((d,i)=>(n===7||[0,6,12,18,24,29].includes(i))&&<span className="xlabel" key={d} style={{left:x(i)/5.5+'%'}}>{d.slice(5).replace('-','/')}</span>)}
 {days[tip]&&<div className="tip" style={{left:'clamp(50px,'+x(tip)/5.5+'%, calc(100% - 64px))'}}>{mm(days[tip])}<br/>收入 {hide?'***':cash(Math.round(data[0][tip]*100))}<br/>支出 {hide?'***':cash(Math.round(data[1][tip]*100))}</div>}
 </div></section>
}
function categories(list,kind){
 const arr=(kind==='收入'?incomes:cats).map((name,i)=>({name,amount:sum(list.filter(t=>t.cat===name&&t.type===kind)),color:colors[i]})).filter(x=>x.amount).sort((a,b)=>b.amount-a.amount)
 return arr
}
function Ring({list,show,more,month}){
 let [kind,set]=state('支出')
 let rows=categories(list,kind),total=sum(rows),start=0
 if(rows.length>5)rows=[...rows.slice(0,4),{name:'其余',amount:sum(rows.slice(4)),color:'#a8b5ce'}]
 return <section className="ring"><div className="head"><h2><button className="ringSwap" aria-label="切换收入和支出分类" onClick={()=>set(kind==='支出'?'收入':'支出')}>{kind}分类<ArrowRightLeft size={16}/></button></h2><button className="quiet" onClick={()=>more(kind)}>查看全部 <ChevronRight size={16}/></button></div>
 <div className={'donutZone'+(show(total).length>11?' largeSum':'')}>{total?<><button className="donut" onClick={()=>set(kind==='支出'?'收入':'支出')} aria-label="切换收支分类"><svg viewBox="0 0 120 120">{rows.map(r=>{let o=start,a=r.amount/total*100;start+=a;return <circle key={r.name} cx="60" cy="60" r="50" pathLength="100" fill="none" stroke={r.color} strokeWidth="17" strokeDasharray={Math.max(.03,a-(rows.length===1?0:0.8))+' 100'} strokeDashoffset={-o} transform="rotate(-90 60 60)"/>})}</svg><div>{month===current()?'本月':+month.slice(5)+'月'}{kind}<strong>{show(total)}</strong></div></button>
 <div className="rank">{rows.map(r=><button key={r.name} onClick={()=>more(kind)}><i style={{background:r.color}}/>{r.name}<b>{show(r.amount)}</b><span>{Math.round(100*r.amount/total)}%</span></button>)}</div></>:<Empty text={'当月暂无'+kind}/>}</div></section>
}
const modes=['跟随系统','浅色','深色']
const preferenceKey='youyu.appearance'
function useAppearance(){
 const [mode,choose]=state(()=>{
  try{
   const saved=localStorage.getItem(preferenceKey)
   if(modes.includes(saved))return saved
  }catch{}
  return modes[0]
 })
 useLayoutEffect(()=>{
  const media=window.matchMedia?.('(prefers-color-scheme: dark)')
  const apply=()=>{
   const dark=mode==='深色'||(mode==='跟随系统'&&(android?window.YouyuAndroid.night():media?.matches))
   document.documentElement.dataset.theme=dark?'dark':'light'
   document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#0d1422':'#285cf7')
  }
  apply()
  if(android){window.addEventListener('nightchange',apply);return ()=>window.removeEventListener('nightchange',apply)}
  if(!media||mode!=='跟随系统')return
  if(media.addEventListener){
   media.addEventListener('change',apply)
   return ()=>media.removeEventListener('change',apply)
  }
  media.addListener?.(apply)
  return ()=>media.removeListener?.(apply)
 },[mode])
 function update(next){
  choose(next)
  try{localStorage.setItem(preferenceKey,next)}catch{}
 }
 return <section className="appearance"><h2>外观</h2><Seg options={modes} value={mode} on={update}/></section>
}
function App(){
 const appearance=useAppearance()
 const [book,B]=state(null),[rev,R]=state(0),[history,H]=state([]),[page,P]=state(()=>new URLSearchParams(location.search).get('action')==='details'?1:0),[month,M]=state(current),[today,T]=state(day),[hide,V]=state(false),[modal,D]=state(null),[msg,N]=state(''),[error,Err]=state(''),[busy,S]=state(false),[filter,F]=state({}),[offline,O]=state(false)
 const lock=useRef(false),timer=useRef(),upload=useRef(),requestNumber=useRef(0)
 const latestDay=useRef(today)
 const [resumeShortcut,shortcut]=state(()=>new URLSearchParams(location.search).get('action'))
 useEffect(()=>{
  if(!book||!resumeShortcut)return
  if(resumeShortcut==='record')open('t')
  if(['record','details'].includes(resumeShortcut))try{window.history.replaceState(null,'','/')}catch{}
  shortcut(null)
 },[book,resumeShortcut])
 const show=n=>hide?'••••':cash(n)
 function toast(m){clearTimeout(timer.current);N(m);timer.current=setTimeout(()=>N(''),3000)}
 async function sync(force=false){
  if(lock.current)return
  const request=++requestNumber.current
  try{
   let r=await api()
   if(lock.current||request!==requestNumber.current)return
   if(force||!modal&&r.rev>rev){B(r.book);R(r.rev);Err('')}
   if(!modal&&r.rev>=rev)H(r.history)
   O(false)
  }catch(e){if(request===requestNumber.current){O(true);if(!book)Err(e.message||'无法加载本机账本')}}
 }
 useEffect(()=>{sync(true)},[])
 useLayoutEffect(()=>{
  let fn=()=>{
   if(document.hidden)return
   const now=day(),prior=latestDay.current
   if(prior!==now){
    M(m=>m===prior.slice(0,7)?now.slice(0,7):m)
    T(now);latestDay.current=now
   }
   sync()
  }
  document.addEventListener('visibilitychange',fn)
  window.addEventListener('focus',fn);window.addEventListener('online',fn);window.addEventListener('pageshow',fn);let t=setInterval(fn,60000)
  return ()=>{document.removeEventListener('visibilitychange',fn);window.removeEventListener('focus',fn);window.removeEventListener('online',fn);window.removeEventListener('pageshow',fn);clearInterval(t)}
 },[modal,rev,book])
 function open(k,params={}){if(lock.current)return;requestNumber.current++;Err('');D(k?{k,...params}:null)}
 function go(i,filter={}){if(lock.current)return;P(i);F(filter);open();window.scrollTo(0,0)}
 async function save(b,op='save',init=false){
  if(lock.current)return
  try{
   validate(b);Err('')

   requestNumber.current++;lock.current=true;S(true)
   let r=await api({op,rev,...(op==='backup'?{}:{book:b})})
   R(r.rev);B(b);D(null);toast(op==='backup'?'本机备份已创建':op==='restore'?'账本已恢复':'已存到本机');O(false)
   if(r.history)H(r.history)
  }catch(e){Err(e.message||'保存失败，请检查可用空间')}
  finally{lock.current=false;S(false)}
 }
 useLayoutEffect(()=>{
  window.youyuShortcut=action=>{
   if(!book||modal||lock.current)return
   if(action==='record')open('t')
   if(action==='details')go(1)
  }
  window.youyuBack=()=>{
   if(modal){open();return true}
   if(page){go(0);return true}
   return false
  }
  const exported=e=>toast(e.detail)
  window.addEventListener('exported',exported)
  return ()=>{delete window.youyuBack;delete window.youyuShortcut;window.removeEventListener('exported',exported)}
 },[page,modal,book])
 if(!book)return <div className="loading"><img width="52" src="/logo.svg"/>{error||'正在加载本机账本…'}{error&&<button className="primary" onClick={()=>sync(true)}>重新加载</button>}</div>
 const b=book,s=schedule(b,today),list=b.t.slice().sort((a,b)=>b.date.localeCompare(a.date)),monthList=list.filter(t=>t.date.startsWith(month)),income=sum(monthList.filter(t=>t.type==='收入')),expense=sum(monthList.filter(t=>t.type==='支出')),spent=sum(b.t.filter(t=>t.date.startsWith(current())&&t.type==='支出'))
 const end=month===current()?today:shift(monthly(month+'-01',1),-1)
 const acc=i=>b.a.find(a=>a.id===i)?.name
 let alerts=[]
 if(s.left<0)alerts.push({title:'发薪前预计资金不足',text:'预计缺口 '+show(-s.left),click:()=>open('forecast')})
 if(b.limit&&spent>=b.limit*.8)alerts.push({title:spent>=b.limit?'本月预算已用完':'本月预算已用超八成',text:'已用 '+show(spent),click:()=>go(6)})
 for(let item of s.due.filter(q=>diff(q.date,today)<=7))alerts.push({title:item.x.name,text:(item.date<today?'已逾期 · ':item.date===today?'今天 · ':'')+mm(item.date)+' 到期',amount:item.amount,click:()=>pay(item.debt?s.due.find(z=>z.x===item.x):item),item})
 for(let g of b.g.filter(g=>g.end<=today&&g.saved<g.amount))alerts.push({title:g.name,text:'目标到期，还差 '+show(g.amount-g.saved),click:()=>go(5)})
 function pay(item){open('t',{item,x:{date:today,account:b.a[0].id,amount:item.amount,type:'支出',note:item.x.name,cat:item.debt?'还款':item.x.cat,...(item.debt?{debt:item.x.id}:{fixed:item.x.id,period:item.date})}})}
 function start(){if(!rev)open('start')}
 function newT(){open('t')}
 function nav(i){const Icon=icons[i];return <button key={i} className={page===i?'active':''} onClick={()=>go(i)}><Icon size={21}/>{pages[i]}</button>}
 function add(k,label){return <button className="soft" onClick={()=>open(k)}><Plus size={18}/>{label}</button>}
 function rows(data){
  return data.length?data.map(t=><button key={t.id} className="row tx" onClick={()=>open('t',{x:t})}>
  <Category name={t.cat}/><div className="grow"><b>{t.type==='转账'?acc(t.account)+' → '+acc(t.to):t.note||t.cat}</b><small>{t.cat}<span className="phone-date"> · {t.type!=='转账'?acc(t.account)+' · ':''}{t.date.startsWith(today.slice(0,4))?mm(t.date):t.date}</span></small></div><span className="desktop">{acc(t.account)}</span><span className="desktop">{t.date===today?'今天':t.date===shift(today,-1)?'昨天':mm(t.date)}</span><strong className={t.type==='收入'?'green':t.type==='转账'?'blue':''}>{signed(t)}{show(t.amount)}</strong></button>):<Empty text="暂无流水，点击「记一笔」添加"/>
 }
 function reminders(n){return alerts.length?alerts.slice(0,n).map((a,i)=><button key={i} className="row" onClick={a.click}><SymbolBox icon={a.item?a.item.debt?CreditCard:a.item.x.cat==='话费'?Smartphone:CalendarClock:TriangleAlert} color={a.item?.debt?'#8e69f8':a.item?'#3265f8':'#f59138'}/><div className="grow"><b>{a.title}</b><small>{a.text}</small></div>{a.amount&&<b>{show(a.amount)}</b>}<ChevronRight size={16}/></button>):<Empty text="未来 7 天暂无提醒"/>}
 function forecast(){return <section className="forecast"><div className="head"><h2>发薪前预测</h2><button className="badge" onClick={()=>open('settings')}><CalendarDays size={15}/>距发薪 {s.days} 天</button></div>
 <button className="pred" onClick={()=>open('forecast')}>预计可保留 <Info size={15}/></button><strong className={'big '+(s.left<0?'red':'blue')}>{show(s.left)}</strong>
 <div className="line"><span>待付固定支出及还款</span><b>{show(s.fixed)}</b></div>
 <div className="line"><span>每日可用预算</span><b>{show(Math.max(0,s.per))}</b></div></section>}
 function overview(){return <div className="overview">
 <section className="hero"><div className="asset">当前总余额 (元) <button aria-label={hide?'显示金额':'隐藏金额'} onClick={()=>V(!hide)}>{hide?<EyeOff size={19}/>:<Eye size={19}/>}</button></div><button className={'total'+(!hide&&fmt(s.total).length>=12?' longTotal':'')} onClick={()=>go(2)}>{hide?'••••••':fmt(s.total)}</button>
 <div className={'metrics'+([income,expense,income-expense].some(n=>show(n).length>=12)?' longAmounts':'')}>{[[ArrowDownLeft,'收入',income],[ArrowUpRight,'支出',expense],[Scale,'结余',income-expense]].map(([I,name,n],i)=><button key={i} onClick={()=>go(1,{type:i===2?'':name})}><span><i><I size={14}/></i>{month===current()?'本月':+month.slice(5)+'月'}{name}</span><b>{show(n)}</b></button>)}</div></section>
 <section className="quick">{['餐饮','交通','购物','转账'].map(name=><button key={name} onClick={()=>open('t',name==='转账'?{type:'转账'}:{x:{cat:name}})}><Category name={name}/>{name}</button>)}</section>
 {rev===0&&<section className="first"><h2>开始记账</h2><p>直接点下方「＋」记第一笔，或先填各账户余额。</p><div className="actions"><button className="primary" onClick={start}>设置初始余额</button><button className="soft" onClick={()=>upload.current.click()}>导入账本</button></div></section>}
 {forecast()}<Chart end={end} list={list} hide={hide}/><Ring month={month} list={monthList} show={show} more={type=>open('stats',{type})}/>
 <section className="recent"><div className="head"><h2>近期明细</h2><button className="quiet" onClick={()=>go(1)}>全部明细 <ChevronRight size={16}/></button></div>{rows(monthList.slice(0,5))}</section>
 <section><div className="head"><h2>预算与提醒</h2><button className="quiet" onClick={()=>go(6)}>预算管理 <ChevronRight size={16}/></button></div>{budget()}{reminders(3)}</section></div>}
 function budget(){return b.limit?<div className="budget"><div className="line"><b>本月预算</b><b className={spent>=b.limit*.8?'red':'blue'}>{Math.floor(spent/b.limit*100)}%</b></div><Progress v={spent/b.limit*100} color={spent>=b.limit*.8?'#ff9952':''}/><div className="line"><span>已用 {show(spent)}</span><span>共 {show(b.limit)}</span></div></div>:<button onClick={()=>open('settings')} className="soft">设置月度预算</button>}
 function details(){
  let fl=(k,v)=>F({...filter,[k]:v}), data=(filter.all?list:monthList).filter(t=>(!filter.account||[t.account,t.to].includes(filter.account))&&(!filter.type||t.type===filter.type)&&(!filter.cat||filter.cat===t.cat)&&(!filter.q||(t.date+t.note+t.cat+acc(t.account)+fmt(t.amount).replaceAll(',','')).includes(filter.q)))
  return <section><div className="filters"><input type="search" value={filter.q||''} placeholder="搜索备注、金额或日期" onChange={e=>fl('q',e.target.value)}/>
  <select aria-label="时间范围" value={filter.all||''} onChange={e=>fl('all',e.target.value)}><option value="">{cnMonth(month)}</option><option value="1">全部日期</option></select>
  <select aria-label="收支类型" value={filter.type||''} onChange={e=>F({...filter,type:e.target.value,cat:''})}><option value="">全部类型</option>{types.map(t=><option key={t}>{t}</option>)}</select>
  <select aria-label="分类" value={filter.cat||''} onChange={e=>fl('cat',e.target.value)}><option value="">全部分类</option>{[...new Set(filter.type==='支出'?cats:filter.type==='收入'?incomes:filter.type==='转账'?['转账']:[...cats,...incomes,'转账'])].map(t=><option key={t}>{t}</option>)}</select>
  <select aria-label="筛选账户" value={filter.account||''} onChange={e=>fl('account',e.target.value)}><option value="">全部账户</option>{b.a.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button className="link" onClick={()=>F({})}>重置</button></div>
  <div className="summary">共 {data.length} 笔　收入 {show(sum(data.filter(t=>t.type==='收入')))}　支出 {show(sum(data.filter(t=>t.type==='支出')))}</div>{rows(data)}</section>
 }

 const names={a:'账户',g:'存钱目标',f:'固定支出',d:'债务'}
 function plans(){
  let k=['','','a','f','d','g'][page],title=names[k]
  let descriptions={a:'总余额 '+show(s.total)+'　扣除未还债务后 '+show(s.total-sum(b.d,d=>d.amount-paid(b,d))),d:'剩余待还 '+show(sum(b.d,d=>d.amount-paid(b,d)))+'　按固定月供计算，请将利息计入债务总额。',g:'已预留 '+show(s.saved)+'　存入目标后会减少可用预算，账户总余额保持不变。',f:'每月合计 '+show(sum(b.f))+'　确认支付后才会记入实际支出。'}
  return <><section><div className="head"><h2>{title}管理</h2>{add(k,'新增'+title)}</div><p>{descriptions[k]}</p>{k==='a'&&<button className="link" onClick={()=>open('t',{type:'转账'})}><ArrowLeftRight size={17}/>账户间转账</button>}</section>
  <div className="cards">{b[k].map(x=>{
   let due=s.due.find(q=>q.x.id===x.id),p=k==='g'?x.saved:k==='d'?paid(b,x):0
   return <section key={x.id}><div className="head"><h2><SymbolBox icon={icons[page]}/>{x.name}</h2><button aria-label="编辑" onClick={()=>open(k,{x})}><Pencil size={18}/></button></div>
   <strong className="big">{show(k==='a'?balance(b,x.id):k==='d'?x.amount-p:k==='g'?p:x.amount)}</strong>
   {(k==='g'||k==='d')&&<><Progress v={p/x.amount*100}/><p>{k==='d'?'已还':'已存'} {show(p)} / {show(x.amount)}　{Math.floor(p/x.amount*100)}%</p></>}
   {k==='a'&&<><p>初始余额 {show(x.amount)}</p><button className="soft" onClick={()=>go(1,{account:x.id,all:'1'})}>查看流水</button></>}
   {k==='g'&&<><p>目标日期 {x.end} · {p===x.amount?'已达成':today>=x.end?'已到期':'每天需存 '+show(Math.ceil((x.amount-p)/diff(x.end,today)))}</p><button className="soft" onClick={()=>open('deposit',{x})}>存入或取出</button></>}
   {due&&<><p className={due.date<today?'red':''}>{due.date<today?'已逾期':'下次应付'} {due.date} · {show(due.amount)}</p><button className="soft" onClick={()=>pay(due)}>{k==='d'?'记录还款':'确认支付'}</button></>}
   {k==='d'&&due&&<button className="link schedule" onClick={()=>open('instalments',{x})}>还款计划</button>}
   {k==='d'&&!due&&<p className="green">已全部还清</p>}</section>})}</div>
   {!b[k].length&&<section><Empty text={'还没有'+title+'，点击上方按钮新增'}/></section>}
   {(k==='d'||k==='f')&&<section><h2>支付记录</h2>{rows(list.filter(t=>k==='d'?t.debt:t.fixed))}</section>}</>
 }
 async function exportBook(){
  try{await download(b,'有余记账-'+today+'-v'+rev+'.json')}
  catch(e){if(e.name!=='AbortError')toast('导出失败，请检查文件权限和存储空间')}
 }
 async function restore(src){
  try{
   if(src.size>1800000)throw Error()
   const data=validate(typeof src==='string'?await api(null,src):JSON.parse(await src.text()))
   open('restore',{data})
  }catch(e){toast('未能读取备份，请选择完整的有余记账 JSON 文件。')}
 }
 function settings(){
  return <>{appearance}
  <section><div className="head"><h2>本机账本</h2><button className="soft" onClick={()=>open('settings')}><SlidersHorizontal size={17}/>预算设置</button></div>
  <p>人民币 · 北京时间 · 每月 {b.pay} 日发薪</p><p>共 {b.t.length} 笔流水，仅保存在这台设备。卸载或清除数据前请导出备份。</p></section>
  <section><h2>导出与换机</h2><p>保存完整账本到「文件」，可在另一台手机或网页版恢复。JSON 文件含明文财务信息，请妥善保管。</p>
  <div className="actions"><button className="soft" onClick={exportBook}><Download size={18}/>导出备份</button><button className="soft" onClick={()=>upload.current.click()}><Upload size={18}/>从文件恢复</button></div></section>
  <Install/>
  <section><div className="head"><h2>本机历史版本</h2><button disabled={busy} className="soft" onClick={()=>save(b,'backup')}><Clock3 size={18}/>立即备份</button></div>
  <p>本机保留最近 7 份修改前版本、10 份手动备份和 3 份恢复前备份。恢复会覆盖当前账本。</p>
  {history.map(x=><button className="row" key={x.id} onClick={()=>restore(x.id)}><SymbolBox icon={Clock3}/><div className="grow"><b>{x.label}</b><small>{new Date(x.created).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})}</small></div><span className="link">恢复</span></button>)}</section></>
 }
 function stats(kind){let data=categories(monthList,kind)
 return <><Seg value={kind} on={type=>open('stats',{type})} options={['支出','收入']}/><p>{cnMonth(month)} · 总{kind} {show(sum(data))}</p>
 {data.length?data.map(x=><button className="row" key={x.name} onClick={()=>go(1,{type:kind,cat:x.name})}><Category name={x.name}/><div className="grow">{x.name}<Progress v={100*x.amount/sum(data)} color={x.color}/></div>{show(x.amount)}<ChevronRight size={16}/></button>):<Empty/>}</>}
 function editor({k,x={},type}){
  const old=!!x.id
  function submit(v,identity){
   try{
    if(k==='settings')return save({...b,...v})
    let next
    if(k==='deposit'){
     const saved=x.saved+(v.action==='存入'?1:-1)*v.amount
     if(v.amount<=0||saved<0||saved>x.amount)throw Error('请检查金额，存款应介于零和目标金额之间')
     if(v.action==='存入'&&v.amount>s.available)throw Error('扣除到期账单后可用余额不足')
     next={...b,g:b.g.map(g=>g===x?{...g,saved}:g)}
    }else{
     let row={...x,...v,id:x.id||identity}
     if(k==='t'){
      if(row.type!=='转账')delete row.to
      if(row.type==='转账')row.cat='转账'
      if(!x.fixed&&!x.debt&&row.cat!=='还款')delete row.debt
      if(row.debt&&row.amount>b.d.find(d=>d.id===row.debt).amount-sum(b.t.filter(t=>t.debt===row.debt&&t.id!==row.id)))throw Error('还款金额超过剩余债务')
     }
     next={...b,[k]:old?b[k].map(y=>y.id===x.id?row:y):[row,...b[k]]}
     validate(next)
     if(k==='t'&&row.type==='转账'&&b.t.some(t=>t.id!==row.id&&t.type==='转账'&&t.amount===row.amount&&t.date===row.date&&t.account===row.account&&t.to===row.to))return open('duplicate',{data:next})
    }
    save(next)
   }catch(e){Err(e.message)}
  }
  function remove(){
   let data={...b,[k]:b[k].filter(y=>y.id!==x.id)}
   if(k==='f'||k==='d')data.t=b.t.map(t=>{
    if(t.debt===x.id||t.fixed===x.id){let {debt,fixed,period,...rest}=t;return rest}
    return t})
   try{validate(data);open('delete',{data})}catch(e){Err(e.message)}
  }
  return <Editor {...{b,k,x,type,old,submit,remove,busy,today}}/>
 }
 const k=modal?.k,x=modal?.x
 const titles={instalments:'还款计划',menu:'更多功能',settings:'预算设置',deposit:'调整目标存款',start:'设置初始余额',duplicate:'检测到相同转账',restore:'恢复备份',delete:'删除确认',forecast:'发薪前预测',stats:'分类统计',alerts:'提醒中心',month:'选择月份',t:x?.id?'编辑流水':x?.debt?'记录还款':x?.fixed?'支付固定账单':'记一笔'}
 const content=()=>{
  if(k==='instalments'){
   const done=paid(b,x),first=Math.floor(done/x.inst),count=Math.ceil(x.amount/x.inst)
   return <><h2>{x.name}</h2><p>剩余 {count-first} 期 · 共 {show(x.amount-done)}，按到期先后抵扣。{count-first>120?'仅展示最近 120 期。':''}</p>
   {Array.from({length:Math.min(120,count-first)},(_,i)=>{let n=i+first,date=monthly(x.start,n)
    return <div className="row" key={n}><span>第 {n+1} 期</span><div className={'grow '+(date<today?'red':'')}>{date}</div><b>{show(Math.min(x.amount,(n+1)*x.inst)-Math.max(n*x.inst,done))}</b></div>})}</>
  }
  if(k==='menu')return <div className="menulist">{pages.map((_,i)=>nav(i))}</div>
  if(k==='stats')return stats(modal.type)
  if(k==='alerts')return reminders()
  if(k==='month')return <form onSubmit={e=>{e.preventDefault();const m=e.target.elements.m.value;if(m<'1900-01'||m>current())return Err('请在 1900 年 1 月和本月之间选择');M(m);F({...filter,all:''});open()}}><input aria-label="账单月份" name="m" type="month" pattern="[0-9]{4}-(0[1-9]|1[0-2])" placeholder="年-月，如 2026-06" defaultValue={month} min="1900-01" max={current()} required/><div className="actions"><button type="button" className="soft" onClick={()=>{M(current());F({...filter,all:''});open()}}>回到本月</button><button className="primary">确定</button></div></form>
  if(k==='forecast')return <><p>下个发薪日 {s.next}，预计保留金额不含当天工资。计算范围从今天到发薪前一天。</p>
  {[['当前总余额',s.total],['扣除存钱目标已存金额',-s.saved],['扣除尚未支付的固定支出及还款',-s.fixed],['扣除预计日常开销',-s.living],['预计可保留',s.left],['每日可用预算',Math.max(s.per,0)]].map(([n,v])=><div key={n} className="line"><span>{n}</span><b>{show(v)}</b></div>)}
  <p>日常开销按{b.daily?'自定金额':'近 30 天日均支出（不含关联账单及还款）'} {show(s.avg)} 估算，今天已花的部分不重复预留。每日预算为扣除存款及待付账单后的余额除以剩余天数。</p>
  <button className="primary" onClick={()=>open('settings')}>调整预算</button></>
  if(['start','duplicate','restore','delete'].includes(k))return <><p>{{start:'请填写各账户的当前余额，留空按 0 元计算。之后可在账户资产中修改。',duplicate:'同一天已有一笔转出账户、转入账户和金额完全相同的转账。请核实是否为另一笔独立交易。',restore:'备份内有 '+modal.data?.t.length+' 笔流水。恢复会替换当前账本，不会合并记录。系统会先保留一份恢复前备份。',delete:'确定删除这条记录？删除计划会保留已支付的流水，删除流水会重新计算余额和关联计划。'}[k]}</p>
  {k==='start'?<form onSubmit={e=>{e.preventDefault();let data=blank();data.pay=Number(e.target.elements.pay.value);data.a.forEach(a=>a.amount=Math.round(Number(e.target.elements[a.id].value)*100));M(current());F({});save(data,'save',true)}}>{blank().a.map(a=><label key={a.id}>{a.name} (元)<input name={a.id} type="number" inputMode="decimal" step=".01" placeholder="0.00"/></label>)}<label>每月发薪日<input required name="pay" type="number" inputMode="numeric" min="1" max="31" defaultValue="10"/></label><div className="actions"><KeyboardDismiss/><button className="primary" disabled={busy}>开始记账</button></div></form>:
  <div className="actions"><button className="soft" onClick={()=>open()}>取消</button><button disabled={busy} className="primary" onClick={()=>save(modal.data,k==='restore'?'restore':'save')}>{k==='duplicate'?'确认另记一笔':k==='restore'?'确认恢复':'确认删除'}</button></div>}</>
  return editor(modal)
 }
 return <><aside><div className="logo"><img src="/logo.svg"/>有余记账</div>
 <nav>{[0,1,2].map(nav)}<hr/>{[3,4,5,6].map(nav)}</nav>
 <div className="bottom">{nav(7)}</div></aside>
 <input type="file" hidden ref={upload} accept=".json,application/json,text/plain" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)restore(f)}}/>
 <main><header><h1>{pages[page]}</h1><span className="device-mark">本机</span><div className="tools">
 {page<=1&&<button className="month" onClick={()=>open('month')}><CalendarDays size={18}/>{cnMonth(month)}<ChevronDown size={16}/></button>}
 <button className="bell" aria-label="提醒中心" onClick={()=>open('alerts')}><Bell size={21}/>{alerts.length>0&&<i/>}</button><button className="primary desktop" onClick={newT}><Plus size={21}/>记一笔</button></div></header>
 {offline&&<p className="red">无法读取本机存储，请检查剩余空间并重新打开。</p>}{!modal&&error&&<p className="red">{error}</p>}
 {page===0&&<Install compact/>}
 {page===0?overview():page===1?details():page<=5?plans():page===6?<><div className="cards"><section><div className="head"><h2>月度预算</h2><button onClick={()=>open('settings')} className="link">编辑预算</button></div>{budget()}<p>支出达到月预算的 80% 和 100% 时将显示站内提醒。</p></section>{forecast()}</div><section><div className="head"><h2>发薪前待付</h2><button className="link" onClick={()=>open('forecast')}>查看计算方式</button></div>{s.pending.length?s.pending.map(q=><button key={q.x.id+q.date} className="row" onClick={()=>pay(q.debt?s.due.find(z=>z.x===q.x):q)}><Category name={q.x.cat||'还款'}/><div className="grow">{q.x.name}<small>{q.date}</small></div>{show(q.amount)}</button>):<Empty/>}</section></>:settings()}
 </main>
 <footer>{[0,1,-1,5,8].map(i=>i<0?<button key={i} className="fab" aria-label="记一笔" onClick={newT}><Plus size={27}/></button>:i===8?<button key={i} onClick={()=>open('menu')}><Menu size={21}/>更多</button>:nav(i))}</footer>
 {modal&&<Dialog title={titles[k]||((x?'编辑':'新增')+names[k])} key={k} close={()=>open()}>{content()}{error&&<div role="alert" className="red">{error}</div>}</Dialog>}
 {msg&&<div className="toast" role="status">{msg}</div>}</>
}

function Editor({b,k,x,type,old,submit,remove,busy,today}){
 const [kind,K]=state(x.type||type||'支出'),[category,C]=state(x.cat||'餐饮'),[account,A]=state(x.account||b.a[0].id)
 const linked=x.debt||x.fixed
 const [identity]=state(id)
 function field(label,key,defaultValue='',typ='text',extra={}){
  return <label key={key}>{label}<input type={typ} name={key} maxLength={80} defaultValue={defaultValue} required {...extra}/></label>
 }
 function money(label,key='amount',obj=x,zero=false){
  return field(label+' (元)',key,obj[key]!=null?obj[key]/100:'','number',{placeholder:'0.00',min:k==='a'?undefined:zero?0:.01,max:999999999.99,step:'.01',inputMode:'decimal',enterKeyHint:'done'})
 }
 function select(label,key,opts,def,extra={}){
  return <label>{label}<select name={key} defaultValue={def} {...extra}>{opts.map(y=><option key={y.id??y} value={y.id??y}>{y.name??y}</option>)}</select></label>
 }
 function change(v){K(v);C(v==='收入'?incomes[0]:v==='转账'?'转账':cats[0])}
 function handle(e){
  e.preventDefault()
  let v=Object.fromEntries(new FormData(e.target))
  for(let key in v) v[key]=['amount','inst','saved','limit','daily'].includes(key)?Math.round(Number(v[key])*100):key==='pay'?Number(v[key]):v[key].trim()
  if(k==='t'){
   v.type=kind;v.cat=category
   if(v.debt==='')delete v.debt
  }
  submit(v,identity)
 }
 return <form onSubmit={handle}>
 {k==='t'?<>
 {!linked&&<Seg options={types} value={kind} on={change}/>}
 {linked&&<b>{x.note} · {x.debt?'债务还款':'固定支出 '+x.period}</b>}
 {money('金额')}
 {kind!=='转账'&&!linked&&<div className="categories">{(kind==='收入'?incomes:cats).map(c=><button key={c} aria-pressed={c===category} className={c===category?'chosen':''} type="button" onClick={()=>C(c)}><Category name={c}/>{c}</button>)}</div>}
 {category==='还款'&&!linked&&b.d.length>0&&select('关联债务','debt',[{id:'',name:'不关联'},...b.d.filter(d=>paid(b,d)<d.amount)],'')}
 {!linked&&kind==='支出'&&b.f.some(f=>f.cat===category)&&<small>如需核销固定账单，请从「固定支出」确认支付，避免重复预留。</small>}
 {kind==='转账'&&b.a.length<2&&<p role="alert" className="red">转账至少需要两个账户，请先到“账户资产”新增账户。</p>}
 <div className="pair">{select(kind==='转账'?'转出账户':'账户','account',b.a,account,{onChange:e=>A(e.target.value)})}
 {kind==='转账'&&select('转入账户','to',b.a.filter(a=>a.id!==account),x.to,{required:true})}
 {field('日期','date',x.date||today,'date',{max:today,className:'txnDate'})}</div>
 {kind==='转账'&&<small>只登记一次，同时更新两个账户，不计入收支。</small>}
 {field('备注','note',x.note||'','text',{placeholder:'可选',required:false})}
 </>:k==='settings'?<>
 {field('每月发薪日','pay',b.pay,'number',{min:1,max:31})}{money('月度支出预算','limit',b,true)}{money('每日预计日常开销','daily',b,true)}
 <small>短月发薪按月末计算。月预算填 0 关闭提醒，每日开销填 0 按近 30 天实际支出估算。发薪日当天按下一周期预测，请及时登记工资。</small>
 </>:k==='deposit'?<>{select('操作','action',['存入','取出'],'存入')}{money('金额','amount',{})}<small>调整已预留存款，不生成收支流水。</small></>:<>
 {field('名称','name',x.name||'')}
 {k==='f'&&select('分类','cat',cats,x.cat||'房租')}
 {money(({a:'初始余额',d:'债务总额（含利息）',f:'每月金额',g:'目标金额'})[k])}
 {k==='a'&&<small>当前余额由初始余额和历史流水计算。调整初始余额不会新增流水。</small>}
 {k==='d'&&money('每月还款金额','inst')}
 {['d','f'].includes(k)&&<>{field('首次应付日期','start',x.start||today,'date',{readOnly:old&&b.t.some(t=>t.fixed===x.id)})}<small>按首次日期每月重复，若当月没有该日则取月末。{k==='d'?'还款按最早未清期数抵扣。':'关联支付按整期核销。'}</small></>}
 {k==='g'&&<>{money('已存金额','saved',{saved:x.saved||0},true)}{field('目标日期','end',x.end||monthly(today,3),'date')}</>}
 </>}
 <div className="actions"><KeyboardDismiss/>{old&&k!=='deposit'&&<button type="button" className="red" disabled={busy} onClick={remove}><Trash2 size={17}/>删除</button>}<button disabled={busy||(kind==='转账'&&b.a.length<2)} className="primary">{busy?'保存中…':k==='t'&&!old?'确认记账':'保存'}</button></div>
 </form>
}
createRoot(document.querySelector('#root')).render(<App/>)
