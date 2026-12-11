// 財經快問：題目在 data/finq.json（options 第一個是正確答案，出題時打亂順序）
// 和知識挑戰不同：答對不一定有獎金、答錯也不一定沒事——答對有機會賺一筆，答錯有機會賠一筆
import { achAdd } from '../ui/achievements';
import { FINQ_DATA } from '../data';
import { G } from '../core/game';
import { PL } from '../core/state';
import { SIM, toast, wait } from '../core/util';
import { ask, say } from '../ui/dialog';
import { abOf } from '../characters/abilities';
import { coins } from '../scene/fx';
import { aip } from '../ai/difficulty';
import type * as THREE from 'three';
import type { PlayerIndex } from '../core/types';
import type { FinqItem } from '../data/types';

export const FINQ: readonly FinqItem[] = FINQ_DATA;

/** 答對時賺錢的機率、答錯時賠錢的機率，以及金額範圍（每 $50 一級） */
export const FQ_GOOD_P = 0.5,
  FQ_BAD_P = 0.5,
  FQ_MIN = 100,
  FQ_MAX = 300;

/** 題目袋：抽完一輪才會重複（存的是題目在 FINQ 的編號） */
export let FQB: number[] = [];

/** Robo 在財經快問的加成：真人刪去 1 個錯誤選項，電腦答對率 +ROBO_FQ */
export const ROBO_FQ = 0.1;

export function nextFinq(): FinqItem {
  if (!FQB.length) FQB = FINQ.map((_, k) => k).sort(() => Math.random() - 0.5);
  return FINQ[FQB.pop()!];
}

/** 存檔用：還沒抽到的題目文字 */
export const finqBagSnap = (): string[] => FQB.map(k => FINQ[k].q);

/** 讀檔：還原題目袋，找不到的題目略過；沒有資料（舊存檔）就清空、重新洗牌 */
export function finqBagRestore(d: string[] | null | undefined): void {
  const at = new Map(FINQ.map((Q, k) => [Q.q, k]));
  const seen = new Set<number>();
  FQB = (Array.isArray(d) ? d : []).map(q => at.get(q)).filter((k): k is number => k != null && !seen.has(k) && !!seen.add(k));
}

/** 這題的現金結果：答對有 FQ_GOOD_P 機率 +金額（sure＝一定賺，Robo 用），答錯有 FQ_BAD_P 機率 −金額，其他情況 0 */
export function finqOutcome(right: boolean, sure = false): number {
  const hit = Math.random() < (right ? FQ_GOOD_P : FQ_BAD_P) || (right && sure),
    v = FQ_MIN + 50 * Math.floor(Math.random() * ((FQ_MAX - FQ_MIN) / 50 + 1));
  return hit ? (right ? v : -v) : 0;
}

/** 財經快問：真人玩家 20 秒作答；電腦依難度與角色機率答對 */
export async function finq(i: PlayerIndex, head: THREE.Vector3): Promise<void> {
  const p = PL[i],
    Q = nextFinq(),
    order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  let right: boolean,
    ans = 0;
  if (i === 0 && !G.auto) {
    ans = await ask(
      '財經快問',
      `<div class="timer"><i></i></div><p class="qlv"><span style="background:#e03e6b">💹 財經快問</span><span class="qtp">${Q.topic}</span></p><p class="qq">${Q.q}</p><p style="font-size:12.5px;color:#8a6b4a">${abOf(i) === 'robot' ? '<b style="color:#0ea5e9">運算核心：已刪去 1 個錯誤選項，答對一定賺錢。</b>' : ''}20 秒內作答。答對有機會賺一筆，答錯有機會賠一筆（$${FQ_MIN}～$${FQ_MAX}）。</p>`,
      (abOf(i) === 'robot' ? order.filter(k => k !== order.filter(z => z !== 0)[0]) : order).map((k, n) => ({ label: 'ABCD'[n] + '．' + Q.options[k], value: k })),
      { col: true, timeout: 20000, timeoutValue: -1, hd: 'q' },
    );
    right = ans === 0;
  } else right = Math.random() < (abOf(i) === 'robot' ? Math.min(0.9, aip(i).quiz + ROBO_FQ) : aip(i).quiz);
  // 嗶嗶不受地球法律管轄，答錯財經快問也不會賠錢
  if (right) p.fqok = (p.fqok || 0) + 1;
  if (right && i === 0) achAdd('fq');
  const raw = finqOutcome(right, abOf(i) === 'robot'),   // Robo 答對一定賺錢
    alienSaved = raw < 0 && abOf(i) === 'alien',
    v = alienSaved ? 0 : raw;
  p.cash += v;
  if (SIM) {
    const st = (window.__ST!.fq ||= { n: 0, ok: 0, gain: 0, loss: 0 });
    st.n++;
    if (right) st.ok++;
    if (v > 0) st.gain += v;
    else st.loss -= v;
  }
  const story = v > 0 ? `${Q.good}，<b style="color:#13a68d">賺到 $${v}</b>。` : v < 0 ? `${Q.bad}，<b style="color:#e5484d">賠掉 $${-v}</b>。` : right ? '這次沒有額外收穫，但觀念正確！' : alienSaved ? `${Q.bad}，但外星人不受地球法律管轄，<b>沒有損失</b>。` : '還好這次沒有造成損失。';
  if (i === 0 && !G.auto)
    await ask(
      right ? '答對了！' : ans < 0 ? '時間到' : '答錯了',
      `<p class="qq">${Q.q}</p><p>正確答案：<b style="color:#13a68d">${Q.options[0]}</b></p><div class="exp">${Q.explain}</div><p style="margin-top:10px">${v ? '💰 ' : ''}${story}</p>`,
      [{ label: '繼續', value: 1, cls: right ? 'ok' : 'pri' }],
      { hd: right ? 'q' : '' },
    );
  G.sfx(right ? 'ok' : 'ng');
  if (v) {
    G.pop((v > 0 ? '+$' : '-$') + Math.abs(v), v > 0 ? '#13a68d' : '#e5484d', head);
    if (v > 0) coins(head.clone().setY(head.y - 1.2), true);
  }
  say(i, right ? (v > 0 ? `判斷正確，賺了 $${v}！` : '答對了！') : v < 0 ? `判斷失誤，賠了 $${-v}…` : '答錯了，好險沒事…');
  if (i) toast(`${p.name} 財經快問${right ? '答對' : '答錯'}<small>${v > 0 ? `${Q.good}，賺 $${v}` : v < 0 ? `${Q.bad}，賠 $${-v}` : '現金沒有變化'}</small>`, 1800);
  await wait(300);
}
