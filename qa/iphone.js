// Served only on loopback by the iPhone Simulator check.
(async () => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const results = [];
  function assert(ok, message) {
    if (!ok) throw new Error(message);
  }
  function get(selector) {
    const element = document.querySelector(selector);
    assert(element, 'Missing ' + selector);
    return element;
  }
  function click(selector) { get(selector).click() }
  function enter(selector,value) {
    const input = get(selector);
    input.value = value;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
    return input;
  }
  function fits(selector) {
    const box = get(selector);
    assert(box.scrollWidth <= box.clientWidth + 1, selector + ' horizontal overflow');
  }
  window.addEventListener('error', event => results.push('Script error: ' + event.message));
  async function until(fn,msg) {
    for(let i=0;i<120;i++){ if(fn())return; await wait(50) }
    throw Error(msg);
  }
  const go = n => click('nav [data-a="go:'+n+'"]');
  const field = '[name=value]';
  const save = async () => {
    click('#modal .primary');
    await until(()=>!modal.open,'Sheet still open: '+document.querySelector(':invalid')?.name);
  };
  const open = key => {
    click('#app [data-a="'+key+'"]');
    assert(modal.open,key);
    fits('.sheet-fields');
    fits('.actions');
    const el = get(field);
    assert(el.inputMode==='decimal' && parseFloat(getComputedStyle(el).fontSize)>=16,key+' keyboard');
  };
  try {
    await until(()=>!get('#appShell').inert && !locked && document.querySelector('nav button'),'launch');
    window.alert = msg => results.push('Alert: '+msg);
    let prompts=0;
    window.confirm=()=>{ prompts++;return false };
    go(2);
    open('accounts');
    enter('[name=name]','Test');
    enter(field,'25,75');
    click('.sign');
    assert(enter(field,'12,345').value==='-25,75','precision');
    click('[data-a=close]');
    assert(prompts===1 && modal.open,'discard protection');
    await save();
    assert(D.accounts[0].value===-2575,'opening balance');
    results.push('Signed balance, comma, precision, discard and close OK');
    go(4);
    click('[data-a="go:8"]');
    open('cats');
    enter('[name=name]','Food');
    await save();
    go(1);
    open('tx');
    enter(field,'3.50');
    await save();
    assert((await read('data')).tx[0].value===350,'transaction cents');
    results.push('Category, decimal transaction and IndexedDB OK');
    for (const [page,key] of [[5,'goals'],[7,'fixed']]) {
      go(4);click('[data-a="go:'+page+'"]');
      open(key);
      if(page===7)assert(get('[name=day]').inputMode==='numeric','day');
      click('[data-a=close]');
      await until(()=>!modal.open,'dismiss '+key);
    }
    go(4);
    await wait(250);
    scrollTo(0,120);
    await wait(100);
    const y=scrollY;
    const bar=get('nav');
    for (const [type,x] of [['pointerdown',110],['pointerup',210]]) {
      bar.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:1,isPrimary:true,clientX:x}));
    }
    assert(p===3,'swipe');
    const start=performance.now();
    go(4);
    const duration=performance.now()-start;
    await wait(150);
    assert(y>0 && Math.abs(scrollY-y)<3,'scroll '+y+' -> '+scrollY);
    results.push('Goals, fixed, swipe, scroll OK. Profile JS handler '+duration+' ms');
    if(!results.some(x=>/^(Alert|Script error)/.test(x)))results.push('PASS');
  }catch(e){results.push('FAIL '+e.message+' '+e.stack)}
  await fetch('/result',{method:'POST',body:results.join('\n')});
})();
