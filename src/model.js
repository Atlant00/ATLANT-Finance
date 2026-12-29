export const currencies=['RUB','USD','EUR','AMD','GEL','KZT','GBP','CNY','BYN','AED','TRY','UAH']
export const keys=['accounts','cats','goals','fixed','tx']
export const day=(d=new Date())=>[d.getFullYear(),... [d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0'))].join('-')
export const shift=(m,n)=>day(new Date(+m.slice(0,4),+m.slice(5)-1+n,1,12)).slice(0,7)
export const due=(m,n)=>m+'-'+String(Math.min(n,new Date(+m.slice(0,4),+m.slice(5),0).getDate())).padStart(2,'0')
export function check(ok,msg='Проверьте формат данных и связанные записи'){
 if(!ok)throw Error(msg)
}
export function cents(v){
 const s=String(v).trim().replace(',','.')
 check(/^-?\d{1,14}(\.\d{1,2})?$/.test(s),'Введите сумму с точностью до сотых')
 const [a,b='']=s.replace('-','').split('.')
 const n=Number(a+b.padEnd(2,'0'))
 check(Number.isSafeInteger(n),'Сумма слишком велика')
 return s.startsWith('-')?-n:n
}
export const decimal=n=>(n<0?'-':'')+Math.floor(Math.abs(n)/100)+'.'+String(Math.abs(n)%100).padStart(2,'0')
export function blank(){
 return {version:2,profile:'',accounts:[],tx:[],goals:[],fixed:[],cats:['Продукты','Транспорт','Дом','Здоровье','Другое','Зарплата','Прочие доходы'].map((name,i)=>({name,id:'cat'+i,value:0,type:i<5?'out':'in'}))}
}
export const photo=s=>typeof s==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(s)&&s.length<2000000
const validDate=s=>typeof s==='string'&&/^[1-9]\d{3}-\d\d-\d\d$/.test(s)&&day(new Date(s+'T12:00'))===s
export function validate(data){
 check([1,2].includes(data?.version)&&typeof data.profile==='string')
 check(!data.avatar||photo(data.avatar),'Неверный формат фотографии')
 let capacity=0
 const amount=n=>{
   check(Number.isSafeInteger(n))
   capacity+=Math.abs(n)
   check(Number.isSafeInteger(capacity),'Превышен предел точного расчёта')
 }
 const d={...data,version:2}
 const index={}
 for(const k of keys){
   check(Array.isArray(d[k]))
   const map=index[k]=new Map()
   d[k]=d[k].map(item=>{
     const x={...item}
     check(typeof x.id==='string'&&/^[a-zA-Z0-9_-]+$/.test(x.id)&&!map.has(x.id)&&typeof x.name==='string')
     map.set(x.id,x)
     amount(x.value)
     if(k!=='accounts')check(x.value>=0,'Сумма не может быть отрицательной')
     if(k==='accounts'||k==='goals'){
       x.currency??='RUB'
       check(currencies.includes(x.currency))
     }
     if(k==='goals'){
       amount(x.saved)
       check(x.value>0&&x.saved>=0&&(!x.date||validDate(x.date)))
     }
     if(k==='cats')check(['out','in'].includes(x.type))
     if(k==='fixed'||k==='tx'){
       check(x.archived==null||typeof x.archived==='boolean')
       check(x.fixedId==null||typeof x.fixedId==='string')
       if(k==='fixed'){
         x.type??='out'
         check(Number.isInteger(x.day)&&x.day>=1&&x.day<=31)
       }else check(validDate(x.date))
       check(x.value>0,'Сумма должна быть больше нуля')
       check(x.acc===''||index.accounts.has(x.acc))
       if(x.type==='goal'){check(k==='tx'&&x.acc&&index.accounts.has(x.acc)&&index.goals.has(x.goal),'Выберите счёт и цель');check(index.accounts.get(x.acc).currency===index.goals.get(x.goal).currency,'Валюты счёта и цели должны совпадать')}else if(x.type==='move'){
         check(k==='tx'&&x.acc&&x.to!==x.acc&&index.accounts.has(x.to),'Выберите два разных счёта')
         check(index.accounts.get(x.acc).currency===index.accounts.get(x.to).currency,'Валюты счетов должны совпадать')
       }else check(['out','in'].includes(x.type)&&index.cats.get(x.cat)?.type===x.type,'Выберите категорию нужного типа')
     }
     return x
   })
 }
 return d
}
export function ledger(d){
 const balances=new Map([['',0],...d.accounts.map(x=>[x.id,x.value])])
 const cur=new Map([['','RUB'],...d.accounts.map(x=>[x.id,x.currency])])
 const totals=new Map()
 const goalBalances=new Map(d.goals.map(x=>[x.id,x.saved]))
 for(const x of d.tx){
   balances.set(x.acc,balances.get(x.acc)+(x.type==='in'?x.value:-x.value))
   if(x.type==='move')balances.set(x.to,balances.get(x.to)+x.value)
  if(x.type==='goal')goalBalances.set(x.goal,goalBalances.get(x.goal)+x.value)
 }
 for(const [id,n] of balances){
   const c=cur.get(id)
   totals.set(c,(totals.get(c)||0)+n)
 }
 return {balances,goalBalances,cur,totals,history:[...d.tx].sort((a,b)=>b.date.localeCompare(a.date))}
}
export function flow(rows,period){
 let income=0,expense=0
 for(const x of rows)if(x.date.startsWith(period)){
   if(x.type==='in')income+=x.value
   if(x.type==='out')expense+=x.value
 }
 return {income,expense,net:income-expense}
}
