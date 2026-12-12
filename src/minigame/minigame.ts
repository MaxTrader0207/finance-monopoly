// 交易小遊戲：踩到「🎮 小遊戲」格時玩一款（每位玩家各自輪流抽，5 款都玩過一輪才重複）
// 低買高賣：看即時走勢，按一次買進、一次賣出；漲跌猜猜看：看線圖和消息猜下一根 K 線；需要還是想要：限時分類生活開銷
// 複利比一比：兩種存錢／投資方式，猜哪個最後比較多；詐騙識破王：限時判斷訊息是不是詐騙
// 真人玩家依表現拿獎金（可能小賠）；電腦依難度的答對率模擬成績
import { MINIGAME_DATA } from '../data';
import { G } from '../core/game';
import { PL } from '../core/state';
import { SIM, toast, wait } from '../core/util';
import { ask, say } from '../ui/dialog';
import { aip } from '../ai/difficulty';
import { coins } from '../scene/fx';
import { achAdd, achUnlock } from '../ui/achievements';
import type * as THREE from 'three';
import type { PlayerIndex } from '../core/types';

export type MgKey = 'trade' | 'updown' | 'budget' | 'compound' | 'scam';
export const MG: Record<MgKey, { name: string; icon: string; desc: string }> = {
  trade: { name: '低買高賣', icon: '📈', desc: '盯著即時走勢，按一次「買進」、一次「賣出」，賺價差' },
  updown: { name: '漲跌猜猜看', icon: '🕯', desc: '看線圖和消息，連猜 5 次下一根 K 線是漲還是跌' },
  budget: { name: '需要還是想要', icon: '🧾', desc: '限時 15 秒，把生活開銷分成「需要」或「想要」' },
  compound: { name: '複利比一比', icon: '⛄', desc: '連續 4 題，比較兩種存錢／投資方式，猜哪一個最後的錢比較多' },
  scam: { name: '詐騙識破王', icon: '🕵', desc: '限時 15 秒，判斷每則訊息是「詐騙」還是「正常」' },
};
/** 每款的獎金範圍（下限可能是負的） */
export const MG_RANGE: Record<MgKey, [number, number]> = {
  trade: [-150, 400],
  updown: [-100, 350],
  budget: [-80, 320],
  compound: [-80, 240],
  scam: [-120, 320],
};

// 每位玩家各有一袋，自己玩過 5 款才會重複
const bags: MgKey[][] = [[], [], [], []];
export function nextMg(i: PlayerIndex = 0): MgKey {
  const bag = bags[i];
  if (!bag.length) bag.push(...(Object.keys(MG) as MgKey[]).sort(() => Math.random() - 0.5));
  return bag.pop()!;
}

/** 指定下一款（測試用） */
export const setNextMg = (k: MgKey): void => {
  bags[0].push(k);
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
/** 複利比一比：答對 +$60、答錯 −$20 */
export const compoundPay = (ok: number, n: number): number => clamp('compound', ok * 60 - (n - ok) * 20);
/** 詐騙識破王：答對 +$40、答錯 −$15 */
export const scamPay = (ok: number, bad: number): number => clamp('scam', ok * 40 - bad * 15);

/** 複利比一比的一個選項：一次投入（lump）或每年存一筆（yearly），年報酬 r、年數 n，單位「萬」 */
export interface CompOpt {
  kind: 'lump' | 'yearly';
  amt: number;
  r: number;
  n: number;
}
/** 最後會有多少（萬）：一次投入＝本金×(1+r)^n；每年存＝每年金額×((1+r)^n−1)/r（年底存入） */
export function compVal(o: CompOpt): number {
  const g = Math.pow(1 + o.r, o.n);
  return o.kind === 'lump' ? o.amt * g : o.r ? (o.amt * (g - 1)) / o.r : o.amt * o.n;
}
export const compText = (o: CompOpt): string =>
  o.kind === 'lump'
    ? `一次投入 <b>${o.amt} 萬</b>，年報酬 <b>${(o.r * 100).toFixed(1)}%</b>，放 <b>${o.n} 年</b>`
    : `每年存 <b>${o.amt} 萬</b>，年報酬 <b>${(o.r * 100).toFixed(1)}%</b>，連續存 <b>${o.n} 年</b>`;
/** 出一題：兩個選項的結果至少差 10%，才不會太難分 */
export function compPair(): [CompOpt, CompOpt] {
  const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)],
    one = (): CompOpt =>
      Math.random() < 0.5
        ? { kind: 'lump', amt: pick([10, 20, 30, 50, 80, 100]), r: pick([0.015, 0.03, 0.05, 0.07, 0.1]), n: pick([5, 10, 15, 20, 30]) }
        : { kind: 'yearly', amt: pick([1, 2, 3, 5, 6, 10]), r: pick([0.015, 0.03, 0.05, 0.07, 0.1]), n: pick([5, 10, 15, 20, 30]) };
  for (;;) {
    const a = one(),
      b = one(),
      va = compVal(a),
      vb = compVal(b);
    if (Math.max(va, vb) / Math.min(va, vb) >= 1.1) return [a, b];
  }
}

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

/** 真人：限時分類（需要還是想要、詐騙識破王）。items 的 left＝按左邊按鈕才對 */
function playSort(
  title: string,
  intro: string,
  items: { t: string; left: boolean }[],
  labels: [string, string],
  pay: (ok: number, bad: number) => number,
): Promise<number> {
  let ok = 0,
    bad = 0;
  return ask<number>(
    title,
    `<div class="timer"><i></i></div><p style="font-size:13px;color:#8a6b4a">${intro}</p><p id="mgItem" class="qq" style="text-align:center;font-size:19px;margin:14px 0;min-height:52px"></p><p id="mgScore" style="text-align:center;font-weight:700">答對 0・答錯 0</p>`,
    [
      { label: labels[0], value: -2, cls: 'ok' },
      { label: labels[1], value: -3, cls: 'pri' },
    ],
    {
      timeout: 15000,
      timeoutValue: -9,
      onOpen: (m, fin) => {
        let k = 0;
        const show = () => {
            m.querySelector('#mgItem')!.textContent = items[k] ? items[k].t : '完成！';
            m.querySelector('#mgScore')!.textContent = `答對 ${ok}・答錯 ${bad}`;
          },
          pick = (left: boolean) => {
            if (!items[k]) return;
            if (items[k].left === left) ok++;
            else bad++;
            k++;
            show();
            if (!items[k]) setTimeout(() => fin(pay(ok, bad)), 400);
          },
          bs = m.querySelectorAll<HTMLButtonElement>('.mbtns button');
        bs[0].onclick = () => pick(true);
        bs[1].onclick = () => pick(false);
        show();
      },
    },
    // 時間到：用目前成績結算
  ).then(v => (v === -9 ? pay(ok, bad) : v));
}
const playBudget = (): Promise<number> =>
  playSort(
    '🧾 需要還是想要',
    '15 秒內，把每一項分成「需要」或「想要」。答對 +$40、答錯 −$10。',
    [...MINIGAME_DATA.budget]
      .sort(() => Math.random() - 0.5)
      .slice(0, 10)
      .map(x => ({ t: x.t, left: x.need })),
    ['✅ 需要', '🛍 想要'],
    budgetPay,
  );
const playScam = (): Promise<number> =>
  playSort(
    '🕵 詐騙識破王',
    '15 秒內，判斷每則訊息是「詐騙」還是「正常」。答對 +$40、答錯 −$15。',
    [...MINIGAME_DATA.scam]
      .sort(() => Math.random() - 0.5)
      .slice(0, 8)
      .map(x => ({ t: x.t, left: x.scam })),
    ['🚨 詐騙', '👍 正常'],
    scamPay,
  );

/** 真人：複利比一比（4 題） */
async function playCompound(): Promise<number> {
  let ok = 0;
  for (let r = 0; r < 4; r++) {
    const [a, b] = compPair(),
      va = compVal(a),
      vb = compVal(b);
    const g = await ask<number>(
      `⛄ 複利比一比（${r + 1} / 4）`,
      `<p style="font-size:12.5px;color:#8a6b4a">哪一個最後的錢比較多？答對 +$60、答錯 −$20</p><div class="mgcmp"><p>🅰 ${compText(a)}</p><p>🅱 ${compText(b)}</p></div>`,
      [
        { label: '🅰 比較多', value: 0, cls: 'ok' },
        { label: '🅱 比較多', value: 1, cls: 'pri' },
      ],
      { timeout: 10000, timeoutValue: -1 },
    );
    const right = g === (va > vb ? 0 : 1);
    if (right) ok++;
    toast(`${right ? '✅ 答對了' : g < 0 ? '⏰ 時間到' : '❌ 答錯了'}：🅰 約 ${Math.round(va)} 萬、🅱 約 ${Math.round(vb)} 萬`, 1300);
    await wait(250);
  }
  return compoundPay(ok, 4);
}

/** 電腦：依難度的答對率模擬成績（普通難度平均約 +$70） */
export function aiMgPay(i: PlayerIndex, k: MgKey): number {
  const s = i === 0 && window.__mgSkill != null ? window.__mgSkill : aip(i).quiz;
  return clamp(k, ((Math.random() - 0.5) * 0.9 + (s - 0.45)) * 500);
}

/** 踩到小遊戲格 */
export async function miniGame(i: PlayerIndex, head: THREE.Vector3, why = ''): Promise<void> {
  const p = PL[i],
    k = nextMg(i),
    g = MG[k];
  let v: number;
  if (i === 0 && !G.auto && !SIM) {
    await ask(
      `${g.icon} ${why || '交易小遊戲'}：${g.name}`,
      `<p>${g.desc}。</p><p style="font-size:12.5px;color:#8a6b4a">獎金範圍 $${MG_RANGE[k][0]}～$${MG_RANGE[k][1]}</p>`,
      [{ label: '開始！', value: 1, cls: 'pri' }],
    );
    v = await { trade: playTrade, updown: playUpdown, budget: playBudget, compound: playCompound, scam: playScam }[k]();
    await ask(
      v >= 0 ? '🎉 小遊戲結束' : '小遊戲結束',
      `<p class="qq" style="text-align:center">${g.name}：<b style="color:${v >= 0 ? '#13a68d' : '#e5484d'}">${v >= 0 ? '+' : '-'}$${Math.abs(v)}</b></p>`,
      [{ label: '繼續', value: 1, cls: 'pri' }],
    );
  } else v = aiMgPay(i, k);
  p.cash += v;
  p.mgPay = (p.mgPay || 0) + v;
  if (v > 0 && !(p.mgKinds ||= []).includes(k)) p.mgKinds.push(k);
  if (i === 0 && v > 0) achAdd('mg');
  if (i === 0 && p.mgKinds.length >= Object.keys(MG).length) achUnlock('mg_all');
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
