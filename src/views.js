import {day,shift,photo,due,decimal} from './model.js'
const paths=["M3 10Q3 9 4 8L10 3Q12 1.5 14 3L20 8Q21 9 21 10V19Q21 21 19 21H15V15Q15 14 14 14H10Q9 14 9 15V21H5Q3 21 3 19Z","M3 7H21L17 3M21 17H3L7 21","M6 4.5H18Q22 4.5 22 8.5V15.5Q22 19.5 18 19.5H6Q2 19.5 2 15.5V8.5Q2 4.5 6 4.5ZM2 10H22M6 15H10","M3 19V13a2 2 0 0 1 4 0v6a2 2 0 0 1-4 0ZM10 19V5a2 2 0 0 1 4 0v14a2 2 0 0 1-4 0ZM17 19V9a2 2 0 0 1 4 0v10a2 2 0 0 1-4 0Z"];

paths.push('M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0','M4 12h16M12 4v16')
export const icon=i=>'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'
export const tabs=['Главная','Транзакции','Счета','Статистика','Профиль']
export const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const symbolsUI={'‹':['Предыдущий месяц','M15 5l-7 7 7 7'],'›':['Далее','M9 5l7 7-7 7'],'×':['Закрыть','M6 6l12 12M18 6L6 18'],'↻':['Синхронизация','M20 5v6h-6M20 11a8 8 0 1 0-2 7'],'↑':['Импорт','M12 16V4m-6 6 6-6 6 6M4 16v4h16v-4'],'↓':['Экспорт','M12 4v12m-6-6 6 6 6-6M4 16v4h16v-4']}
const glyph=(s,a='')=>{
 if(!Object.hasOwn(symbolsUI,s))return s
 const [title,path]=symbolsUI[s]
 return '<svg class="glyph" role="img" aria-label="'+(a==='next'?'Следующий месяц':title)+'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
}
export const btn=(act,t,id='',cls='soft')=>'<button type="button" class="'+cls+'" data-act="'+act+'" data-id="'+esc(id)+'">'+glyph(t,act)+'</button>'
export const options=(pairs,v)=>pairs.map(([key,t])=>'<option value="'+esc(key)+'" '+(key===v?'selected':'')+'>'+esc(t)+'</option>').join('')
export const types=[['out','Расход'],['in','Доход'],['move','Перевод']]
export const avatar=s=>'<span class="avatar">'+(photo(s)?'<img alt="" src="'+s+'">':icon(4))+'</span>'
const symbols={RUB:'₽',EUR:'€',USD:'$',AMD:'֏'}
export function money(n,c){
 const [a,b]=decimal(n).split('.')
 return a.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(b==='00'?'':'.'+b)+' '+(symbols[c]||c)
}
const title=(t,action='')=>'<div class="section"><h2>'+t+'</h2>'+action+'</div>'
const pane=h=>'<section class="pane">'+h+'</section>'
const empty=t=>'<p class="void">'+t+'</p>'
const row=(a,id,t,n,sub='',tail='')=>btn(a,'<span>'+t+'<small>'+sub+'</small></span><b>'+glyph(n)+'<small>'+tail+'</small></b>',id,'entry')
const progress=(v,max)=>'<progress max="'+Math.max(1,max)+'" value="'+Math.min(v,max)+'"></progress>'
const monthName=new Intl.DateTimeFormat('ru',{month:'long'})
const label=m=>monthName.format(new Date(m+'-01T12:00')).replace(/^./,w=>w.toUpperCase())+' '+m.slice(0,4)
const searchText=new WeakMap()
function matches(x,u,q){
 let text=searchText.get(x)
 if(text===undefined){
   text=[x.name,u.names.get(x.cat),u.names.get(x.acc),u.names.get(x.to),u.names.get(x.goal),x.date,decimal(x.value),money(x.value,'RUB').split(' ')[0]].join(' ').toLowerCase()
   searchText.set(x,text)
 }
 return text.includes(q)
}
export function listing(d,l,u,home=false,start=0){
 let list=[]
 const count=home?3:u.limit
 if(!home){
   const q=u.query.toLowerCase().trim()
   const history=l.history
   const sorted=u.order==='sum'
   for(let i=0;i<history.length;i++){
     const x=history[u.order==='old'?history.length-1-i:i]
     if(!!x.archived!==u.archive||u.kind&&u.kind!==x.type||u.cat&&u.cat!==x.cat||
        u.acc&&u.acc!==x.acc&&u.acc!==x.to||u.monthOnly&&(!x.date.startsWith(u.month)||l.cur.get(x.acc)!==u.currency))continue
     if(q&&!matches(x,u,q))continue
     list.push(x)
     if(!sorted&&list.length>count)break
   }
   if(sorted)list.sort((a,b)=>l.cur.get(a.acc).localeCompare(l.cur.get(b.acc))||b.value-a.value)
 }else for(const x of l.history){
   if(!x.archived)list.push(x)
   if(list.length>count)break
 }
 let last=list[start-1]?.date||''
 return (list.slice(start,count).map(x=>{
   const date=last===x.date?'':'<small class="stamp">'+x.date.split('-').reverse().join('.')+'</small>'
   last=x.date
   const move=x.type==='move',goalMove=x.type==='goal',cat=goalMove?'Накопления':move?'Перевод':u.names.get(x.cat)
   return date+row('tx',x.id,esc(x.name||cat),(move||goalMove?icon(1)+' ':x.type==='in'?'+':'−')+money(x.value,l.cur.get(x.acc)),esc(u.names.get(x.acc))+(move?' '+glyph('›')+' '+esc(u.names.get(x.to)):goalMove?' '+glyph('›')+' '+esc(u.names.get(x.goal)):' · '+esc(cat)))
 }).join('')||empty(home?'Добавьте первую операцию':'Нет подходящих записей'))+(list.length>count?btn(home?'all':'more','Показать ещё','','wide soft'):'')
}
function graph({byDay,opening},m,c){
 const days=byDay.length
 let balance=opening
 const values=byDay.map(n=>balance+=n),min=Math.min(...values),max=Math.max(...values)
 const points=values.map((n,i)=>[4+292*i/(days-1),max===min?46:84-76*(n-min)/(max-min)])
 const line=points.map(p=>p.join(',')).join(' ')
 return '<div class="plot"><svg viewBox="0 0 300 94" aria-hidden="true"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="white" stop-opacity=".21"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient></defs><path d="M4 8H296M4 46H296M4 84H296" stroke="#fff2" stroke-dasharray="2 4"/><polygon points="4,94 '+line+' 296,94" fill="url(#fade)"/><polyline points="'+line+'" fill="none" stroke="white" stroke-width="1.8" stroke-linejoin="round"/>'+points.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="3.5" fill="#fff" data-tip="'+m+'-'+String(i+1).padStart(2,'0')+' · '+money(values[i],c)+'" '+(i===days-1?'':'opacity="0"')+'/>').join('')+'</svg><input aria-label="День на графике" type="range" min="1" max="'+days+'" value="'+days+'"><output>'+m+'-'+days+' · '+money(values.at(-1),c)+'</output></div>'
}
// Cache one active period per immutable ledger. Totals stay in integer minor units.
const periods=new WeakMap()
function summary(l,c,m){
 const today=day(),key=today+c+m,hit=periods.get(l)
 if(hit?.key===key)return hit
 const paid=new Map(),budget=new Map(),sums=new Map()
 const byDay=Array(+due(m,31).slice(-2)).fill(0)
 const previous=shift(m,-1),first=m+'-01'
 const totals=()=>({income:0,expense:0,net:0})
 const period=totals(),prev=totals(),now=totals()
 let opening=l.totals.get(c)||0
 for(const x of l.history){
   if(x.type==='move'||x.type==='goal')continue
   const currency=l.cur.get(x.acc),selected=x.date.startsWith(m)
   if(selected&&currency==='RUB'){
     const id=x.type+':'+x.cat
     budget.set(id,(budget.get(id)||0)+x.value)
   }
   if(currency!==c)continue
   const field=x.type==='in'?'income':'expense'
   const delta=x.type==='in'?x.value:-x.value
   if(x.date>=first)opening-=delta
   if(x.date===today)now[field]+=x.value
   if(!selected){
     if(x.date.startsWith(previous))prev[field]+=x.value
     continue
   }
   period[field]+=x.value
   byDay[+x.date.slice(-2)-1]+=delta
   if(x.fixedId&&!paid.has(x.fixedId))paid.set(x.fixedId,x)
   if(x.type==='out')sums.set(x.cat,(sums.get(x.cat)||0)+x.value)
 }
 for(const v of [period,prev,now])v.net=v.income-v.expense
 const result={key,byDay,opening,paid,sums,budget,period,prev,now}
 periods.set(l,result)
 return result
}
export function view(d,l,u){
 const {tab:t,month:m,currency:c}=u
 const cash=n=>money(n,c)
 const info=t===4?{}:summary(l,c,m)
 const {paid:payments,sums,budget,period,prev,now}=info
 const total=l.totals.get(c)||0,goals=d.goals.filter(x=>x.currency===c)
 const saved=goals.reduce((n,x)=>n+(l.goalBalances.get(x.id)||0),0)
 const currency='<select aria-label="Валюта" data-filter="currency">'+options(u.currencies.map(v=>[v,v]),c)+'</select>'
 const month='<div class="period">'+btn('prev','‹','','round')+btn('now',label(m),'','')+btn('next','›','','round')+currency+'</div>'
 const pair=(title,v)=>'<div class="pair"><small>'+title+'</small><b>+ '+cash(v.income)+'</b><b>− '+cash(v.expense)+'</b></div>'
 const goalList=()=>title('Цели',btn('goals','Добавить'))+pane(goals.map(x=>{const amount=l.goalBalances.get(x.id)||0;return row('goals',x.id,esc(x.name),cash(amount),x.date||'Без срока','из '+cash(x.value))+progress(amount,x.value)+btn('fundGoal','Пополнить',x.id,'soft wide')}).join('')||empty('Укажите цель и сумму накоплений'))
 const chart=()=>pane('<small>Баланс по дням · '+label(m)+'</small>'+(info.chart??=graph(info,m,c)))
 const regular=()=>{
   let paid=0,plan=0,received=0
   const items=d.fixed.filter(x=>l.cur.get(x.acc)===c).map(x=>{
     const done=payments.get(x.id)
     if(x.type==='out'){plan+=x.value;if(done)paid+=done.value}else if(done)received+=done.value
     return row('fixed',x.id,esc(x.name),(x.type==='in'?'+':'−')+cash(x.value),due(m,x.day),done?'Проведено':'По плану')+(done?'':btn('pay','Провести за месяц',x.id,'soft wide'))
   }).join('')
   return title('Регулярные',btn('fixed','Создать'))+pane('<small>Расходы '+cash(paid)+' из '+cash(plan)+' · Доходы '+cash(received)+'</small>'+(items||empty('Ежемесячные операции появятся здесь')))
 }
 if(t===0)return month+pane('<small>Общий баланс · '+c+'</small><strong class="sum">'+cash(total)+'</strong>'+pair('Сегодня',now)+pair(label(m),period)+row('tab',2,'Накопления',cash(saved),'По целям · учтены отдельно'))+chart()+title('Последние операции',btn('tx',icon(5)+'Операция'))+pane(listing(d,l,u,true))+goalList()
 if(t===1){
   const filter=(key,name,a)=>'<select aria-label="'+name+'" data-filter="'+key+'">'+options(a,u[key])+'</select>'
   return '<div class="filters">'+btn('tx',icon(5)+'Операция')+btn('transfer',icon(1)+'Перевод')+'</div><input id="query" type="search" placeholder="Поиск по операциям" value="'+esc(u.query)+'"><div class="filters">'+filter('kind','Тип',[['','Все типы'],...types,['goal','В цели']])+filter('cat','Категория',[['','Все категории'],...d.cats.map(x=>[x.id,x.name])])+filter('acc','Счёт',[['','Все счета'],...d.accounts.map(x=>[x.id,x.name])])+filter('order','Порядок',[['new','Сначала новые'],['old','Сначала старые'],['sum','По сумме и валюте']])+btn('archive',u.archive?'Архив ✓':'Архив')+btn('monthOnly',u.monthOnly?label(m):'Все даты')+'</div>'+(u.monthOnly?month:'')+'<section class="pane" id="list">'+listing(d,l,u)+'</section>'+(!u.monthOnly?month:'')+regular()
 }
 const budgets=()=>title('Бюджет · RUB')+pane(d.cats.filter(x=>x.value).map(x=>{
   const n=budget.get(x.type+':'+x.id)||0
   return row('cats',x.id,esc(x.name),money(n,'RUB'),x.type==='in'?'Доход':'Расход','из '+money(x.value,'RUB'))+progress(n,x.value)
 }).join('')||empty('Укажите лимит в категории'))
 if(t===2)return month+pane(row('tab',0,'Общий баланс',cash(total),c)+[...l.balances].map(([id,v])=>id?row('accounts',id,esc(u.names.get(id)),money(v,l.cur.get(id)),'Старт · '+money(u.openings.get(id),l.cur.get(id))):'<div class="pair">Без счёта<b>'+money(v,'RUB')+'</b></div>').join('')+btn('transfer',icon(1)+'Перевод','','soft wide'))+goalList()+budgets()+title('Категории и бюджет',btn('cats','Создать'))+pane(d.cats.map(x=>row('cats',x.id,esc(x.name),x.value?money(x.value,'RUB'):'›',x.type==='in'?'Цель дохода':'Лимит расходов')).join('')||empty('Создайте категорию'))
 if(t===3){
   return month+chart()+title('Сравнение месяцев')+pane(pair(label(m),period)+pair(label(shift(m,-1)),prev)+row('details','','Изменение сальдо',cash(period.net-prev.net),'К прошлому месяцу'))+title('Расходы по категориям')+pane([...sums].sort((a,b)=>b[1]-a[1]).map(([id,n])=>row('details',id,esc(u.names.get(id)),cash(n),Math.round(n/period.expense*100)+'%')+progress(n,period.expense)).join('')||empty('В этом месяце расходов нет'))+regular()+goalList()+(c==='RUB'?budgets():'')
 }
 return '<section class="pane identity">'+avatar(d.avatar||u.shared.avatar)+'<h2>'+esc(d.profile||u.shared.display_name||u.email||'Гость')+'</h2><small>'+esc(u.number|| (u.email?'ATLANT ID':'На устройстве'))+'</small><small id="status">'+esc(u.status)+'</small>'+btn('profile','Изменить профиль')+'</section>'+pane(row('tab',2,'Счета',d.accounts.length)+row('tab',2,'Накопления',cash(saved),c)+(u.email?row('sync','','Синхронизация','↻',esc(u.email))+row('guestCopy','','Копировать гостевые данные','›','Заменит записи этого аккаунта')+row('logout','','Выйти','›'):row('login','','Войти по почте','›')+row('signup','','Регистрация','›')+row('link','','Подключить ATLANT ID','›')))+title('Настройки')+pane(row('motion','','Уменьшить движение',u.lite?'Вкл':'Выкл')+row('export','','Экспорт JSON','↓')+row('import','','Импорт JSON','↑')+row('undo','','Восстановить копию','›','До последней замены или удаления')+row('original','','До миграции','›','Локальный снимок'))+'<small class="stamp">ATLANT Finance 1.0.3</small>'
}
