import * as model from '../src/model.js'
import * as views from '../src/views.js'
import {chromium,webkit} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
function run(){
const assert=(ok,t)=>{if(!ok)throw Error(t)}
function rejects(f){let ok=false;try{f()}catch{ok=true}assert(ok,'expected rejection')}
assert(views.money(1000000000,'RUB').startsWith('10,000,000 '),'whole millions')
assert(views.money(1000000005,'RUB').startsWith('10,000,000.05 '),'zero padded cents')
assert(views.money(-1000000050,'USD').startsWith('-10,000,000.50 '),'negative fractional')
const {blank,cents,decimal,due,validate,ledger,flow}=model
const book=blank()
book.version=1
book.accounts=[{id:'one',name:'A',value:10000},{id:'two',name:'B',value:-2500},{id:'three',name:'C',currency:'USD',value:100}]
const base={name:'<img onerror=alert()>',date:'2024-02-29',acc:'one'}
book.tx=[{...base,id:'a',type:'move',to:'two',value:990},{...base,id:'b',type:'out',value:31,cat:'cat0',archived:true},{...base,id:'c',type:'in',cat:'cat5',value:32}]
const data=validate(JSON.parse(JSON.stringify(book))),l=ledger(data)
assert(data.version===2&&book.version===1,'migration')
assert(l.balances.get('one')===9011&&l.balances.get('two')===-1510,'balances')
assert(l.totals.get('RUB')===7501&&l.totals.get('USD')===100,'currency')
const f=flow(data.tx,'2024-02')
assert(f.net===1&&f.income===32&&f.expense===31,'transfer and archive')
const filter={order:'new',query:'',monthOnly:true,limit:40,archive:false,month:'2024-02',currency:'USD',names:new Map()}
assert(!views.listing(data,l,filter).includes('data-act="tx"'),'currency of drilldown')
const formatted={...data,tx:[{...data.tx[2],value:123456789}]}
assert(views.listing(formatted,ledger(formatted),{...filter,currency:'RUB',query:'1,234,567.89'}).includes('data-act="tx"'),'grouped amount search')
assert(cents('0,1')+cents('0.20')===30&&cents('-0.01')===-1,'money')
for(const n of [0,1,-1,99999999999,Number.MAX_SAFE_INTEGER])assert(cents(decimal(n))===n,'roundtrip')
assert(due('2024-02',31)==='2024-02-29'&&due('2025-02',29)==='2025-02-28','last day')
for(const v of ['1.111','NaN','1e3','--1',''])rejects(()=>cents(v))
for(const bad of [{to:'one'},{to:'three'},{date:'2023-02-29'},{acc:'lost'},{value:0},{value:1.5},{value:Number.MAX_SAFE_INTEGER}])rejects(()=>validate({...book,tx:[{...book.tx[0],...bad}]}))
rejects(()=>validate({...book,tx:[...book.tx,book.tx[0]]}))
rejects(()=>validate({...book,avatar:'javascript:alert()'}))
for(let tab=0;tab<5;tab++){
 const html=views.view(data,l,{tab,currency:'RUB',currencies:['RUB','USD'],month:'2024-02',names:new Map(),openings:new Map(),query:'',limit:40,archive:false,shared:{}})
 assert(html.length>100&&!html.includes('<img onerror'),'view '+tab)
}
return 'ok'
}
console.log('Ledger',run())
import {exchange} from '../src/cloud.js'
async function testExchange(){
 const oldFetch=globalThis.fetch
 let row, writes=0, race=false
 globalThis.fetch=async (url,options)=>{
   if(options.method!=='GET'){
     const body=JSON.parse(options.body)
     assert.deepEqual(Object.keys(body),['payload'])
     writes++
     if(row){
       assert.equal(options.method,'PATCH')
       assert.ok(url.includes('&revision=eq.'+row.revision+'&'))
       if(race)return Response.json([])
     }else assert.equal(options.method,'POST')
     row={revision:(row?.revision||0)+1,payload:body.payload}
   }
   return Response.json(row?[row]:[])
 }
 try{
   const first={data:model.blank(),rev:0,dirty:true}
   const saved=(await exchange(first,'test','test')).next
   assert.equal(saved.rev,1)
   assert.equal(saved.dirty,false)
   const retry=await exchange(first,'test','test')
   assert.equal(retry.next.dirty,false)
   assert.equal(retry.next.rev,1)
   const divergent={...first,data:{...first.data,profile:'Changed offline'}}
   assert.equal((await exchange(divergent,'test','test')).conflict,true)
   assert.equal((await exchange({...first,dirty:false},'test','test')).next.rev,1)
   assert.equal(writes,1)
   race=true
   await assert.rejects(exchange({...saved,dirty:true},'test','test'))
   race=false
   assert.equal((await exchange({...saved,dirty:true},'test','test')).next.rev,2)
   console.log('Mock REST write permissions, pull, conflict and stale revision OK')
 }finally{globalThis.fetch=oldFetch}
}
await testExchange()
let down=false
const server=createServer(async(req,res)=>{
 try{
   if(down){req.socket.destroy();return}
   const path=req.url==='/'?'index.html':req.url.slice(1)
   if(!/^[a-z0-9./-]+$/i.test(path)||path.includes('..'))throw Error()
   const file=await readFile(path)
   res.setHeader('content-type',({js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',webmanifest:'application/manifest+json'})[path.split('.').pop()]||'text/plain')
   res.end(file)
 }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(8080,'127.0.0.1',r))
try{
 for(const engine of [chromium,webkit]){
   down=false
   const browser=await engine.launch()
   try{
     await checkCloudRestore(browser,'http://127.0.0.1:8080/')

     const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
     const errors=[]
     page.on('pageerror',e=>errors.push(e.message))
     page.setDefaultTimeout(10000)
     await page.goto('http://127.0.0.1:8080/')
     await page.waitForSelector('.sum')
     await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
     for(const width of [320,375,430,768]){
       await page.setViewportSize({width,height:800})
       for(let i=0;i<5;i++){
         await page.locator('nav button').nth(i).tap()
         assert.equal(await page.locator('h1').innerText(),views.tabs[i])
         assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
       }
     }
     await page.locator('nav button').first().tap()
     assert.match(await page.innerText('[data-act=now]'),/^[А-ЯЁ][а-яё]+ \d{4}$/)
     await page.locator('#action button').tap()
     assert.ok(await page.locator('dialog select[name=type]').isVisible())
     await page.locator('dialog .next').tap()
     assert.ok(await page.locator('dialog select[name=cat]').isVisible())
     await page.locator('dialog .next').tap()
     assert.ok(await page.locator('dialog input[name=value]').isVisible())
     await page.locator('dialog [data-act=close]').tap()
     await page.locator('nav button').nth(2).tap()
     await page.locator('#action button').tap()
     const sheet=page.locator('dialog')
     const before=await sheet.boundingBox()
     assert.ok(Math.abs(before.y+before.height/2-page.viewportSize().height/2)<2)
     assert.equal(await sheet.locator('select[name=currency]').isVisible(),true)
     assert.equal(await sheet.locator('input[name=name]').isVisible(),false)
     await sheet.locator('.next').tap()
     await page.fill('input[name=name]','Тест')
     const after=await sheet.boundingBox()
     assert.ok(Math.abs(before.y-after.y)<1&&after.height===before.height)
     await page.fill('input[name=value]','100,50')
     await page.locator('form .primary').click()
     await page.waitForSelector('dialog',{state:'hidden'})
     await page.locator('nav button').first().tap()
     assert.match(await page.innerText('.sum'),/100\.50/)
     await page.locator('nav button').last().tap()
     page.on('dialog',d=>d.accept())
     await page.evaluate(()=>document.querySelector('#toast').textContent='')
     await page.setInputFiles('#upload',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...model.blank(),accounts:[{id:'one',name:'test',value:12345}]}))})
     await page.waitForSelector('[data-act=undo]')
     await page.waitForFunction(()=>document.querySelector('#toast').textContent!=='',null,{timeout:5000})
     await page.locator('nav button').first().tap()
     await page.waitForFunction(()=>document.querySelector('.sum')?.textContent.includes('123.45'))
     const checkMigration=await page.evaluate(async legacy=>{
       const request=r=>new Promise((resolve,reject)=>{
         r.onsuccess=()=>resolve(r.result)
         r.onerror=()=>reject(r.error)
       })
       const old=await request(indexedDB.open('ATLANT_FINANCE_DEV'))
       const key='core:synthetic'
       const record={data:legacy,rev:4,dirty:true}
       await request(old.transaction('state','readwrite').objectStore('state').put(record,key))
       const {restore,commit,backup}=await import('/src/store.js')
       const saved=await restore('synthetic')
       const original=await backup('synthetic','original')
       const fresh=await commit('synthetic',saved,{...saved,data:{...saved.data,profile:'New'}},'Импорт')
       let staleRejected=false
       try{await commit('synthetic',saved,saved)}catch{staleRejected=true}
       const intact=await request(old.transaction('state').objectStore('state').get(key))
       old.close()
       return saved.rev===4&&saved.dirty&&original.data.accounts[0].value===500&&
         saved.data.version===2&&fresh.data.profile==='New'&&staleRejected&&
         (await backup('synthetic','undo')).data.profile==='Old'&&intact.data.version===1
     },{...model.blank(),version:1,profile:'Old',accounts:[{id:'one',name:'Legacy',value:500}]})
     assert.ok(checkMigration)
     console.log(engine.name(),'migration, backup and stale tab rejection OK')
     await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
     await page.evaluate(async()=>{
       for (const resource of ['/', '/src/app.js','/styles/finance.css']){
         if(!await caches.match(resource))throw Error('Missing cache '+resource)
       }
     })
     // Block the origin itself. WebKit's setOffline can also block service worker navigations.
     down=true
     if(engine===chromium)await page.context().setOffline(true)
     await page.reload()
     await page.waitForSelector('.sum')
     assert.match(await page.innerText('.sum'),/123\.45/)
     const ms=await page.evaluate(async()=>{
       const js=[],layout=[]
       const tabs=[...document.querySelectorAll('nav button')]
       document.body.getBoundingClientRect()
       for(let i=0;i<100;i++){
         await new Promise(resolve=>requestAnimationFrame(resolve))
         const b=tabs[(i+1)%tabs.length],t=performance.now()
         b.click()
         js.push(performance.now()-t)
         document.body.getBoundingClientRect()
         layout.push(performance.now()-t)
       }
       const stats=values=>{
         const ordered=values.slice().sort((a,b)=>a-b)
         return {p95:ordered[Math.ceil(.95*ordered.length)-1],max:ordered.at(-1),over10:values.filter(x=>x>10).length,n:values.length}
       }
       return {js:stats(js),throughLayout:stats(layout)}
     })
     console.log('ATLANT_TIMING',engine.name(),JSON.stringify(ms))
     assert.deepEqual(errors,[])
   }finally{await browser.close()}
 }
}finally{server.close()}

// Fresh browser profile with no app data. Only the ID session survives on the mock server.
async function checkCloudRestore(browser,base){
 const ctx=await browser.newContext({serviceWorkers:'block'})
 try{
   const page=await ctx.newPage()
   const id='00000000-0000-4000-8000-000000000057'
   const taskId='00000000-0000-4000-8000-000000000058'
   const {blank}=await import('../src/model.js')
   const payload=blank();payload.profile='Restored'
   let refreshes=0,unexpectedWrites=0
   await page.addInitScript(({id,key})=>{
     const user={id,email:'restore@example.invalid'}
     localStorage.setItem('atlant-id-auth-v2',JSON.stringify({user,expires_at:1,access_token:'expired',refresh_token:'mock-refresh'}))
     localStorage.setItem(key,JSON.stringify({user,linked:true,access_token:'expired'}))
   },{id,key:'atlant-finance-auth-v1'})
   await page.route('https://*.supabase.co/**',async route=>{
     const req=route.request(),path=new URL(req.url()).pathname
     const send=json=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}})
     if(path==='/auth/v1/token'){
       refreshes++
       return send({user:{id},access_token:'fresh',refresh_token:'rotated',expires_at:4000000000})
     }
     if(path==='/rest/v1/finance_state'){
       if(req.headers().authorization!=='Bearer fresh')return route.abort()
       if(req.method()!=='GET')unexpectedWrites++
       return send([{revision:7,payload}])
     }
     if(path==='/rest/v1/rpc/save_workout')unexpectedWrites++
     return send([])
   })
   const reading=page.waitForResponse(r=>new URL(r.url()).pathname==='/rest/v1/finance_state',{timeout:12000})
   await Promise.all([reading,page.goto(base)])
   await page.waitForFunction(async ({id,taskId})=>{
     const store=await import('./src/store.js')
     const s=await store.restore(id)
     return s.rev===7&&s.data.profile==='Restored'
   },{id,taskId},{timeout:12000,polling:200})
   assert.equal(refreshes,1)
   assert.equal(unexpectedWrites,0)
   console.log(browser.browserType().name(),'fresh storage, session rotation and cloud restore OK')
 }finally{await ctx.close()}
}
