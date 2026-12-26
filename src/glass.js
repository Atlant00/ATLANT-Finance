// Keep native focus, IME composition and form validation while revealing one field at a time.
export function stepFields(form){
  const body=form.querySelector('.body');
  const steps=[...body.children].filter(el=>el.matches('label:not(.inline)'));
  const paid=body.querySelector('#paid');
  const stage=form.elements.namedItem('stage');
  if(paid&&stage){
    const holder=document.createElement('div');
    const index=steps.indexOf(stage.closest('label'));
    steps[index].before(holder);holder.append(steps[index],paid);steps[index]=holder;
    holder.className='stage-step';
  }
  const input=i=>steps[i].querySelector('input,textarea,select');
  const controls=document.createElement('div');
  controls.className='step-controls';
  const back=document.createElement('button'),next=document.createElement('button'),meter=document.createElement('small');
  back.type=next.type='button';back.textContent='Назад';
  controls.append(back,meter,next);steps.at(-1).after(controls);
  const remove=body.querySelector('.inline');
  let first=0,last=0;
  for(let i=0;i<steps.length;i++){
    const fld=input(i);
    if(fld.tagName==='INPUT')fld.enterKeyHint=i===steps.length-1?'done':'next';
  }
  function paint(){
    steps.forEach((el,i)=>{
      const hidden=i<first||i>last;
      el.classList.toggle('reveal',!hidden&&el.hidden);
      el.hidden=hidden;
    });
    form.querySelector('.primary').hidden=last!==steps.length-1;
    if(remove)remove.hidden=last!==steps.length-1;
    back.hidden=first===0&&last===0;
    meter.textContent=(last+1)+' / '+steps.length;
    next.hidden=last===steps.length-1;
    next.textContent=input(last).value||input(last).required?'Далее':'Пропустить';
    meter.setAttribute('aria-label','Поле '+(last+1)+' из '+steps.length);
  }
  function show(i,focus){
    if(i<0||i>=steps.length||!body.isConnected)return;
    first=Math.max(0,i-1);last=i;paint();
    if(focus)input(i).focus({preventScroll:true});
    form.dispatchEvent(new Event('fieldchange'));
  }
  function proceed(i){
    const fld=input(i);
    if(!fld.reportValidity())return;
    if(i<steps.length-1)show(i+1,true);
  }
  back.onclick=()=>show(last-1,true);
  next.onclick=()=>proceed(last);
  steps.forEach((el,i)=>{
    const fld=input(i);
    function reveal(e){
      if(e.isComposing||i!==last)return;
      if(fld.matches('select,[type=date],[type=file]')&&e.type!=='change')return;
      if(fld.value.trim()&&fld.validity.valid&&i<steps.length-1){
        show(i+1,false);
      }else next.textContent=fld.value||fld.required?'Далее':'Пропустить';
    }
    fld.addEventListener('input',reveal);
    fld.addEventListener('change',reveal);
    fld.addEventListener('compositionend',reveal);
    fld.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.isComposing&&fld.tagName==='INPUT'&&i<steps.length-1){
        e.preventDefault();proceed(i);
      }
    });
    fld.addEventListener('invalid',()=>{if(el.hidden)show(i,false)});
  });
  paint();
}
export function fitSheet(dialog){
  const view=window.visualViewport;
  let frame;
  function fit(){
    if(!dialog.open||frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(!dialog.open)return;
      const h=view?.height||innerHeight;
      const y=view?.offsetTop||0;
      const offset=Math.max(0,document.documentElement.clientHeight-y-h);
      if(dialog.style.getPropertyValue('--visible')!==h+'px')dialog.style.setProperty('--visible',h+'px');
      if(dialog.style.getPropertyValue('--rise')!==offset+'px')dialog.style.setProperty('--rise',offset+'px');
      dialog.classList.toggle('keyboard',offset>90);
      const field=document.activeElement;
      if(!field||!dialog.contains(field)||!field.matches('textarea,input,select'))return;
      const bounds=field.getBoundingClientRect(),box=dialog.getBoundingClientRect();
      const bottom=box.bottom-14,top=box.top+64;
      if(bounds.bottom>bottom)dialog.scrollTop+=bounds.bottom-bottom;
      else if(bounds.top<top)dialog.scrollTop-=top-bounds.top;
    });
  }
  view?.addEventListener('resize',fit);
  view?.addEventListener('scroll',fit);
  window.addEventListener('resize',fit);
  dialog.addEventListener('focusin',fit);
  dialog.addEventListener('close',()=>{if(!dialog.open){
    dialog.classList.remove('keyboard','auth');dialog.style.removeProperty('--visible');dialog.style.removeProperty('--rise');
  }});
  return fit;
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
