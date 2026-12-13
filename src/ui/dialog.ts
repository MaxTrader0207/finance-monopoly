// 彈窗與角色頭上的短句
import { G } from '../core/game';
import { talkBubble } from './talk';
import { READ_EXTRA, SIM, simYield } from '../core/util';
import type { AskButton, AskOptions, PlayerIndex } from '../core/types';

/** 角色頭上冒出一句話（完整顯示） */
export function say(i: PlayerIndex, t: string): void {
  // 用對話泡泡顯示完整的話（以前超過 9 個字會被截成「…」）
  if (!SIM) talkBubble(i, t, 1500);
}

/**
 * 顯示彈窗並等待玩家按鈕，回傳該按鈕的 value。
 * 模擬模式下不顯示，直接回傳主要按鈕（cls 為 pri）的值。
 */
export function ask<T>(title: string, body: string, buttons: AskButton<T>[], opts: AskOptions = {}): Promise<T> {
  if (SIM) {
    const b = buttons.find(x => x.cls === 'pri') || buttons[0];
    return simYield().then(() => (opts.timeoutValue !== undefined ? opts.timeoutValue : b ? b.value : 0) as T);
  }
  return new Promise<T>(res => {
    const m = G.$('modal');
    let done = false,
      timer: ReturnType<typeof setTimeout> | undefined;
    m.innerHTML = `<div class="mbox"><div class="mhd ${opts.hd || ''}">${title}</div><div class="mbd">${body}</div><div class="mbtns ${opts.col ? 'col' : ''}">${buttons.map((b, k) => `<button data-k="${k}" class="${b.cls || ''}" ${b.dis ? 'disabled' : ''}>${b.label}</button>`).join('')}</div></div>`;
    m.hidden = false;
    const fin = (v: T) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      m.hidden = true;
      res(v);
    };
    m.querySelectorAll<HTMLElement>('.mbtns button').forEach(b => (b.onclick = () => fin(buttons[+b.dataset.k!].value)));
    if (opts.timeout && opts.timeout < 10000) opts.timeout += READ_EXTRA;
    if (opts.timeout) {
      const bar = m.querySelector<HTMLElement>('.timer i');
      if (bar) {
        bar.style.transition = `transform ${opts.timeout}ms linear`;
        requestAnimationFrame(() => requestAnimationFrame(() => (bar.style.transform = 'scaleX(0)')));
      }
      timer = setTimeout(() => fin(opts.timeoutValue as T), opts.timeout);
    }
    if (opts.onOpen) opts.onOpen(m, fin);
  });
}
