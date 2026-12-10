// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { G } from '../core/game';

// 事件紀錄
export const EVLOG = [];

export function logEv(text, col) { EVLOG.unshift({ d: Math.min(G.day, G.MAXDAY), text, col }); if (EVLOG.length > 120) EVLOG.length = 120; if (!G.$('logp').hidden) renderLog(); const b = G.$('logBtn'); if (b && G.$('logp').hidden) b.classList.add('new'); }

export function renderLog() { G.$('logp').querySelector('.lgl').innerHTML = EVLOG.length ? EVLOG.map(e => `<div class="lg"><i>D${e.d}</i><span${e.col ? ` style="color:${e.col}"` : ''}>${e.text}</span></div>`).join('') : '<p class="cxnote">還沒有事件。</p>'; }

export function toggleLog(on) { const lp = G.$('logp'); lp.hidden = on == null ? !lp.hidden : !on; if (!lp.hidden) { renderLog(); G.$('logBtn').classList.remove('new'); } }
