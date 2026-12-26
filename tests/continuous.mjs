import {chromium,webkit} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const crm=process.argv[2]==='crm'
const server=createServer(async(req,res)=>{
  try{
    const path=req.url.split('?')[0].replace(/^\//,'').replace(/\/$/,'/index.html')||'index.html'
    if(path.includes('..')||!/^([a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]+$/.test(path))throw Error()
    const bytes=await readFile(path)
    res.setHeader('content-type',({js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',png:'image/png'})[path.split('.').pop()]||'application/octet-stream')
    res.end(bytes)
  }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
try{
 for(const engine of [webkit,chromium]){
  const browser=await engine.launch()
  try{
   for(const base of ['previous/','']){
    const ctx=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block'})
    const p=await ctx.newPage(),errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto('http://127.0.0.1:'+server.address().port+'/'+base)
    await p.waitForSelector('nav button')
    await p.evaluate(async crm=>{
      const {blank,day}=await import('./src/model.js'),store=await import('./src/store.js')
      const data=blank()
      if(crm){
        for(let i=0;i<600;i++){
          const client='c'+i,created=Date.now()-i*60000
          data.clients.push({id:client,name:'Студия '+i,phone:'12345',email:'',links:'',address:'',fileUrl:'',notes:'',archived:false,created})
          data.deals.push({id:'d'+i,stage:['work','talk','new','hold','lost'][i%5],amount:202500,paid:'',due:'',client,owner:'',notes:'',title:'Проект '+i,created,archived:false})
        }
        await store.write('guest',{data,dirty:false,v:0,rev:0})
      }else{
        const state=await store.restore('guest')
        for(let i=0;i<5000;i++)data.tx.push({name:'Студия '+i,id:'t'+i,acc:'',date:day(new Date(Date.now()-i*600000)),type:'out',value:1050,cat:data.cats[0].id})
        await store.commit('guest',state,{...state,data})
      }
    },crm)
    await p.reload()
    await p.waitForSelector('nav button')
    await p.waitForTimeout(450)
    const result=await p.evaluate(async crm=>{
      const $=s=>document.querySelector(s),tabs=[...document.querySelectorAll('nav button')]
      const frame=()=>new Promise(r=>requestAnimationFrame(r))
      const report={}
      async function sample(k,n,op){
        const gaps=[],cost=[]
        let prev=await frame()
        for(let i=0;i<n;i++){
          const t=performance.now()
          op(i)
          document.body.getBoundingClientRect()
          cost.push(performance.now()-t)
          const now=await frame()
          gaps.push(now-prev);prev=now
        }
        const p95=x=>+x.sort((a,b)=>a-b)[Math.ceil(.95*x.length)-1].toFixed(2)
        report[k]={layout95:p95(cost),interval95:p95(gaps),over33ms:gaps.filter(g=>g>33.5).length,n}
      }
      const tab=i=>tabs[i].click()
      for(let i=1;i<=tabs.length;i++){tab(i%tabs.length);await frame()}
      await sample('tabs',48,i=>tab((i+1)%tabs.length))
      tab(1)
      const search=$(crm?'#search-1':'#query')
      function type(q){search.value=q;search.dispatchEvent(new Event('input',{bubbles:true}))}
      await sample('search',42,i=>type(['Ст','Студия ','Студия 2','Студия 25','Студия 25'+i%10,''][i%6]))
      type('')
      for(let i=0;i<3;i++)$(crm?'#results-1 [data-act=moreRows]':'#list [data-act=more]')?.click()
      const max=document.documentElement.scrollHeight-innerHeight
      if(max<900)throw Error('Missing scroll fixture')
      await sample('scroll',60,i=>scrollTo(0,max*(1-Math.cos(i*Math.PI/30))/2))
      tab(0)
      await sample('chart',30,i=>{
        if(crm)document.querySelectorAll('[data-act=period]')[i%3].click()
        else{
          const el=$('.plot input')
          el.value=1+i%Number(el.max);el.dispatchEvent(new Event('input',{bubbles:true}))
        }
      })
      tab(1)
      await sample('editor',24,i=>{
        if(i%2===0)$('#action button').click()
        else $('dialog [data-act=close]').click()
      })
      if($('dialog').open)throw Error('Dialog remained open')
      if(!location.pathname.startsWith('/previous/')){
        tab(1)
        const list=$(crm?'#results-1':'#list')
        if(!list||list.querySelectorAll(crm?'.item':'.entry').length<40)throw Error('List was lost on return')
        scrollTo(0,445)
        await frame()
        tab(0);await frame();tab(1);await frame()
        if(Math.abs(scrollY-445)>3)throw Error('Lost scroll position '+scrollY)
        type('Студия 222')
        if(!list.textContent.includes('Студия 222'))throw Error('Search result missing')
        type('no-results-zzz')
        if(list.querySelector('.item,.entry'))throw Error('Stale results')
        type('')
        if(!list.querySelector('.item,.entry'))throw Error('Empty after reset')
      }
      return report
    },crm)
    console.log('CONTINUOUS',engine.name(),base?'before':'after',JSON.stringify(result))
    assert.deepEqual(errors,[])
    await ctx.close()
   }
  }finally{await browser.close()}
 }
}finally{server.close()}
