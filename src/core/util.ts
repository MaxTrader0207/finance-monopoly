// 共用小工具：金額格式、動畫補間與等待（會套用遊戲速度；模擬模式下立即完成）、畫面中央提示訊息
import { logEv } from '../ui/event-log';
import { G } from './game';

/** 金額格式：四捨五入加千分位，例如 12,345 */
export const fmt = (v: number): string => Math.round(v).toLocaleString();

/** 模擬模式（網址加 ?sim=1）：不渲染、不等待，給平衡測試用 */
export const SIM: boolean = new URLSearchParams(location.search).has('sim');

/** 讓出執行權一次（模擬模式用來取代動畫與等待） */
export const simYield = (): Promise<void> =>
  new Promise<void>(r => {
    const c = new MessageChannel();
    c.port1.onmessage = () => r();
    c.port2.postMessage(0);
  });

/** 補間動畫：在 ms 毫秒內把進度 k 從 0 推到 1（依遊戲速度 G.SPD 縮放） */
export const tween = (ms: number, fn: (k: number) => void): Promise<void> =>
  SIM
    ? (fn(1), simYield())
    : new Promise<void>(r => {
        const st = performance.now();
        (function f() {
          const k = Math.min(1, (performance.now() - st) / (ms * G.SPD));
          fn(k);
          k < 1 ? requestAnimationFrame(f) : r();
        })();
      });

/** 等待 ms 毫秒（依遊戲速度縮放） */
export const wait = (ms: number): Promise<void> => (SIM ? simYield() : new Promise<void>(r => setTimeout(r, ms * G.SPD)));

/** 所有訊息多停留 1 秒，讓玩家看得完 */
export const READ_EXTRA = 1000;

/** 提示訊息的隱藏計時器 */
export let toastT: ReturnType<typeof setTimeout> | undefined;

/** 畫面中央的提示訊息（html 可含 <small> 副標），同時寫進事件紀錄 */
export function toast(h: string, ms = 1500): void {
  ms += READ_EXTRA;
  if (G.started && typeof logEv === 'function') logEv(h.replace(/<small>/g, '｜').replace(/<[^>]+>/g, ''));
  G.$('toast').innerHTML = h;
  G.$('toast').classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => G.$('toast').classList.remove('on'), ms);
}
