import {currencies,day,decimal,cents,check} from './model.js'
import {btn,esc,options,types} from './views.js'
import {stepFields,fitSheet} from './glass.js'
const dialog=document.querySelector('dialog'),form=dialog.querySelector('form'),fit=fitSheet(dialog)
const titles={tx:'Операция',fixed:'Ежемесячная операция',goals:'Цель',accounts:'Счёт',cats:'Категория',profile:'Профиль',login:'Вход',signup:'Регистрация'}
const field=(key,t,v='',attr='required')=>'<label class="field">'+t+'<input name="'+key+'" value="'+esc(v)+'" '+attr+'></label>'
const select=(key,t,list,v)=>'<label class="field">'+t+'<select name="'+key+'">'+options(list,v)+'</select></label>'
const amount=(key,t,v)=>field(key,t,v==null?'':decimal(v),'inputmode="decimal" required maxlength="18"')
async function picture(file){
 check(file.size<10000000&&/^image\/(png|jpeg|webp)$/.test(file.type),'Выберите JPEG, PNG или WebP до 10 МБ')
 const img=new Image(),url=URL.createObjectURL(file)
 try{
   img.src=url;await img.decode()
   const c=document.createElement('canvas'),s=Math.min(img.width,img.height)
   c.width=c.height=320
   c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,320,320)
   return c.toDataURL('image/jpeg',.84)
 }finally{URL.revokeObjectURL(url)}
}
export function edit(k,x,d,u,save,auth){
 const id=x.id,account=k==='accounts',cat=k==='cats',regular=k==='fixed',login=['login','signup'].includes(k)
 const type=x.type||'out',move=type==='move',goalMove=type==='goal'
 const accounts=d.accounts.map(a=>[a.id,a.name+' · '+a.currency])
 const name=field('name','Название',x.name,k==='tx'?'maxlength="160"':'required maxlength="100"')
 const currency=select('currency','Валюта',currencies.map(v=>[v,v]),x.currency||u.currency)
 const usesItem=y=>account?(y.acc===id||y.to===id):cat?y.cat===id:y.goal===id
 const linked=!!id&&(account||cat||k==='goals')&&(d.tx.some(usesItem)||(account||cat)&&d.fixed.some(usesItem))
 const source=x.acc??d.accounts.find(a=>a.currency===(goalMove?d.goals.find(g=>g.id===x.goal)?.currency:u.currency))?.id??(move?d.accounts[0]?.id:'')
 const acc=select('acc',move||goalMove?'Откуда':'Счёт',move||goalMove?accounts:[['','Без счёта · RUB'],...accounts],source)
 const chooseType=select('type','Тип',types.slice(0,2),type)
 const category=select('cat','Категория',[],x.cat)
 let h
 if(login)h=field('email','Почта','','required type=email autocomplete=email')+field('password','Пароль','','required type=password minlength=6 autocomplete='+(k==='login'?'current-password':'new-password'))
 else if(k==='profile')h=field('name','Имя',d.profile||u.shared.display_name,'maxlength="48"')+field('avatar','Новое фото','','type=file accept="image/png,image/jpeg,image/webp"')+select('remove','Фото',[['','Сохранить'],['yes','Сбросить фото Finance']])
 else if(account)h=name+amount('value','Начальный баланс',x.value??0)+(linked?'':currency)
 else if(cat)h=name+(linked?'':chooseType)+amount('value','Месячный лимит или цель дохода, ₽',x.value??0)
 else if(k==='goals')h=name+currency+amount('value','Целевая сумма',x.value)+amount('saved','Уже накоплено',x.saved??0)+field('date','Срок',x.date,'type=date')
 else h=(move||goalMove?'':chooseType)+amount('value','Сумма в валюте счёта',x.value)+acc+(goalMove?select('goal','Цель',d.goals.map(g=>[g.id,g.name+' · '+g.currency]),x.goal):move?select('to','Куда',accounts,x.to||accounts[1]?.[0]):category)+(regular?field('day','Число месяца',x.day||1,'type=number min=1 max=31 required'):field('date','Дата',x.date||day(),'type=date required'))+name
 form.innerHTML='<header><h2 id="modalTitle">'+(goalMove?'Пополнить цель':move?'Перевод':titles[k])+'</h2>'+btn('close','×','','round')+'</header><div class="body">'+h+'</div><p role="alert"></p><div class="actions">'+(id?btn('delete','Удалить')+(k==='tx'?btn('toggle',x.archived?'Вернуть':'В архив'):''):'')+'<button class="primary">'+(login?titles[k]:'Сохранить')+'</button></div>'
 const f=form.elements
 if(goalMove){
   function refillGoalAccounts(){
     const currency=d.goals.find(g=>g.id===f.goal.value)?.currency
     const items=d.accounts.filter(a=>a.currency===currency).map(a=>[a.id,a.name+' · '+a.currency])
     f.acc.innerHTML=options(items.length?items:[['','Нет счёта в валюте цели']],f.acc.value||source)
     f.acc.setCustomValidity(items.length?'':'Создайте счёт в валюте цели')
   }
   f.goal.onchange=refillGoalAccounts;refillGoalAccounts()
 }
 if(move){
   function refillDestination(){
     const currency=d.accounts.find(a=>a.id===f.acc.value)?.currency
     const items=d.accounts.filter(a=>a.id!==f.acc.value&&a.currency===currency).map(a=>[a.id,a.name+' · '+a.currency])
     f.to.innerHTML=options(items.length?items:[['','Нет другого счёта в этой валюте']],f.to.value)
     f.to.required=true
     f.to.setCustomValidity(items.length?'':'Добавьте второй счёт в той же валюте')
   }
   f.acc.onchange=refillDestination
   refillDestination()
 }
 if(f.cat){
   function refill(){
     const items=d.cats.filter(y=>y.type===f.type.value).map(y=>[y.id,y.name])
     f.cat.innerHTML=options(items.length?items:[['','Создайте категорию в «Счетах»']],x.cat)
   }
   f.type.onchange=refill;refill()
 }
 const put=(item,reason)=>save({...d,[k]:id?d[k].flatMap(y=>y.id!==id?[y]:item?[item]:[]):[item,...d[k]]},reason)
 let busy=false
 const run=async fn=>{
   if(busy)return
   busy=true
   try{await fn();dialog.close()}
   catch(e){form.querySelector('p').textContent=e.message;fit()}
   finally{busy=false}
 }
 form.onclick=e=>{
   const a=e.target.closest('button')?.dataset.act
   if(a==='close'&&!busy)dialog.close()
   if(a==='toggle')run(()=>put({...x,archived:!x.archived}))
   if(a==='delete'&&confirm('Удалить запись? Будет сохранена копия.'))run(()=>{
     check(!linked,'Сначала измените связанные операции')
     return put(null,'Удаление')
   })
 }
 form.onsubmit=e=>{
   e.preventDefault()
   if(form.querySelector(".primary").hidden)return
   run(async()=>{
     const v=Object.fromEntries(new FormData(form))
     if(login)return auth(k,v)
     v.name=v.name.trim()
     if(k==='profile')return save({...d,profile:v.name,avatar:v.remove?'':v.avatar?.size?await picture(v.avatar):d.avatar||''})
     check(k==='tx'||v.name,'Введите название')
     for(const key of ['saved','value'])if(key in v)v[key]=cents(v[key])
     if(regular)v.day=Number(v.day)
     if(x.fixedId&&d.tx.some(y=>y.id!==id&&y.fixedId===x.fixedId&&y.date.slice(0,7)===v.date.slice(0,7)))throw Error('Уже проведено за этот месяц')
     await put({...x,...v,id:id||crypto.randomUUID()})
   })
 }
 dialog.oncancel=e=>{if(busy)e.preventDefault()}

 stepFields(form)
 dialog.showModal();dialog.scrollTop=0;fit()
}
form.addEventListener('fieldchange',fit)
