// 知識挑戰：題目在 data/quiz.json（options 第一個是正確答案，出題時打亂順序）
// 依遊戲進度調整難度；答對得獎金（連對加碼）與一張金融卡；Robo 會刪去 2 個錯誤選項
import { achAdd } from '../ui/achievements';
import { QUIZ_DATA } from '../data';
import { G } from '../core/game';
import { PL } from '../core/state';
import { toast, wait } from '../core/util';
import { ask, say } from '../ui/dialog';
import { abOf } from '../characters/abilities';
import { aip } from '../ai/difficulty';
import { drawCard } from '../cards/rules';
import { CARD } from '../cards/catalog';
import type * as THREE from 'three';
import type { PlayerIndex } from '../core/types';

export type QuizLevel = 1 | 2 | 3;
/** 題目：q＝題目、o＝選項（o[0] 為正確答案）、e＝解說、lv＝難度、tp＝主題 */
export interface Question {
  q: string;
  o: string[];
  e: string;
  lv: QuizLevel;
  tp: string;
}

export const QUIZ: Question[] = QUIZ_DATA.map(x => ({ q: x.q, o: [...x.options], e: x.explain, lv: x.level, tp: x.topic }));

/** 難度：名稱、星等、答對獎金、標籤顏色 */
/** Robo 的運算核心：知識挑戰答對的基本獎金 ×ROBO_QUIZ */
export const ROBO_QUIZ = 1.5;

/** 這位玩家答對某難度可領的基本獎金 */
export const quizBonus = (i: PlayerIndex, lv: QuizLevel): number => Math.round(QLV[lv].bonus * (abOf(i) === 'robot' ? ROBO_QUIZ : 1));

export const QLV: Record<QuizLevel, { name: string; star: string; bonus: number; col: string }> = {
  1: { name: '初級', star: '★☆☆', bonus: 300, col: '#22b573' },
  2: { name: '中級', star: '★★☆', bonus: 400, col: '#f59e0b' },
  3: { name: '高級', star: '★★★', bonus: 550, col: '#e5484d' },
};

// 依遊戲進度調整出題難度：前期多初級、後期多高級；同難度題目抽完才會重複
export let QB: Record<QuizLevel, number[]> = { 1: [], 2: [], 3: [] };

/** 這次出題的難度：前期 70% 初級，中期以中級為主，後期 45% 高級 */
export function pickLevel(): QuizLevel {
  const r = Math.random(),
    ph = Math.min(1, (G.day - 1) / Math.max(1, G.MAXDAY - 1));
  const w = ph < 0.34 ? [0.7, 0.3, 0] : ph < 0.67 ? [0.3, 0.5, 0.2] : [0.15, 0.4, 0.45];
  return r < w[0] ? 1 : r < w[0] + w[1] ? 2 : 3;
}

/** 抽一題（同難度題目抽完才會重複） */
export function nextQuiz(): Question {
  const lv = pickLevel();
  if (!QB[lv] || !QB[lv].length)
    QB[lv] = QUIZ.map((Q, k) => (Q.lv === lv ? k : -1))
      .filter(k => k >= 0)
      .sort(() => Math.random() - 0.5);
  return QUIZ[QB[lv].pop()!];
}

/** 存檔用：還沒抽到的題目（存題目文字而不是編號，題庫增刪題目後舊存檔仍對得上） */
export type QuizBagSave = Partial<Record<QuizLevel, string[]>>;
export function quizBagSnap(): QuizBagSave {
  const out: QuizBagSave = {};
  ([1, 2, 3] as QuizLevel[]).forEach(lv => (out[lv] = (QB[lv] || []).map(k => QUIZ[k].q)));
  return out;
}

/** 讀檔：還原各難度還沒抽到的題目；已刪除或改了難度的題目會被略過，沒有資料（舊存檔）就清空、重新洗牌 */
export function quizBagRestore(d: QuizBagSave | null | undefined): void {
  const at = new Map(QUIZ.map((Q, k) => [Q.q, k]));
  ([1, 2, 3] as QuizLevel[]).forEach(lv => {
    const seen = new Set<number>();
    QB[lv] = (Array.isArray(d?.[lv]) ? d![lv]! : [])
      .map(q => at.get(q))
      .filter((k): k is number => k != null && QUIZ[k].lv === lv && !seen.has(k) && !!seen.add(k));
  });
}

/** 知識挑戰：真人玩家 20 秒作答，電腦依難度與角色機率答對；被「熬夜」卡影響時直接答錯 */
export async function quiz(i: PlayerIndex, head: THREE.Vector3): Promise<void> {
  if (PL[i].quizfail) {
    PL[i].quizfail = false;
    PL[i].streak = 0;
    PL[i].quizx2 = false;
    G.sfx('ng');
    G.pop('熬夜答錯…', '#e5484d', head);
    toast(`${PL[i].name} 熬夜頭昏<small>知識挑戰直接答錯</small>`, 1800);
    await wait(900);
    return;
  }
  const Q = nextQuiz(),
    order = [0, 1, 2, 3].sort(() => Math.random() - 0.5),
    streak = PL[i].streak || 0,
    x2 = PL[i].quizx2;
  let right: boolean;
  if (i === 0 && !G.auto) {
    const ans = await ask(
      '金融知識挑戰',
      `<div class="timer"><i></i></div><p class="qlv"><span style="background:${QLV[Q.lv || 1].col}">${'★'.repeat(Q.lv || 1)}<i style="opacity:.35;font-style:normal">${'★'.repeat(3 - (Q.lv || 1))}</i> ${QLV[Q.lv || 1].name}</span><span class="qtp">${Q.tp || '綜合'}</span></p><p class="qq">${Q.q}</p><p style="font-size:12.5px;color:#8a6b4a">${abOf(i) === 'robot' ? '<b style="color:#0ea5e9">運算核心：已刪去 2 個錯誤選項。</b>' : ''}20 秒內作答。答對得 $${quizBonus(i, Q.lv || 1)} 加一張金融卡${streak ? `，連對第 ${streak + 1} 題再加 $${streak * 100}` : ''}。</p>`,
      (abOf(i) === 'robot' ? order.filter(k => k === 0 || k === order.filter(z => z !== 0)[0]) : order).map((k, n) => ({
        label: 'ABCD'[n] + '．' + Q.o[k],
        value: k,
      })),
      { col: true, timeout: 20000, timeoutValue: -1, hd: 'q' },
    );
    right = ans === 0;
    await ask(
      right ? '答對了！' : ans < 0 ? '時間到' : '差一點',
      `<p class="qq">${Q.q}</p><p>正確答案：<b style="color:#13a68d">${Q.o[0]}</b></p><div class="exp">${Q.e}</div>`,
      [{ label: '繼續', value: 1, cls: right ? 'ok' : 'pri' }],
      { hd: right ? 'q' : '' },
    );
  } else right = Math.random() < (abOf(i) === 'robot' ? 0.85 : aip(i).quiz);
  if (right && i === 0) achAdd('quiz');
  G.sfx(right ? 'ok' : 'ng');
  PL[i].quizx2 = false;
  if (right) {
    const bonus = (quizBonus(i, Q.lv || 1) + streak * 100) * (x2 ? 2 : 1);
    PL[i].cash += bonus;
    PL[i].qok = (PL[i].qok || 0) + 1;
    PL[i].streak = streak + 1;
    const k = drawCard(i);
    G.pop('+$' + bonus, '#13a68d', head);
    say(i, '答對！獲得 ' + CARD[k].name);
    if (i) toast(`${PL[i].name} 挑戰成功<small>+$${bonus} 和一張「${CARD[k].name}」</small>`);
  } else {
    PL[i].streak = 0;
    say(i, '答錯了…');
    if (i) toast(`${PL[i].name} 挑戰失敗<small>題目：${Q.q}</small>`, 1800);
  }
}
