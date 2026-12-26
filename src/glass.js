// ATLANT ID · Centered editor. Keep native controls and all values in the form.
export function stepFields(form){
  const body=form.querySelector('.body')
  const fields=[...body.children].filter(el=>el.matches('label,#paid'))
  if(!fields.length)return
  const input=el=>el.querySelector('input,textarea,select')
  const choice=el=>input(el).matches('select,[type=date],[type=file],[type=checkbox],[type=radio]')
  const picks=fields.filter(choice),text=fields.filter(el=>!choice(el))
  const pages=[]
  function group(items){
    for(let i=0;i<items.length;i+=2)pages.push(items.slice(i,i+2))
  }
  // The conditional payment date stays on the date page, never alone.
  const paid=body.querySelector('#paid')
  if(paid){
    group(picks.filter(el=>el!==paid&&input(el).name!=='due'))
    pages.push([picks.find(el=>input(el).name==='due'),paid].filter(Boolean))
  }else group(picks)
  group(text)
  const modal=form.closest('dialog')
  modal.classList.add('editor')
  const stage=document.createElement('div')
  stage.className='page-fields'
  body.prepend(stage)
  const panels=pages.map(items=>{
    const panel=document.createElement('div')
    panel.className='editor-page'
    panel.append(...items);stage.append(panel)
    return panel
  })
  const controls=document.createElement('div')
  controls.className='step-controls'
  controls.innerHTML='<button type="button" class="back">Назад</button><small aria-live="polite"></small><button type="button" class="next">Далее</button>'
  const [back,meter,next]=controls.children
  const save=form.querySelector('button.save,button.primary')
  const actions=form.querySelector('.actions')
  if(actions)body.append(actions)
  const error=form.querySelector('[role=alert]')
  if(error)body.append(error)
  controls.append(save);form.append(controls)
  const last=pages.length-1
  let current=0
  function show(i){
    current=i
    panels.forEach((panel,j)=>panel.hidden=i!==j)
    back.hidden=i===0
    meter.textContent=last?(i+1)+' / '+pages.length:''
    next.hidden=i===last
    save.hidden=i!==last
    body.scrollTop=0
    form.dispatchEvent(new Event('fieldchange'))
  }
  function advance(){
    if(current===last)return
    for(const el of pages[current])if(!el.hidden&&!input(el).reportValidity())return
    show(current+1)
  }
  next.onclick=advance
  back.onclick=()=>show(current-1)
  pages.forEach((items,i)=>items.forEach(el=>{
    const control=input(el)
    control.addEventListener('invalid',()=>{if(panels[i].hidden)show(i)})
    control.addEventListener('keydown',e=>{
      if(e.key!=='Enter'||e.isComposing||!control.matches('input')||choice(el))return
      const following=items[items.indexOf(el)+1]
      if(following){e.preventDefault();input(following).focus({preventScroll:true})}
      else if(i<last){e.preventDefault();advance()}
    })
  }))
  show(0)
}

export function fitSheet(dialog){
  const view=window.visualViewport
  let frame=0
  function fit(){
    if(!dialog.open||frame)return
    frame=requestAnimationFrame(()=>{
      frame=0
      if(!dialog.open)return
      const h=Math.round(view?.height||innerHeight)
      const y=Math.round(view?.offsetTop||0)
      const rise=Math.max(0,document.documentElement.clientHeight-y-h)
      for(const [key,value] of [['--visible',h],['--viewport-top',y],['--rise',rise]]){
        if(dialog.style.getPropertyValue(key)!==value+'px')dialog.style.setProperty(key,value+'px')
      }
      dialog.classList.toggle('keyboard',rise>90)
      const el=document.activeElement,body=dialog.querySelector('.body')
      if(!dialog.classList.contains('editor')||!body?.contains(el))return
      const box=body.getBoundingClientRect(),field=el.getBoundingClientRect()
      if(field.bottom>box.bottom)body.scrollTop+=field.bottom-box.bottom+4
      else if(field.top<box.top)body.scrollTop-=box.top-field.top+4
    })
  }
  view?.addEventListener('resize',fit)
  view?.addEventListener('scroll',fit)
  window.addEventListener('resize',fit)
  dialog.addEventListener('focusin',fit)
  dialog.addEventListener('close',()=>{
    if(dialog.open)return
    dialog.classList.remove('keyboard','auth','editor')
    for(const key of ['--visible','--viewport-top','--rise'])dialog.style.removeProperty(key)
  })
  return fit
}
export function liquidDock(nav,choose){
  let drag=null,suppress=false,release;
  const tabs=[...nav.querySelectorAll('button')];
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    const pos =Math.max(0,Math.min(tabs.length-1,(e.clientX-drag.left)/drag.step-.5));
    const dx=e.clientX-drag.x,delta=e.clientX-drag.prev;
    if(Math.abs(dx)>5)drag.moved=true;
    drag.prev=e.clientX;
    drag.slot=Math.round(pos);
    if(!drag.moved)return;
    if(!nav.hasPointerCapture(e.pointerId))nav.setPointerCapture(e.pointerId);
    nav.classList.add('scrub');
    nav.style.setProperty('--drag',pos);
    nav.style.setProperty('--stretch',1+Math.min(.2,Math.abs(delta)/90));
    nav.style.setProperty('--tilt',Math.max(-6,Math.min(6,delta/2))+'deg');
    nav.style.setProperty('--shine',((pos+.5)/tabs.length*100)+'%');
    if(drag.highlight!==drag.slot){
      drag.highlight=drag.slot;
      tabs.forEach((tab,i)=>tab.classList.toggle('hovered',i===drag.slot));
    }
  }
  function end(e){
    if(!drag||drag.id!==e.pointerId)return;
    const done=drag;drag=null;
    nav.classList.remove('pressed','scrub');
    tabs.forEach(t=>t.classList.remove('hovered'));
    for(const prop of ['--drag','--tilt','--stretch','--shine'])nav.style.removeProperty(prop);
    if(done.moved){
      suppress=true;clearTimeout(release);release=setTimeout(()=>suppress=false,350);
      if(e.type==='pointerup')choose(done.slot);
    }
  }
  nav.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||drag)return;
    suppress=false;
    const box=nav.getBoundingClientRect();
    drag={id:e.pointerId,x:e.clientX,prev:e.clientX,left:box.left+7,step:(box.width-14)/tabs.length,moved:false};
    nav.classList.add('pressed');
  });
  nav.addEventListener('pointermove',move);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])nav.addEventListener(name,end);
  nav.addEventListener('click',e=>{if(suppress&&e.detail){e.preventDefault();e.stopPropagation();suppress=false}},true);
}
