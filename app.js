'use strict';
const $=s=>document.querySelector(s), app=$('#app'),modal=$('#modal');
const paths=[
'M3 10L12 3L21 10V21H15V14H9V21H3Z','M3 7H21L16 2M21 17H3L8 22','M2 5H22V19H2ZM2 10H22M6 15H10','M10 3A9 9 0 1 0 21 14H10ZM14 2V10H22A9 9 0 0 0 14 2Z','M10 2H14L14.6 4.7L17 6L19.6 5.3L21.6 8.7L19.6 10.6V13.4L21.6 15.3L19.6 18.7L17 18L14.6 19.3L14 22H10L9.4 19.3L7 18L4.4 18.7L2.4 15.3L4.4 13.4V10.6L2.4 8.7L4.4 5.3L7 6L9.4 4.7ZM15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0',
'M2 5H22V17H2ZM5 20H19M15 11A3 3 0 1 0 9 11A3 3 0 1 0 15 11M5 10V12M19 10V12','M5 3H19V21L15.5 19L12 21L8.5 19L5 21ZM9 8H15M9 12H13','M9 8L6 3L12 4L18 3L15 8Q28 22 12 22Q-4 22 9 8ZM8 8H16M12 12V18M14 13H10V15H14V17H10',
'M3 3H6L9 16H19L22 7H7M10 20H11M17 20H18','M3 16V10L6 4H18L21 10V18H3ZM4 10H20M7 14H8M16 14H17M6 18V21M18 18V21','M2 10V14M5 6V18M8 8V16M8 12H16M16 8V16M19 6V18M22 10V14','M2 8Q12 -1 22 8M6 12Q12 6 18 12M9 16Q12 13 15 16M12 20H12.1','M4 8H20V22H4ZM8 10V6A4 4 0 1 1 16 6V10','M3 6H21V20H3ZM8 6V3H16V6M3 12H21M12 11V14','M4 5H20V17H4ZM2 20H22','M3 12H21M12 3V21','M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M8 12A4 4 0 1 0 16 12A4 4 0 1 0 8 12','M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21','M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z'];
const icon=i=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>';
const palette=['#65efa0','#ff555d','#d1d7df','#69baff','#f8f8f8','#858585','#ffcc6b','#bd805b','#477ba8','#48ab74'];
const navPaths=["M3 10Q3 9 4 8L10 3Q12 1.5 14 3L20 8Q21 9 21 10V19Q21 21 19 21H15V15Q15 14 14 14H10Q9 14 9 15V21H5Q3 21 3 19Z","M3 7H21L17 3M21 17H3L7 21","M6 4.5H18Q22 4.5 22 8.5V15.5Q22 19.5 18 19.5H6Q2 19.5 2 15.5V8.5Q2 4.5 6 4.5ZM2 10H22M6 15H10","M3 19V13a2 2 0 0 1 4 0v6a2 2 0 0 1-4 0ZM10 19V5a2 2 0 0 1 4 0v14a2 2 0 0 1-4 0ZM17 19V9a2 2 0 0 1 4 0v10a2 2 0 0 1-4 0Z"];
const navIcon=i=>i===4?'<span class="profile-icon" aria-hidden="true">◉</span>':'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+navPaths[i]+'"/></svg>';
const names=['Главная','Транзакции','Счета','Статистика','Профиль','Цели','Бюджет','Постоянные траты','Категории'];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const money=n=>(n/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽',sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const pad=n=>String(n).padStart(2,'0'),today=()=>{let d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const date=s=>s.split('-').reverse().join('.'),uid=()=>crypto.randomUUID();
let month=today().slice(0,7),p=0,kind='out',db,D={version:1,profile:'',light:false,tx:[],accounts:[],goals:[],fixed:[],cats:[]};
const lookup=(k,id)=>D[k].find(x=>x.id===id),account=id=>lookup('accounts',id),cat=id=>lookup('cats',id);
const change=(x,id)=>x.type==='move'?(x.to===id?x.value:0)-(x.acc===id?x.value:0):x.acc===id?(x.type==='in'?1:-1)*x.value:0;
const balance=id=>(account(id)?.value||0)+sum(D.tx,x=>change(x,id));
const total=()=>sum(D.accounts,a=>balance(a.id))+balance('');
const period=()=>D.tx.filter(x=>x.date.startsWith(month)),amount=c=>sum(period().filter(x=>x.cat===c.id),x=>x.value);
const tone=r=>r>=1?'z':r>=.667?'g':r>=.333?'o':'r';
function progress(n,v,income){
let r=v?n/v:0,c=!v?'fg':income?tone(r):r>=1?'r':'g',pct=Math.round(r*1000)/10;
return `<div style="--c:var(--${c})"><div class="track"><div style="width:${v?Math.min(r*100,100):100}%"></div></div>${v?`<small class="row"><span>${income?'Цель':'Лимит'} · ${money(v)}</span><b class="lit">${income&&r>=1?'100%'+(r>1?'<sup>+'+(Math.round((r-1)*1000)/10||'&lt;0,1')+'%</sup>':''):pct+'%'}</b></small>`:''}</div>`}
const btn=(a,t,cl='row')=>`<button type="button" class="${cl}" data-a="${a}">${t}</button>`,empty=s=>'<div class="empty">'+s+'</div>',title=(i,n)=>'<span class="flex">'+icon(i)+esc(n)+'</span>',paint=(c,t)=>'<span class="lit" style="--c:var(--'+c+')">'+t+'</span>';
function listCats(type,all=false){
let cs=D.cats.filter(c=>c.type===type&&(all||c.value||amount(c)));
return cs.map(c=>btn('cats:'+c.id,`<div class="row">${title(c.icon,c.name)}<b class="amount">${money(amount(c))}</b></div>`+progress(amount(c),c.value,type==='in'),'item block')).join('')||empty('Пока нет записей')}
function dashboard(){
let inc=sum(period().filter(x=>x.type==='in'),x=>x.value),out=sum(period().filter(x=>x.type==='out'),x=>x.value);
return `<section class="hero">${btn('go:2','<small>Общий баланс</small><strong>'+money(total())+'</strong>','block')}</section><div class="pair flows"><section>${title(5,'Доходы')}<big>${paint('g',money(inc))}</big></section><section>${title(6,'Расходы')}<big>${paint('r',money(out))}</big></section></div><section class="savings">${btn('go:5',title(7,'Накопления')+'<big>'+paint('z',money(sum(D.goals,x=>x.saved)))+'</big>')}</section>`+['out','in'].map((k,i)=>`<section><details open><summary>${i?'Доходы':'Расходы'} по категориям</summary>${listCats(k)}${btn(i?'go:8':'go:6','<small>'+(i?'Настроить категории':'Открыть бюджет')+' ↗</small>')}</details></section>`).join('')}
function transactions(q=''){
let last='',s='';
const items=period(),spent=new Map();
for(const x of items)if(x.type==='out')spent.set(x.date,(spent.get(x.date)||0)+x.value);
for(let x of items.sort((a,b)=>b.date.localeCompare(a.date))){
let a=account(x.acc)?.name||'',m=x.type==='move',n=x.name||cat(x.cat)?.name||'Перевод';
if(![n,a,cat(x.cat)?.name,account(x.to)?.name].join(' ').toLowerCase().includes(q.toLowerCase()))continue;
if(last!==x.date){
last=x.date;
const total=spent.get(last)||0;
s+=(s?'</section>':'')+'<section><small class="row"><span>'+date(last)+'</span><b aria-label="Расходы за день '+money(total)+'">'+(total?paint('r','−'+money(total)):money(0))+'</b></small>';
}
s+=btn('tx:'+x.id,`<span class="flex">${icon(cat(x.cat)?.icon??1)}<span>${esc(n)}${a?'<small>'+esc(a+(m?' → '+account(x.to).name:''))+'</small>':''}</span></span><b class="amount">${m?money(x.value):paint(x.type==='in'?'g':'r',(x.type==='in'?'+':'−')+money(x.value))}</b>`,'row item')}
return s?s+'</section>':empty('Нет операций')}
function stats(){
let cs=D.cats.filter(c=>c.type===kind&&amount(c)).sort((a,b)=>amount(b)-amount(a)),n=sum(cs,amount),a=0;
let stops=cs.map(c=>palette[c.color]+' '+a+'% '+(a+=100*amount(c)/n)+'%');
return '<section><div class="pair">'+['out','in'].map((k,i)=>btn('kind:'+k,i?'Доходы':'Расходы',k===kind?'primary':'')).join('')+'</div>'+(n?`<div class="ring" style="background:conic-gradient(${stops})"><b>${money(n)}</b></div>`+cs.map(c=>btn('cats:'+c.id,`<span class="flex"><i class="dot" style="--c:${palette[c.color]}"></i>${esc(c.name)}</span><b class="amount">${money(amount(c))}<small>${(amount(c)*100/n).toFixed(1)}%</small></b>`,'row item')).join(''):empty('Нет операций'))+'</section>'}

const wrap=t=>'<section>'+t+'</section>';
const financeTips=[
  "Маленькие траты тоже складываются в большую сумму.",
  "Деньги любят ясность.",
  "Сегодняшний учёт облегчает завтрашний выбор.",
  "Каждая запись делает бюджет понятнее.",
  "Трать осознанно, а не по привычке.",
  "Не помнишь, куда ушли деньги? Загляни в расходы.",
  "Доходы показывают возможности. Расходы — привычки.",
  "Небольшой расход легко пропустить. Десять таких — сложнее.",
  "Категории покажут, на что уходит больше всего.",
  "Бюджет становится точнее с каждой записью.",
  "Перед покупкой спроси себя: я этого хочу или мне это нужно?",
  "Проверь подписки: всеми ли ты пользуешься?",
  "Назови цель — так проще видеть прогресс.",
  "План можно менять, когда меняются обстоятельства.",
  "Получил деньги? Запиши доход.",
  "Разовый доход не всегда стоит считать постоянным.",
  "Проверяй суммы: одна ошибка меняет всю картину.",
  "Точный баланс начинается с точных записей.",
  "Сохраняй порядок даже в мелочах.",
  "Подписки незаметны, пока не сложишь их вместе.",
  "Не нужно вести бюджет идеально. Нужно вести его честно.",
  "Ты управляешь цифрами, а не цифры тобой.",
  "Открой ATLANT Finance и проверь день.",
  "Твой бюджет. Твои правила. Твои цифры.",
  "Держи цель перед глазами, а расходы — под контролем.",
  "ATLANT Finance покажет картину. Решение за тобой.",
  "Начни с сегодняшней записи."
]
let shownPage=-1,pagePhrase=''
function chooseTip(group){
 const key='atlant.finance.tip.'+group
 let previous
 try{previous=localStorage.getItem(key)}catch{}
 const pool=financeTips.filter(t=>t!==previous&&t!==pagePhrase)
 const phrase=pool[Math.floor(Math.random()*pool.length)]
 try{localStorage.setItem(key,phrase)}catch{}
 return phrase
}
function pageTip(){
 if(shownPage!==p){pagePhrase=chooseTip('page'+p);shownPage=p}
 return '<div class="atl-tip">'+esc(pagePhrase)+'</div>'
}
function monthLabel(value){
 const label=new Date(value+'-01T12:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'})
 return label[0].toLocaleUpperCase('ru-RU')+label.slice(1)
}
function streakLabel(records,day=today()){
 const days=new Set(records.map(t=>t.date))
 const cursor=new Date(day+'T12:00:00Z')
 const back=()=>{cursor.setUTCDate(cursor.getUTCDate()-1);return cursor.toISOString().slice(0,10)}
 if(!days.has(day))day=back()
 let count=0
 while(days.has(day)){count++;day=back()}
 const n=count%10,teen=count%100
 return count+' '+(teen>=11&&teen<=14?'дней':n===1?'день':n>=2&&n<=4?'дня':'дней')
}
function preferences(){
 const option=(id,label,active)=>'<button type="button" data-a="theme:'+id+'" aria-pressed="'+active+'" class="'+(active?'active':'')+'">'+label+'</button>'
 return `<section class="preferences">
 <div class="card-title">Приложение</div>
 <div class="row"><span>Тема</span><div class="segmented" role="group" aria-label="Тема">${option('dark','Dark',!D.light)}${option('light','White',!!D.light)}</div></div>
 <div class="card-title">Резервная копия</div>
 <div class="backup-actions">${btn('export','Экспорт данных','primary')}${btn('import','Импорт данных','secondary')}</div>
 </section><section class="preferences">
 <div class="card-title">Разработчик</div>
 <div class="tiny">Atlant · ATLANT FINANCE 1.1</div>
 <div class="tiny">Telegram: <a href="https://t.me/aatlant" target="_blank" rel="noopener noreferrer">@aatlant</a></div>
 </section>`
}
function profileCard(){
 const photo=typeof D.avatar==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(D.avatar)
 const metric=(name,value,c)=>'<div><div class="tiny">'+name+'</div><strong>'+paint(c,value)+'</strong></div>'
 return wrap('<div class="row"><div class="profile-avatar">'+(photo?'<img alt="" src="'+D.avatar+'">':'◉')+'</div><div class="identity"><div class="metric">'+esc(D.profile||'Профиль')+'</div><div class="tiny">ATLANT FINANCE</div></div><button type="button" class="pill" data-a="photo">Фото</button></div>'+
 '<div class="profile-grid">'+metric('Серия ATLANT','<atlant-streak></atlant-streak>','z')+metric('Цели выполнены',D.goals.filter(g=>g.saved>=g.value).length,'blue')+'</div>'+btn('profile','Редактировать профиль','secondary'))
}
function controlIcon(kind){
  const paths={add:'M4 10H16M10 4V16',left:'M13 4L7 10L13 16',right:'M7 4L13 10L7 16'};
  return `<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${kind==='add'?2.6:1.25}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[kind]}"/></svg>`;
}
function controlButton(action,kind,label){
  return `<button type="button" class="atlant-control${kind==='add'?' add-entry':''}" data-a="${action}" aria-label="${label}">${controlIcon(kind)}</button>`;
}
function menuArrow(){
  return '<span class="atlant-control" aria-hidden="true">'+controlIcon('right')+'</span>';
}
function addButton(key){
  const label={tx:'операцию',accounts:'счёт',goals:'цель',cats:'категорию',fixed:'постоянную трату'}[key];
  return controlButton(key,'add','Добавить '+label);
}
function render(){
FinanceUI.beforeRender(p);
document.body.classList.toggle('light',D.light);
$('#todayLabel').textContent=new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'}).toUpperCase()
$('#todayLabel').hidden=p!==0
const nav=$('nav'), active=Math.min(p,4)
nav.style.setProperty('--tab',active)
nav.innerHTML=names.slice(0,5).map((n,i)=>btn('go:'+i,navIcon(i)+n,active===i?'active':'')).join('');
let key=[null,'tx','accounts',null,null,'goals','cats','fixed','cats'][p];
let h='<div class="row">'+(p>=5?controlButton('go:4','left','Назад в профиль'):'')+'<h1>'+names[p]+'</h1>'+(key?addButton(key):'')+'</div>';
const context=['Главная','История операций','Мои финансы','Обзор финансов','Личный кабинет','Накопления','План расходов','Регулярные платежи','Мои финансы']
h='<div class="eyebrow">'+context[p]+'</div>'+(p?h.replace('class="row"','class="row section-head"'):'')
h+=pageTip()
const arrow=id=>controlButton('month:'+id,id<0?'left':'right',id<0?'Предыдущий месяц':'Следующий месяц');
if([0,1,3,6,7].includes(p))h+='<div class="row month-row">'+arrow(-1)+btn('month:0',monthLabel(month),'')+arrow(1)+'</div>';
if(!p)h+=dashboard();
if(p===1)h+='<input id="q" placeholder="Поиск операций"><div id="results">'+transactions()+'</div>';
if(p===2)h+=wrap('Общий баланс <big>'+money(total())+'</big>')+D.accounts.map(a=>wrap(btn('accounts:'+a.id,title(2,a.name)+'<b>'+money(balance(a.id))+'</b>'))).join('')+(balance('')?wrap('Без счёта · '+money(balance(''))):'')+(D.accounts.length>=2?btn('transfer','Перевести','primary'):'');
if(p===3)h+=stats();
if(p===4)h+=profileCard()+cloudPanel()+wrap('<div class="card-title">Финансы</div>'+[5,6,7,8].map((i,j)=>btn('go:'+i,title([16,7,17,18][j],names[i])+menuArrow(),'row item')).join(''))+preferences();
if(p===5)h+=wrap('Накопления <big>'+paint('z',money(sum(D.goals,g=>g.saved)))+'</big>')+D.goals.map(g=>wrap(btn('goals:'+g.id,'<span class="row">'+esc(g.name)+'<b>'+money(g.saved)+'</b></span>'+progress(g.saved,g.value,true)+(g.date?date(g.date):''),'block')+btn('deposit:'+g.id,'Пополнить +'))).join('');
if(p===6){let cs=D.cats.filter(c=>c.type==='out'&&c.value);h+=wrap('Потрачено в пределах категорий с лимитом <big>'+money(sum(cs,amount))+'</big>'+progress(sum(cs,amount),sum(cs,c=>c.value),false))+wrap(listCats('out',true))}
if(p===7)h+=wrap('Ежемесячно <big>'+money(sum(D.fixed,f=>f.value))+'</big>')+D.fixed.slice().sort((a,b)=>a.day-b.day).map(f=>wrap(btn('fixed:'+f.id,'<span>'+esc(f.name)+'<small>'+f.day+' числа</small></span><b>'+money(f.value)+'</b>')+(period().some(t=>t.fixedId===f.id)?paint('g','Оплачено ✓'):btn('pay:'+f.id,'Отметить оплату')))).join('');
if(p===8)h+=['out','in'].map(k=>wrap('<h2>'+(k==='out'?'Расходы':'Доходы')+'</h2>'+D.cats.filter(c=>c.type===k).map(c=>btn('cats:'+c.id,title(c.icon,c.name)+'<span>'+(c.value?money(c.value):'')+' <i class="dot" style="--c:'+palette[c.color]+'"></i></span>','row item')).join(''))).join('');
app.innerHTML=h;
nav.children[active].setAttribute('aria-current','page');
FinanceUI.afterRender(p);
if($('#q'))$('#q').oninput=e=>$('#results').innerHTML=transactions(e.target.value)
}

function save(next){
if(modal.dataset.busy)return;
const sheet=modal.open && modal.firstElementChild;
if(sheet){modal.dataset.busy='1';sheet.inert=true}
persist(next).catch(()=>{
  if(sheet)sheet.inert=false;
  alert("Ошибка сохранения на устройстве")
}).finally(()=>{delete modal.dataset.busy})
}
function form(name,h,submit,del){
modal.innerHTML='<div class="sheet"><div class="sheet-header" tabindex="-1" autofocus><h2 id="sheetTitle">'+name+'</h2></div>'+
  '<form autocomplete="off"><div class="sheet-fields">'+h+(del?btn('del','Удалить','danger'):'')+
  '</div><div class="actions">'+btn('close','Отмена','secondary')+'<button class="primary">Сохранить</button></div></form></div>';
FinanceUI.open();
$('form').onsubmit=e=>{e.preventDefault();if(modal.dataset.busy||locked||!FinanceUI.check(e.target))return;try{submit(Object.fromEntries(new FormData(e.target)))}catch(err){alert(err.message)}};
if(del)$('.danger').onclick=()=>{if(confirm('Удалить запись?'))del()}
}
const input=(k,t,v='',type='text',extra='required')=>'<label>'+t+'<input name="'+k+'" value="'+esc(v)+'" type="'+type+'" '+extra+'></label>';
const num=(k,t,v,min=.01)=>input(k,t,v?v/100:'','number','inputmode="decimal" step=".01" min="'+min+'" '+(min>0?'required':''));
const options=(k,t,a,v)=>'<label>'+t+'<select name="'+k+'">'+a.map(([id,n])=>'<option value="'+esc(id)+'" '+(id===v?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
const cents=v=>{let n=Math.round(Number(v||0)*100);if(!Number.isSafeInteger(n))throw Error('Проверь сумму');return n};
function edit(k,id,init={}){
const x=lookup(k,id)||init,types=[['out','Расход'],['in','Доход']],a=D.accounts.map(y=>[y.id,y.name]),acc=options('acc','Счёт',[['','Без счёта'],...a],x.acc),cats=t=>options('cat','Категория',D.cats.filter(y=>y.type===t).map(y=>[y.id,y.name]),x.cat);
const used=!!id&&[...D.tx,...D.fixed].some(y=>k==='accounts'?(y.acc===id||y.to===id):k==='cats'&&y.cat===id);
let h=input('name','Название',x.name,'text',k==='tx'?'':'required');
if(k==='accounts')h+=num('value','Начальный баланс, ₽',x.value,-999999999);
if(k==='goals')h+=num('value','Цель, ₽',x.value)+num('saved','Накоплено, ₽',x.saved,0)+input('date','Срок',x.date,'date','');
if(k==='fixed')h+=num('value','Сумма, ₽',x.value)+input('day','Число месяца',x.day??'','number','required min=1 max=31')+cats('out')+acc;
if(k==='cats'){
h+=options('type','Тип',types,x.type)+num('value','Лимит расходов или цель доходов, ₽',x.value,0);
for(let f of ['icon','color']) h+=(f==='icon'?'Иконка':'Цвет в статистике')+'<div class="grid">'+(f==='icon'?paths:palette).map((s,i)=>'<label><input type="radio" name="'+f+'" value="'+i+'" '+((x[f]??0)===i?'checked':'')+'>'+(f==='icon'?icon(i):'<i class="dot" style="--c:'+s+'"></i>')+'</label>').join('')+'</div>'
}
if(k==='tx')h=options('type','Операция',[...types,['move','Перевод']],x.type)+num('value','Сумма, ₽',x.value)+h+'<div id="cf"></div>'+acc+'<div id="dest"></div>'+input('date','Дата',x.date||(today().startsWith(month)?today():month+'-01'),'date');
h='<div class="atl-tip">'+esc(chooseTip('form.'+k))+'</div>'+h
form(({tx:'Операция',accounts:'Счёт',cats:'Категория',fixed:'Постоянная трата',goals:'Цель'})[k],h,v=>{
v.name=v.name.trim();if(k!=='tx'&&!v.name)throw Error('Введи название');
if(k==='cats'&&used&&x.type!==v.type)throw Error('Категория используется');
if(k==='tx'&&v.type==='move'&&(!v.acc||!v.to||v.acc===v.to))throw Error('Выбери два разных счёта');
if((k==='fixed'||k==='tx'&&v.type!=='move')&&!cat(v.cat))throw Error('Сначала добавь категорию');
for(let f of ['value','saved'])if(f in v)v[f]=cents(v[f]);
for(let f of ['icon','color','day'])if(f in v)v[f]=Number(v[f]);
if(x.fixedId&&v.type==='out')v.fixedId=x.fixedId;
v.id=id||uid();save({...D,[k]:id?D[k].map(y=>y.id===id?v:y):[v,...D[k]]})
},id?()=>used?alert('Сначала измени связанные записи'):save({...D,[k]:D[k].filter(y=>y.id!==id)}):null);
if(k==='tx'){let t=$('[name=type]');t.onchange=()=>{$('#cf').innerHTML=t.value==='move'?'':cats(t.value);$('#dest').innerHTML=t.value==='move'?options('to','Куда',a,x.to):''};t.onchange()}
}

document.onclick=e=>{
let action=e.target.closest('[data-a]')?.dataset.a;if(!action)return;
let [k,id]=action.split(':');
if(k==='cloud')return cloudAction(id);
if(locked)return;
if(k==='go'){if(!modal.open){p=+id;render()}}
if(k==='month'){let d=new Date(month+'-01T12:00');d.setMonth(d.getMonth()+Number(id));month=+id?d.getFullYear()+'-'+pad(d.getMonth()+1):today().slice(0,7);render()}
if(k==='kind'){kind=id;render()}
if(k==='close'){FinanceUI.dismiss()}
if(['accounts','cats','fixed','goals','tx'].includes(k))edit(k,id);
if(k==='transfer')edit('tx','',{type:'move'});
if(k==='pay'){let f=lookup('fixed',id),[y,m]=month.split('-');edit('tx','',{...f,type:'out',fixedId:id,date:month+'-'+pad(Math.min(f.day,new Date(+y,+m,0).getDate()))})}
if(k==='deposit')form('Пополнить цель',num('value','Сумма, ₽'),v=>save({...D,goals:D.goals.map(g=>g.id===id?{...g,saved:g.saved+cents(v.value)}:g)}));
if(k==='theme'&&!!D.light!==(id==='light'))save({...D,light:id==='light'});
if(k==='photo')$('#avatarInput').click()
if(k==='profile')form('Редактировать профиль',input('name','Имя',D.profile||'','text','required maxlength="48"')+(D.avatar?'<label class="remove-photo"><input name="remove" type="checkbox">Убрать фото</label>':''),v=>{if(!v.name.trim())throw Error('Введи имя');save({...D,profile:v.name.trim(),avatar:v.remove?'':D.avatar||''})});
if(k==='export'){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(D)],{type:'application/json'}));a.download='ATLANT-Finance-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
if(k==='import')$('#backup').click()
};
function validate(b){

if(!b||typeof b.profile!=='string'||b.version!==1||!['tx','accounts','cats','fixed','goals'].every(k=>Array.isArray(b[k])&&b[k].every(x=>typeof x.name==='string'&&typeof x.id==='string'&&/^[a-zA-Z0-9_-]+$/.test(x.id)&&Number.isSafeInteger(x.value)))||b.cats.some(x=>!Number.isInteger(x.icon)||!paths[x.icon]||!Number.isInteger(x.color)||!palette[x.color])||b.goals.some(x=>!Number.isSafeInteger(x.saved)||x.date&&!/^\d{4}-\d\d-\d\d$/.test(x.date))||b.fixed.some(x=>!Number.isInteger(x.day))||b.tx.some(x=>!/^\d{4}-\d\d-\d\d$/.test(x.date)||x.type==='move'&&!b.accounts.some(a=>a.id===x.to)))throw Error();
for(let key of ['accounts','tx','fixed','goals','cats']){
let ids=new Set();
for(let x of b[key]){
if(typeof x.id!=='string'||ids.has(x.id)||(key!=='accounts'&&x.value<0))throw Error();
ids.add(x.id)
}}
if(b.cats.some(c=>!['in','out'].includes(c.type))||b.goals.some(g=>g.value<=0||g.saved<0||typeof g.date!=='string'))throw Error();
for(let t of [...b.tx,...b.fixed]){
if(t.value<=0||typeof t.acc!=='string'||(t.acc&&!b.accounts.some(a=>a.id===t.acc)))throw Error();
if(b.tx.includes(t)&&(typeof t.date!=='string'||!['move','out','in'].includes(t.type)))throw Error();
if(t.type==='move'?(!t.acc||t.to===t.acc):!b.cats.some(c=>c.id===t.cat&&c.type===(t.type||'out')))throw Error()
}
return b}
$('#backup').onchange=async e=>{
try{let b=validate(JSON.parse(await e.target.files[0].text()))
if(confirm('Заменить текущие данные копией?'))save(b)
}catch{alert('Неверный файл')}e.target.value=''
};
let req=indexedDB.open('ATLANT_FINANCE_DEV',1);req.onupgradeneeded=()=>req.result.createObjectStore('state');req.onerror=()=>app.textContent='Не удалось открыть хранилище';
req.onsuccess=()=>{db=req.result;restore()};
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js');

$('#avatarInput').onchange=async e=>{
 const file=e.target.files[0], accountId=owner
 e.target.value=''
 if(!file)return
 const url=URL.createObjectURL(file)
 try{
   const img=new Image()
   img.src=url
   await img.decode()
   const side=Math.min(img.naturalWidth,img.naturalHeight)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=256
   canvas.getContext('2d').drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,256,256)
   if(owner===accountId&&!locked)save({...D,avatar:canvas.toDataURL('image/jpeg',.84)})
 }catch{alert('Не удалось открыть фото. Выбери другое изображение.')}
 finally{URL.revokeObjectURL(url)}
}



const PROJECT="https://oxincivuxcponxqissca.supabase.co",PUBLIC_KEY="sb_publishable_PjA_QsX7_b1NrXcQlOgjmw_brR5m_ZL",SDK='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1',AUTH_KEY='atlant-finance-auth-v1';
const blank=D
let client,loading,owner='',email='',rev=0,dirty=false,status='',running,locked=false
function syncText(){
 return status.startsWith('Синхронизировано')&&lastSync?'Синхронизировано · '+lastSync+' · версия '+rev:status||'Данные на этом устройстве'
}
let lastSync=''
function cloudPanel(){
 return '<section class="atl-account"><div class="atl-kicker"><span class="atl-dot" data-state="'+syncState()+'"></span>Аккаунт ATLANT</div><div class="atl-email">'+esc(owner?email:'ATLANT Core')+'</div><div id="sync" data-status role="status">'+esc(syncText())+'</div><div class="atl-row">'+
 (owner?btn('cloud:sync','Синхронизировать','primary')+btn('cloud:logout','Выйти','secondary'):btn('cloud:login','Войти по почте','primary')+btn('cloud:signup','Создать аккаунт','secondary'))+'</div></section>'
}
function syncState(){return !owner?'guest':status.startsWith('Синхронизировано')&&!dirty?'ok':'waiting'}
function report(s){
 status=s
 if(s.startsWith('Синхронизировано'))lastSync=new Date().toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 if($('#sync'))$('#sync').textContent=syncText()
 if($('.atl-dot'))$('.atl-dot').dataset.state=syncState()
}
async function connect(){
  if(client)return client
  if(!window.supabase){
    if(!loading)loading=new Promise((resolve,reject)=>{
      const tag=document.createElement('script')
      tag.src=SDK;tag.crossOrigin='anonymous';tag.referrerPolicy='no-referrer'
      const timer=setTimeout(()=>reject(Error()),10000)
      tag.onload=()=>{clearTimeout(timer);resolve()};tag.onerror=()=>{clearTimeout(timer);reject()};document.head.append(tag)
    }).finally(()=>loading=null)
    await loading
  }
  return client??=window.supabase.createClient(PROJECT,PUBLIC_KEY,{auth:{
    storageKey:AUTH_KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false
  }})
}
function read(key){
  return new Promise((resolve,reject)=>{
    const r=db.transaction('state').objectStore('state').get(key)
    r.onsuccess=()=>resolve(r.result);r.onerror=reject
  })
}
function write(key,value){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('state','readwrite')
    tx.objectStore('state').put(value,key)
    tx.oncomplete=resolve;tx.onabort=reject
  })
}
function cache(){
  return write('core:'+owner,{data:D,rev,dirty})
}
async function persist(next){
  if(locked)return
  const key=owner, previous=D, pending=dirty
  D=next;dirty=!!key
  try{
    if(key)await cache()
    else await write('data',next)
  }catch(error){
    if(D===next){D=previous;dirty=pending}
    throw error
  }
  if(key!==owner)return
  FinanceUI.close();render()
  if(owner)sync()
}
function sync(manual=false){
  if(!owner)return
  if(running)return running
  running=exchange(manual).catch(()=>report(dirty?'Сохранено на устройстве · повторите синхронизацию':'Нет связи с облаком · повторите вход или синхронизацию')).finally(()=>running=null)
  return running
}
async function exchange(manual){
  report('Синхронизация…')
  const api=await connect()
  const session=(await api.auth.getSession()).data.session
  if(session?.user.id!==owner)throw Error()
  const table=()=>api.from('finance_state')
  const {data:row,error}=await table().select('revision,payload').eq('user_id',owner).maybeSingle()
  if(error)throw error
  if(dirty && (row?.revision||0)!==rev){
    if(row && JSON.stringify(normalize(row.payload))===JSON.stringify(normalize(D))){
      rev=row.revision;dirty=false;await cache()
    }else if(!manual||!row||!confirm('В облаке другая версия. Загрузить её вместо местной? Чтобы сохранить свою, сначала отмени и сделай экспорт.')){
      report('Версии различаются · синхронизируйте вручную');return
    }else dirty=false
  }
  if(!dirty && row && row.revision!==rev){
    if(modal.open){report('Обновление доступно · закройте форму и синхронизируйте');return}
    D=validate(row.payload);rev=row.revision;await cache();render()
  }
  if(!row && rev){report('Облачная запись недоступна');return}
  while(dirty){
    const snapshot=D
    const op=rev?table().update({payload:snapshot}).eq('user_id',owner).eq('revision',rev):table().insert({payload:snapshot})
    const saved=await op.select('revision').single()
    if(saved.error)throw saved.error
    rev=saved.data.revision;dirty=snapshot!==D
    await cache()
  }
  report('Синхронизировано · версия '+rev)
}
function normalize(obj){
  if(Array.isArray(obj))return obj.map(normalize)
  if(!obj||typeof obj!=='object')return obj
  return Object.fromEntries(Object.keys(obj).sort().map(k=>[k,normalize(obj[k])]))
}
async function activate(user){
  const local=await read('core:'+user.id)
  const guest=D
  owner=user.id;email=user.email;rev=local?.rev||0;dirty=local?.dirty||false
  D=local?.data||blank
  FinanceUI.close();render()
  if(local){sync();return}
  await sync()
  if(!rev&&!dirty&&status.startsWith('Синхронизировано')){
    const hasData=guest.profile||['accounts','goals','tx','cats','fixed'].some(k=>guest[k].length)
    if(hasData&&confirm('Облако пустое. Скопировать в него местные данные Finance?'))D=guest
    dirty=true;await cache();render();await sync()
  }
}
async function guestData(){
  const data=await read('data')||blank
  const defaults=['Продукты','Транспорт','Спорт','Связь','Покупки','Зарплата','Фриланс'].map((name,i)=>({name,id:'c'+i,type:i<5?'out':'in',value:0,icon:i+8,color:[0,8,1,3,2,0,9][i]}))
  return {...data,cats:data.cats.filter(c=>!defaults.some(d=>d.id===c.id&&d.name===c.name&&d.type===c.type&&d.icon===c.icon&&d.color===c.color&&d.value===c.value)||[...data.tx,...data.fixed].some(t=>t.cat===c.id))}
}
async function restore(){
  locked=true;app.inert=true
  try{
    D=await guestData()
    render()
    const stored=JSON.parse(localStorage.getItem(AUTH_KEY)||'null')
    if(stored?.user?.id && await read('core:'+stored.user.id)){
      await activate(stored.user)
    }else if(stored){
      const api=await connect()
      const session=(await api.auth.getSession()).data.session
      if(session)await activate(session.user)
      else report('Войдите снова · показаны местные данные')
    }
  }catch{report('Не удалось восстановить подключение')}
  finally{locked=false;app.inert=false}
}
async function cloudAction(action){
  if(locked)return
  if(action==='sync')return sync(true)
  if(action==='logout'){
    if(!client){try{await connect()}catch{report('Для выхода нужна сеть');return}}
    if(running)await running
    if(dirty&&!confirm('Есть несохранённые в облаке изменения. Они останутся на этом устройстве до повторного входа. Выйти?'))return
    locked=true
    try{
      const result=await client.auth.signOut({scope:'local'})
      if(result.error)throw result.error
      owner=email=status='';dirty=false;rev=0;D=await guestData();render()
    }catch{report('Не удалось выйти')}finally{locked=false}
    return
  }
  const register=action==='signup'
  const title=register?'Создать аккаунт':'Войти в ATLANT Core'
  form(title,input('email','Почта','','email','required autocomplete="email"')+
    input('password','Пароль','','password','required autocomplete="'+(register?'new':'current')+'-password"')+'<small id="authError" role="alert"></small>',async values=>{
    if(locked)return
    locked=true
    const submit=$('form .primary')
    submit.disabled=true
    try{
      const api=await connect()
      const {data,error}=await api.auth[register?'signUp':'signInWithPassword'](values)
      if(error){$('#authError').textContent=error.message;return}
      if(!data.session){FinanceUI.close();report('Подтвердите почту и войдите в Finance');return}
      app.inert=true
      await activate(data.user)
    }catch{if($('#authError')&&modal.open)$('#authError').textContent='Ошибка подключения. Попробуйте ещё раз.'
      else report('Ошибка подключения')}
    finally{submit.disabled=false;locked=false;app.inert=false}
  })
  $('form .primary').textContent=title
}
window.addEventListener('online',()=>{if(!locked)sync()})
window.addEventListener('focus',()=>{if(!locked&&!modal.open)sync()})
