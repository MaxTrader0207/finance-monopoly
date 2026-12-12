// 交易小遊戲：踩到「🎮 小遊戲」格時，隨機玩一款（輪流抽，玩過一輪才重複）
// 低買高賣：看即時走勢，按一次買進、一次賣出；漲跌猜猜看：看線圖和消息猜下一根 K 線；需要還是想要：限時分類生活開銷
// 真人玩家依表現拿獎金（可能小賠）；電腦依難度的答對率模擬成績
import { MINIGAME_DATA } from '../data';
import { G } from '../core/game';
import { PL } from '../core/state';
import { SIM, toast, wait } from '../core/util';
import { ask, say } from '../ui/dialog';
import { aip } from '../ai/difficulty';
import { coins } from '../scene/fx';
import { achAdd } from '../ui/achievements';
import type * as THREE from 'three';
import type { PlayerIndex } from '../core/types';

export type MgKey = 'trade' | 'updown' | 'budget';
export const MG: Record<MgKey, { name: string; icon: string; desc: string }> = {
  trade: { name: '低買高賣', icon: '📈', desc: '盯著即時走勢，按一次「買進」、一次「賣出」，賺價差' },
  updown: { name: '漲跌猜猜看', icon: '🕯', desc: '看線圖和消息，連猜 5 次下一根 K 線是漲還是跌' },
  budget: { name: '需要還是想要', icon: '🧾', desc: '限時 15 秒，把生活開銷分成「需要」或「想要」' },
};
/** 每款的獎金範圍（下限可能是負的） */
export const MG_RANGE: Record<MgKey, [number, number]> = { trade: [-150, 400], updown: [-100, 350], budget: [-80, 320] };

let bag: MgKey[] = [];
export function nextMg(): MgKey {
  if (!bag.length) bag = (Object.keys(MG) as MgKey[]).sort(() => Math.random() - 0.5);
  return bag.pop()!;
}

/** 指定下一款（測試用） */
export const setNextMg = (k: MgKey): void => {
  bag.push(k);
};

const clamp = (k: MgKey, v: number): number => Math.max(MG_RANGE[k][0], Math.min(MG_RANGE[k][1], Math.round(v / 10) * 10));

/** 低買高賣的價格走勢：60 個點的隨機漫步（帶一點趨勢），起點 100 */
export function tradePath(n = 60): number[] {
  const drift = (Math.random() - 0.5) * 0.006,
    out = [100];
  for (let k = 1; k < n; k++) out.push(Math.max(60, out[k - 1] * (1 + drift + (Math.random() - 0.5) * 0.035)));
  return out;
}
/** 低買高賣的獎金：漲跌幅 × 2000（例如賺 10% → $200） */
export const tradePay = (buy: number | null, sell: number | null): number =>
  buy == null || sell == null ? 0 : clamp('trade', (sell / buy - 1) * 2000);
/** 漲跌猜猜看：答對 +$70、答錯 −$20 */
export const updownPay = (ok: number, n: number): number => clamp('updown', ok * 70 - (n - ok) * 20);
/** 需要還是想要：答對 +$40、答錯 −$10 */
export const budgetPay = (ok: number, bad: number): number => clamp('budget', ok * 40 - bad * 10);

const spark = (pts: number[], w = 300, h = 90, mark?: { i: number; c: string }[]): string => {
  const lo = Math.min(...pts),
    hi = Math.max(...pts),
    X = (k: number) => (k / (pts.length - 1)) * w,
    Y = (v: number) => h - 6 - ((v - lo) / (hi - lo || 1)) * (h - 12);
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" style="background:#fffaf0;border-radius:10px"><polyline fill="none" stroke="#e5484d" stroke-width="2.5" points="${pts.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>${(mark || []).map(m => `<circle cx="${X(m.i)}" cy="${Y(pts[m.i])}" r="5" fill="${m.c}"/>`).join('')}</svg>`;
};

/** 真人：低買高賣 */
function playTrade(): Promise<number> {
  const P = tradePath();
  return ask<number>(
    '📈 低買高賣',
    `<p style="font-size:13px;color:#8a6b4a">走勢會跑 12 秒。按「買進」再按「賣出」，價差越大獎金越多（賺 10% ≈ $200，最多 $400；賠錢最多賠 $150）。沒賣就在最後自動賣出。</p><div id="mgChart"></div><p id="mgInfo" style="font-weight:700;text-align:center">價格 100.0</p>`,
    [{ label: '買進', value: -1, cls: 'pri' }],
    {
      onOpen: (m, fin) => {
        let k = 0,
          buy: number | null = null,
          sell: number | null = null,
          bi = -1,
          si = -1;
        const btn = m.querySelector<HTMLButtonElement>('.mbtns button')!,
          draw = () => {
            const shown = P.slice(0, k + 1);
            m.querySelector('#mgChart')!.innerHTML = spark(shown.length > 1 ? shown : [P[0], P[0]], 300, 110, [
              ...(bi >= 0 ? [{ i: bi, c: '#13a68d' }] : []),
              ...(si >= 0 ? [{ i: si, c: '#e5484d' }] : []),
            ]);
            m.querySelector('#mgInfo')!.textContent =
              `價格 ${P[k].toFixed(1)}${buy != null ? `｜買在 ${buy.toFixed(1)}（${((P[k] / buy - 1) * 100).toFixed(1)}%）` : ''}`;
          },
          end = () => {
            clearInterval(tm);
            if (buy != null && sell == null) {
              sell = P[k];
              si = k;
            }
            draw();
            setTimeout(() => fin(tradePay(buy, sell)), 700);
          };
        btn.onclick = () => {
          if (buy == null) {
            buy = P[k];
            bi = k;
            btn.textContent = '賣出';
          } else if (sell == null) {
            sell = P[k];
            si = k;
            end();
          }
        };
        draw();
        const tm = setInterval(() => {
          if (++k >= P.length - 1) end();
          else draw();
        }, 200);
      },
    },
  );
}

/** 真人：漲跌猜猜看（5 題） */
async function playUpdown(): Promise<number> {
  const C = MINIGAME_DATA.clues;
  let ok = 0;
  for (let r = 0; r < 5; r++) {
    const c = C[Math.floor(Math.random() * C.length)],
      // 消息有 70% 機率是對的
      up = Math.random() < 0.7 ? c.up : !c.up,
      P = tradePath(14);
    const g = await ask<number>(
      `🕯 漲跌猜猜看（${r + 1} / 5）`,
      `${spark(P)}<p class="qq" style="margin-top:8px">消息：${c.t}</p><p style="font-size:12.5px;color:#8a6b4a">下一根 K 線會漲還是跌？（消息不一定準）答對 +$70、答錯 −$20</p>`,
      [
        { label: '📈 漲', value: 1, cls: 'ok' },
        { label: '📉 跌', value: 0, cls: 'pri' },
      ],
      { timeout: 8000, timeoutValue: -1 },
    );
    const right = g === (up ? 1 : 0);
    if (right) ok++;
    toast(right ? `✅ 猜對了，${up ? '上漲' : '下跌'}！` : `❌ ${g < 0 ? '時間到' : '猜錯了'}，結果是${up ? '上漲' : '下跌'}`, 900);
    await wait(250);
  }
  return updownPay(ok, 5);
}

/** 真人：需要還是想要（15 秒） */
function playBudget(): Promise<number> {
  const items = [...MINIGAME_DATA.budget].sort(() => Math.random() - 0.5).slice(0, 10);
  return ask<number>(
    '🧾 需要還是想要',
    `<div class="timer"><i></i></div><p style="font-size:13px;color:#8a6b4a">15 秒內，把每一項分成「需要」或「想要」。答對 +$40、答錯 −$10。</p><p id="mgItem" class="qq" style="text-align:center;font-size:20px;margin:14px 0"></p><p id="mgScore" style="text-align:center;font-weight:700">答對 0・答錯 0</p>`,
    [
      { label: '✅ 需要', value: -2, cls: 'ok' },
      { label: '🛍 想要', value: -3, cls: 'pri' },
    ],
    {
      timeout: 15000,
      timeoutValue: -9,
      onOpen: (m, fin) => {
        let k = 0,
          ok = 0,
          bad = 0;
        const show = () => {
            m.querySelector('#mgItem')!.textContent = items[k] ? items[k].t : '完成！';
            m.querySelector('#mgScore')!.textContent = `答對 ${ok}・答錯 ${bad}`;
          },
          pick = (need: boolean) => {
            if (!items[k]) return;
            if (items[k].need === need) ok++;
            else bad++;
            k++;
            show();
            if (!items[k]) setTimeout(() => fin(budgetPay(ok, bad)), 400);
          },
          bs = m.querySelectorAll<HTMLButtonElement>('.mbtns button');
        bs[0].onclick = () => pick(true);
        bs[1].onclick = () => pick(false);
        // 時間到：用目前成績結算
        (m as HTMLElement & { _mgEnd?: () => number })._mgEnd = () => budgetPay(ok, bad);
        show();
      },
    },
  ).then(v => (v === -9 ? ((G.$('modal') as HTMLElement & { _mgEnd?: () => number })._mgEnd?.() ?? 0) : v));
}

/** 電腦：依難度的答對率模擬成績（普通難度平均約 +$70） */
export function aiMgPay(i: PlayerIndex, k: MgKey): number {
  const s = aip(i).quiz;
  return clamp(k, ((Math.random() - 0.5) * 0.9 + (s - 0.45)) * 500);
}

/** 踩到小遊戲格 */
export async function miniGame(i: PlayerIndex, head: THREE.Vector3): Promise<void> {
  const p = PL[i],
    k = nextMg(),
    g = MG[k];
  let v: number;
  if (i === 0 && !G.auto && !SIM) {
    await ask(
      `${g.icon} 交易小遊戲：${g.name}`,
      `<p>${g.desc}。</p><p style="font-size:12.5px;color:#8a6b4a">獎金範圍 $${MG_RANGE[k][0]}～$${MG_RANGE[k][1]}</p>`,
      [{ label: '開始！', value: 1, cls: 'pri' }],
    );
    v = k === 'trade' ? await playTrade() : k === 'updown' ? await playUpdown() : await playBudget();
    await ask(
      v >= 0 ? '🎉 小遊戲結束' : '小遊戲結束',
      `<p class="qq" style="text-align:center">${g.name}：<b style="color:${v >= 0 ? '#13a68d' : '#e5484d'}">${v >= 0 ? '+' : '-'}$${Math.abs(v)}</b></p>`,
      [{ label: '繼續', value: 1, cls: 'pri' }],
    );
  } else v = aiMgPay(i, k);
  p.cash += v;
  if (i === 0 && v > 0) achAdd('mg');
  if (SIM) {
    const st = (window.__ST!.mg ||= { n: 0, pay: 0 });
    st.n++;
    st.pay += v;
  }
  if (v) {
    G.pop((v > 0 ? '+$' : '-$') + Math.abs(v), v > 0 ? '#13a68d' : '#e5484d', head);
    if (v > 0) coins(head.clone().setY(head.y - 1.2), true);
  }
  say(i, v > 0 ? `${g.name}賺了 $${v}！` : v < 0 ? `${g.name}賠了 $${-v}…` : `${g.name}打平`);
  if (i) toast(`${p.name} 玩「${g.name}」<small>${v >= 0 ? '+' : '-'}$${Math.abs(v)}</small>`, 1500);
  await wait(300);
}
