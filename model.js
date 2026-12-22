export const cats=['餐饮','交通','购物','居家','娱乐','话费','房租','还款','医疗','学习','其他'], incomes=['工资','奖金','兼职','理财','红包','其他']
export const fmt=n=>(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
export const cash=n=>'¥'+fmt(n)
export const id=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
export const day=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
export const shift=(date,n)=>new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10)
export const diff=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000
export function monthly(date,n,d=+date.slice(8)){
 let x=new Date(date.slice(0,7)+'-01')
 x.setUTCMonth(x.getUTCMonth()+n+1,0)
 x.setUTCDate(Math.min(d,x.getUTCDate()))
 return x.toISOString().slice(0,10)
}
export const sum=(l,k=x=>x.amount)=>l.reduce((s,x)=>s+k(x),0)
export const blank=()=>({v:1,pay:10,limit:0,daily:0,a:[{id:'a',name:'银行卡',amount:0},{id:'b',name:'微信钱包',amount:0},{id:'c',name:'支付宝',amount:0},{id:'e',name:'现金',amount:0}],t:[],f:[],d:[],g:[]})
export function balance(b,i){
 return b.a.find(a=>a.id===i).amount+sum(b.t,t=>t.to===i?t.amount:t.account===i?(t.type==='收入'?1:-1)*t.amount:0)
}
export const paid=(b,d)=>sum(b.t.filter(t=>t.debt===d.id))
export function schedule(b,today=day()){
 let next=monthly(today,0,b.pay)
 if(next<=today)next=monthly(today,1,b.pay)
 const days=diff(next,today), due=[],marked=new Set(b.t.filter(t=>t.fixed).map(t=>t.fixed+t.period))
 for(let x of [...b.f,...b.d]){
  const debt=b.d.includes(x),p=debt?paid(b,x):0
  if(debt && p>=x.amount)continue
  let i=debt?Math.floor(p/x.inst):0
  for(;i<3000;i++){
   const date=monthly(x.start,i)
   if(debt&&i*x.inst>=x.amount)break
   if(!debt&&marked.has(x.id+date))continue
   const amount=debt?Math.min(x.amount,(i+1)*x.inst)-Math.max(i*x.inst,p):x.amount
   due.push({date,amount,x,debt})
   if(date>=next)break
  }
 }
 due.sort((a,b)=>a.date.localeCompare(b.date))
 const pending=due.filter(x=>x.date<next),fixed=sum(pending),saved=sum(b.g,x=>x.saved)
 const variable=b.t.filter(t=>t.type==='支出'&&!t.fixed&&!t.debt&&t.date>shift(today,-30))
 const avg=b.daily||Math.round(sum(variable)/30)
 const living=avg*(days-1)+Math.max(0,avg-sum(variable.filter(t=>t.date===today)))
 const total=sum(b.a,a=>balance(b,a.id)),available=total-saved-fixed
 return {due,pending,fixed,saved,total,available,avg,living,days,next,left:available-living,per:Math.floor(available/days)}
}
export function validate(b,today=day()){
 function check(ok,msg='请检查账本数据和金额格式'){if(!ok)throw Error(msg)}
 const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=99999999999
 const date=s=>typeof s==='string'&&/^(19|20|21)\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&shift(s,0)===s
 const str=s=>typeof s==='string'&&s.length<=80
 check(b?.v===1&&money(b.limit)&&money(b.daily)&&Number.isInteger(b.pay)&&b.pay>0&&b.pay<=31)
 const ids=new Set(),periods=new Set()
 for(let k of ['a','t','d','g','f']){
  check(Array.isArray(b[k])&&b[k].length<20000)
  for(let x of b[k]){
   check(typeof x.id==='string'&&/^[a-zA-Z0-9-]{1,48}$/.test(x.id)&&!ids.has(x.id),'记录编号重复或无效')
   ids.add(x.id)
   check(typeof x.amount==='number'&&money(k==='a'?Math.abs(x.amount):x.amount)&&(x.amount>0||k==='a'),'请输入有效金额')
   if(k!=='t')check(str(x.name)&&x.name.trim(),'请填写名称')
   if(k==='d'||k==='f')check(date(x.start))
   if(k==='d')check(money(x.inst)&&x.inst>0&&x.inst<=x.amount&&paid(b,x)<=x.amount,'每期及已还金额不能超过债务总额')
   if(k==='g')check(money(x.saved)&&x.saved<=x.amount&&date(x.end),'已存金额不能超过目标')
   if(k==='f')check(cats.includes(x.cat))
  }
 }
 const acc=i=>b.a.some(a=>a.id===i)
 check(b.a.length>0&&new Set(b.a.map(a=>a.name)).size===b.a.length,'请保留至少一个账户，账户名称不可重复')
 for(let t of b.t){
  check(date(t.date)&&t.date<=today&&str(t.note)&&acc(t.account),'请检查日期和账户，已有流水的账户需先移走流水')
  check(['转账','支出','收入'].includes(t.type))
  if(t.type==='转账')check(acc(t.to)&&t.account!==t.to&&t.cat==='转账','请选择两个不同的账户')
  else check(!t.to&&(t.type==='支出'?cats:incomes).includes(t.cat))
  if(t.debt)check(t.type==='支出'&&t.cat==='还款'&&b.d.some(d=>d.id===t.debt),'请检查关联债务')
  if(t.fixed){
   const x=b.f.find(f=>f.id===t.fixed)
   check(!t.debt&&t.type==='支出'&&x&&date(t.period)&&!periods.has(t.fixed+t.period),'同一期账单不可重复入账')
   periods.add(t.fixed+t.period)
  }
 }
 check(new TextEncoder().encode(JSON.stringify(b)).length<=1750000,'账本接近容量上限，请先导出备份并整理旧流水')
 return b
}
