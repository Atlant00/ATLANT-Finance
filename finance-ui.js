// ATLANT Finance 1.1 • iPhone Safari
const FinanceUI = (() => {
  'use strict';
  const html = document.documentElement;
  const root = document.querySelector('#modal');
  const view = document.querySelector('#app');
  const bar = document.querySelector('nav');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const keyboardField = 'input:not([type=checkbox],[type=file],[type=date],[type=radio]),textarea';
  const numeric = 'input[data-quantity]';
  const previous = new WeakMap();

  function prepare(container) {
    for (const input of container.querySelectorAll('input[type=number]')) {
      const value = input.value;
      input.type = 'text';
      input.inputMode = input.name === 'day' ? 'numeric' : 'decimal';
      input.dataset.quantity = input.name;
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.value = value;
      previous.set(input,value);
      // The decimal pad has no minus key for negative opening balances.
      if (Number(input.min) < 0) {
        const sign = document.createElement('button');
        sign.type = 'button';
        sign.className = 'sign';
        sign.textContent = '±';
        sign.setAttribute('aria-label','Изменить знак баланса');
        const label = input.parentElement;
        const row = document.createElement('div');
        row.className = 'balance-field';
        label.before(row);
        row.append(label,sign);
        sign.onclick = () => {
          input.value = input.value.startsWith('-') ? input.value.slice(1) : '-' + input.value;
          input.dispatchEvent(new Event('input',{bubbles:true}));
          input.focus();
        };
      }
    }
  }

  function allowed(input,text) {
    if (input.inputMode === 'numeric') return /^\d{0,2}$/.test(text) && Number(text)<=31;
    if (text.startsWith('-') && Number(input.min)>=0) return false;
    return /^-?\d*(?:[.,]\d{0,2})?$/.test(text);
  }

  function validate(input) {
    const raw = input.value.replace(',', '.');
    const n = Number(raw);
    let error = '';
    if (raw && (!allowed(input,raw) || !Number.isSafeInteger(Math.round(n*100)))) {
      error = 'Проверь число';
    } else if (raw && n < Number(input.min)) {
      error = 'Минимальное значение — ' + input.min;
    }
    input.setCustomValidity(error);
    return !error && input.validity.valid;
  }

  function check(container) {
    for (const input of container.querySelectorAll(numeric)) {
      if (!validate(input)) {
        input.reportValidity();
        return false;
      }
      input.value = input.value.replace(',', '.');
      previous.set(input,input.value);
    }
    return true;
  }

  document.addEventListener('beforeinput', event => {
    const input = event.target;
    if (!input.matches(numeric) || event.isComposing) return;
    previous.set(input, input.value);
    if (!event.inputType?.startsWith('insert')) return;
    const text = event.data ?? event.dataTransfer?.getData('text/plain');
    if (text == null) return;
    const next = input.value.slice(0,input.selectionStart) + text + input.value.slice(input.selectionEnd);
    if (!allowed(input,next)) event.preventDefault();
  }, true);

  document.addEventListener('input', event => {
    const input = event.target;
    if (!input.matches(numeric) || event.isComposing) return;
    if (!allowed(input,input.value)) input.value = previous.get(input) ?? '';
    previous.set(input, input.value);
    validate(input);
  }, true);

  // Size the bottom sheet to the visible area above the native keyboard.
  const viewport = window.visualViewport;
  let frame = 0;
  function fit() {
    frame = 0;
    const active = document.activeElement;
    const editing = active?.matches(keyboardField);
    const height = viewport?.height ?? innerHeight;
    const top = viewport?.offsetTop ?? 0;
    const keyboard = !!editing && innerHeight - height > 90 && (!viewport || viewport.scale === 1);
    html.classList.toggle('keyboard-open', keyboard);
    html.style.setProperty('--visible-height', height + 'px');
    html.style.setProperty('--visible-top', top + 'px');
    if (!editing) return;
    const form = active.closest('.sheet-fields');
    const box = active.getBoundingClientRect();
    const region = form?.getBoundingClientRect();
    const low = Math.min(top + height, region?.bottom ?? Infinity) - 10;
    const high = Math.max(top, region?.top ?? 0) + 10;
    const delta = box.bottom > low ? box.bottom - low : Math.min(0,box.top - high);
    if (!delta) return;
    if (form) form.scrollTop += delta;
    else if (!active.closest('dialog')) window.scrollBy(0,delta);
  }
  function queueFit() {
    if (!frame) frame = requestAnimationFrame(fit);
  }
  viewport?.addEventListener('resize',queueFit);
  viewport?.addEventListener('scroll',queueFit);
  window.addEventListener('resize',queueFit);
  document.addEventListener('focusin',queueFit);
  document.addEventListener('focusout',queueFit);
  queueFit();

  const positions = new Map();
  let currentTab;
  function beforeRender(tab) {
    if (currentTab !== undefined && currentTab !== tab) positions.set(currentTab, Math.max(0,scrollY));
  }
  function afterRender(tab) {
    if (tab === currentTab) return;
    if (currentTab !== undefined) {
      window.scrollTo(0,positions.get(tab) || 0);
      if (!reduced.matches) view.animate(
        [{opacity:.65,transform:'translateY(5px)'},{opacity:1,transform:'none'}],
        {duration:170,easing:'ease-out'}
      );
    }
    currentTab = tab;
  }

  // Swipe on the bar only. Leave page scrolling and iOS edge gestures alone.
  let start, suppressClickUntil = 0;
  bar.addEventListener('pointerdown', e => {
    if (!root.open && e.isPrimary && e.pointerType === 'touch') start = {id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  bar.addEventListener('pointercancel', () => {start = null});
  bar.addEventListener('pointerup', e => {
    if (start?.id !== e.pointerId) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy)*1.6) return;
    suppressClickUntil = performance.now() + 350;
    const tabs = [...bar.querySelectorAll('[data-a]')];
    const index = tabs.findIndex(b => b.classList.contains('active'));
    tabs[index - Math.sign(dx)]?.click();
  });
  bar.addEventListener('click', e => {
    if (e.isTrusted && e.detail && performance.now() < suppressClickUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);


  let changed = false;
  function dismiss() {
    if (!root.open || root.inert || locked || root.dataset.busy) return false;
    if (changed && !confirm('Закрыть без сохранения изменений?')) return false;
    close();
    return true;
  }
  function close() {
    if (!root.open || root.inert) return;
    if (root.contains(document.activeElement)) document.activeElement.blur();
    root.inert = true;
    const sheet = root.firstElementChild;
    let fallback;
    const finish = () => {
      clearTimeout(fallback);
      if (root.firstElementChild !== sheet) return;
      root.close();
      root.replaceChildren();
      root.inert = false;
      html.classList.remove('finance-open');
      queueFit();
    };
    if (reduced.matches || document.hidden) return finish();
    fallback = setTimeout(finish,240);
    sheet.animate([{transform:getComputedStyle(sheet).transform,opacity:1},
      {transform:'translateY(100%)',opacity:0}],{duration:185,easing:'ease-in',fill:'forwards'})
      .finished.then(finish,finish);
  }

  function enablePull(handle, sheet) {
    let drag;
    const reset = () => {
      drag = null;
      sheet.style.transform = '';
      sheet.classList.remove('pulling');
    };
    handle.addEventListener('pointerdown', e => {
      if (e.target.closest("button") || !e.isPrimary || e.button !== 0) return;
      drag = {id:e.pointerId, y:e.clientY};
      handle.setPointerCapture(e.pointerId);
      sheet.classList.add('pulling');
    });
    handle.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId || reduced.matches) return;
      sheet.style.transform = 'translateY(' + Math.max(0,e.clientY-drag.y) + 'px)';
    });
    handle.addEventListener('pointerup', e => {
      if (drag?.id !== e.pointerId) return;
      if (e.clientY-drag.y >= 72 && dismiss()) return;
      reset();
    });
    handle.addEventListener('pointercancel', reset);
  }


  root.addEventListener('cancel',e => {e.preventDefault(); dismiss()});
  root.addEventListener('click',e => {if (e.target === root) dismiss()});
  for (const type of ['input','change']) root.addEventListener(type,() => {changed=true});
  function open() {
    changed = false;
    const sheet = root.firstElementChild;
    prepare(sheet);
    enablePull(sheet.querySelector('.sheet-header'),sheet);
    html.classList.add('finance-open');
    root.showModal();
    queueFit();
  }
  return {open,close,dismiss,check,beforeRender,afterRender};
})();
