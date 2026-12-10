// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { CARDS } from '../data';
import { G } from '../core/game';

export const CARD = structuredClone(CARDS);

export const CARD_KEYS = Object.keys(CARD), FIN_KEYS = CARD_KEYS.filter(k => !CARD[k].atk), ATK_KEYS = CARD_KEYS.filter(k => CARD[k].atk), HAND_MAX = 6;

// 卡牌顏色已直接寫在 data/cards.json
export const cardSvg = k => `<svg viewBox="0 0 40 40" style="color:${CARD[k].col}">${CARD[k].svg}</svg>`;

// 三種類別三種外觀：金融卡＝彩色底、特殊卡＝黑底紅框、被動卡＝斜條紋底
export const cardBg = k => { const c = CARD[k].col;
  if (CARD[k].atk) return `background:radial-gradient(circle at 50% 38%,${c} 0 23%,transparent 24%),linear-gradient(160deg,#2b303b,#0e1116);--ic:${c}`;
  if (CARD[k].passive) return `background:repeating-linear-gradient(135deg,#ffffff26 0 6px,transparent 6px 12px),linear-gradient(160deg,${c},${c}cc)`;
  return `background:linear-gradient(160deg,${c},${c}cc)`; };

export const cardTag = k => CARD[k].atk ? '<p class="ctag atk">⚔ 特殊卡：用在對手身上</p>' : CARD[k].passive ? '<p class="ctag pas">🛡 被動卡：放在手上自動生效</p>' : '<p class="ctag">💰 金融卡：用在自己身上</p>';
