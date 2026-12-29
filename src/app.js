import {day,shift,due,check,validate,ledger} from './model.js'
import {restore,commit,backup} from './store.js'
import {view,listing,btn,avatar,icon,tabs} from './views.js'
import {edit} from './forms.js'
import {liquidDock} from './glass.js'
import * as cloud from './cloud.js'
const $=q=>document.querySelector(q),nav=$('nav'),root=$('#view'),dialog=$('dialog')
const defaults={query:'',order:'new',acc:'',cat:'',kind:'',archive:false,limit:40,monthOnly:false}
const u={...defaults,tab:0,currency:'RUB',month:day().slice(0,7),shared:{},lite:localStorage.getItem('finance:lite')==='1'}
const session=cloud.current(),id=session?.user.id||'guest'
u.email=session?.user.email;u.number=cloud.cachedNumber(id)
let state,d,l,timer,pending=Promise.resolve(),conflict,syncing=false
const serial=fn=>{const job=pending.then(fn);pending=job.catch(()=>{});return job}
function toast(msg){
 clearTimeout(timer);$('#toast').textContent=msg
 timer=setTimeout(()=>$('#toast').textContent='',4500)
}
function status(s){
 u.status=s
 if($('#status'))$('#status').textContent=s
}
const prepared=new Map(),reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const dateFormat=new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',weekday:'long'})
const offsets=[]
let transition,lastTab=-1,previousAvatar,lastDay
function panelKey(){
 const parts=[day(),u.month,u.currency]
 if(u.tab===1)parts.push(u.query,u.order,u.acc,u.cat,u.kind,u.archive,u.limit,u.monthOnly)
 if(u.tab===4)parts.push(u.lite,u.email,u.number,u.shared.display_name,u.status)
 return JSON.stringify(parts)
}
function index(){
 prepared.clear()
 d=state.data;l=ledger(d)
 u.names=new Map([['','Без счёта'],...[...d.cats,...d.accounts,...d.goals].map(x=>[x.id,x.name])])
 u.openings=new Map(d.accounts.map(x=>[x.id,x.value]))
 u.currencies=[...new Set([...l.totals.keys(),...d.goals.map(x=>x.currency)])]
 if(!u.currencies.includes(u.currency))u.currency='RUB'
}
function render(){
 document.documentElement.classList.toggle('lite',u.lite)
 if(lastDay!==day()){
   if(lastDay&&u.month===lastDay.slice(0,7))u.month=day().slice(0,7)
   lastDay=day()
   $('#date').textContent=dateFormat.format(new Date()).replace(/[а-яё]+/giu,w=>w[0].toUpperCase()+w.slice(1))
 }
 const image=d.avatar||u.shared.avatar||''
 if(image!==previousAvatar){$('#account').innerHTML=avatar(image);previousAvatar=image}
 if(lastTab!==u.tab){
 $('#heading').textContent=tabs[u.tab]
 lastTab=u.tab
 $('#action').innerHTML=u.tab===4?'':btn(u.tab===2?'accounts':'tx',icon(5)+'<span class="sr">Добавить</span>','','round')
 nav.style.setProperty('--pos',u.tab)
 ;[...nav.querySelectorAll('button')].forEach((el,i)=>el.setAttribute('aria-current',i===u.tab?'page':'false'))
 }
 // Keep one dashboard per tab, invalidated on every ledger change.
 const key=panelKey()
 let entry=prepared.get(u.tab)
 if(!entry||entry.key!==key||u.tab===4&&entry.image!==image){
   const template=document.createElement('template')
   template.innerHTML=view(d,l,u)
   entry={key,image,nodes:[...template.content.childNodes]}
   prepared.set(u.tab,entry)
 }
 if(root.firstChild!==entry.nodes[0])root.replaceChildren(...entry.nodes)
}
function go(n,shortcut=false){
 if(!state||dialog.open)return
 const direction=Math.sign(+n-u.tab)
 const current=window.scrollY
 offsets[u.tab]=current
 transition?.cancel()
 u.tab=+n;render()
 const target=direction&&!shortcut?offsets[u.tab]||0:0
 if(current!==target)window.scrollTo({top:target,behavior:!direction&&!reduceMotion.matches&&!u.lite?'smooth':'instant'})
 if(direction&&!u.lite&&!reduceMotion.matches)transition=$('#heading').animate([
   {opacity:.88,transform:'translate3d('+direction*8+'px,0,0)'},
   {opacity:1,transform:'translate3d(0,0,0)'}
 ],{duration:155,easing:'cubic-bezier(.18,.8,.24,1)'})
}
function save(data,reason='',base=d){
 return serial(async()=>{
   check(base===d,'Данные обновились. Откройте форму заново')
   const next=validate(data)
   state=await commit(id,state,{...state,data:next,dirty:!!session},reason)
   index();status(session?'Ожидает отправки':'На устройстве')
   if(reason)Object.assign(u,defaults)
   render();toast('Сохранено на устройстве')
   queueSync()
 })
}
function download(data){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
 a.download='ATLANT-Finance-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
let syncTimer,resync=false
function queueSync(){
 if(!session||conflict)return
 clearTimeout(syncTimer)
 syncTimer=setTimeout(()=>sync(),300)
}
dialog.addEventListener('close',()=>{if(resync||state?.dirty)queueSync()})
async function sync(manual=false){
 if(!session||!state||(!manual&&conflict))return
 if(syncing||dialog.open){resync=true;return}
 resync=false
 syncing=true
 const snapshot=state
 try{
   status('Синхронизация…')
   const token=await cloud.tokenFor(id)
   const result=await cloud.exchange(snapshot,id,token)
   await serial(async()=>{
     if(result.conflict){
       conflict=true;status('Конфликт версий · нажмите «Синхронизация»')
       if(!manual||snapshot!==state||dialog.open)return
       const remote=result.remote
       if(confirm('Скачать местную копию и принять облачную? Отмена сохранит обе версии без изменений.')){
         download(d)
         state=await commit(id,state,{data:remote.payload,rev:remote.revision,dirty:false},'Конфликт')
         index()
       }else return
     }else if(result.next){
       if(!snapshot.dirty&&(snapshot!==state||dialog.open)){resync=true;status('Повторная сверка');return}
       const next=snapshot===state?result.next:{...state,rev:result.next.rev}
       const changed=next.data!==d
       state=await commit(id,state,next,changed?'Загрузка из облака':'')
       if(changed)index()
     }
     conflict=false
     status(state.dirty?'Ожидает отправки':'Синхронизировано · v'+state.rev)
     if(!dialog.open&&(result.next||result.conflict||u.tab===4))render()
     else if(dialog.open&&result.next)dialog.addEventListener('close',render,{once:true})
   })
   if(manual)toast(u.status)
   if(!u.loadedProfile||manual){
     const [n,p]=await Promise.all([cloud.accountNumber(id,token),cloud.profile(id,token)])
     u.number=n;u.shared=p;u.loadedProfile=!!n
     if(!dialog.open){$('#account').innerHTML=avatar(d.avatar||p.avatar);if(u.tab===4)render()}
   }
 }catch(e){status(navigator.onLine?'Нет синхронизации · '+e.message:'Нет сети · данные на устройстве');if(manual)toast(u.status)}
 finally{syncing=false;if(resync&&!dialog.open)queueSync()}
}
async function auth(k,v){
 if(k==='link')await cloud.connectId()
 else if(!await cloud.login(v.email.trim(),v.password,k==='signup')){toast('Подтвердите почту и войдите');return}
 location.reload()
}
async function act(a,key){
 if(a==='tab')return go(key)
 if(a==='guestCopy'){
   const base=d,guest=await restore('guest')
   if(confirm('Заменить текущие записи копией гостевых данных? Создадим резервную копию.'))await save(guest.data,'Из гостевого режима',base)
   return
 }
 if(a==='all'||a==='details'){
   Object.assign(u,defaults,{monthOnly:a==='details',cat:key,kind:key?'out':''})
   return go(1,true)
 }
 if(a==='prev'||a==='next'||a==='now')u.month=a==='now'?day().slice(0,7):shift(u.month,a==='prev'?-1:1)
 else if(a==='archive'||a==='monthOnly')u[a]=!u[a]
 else if(a==='more'){
   const previous=u.limit,box=$('#list'),entry=prepared.get(1)
   u.limit+=60
   box.querySelector('[data-act=more]')?.remove()
   box.insertAdjacentHTML('beforeend',listing(d,l,u,false,previous))
   entry.key=panelKey()
   entry.lastHTML=null
   return
 }
 else if(a==='motion'){u.lite=!u.lite;localStorage.setItem('finance:lite',u.lite?'1':'0')}
 else if(a==='export')return download(d)
 else if(a==='import')return $('#upload').click()
 else if(a==='undo'||a==='original'){
   const base=d,b=await backup(id,a)
   check(b,'Копии пока нет')
   if(confirm('Восстановить «'+b.reason+'» от '+new Date(b.at).toLocaleString('ru')+'? Текущие записи будут сохранены в копии.'))await save(b.data,'Восстановление',base)
   return
 }else if(a==='sync')return sync(true)
 else if(a==='link')return auth('link')
 else if(a==='logout'){
   if(!state.dirty||confirm('Есть неотправленные данные. Они останутся в этом браузере. Выйти?')){await pending;await cloud.logout();location.reload()}
   return
 }else{
   const base=d
   let x=d[a]?.find?.(y=>y.id===key)||{}
   if(a==='pay'){
     const f=d.fixed.find(y=>y.id===key)
     x={name:f.name,value:f.value,cat:f.cat,acc:f.acc,type:f.type,fixedId:key,date:due(u.month,f.day)}
     a='tx'
   }
   if(a==='transfer'){check(d.accounts.length>=2,'Добавьте два счёта');x={type:'move'};a='tx'}
   if(a==='fundGoal'){
     const goal=d.goals.find(y=>y.id===key)
     check(goal,'Цель не найдена')
     check(d.accounts.some(y=>y.currency===goal.currency),'Добавьте счёт в валюте цели')
     x={type:'goal',goal:key,name:'Пополнение · '+goal.name,date:day()}
     a='tx'
   }
   if(a==='tx'&&!x.id&&!x.date)x.date=day().startsWith(u.month)?day():u.month+'-01'
   if(['tx','fixed','accounts','goals','cats','profile','login','signup'].includes(a))edit(a,x,d,u,(data,why)=>save(data,why,base),auth)
   return
 }
 render()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(b&&state&&!b.closest('dialog')&&!dialog.open)act(b.dataset.act,b.dataset.id||'').catch(e=>toast(e.message))
})
const charts=new WeakMap()
function setPoint(el){
 let graph=charts.get(el)
 if(!graph){
   const plot=el.closest('.plot')
   graph={points:plot.querySelectorAll('circle[data-tip]'),out:plot.querySelector('output'),index:+el.max-1}
   charts.set(el,graph)
 }
 const i=+el.value-1
 if(graph.index===i)return
 graph.points[graph.index].setAttribute('opacity','0')
 graph.points[i].setAttribute('opacity','1')
 graph.out.textContent=graph.points[i].dataset.tip
 graph.index=i
}
root.oninput=e=>{
 const el=e.target
 if(el.id==='query'){
   u.query=el.value;u.limit=40
   const list=$('#list'),html=listing(d,l,u),entry=prepared.get(1)
   if(entry.lastHTML!==html)list.innerHTML=html
   entry.lastHTML=html
   entry.key=panelKey()
 }else if(el.type==='range'){
   setPoint(el)
 }
}
root.onchange=e=>{const k=e.target.dataset.filter;if(k){u[k]=e.target.value;u.limit=40;render()}}
$('#upload').onchange=async e=>{
 const file=e.target.files[0],base=d;e.target.value=''
 if(!file)return
 try{
   const parsed=validate(JSON.parse(await file.text()))
   if(confirm('Заменить записи данными из файла? Операций: '+parsed.tx.length+'. Создадим резервную копию.'))await save(parsed,'Импорт',base)
 }catch(e){toast('Импорт отменён · '+e.message)}
}
window.addEventListener('storage',e=>{if(e.key==='atlant-finance-auth-v1'&&(cloud.current()?.user.id||'guest')!==id)location.reload()})
window.addEventListener('storage',e=>{
 if(session?.linked&&(e.key===null||e.key==='atlant-id-auth-v2')&&cloud.current()?.user.id!==id)location.reload()
})
window.addEventListener('online',()=>sync())
async function boot(){
 state=await restore(id)
 index()
 nav.innerHTML=tabs.map((t,i)=>btn('tab',icon(i)+t,i,'')).join('')
 liquidDock(nav,go)
 status(session?'На устройстве · проверяем':'На устройстве')
 render();sync()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(!dialog.open&&lastDay!==day())render();sync()}})
 setInterval(()=>{if(!document.hidden)sync()},60000)
 if('serviceWorker' in navigator){
   const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
   const update=()=>{
     if(!reg.waiting)return
     $('#upgrade').hidden=false
     $('#upgrade').onclick=async()=>{await pending;reg.waiting?.postMessage('activate')}
   }
   update()
   reg.onupdatefound=()=>{const w=reg.installing;w.onstatechange=()=>{if(w.state==='installed')setTimeout(update,100)}}
   navigator.serviceWorker.oncontrollerchange=()=>{if(!$('#upgrade').hidden)location.reload()}
 }
}
boot().catch(e=>{if(!state){root.textContent=e.message;$('#retry').hidden=false}else toast(e.message)})
