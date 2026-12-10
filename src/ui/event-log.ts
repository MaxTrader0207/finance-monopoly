// 事件紀錄：所有提示訊息都會記下來（最多 120 筆），按 📜 打開面板查看
import { G } from '../core/game';

export interface LogEntry {
  /** 第幾天 */
  d: number;
  text: string;
  col?: string;
}
export const EVLOG: LogEntry[] = [];

/** 新增一筆紀錄；面板關著時在按鈕上亮提示點 */
export function logEv(text: string, col?: string): void {
  EVLOG.unshift({ d: Math.min(G.day, G.MAXDAY), text, col });
  if (EVLOG.length > 120) EVLOG.length = 120;
  if (!G.$('logp').hidden) renderLog();
  const b = G.$('logBtn');
  if (b && G.$('logp').hidden) b.classList.add('new');
}

export function renderLog(): void {
  G.$('logp').querySelector('.lgl')!.innerHTML = EVLOG.length
    ? EVLOG.map(e => `<div class="lg"><i>D${e.d}</i><span${e.col ? ` style="color:${e.col}"` : ''}>${e.text}</span></div>`).join('')
    : '<p class="cxnote">還沒有事件。</p>';
}

/** 開關紀錄面板（on 省略＝切換） */
export function toggleLog(on?: boolean | null): void {
  const lp = G.$('logp');
  lp.hidden = on == null ? !lp.hidden : !on;
  if (!lp.hidden) {
    renderLog();
    G.$('logBtn').classList.remove('new');
  }
}
