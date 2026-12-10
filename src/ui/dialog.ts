// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import * as THREE from 'three';
import { G } from '../core/game';
import { PL } from '../core/state';
import { READ_EXTRA, SIM, simYield } from '../core/util';

export function say(i, t) { const at = G.chars[i].position.clone().add(new THREE.Vector3(0, 2.4, 0)); G.pop(t.length > 9 ? t.slice(0, 9) + '…' : t, PL[i].col, at); }

export function ask(title, body, buttons, opts = {}) {
  if (SIM) { const b = buttons.find(x => x.cls === 'pri') || buttons[0]; return simYield().then(() => opts.timeoutValue !== undefined ? opts.timeoutValue : b ? b.value : 0); }
  return new Promise(res => {
    const m = G.$('modal'); let done = false, timer;
    m.innerHTML = `<div class="mbox"><div class="mhd ${opts.hd || ''}">${title}</div><div class="mbd">${body}</div><div class="mbtns ${opts.col ? 'col' : ''}">${buttons.map((b, k) => `<button data-k="${k}" class="${b.cls || ''}" ${b.dis ? 'disabled' : ''}>${b.label}</button>`).join('')}</div></div>`;
    m.hidden = false;
    const fin = v => { if (done) return; done = true; clearTimeout(timer); m.hidden = true; res(v); };
    m.querySelectorAll('.mbtns button').forEach(b => b.onclick = () => fin(buttons[+b.dataset.k].value));
    if (opts.timeout && opts.timeout < 10000) opts.timeout += READ_EXTRA;
    if (opts.timeout) { const bar = m.querySelector('.timer i'); if (bar) { bar.style.transition = `transform ${opts.timeout}ms linear`; requestAnimationFrame(() => requestAnimationFrame(() => bar.style.transform = 'scaleX(0)')); } timer = setTimeout(() => fin(opts.timeoutValue), opts.timeout); }
    if (opts.onOpen) opts.onOpen(m, fin);
  });
}
