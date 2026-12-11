// 卡牌資料與外觀：卡牌清單、分類、圖示與底色
import { CARDS } from '../data';
import type { Card } from '../data/types';
import type { CardKey } from '../core/types';

/** 全部卡牌（由 data/cards.json 複製，遊戲中可修改） */
export const CARD = structuredClone(CARDS) as Record<CardKey, Card>;

/** CARD_KEYS：全部卡牌；FIN_KEYS：金融卡（含被動卡）；ATK_KEYS：對手用的特殊卡；HAND_MAX：手牌上限 */
export const CARD_KEYS = Object.keys(CARD) as CardKey[],
  FIN_KEYS = CARD_KEYS.filter(k => !CARD[k].atk && !CARD[k].nodraw),
  ATK_KEYS = CARD_KEYS.filter(k => CARD[k].atk && !CARD[k].nodraw),
  HAND_MAX = 6;

/** 稀有度：名稱、抽卡權重、顏色 */
export const RARITY = {
  C: { name: '普通', w: 6, col: '#9aa3ad' },
  R: { name: '稀有', w: 3, col: '#3b82f6' },
  L: { name: '傳說', w: 1, col: '#f59e0b' },
} as const;

/** 這張卡的抽卡權重 */
export const cardW = (k: CardKey): number => CARD[k].weight ?? RARITY[CARD[k].rarity || 'C'].w;

/** 依權重從卡池抽一張 */
export function pickWeighted(pool: readonly CardKey[]): CardKey {
  let r = Math.random() * pool.reduce((s, k) => s + cardW(k), 0);
  for (const k of pool) if ((r -= cardW(k)) < 0) return k;
  return pool[pool.length - 1];
}

/** 抽到這張卡的機率（在同類卡池中） */
export const cardOdds = (k: CardKey): number => {
  const pool = CARD[k].atk ? ATK_KEYS : FIN_KEYS;
  return cardW(k) / pool.reduce((s, x) => s + cardW(x), 0);
};

/** 稀有度外框用的 class（普通卡沒有） */
export const rcls = (k: CardKey): string => (CARD[k].rarity === 'L' ? ' rL' : CARD[k].rarity === 'R' ? ' rR' : '');

/** 防火牆（含擋過一次的） */
export const hasShield = (cards: readonly CardKey[]): number => cards.findIndex(k => k === 'shield' || k === 'shield1');

// 卡牌顏色已直接寫在 data/cards.json
export const cardSvg = (k: CardKey): string => `<svg viewBox="0 0 40 40" style="color:${CARD[k].col}">${CARD[k].svg}</svg>`;

// 三種類別三種外觀：金融卡＝彩色底、特殊卡＝黑底紅框、被動卡＝斜條紋底
export const cardBg = (k: CardKey): string => {
  const c = CARD[k].col;
  if (CARD[k].atk)
    return `background:radial-gradient(circle at 50% 38%,${c} 0 23%,transparent 24%),linear-gradient(160deg,#2b303b,#0e1116);--ic:${c}`;
  if (CARD[k].passive)
    return `background:repeating-linear-gradient(135deg,#ffffff26 0 6px,transparent 6px 12px),linear-gradient(160deg,${c},${c}cc)`;
  return `background:linear-gradient(160deg,${c},${c}cc)`;
};

export const cardTag = (k: CardKey): string =>
  (CARD[k].nodraw ? '' : `<p class="ctag rar" style="color:${RARITY[CARD[k].rarity || 'C'].col}">${'★'.repeat(CARD[k].rarity === 'L' ? 3 : CARD[k].rarity === 'R' ? 2 : 1)} ${RARITY[CARD[k].rarity || 'C'].name}・抽到機率約 ${(cardOdds(k) * 100).toFixed(1)}%</p>`) +
  (CARD[k].atk
    ? '<p class="ctag atk">⚔ 特殊卡：用在對手身上</p>'
    : CARD[k].passive
      ? '<p class="ctag pas">🛡 被動卡：放在手上自動生效</p>'
      : '<p class="ctag">💰 金融卡：用在自己身上</p>');
