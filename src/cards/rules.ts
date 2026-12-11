// 卡牌規則：公平開局發牌、抽牌、能否使用卡片的檢查
import { where } from '../characters/model';
import { BTYPE, COMP } from '../market/companies';
import { abOf } from '../characters/abilities';
import { PL } from '../core/state';
import { chairOf, stockVal, updateChair } from '../market/economy';
import { CFG } from '../market/goal';
import { achAdd, achUnlock } from '../ui/achievements';
import { G } from '../core/game';
import type { CardKey, CompanyId, PlayerIndex } from '../core/types';
import { ATK_KEYS, CARD, FIN_KEYS, HAND_MAX, pickWeighted } from './catalog';

// 公平開局：每人起始淨值相同（$9,000）＝ 一家當董事長的公司 20 股＋另一家 8 股＋現金，手牌 2 張金融卡＋1 張特殊卡
export const START_WORTH = 9000;

/** 後手補償：第 3、4 位玩家開局多拿的現金。模擬顯示先擲骰的玩家第一圈先搶到公司，第 3 天時 3、4 號位平均落後約 $350／$540 */
export const SEAT_BONUS: readonly number[] = [0, 0, 300, 500];

/** 積極難度：電腦對手開局多拿的現金（本錢比較雄厚） */
export const HARD_BONUS = 1000;

/** 金小姐（家族信託）開局多拿的現金 */
export const RICH_BONUS = 800;

/** 開局發牌與配股：每人淨值相同，一家當董事長（20 股）＋另一家 8 股＋現金，2 張金融卡＋1 張特殊卡 */
export function dealStart(): void {
  PL.forEach(p => {
    p.hold = {};
    p.cost = {};
  });
  const ids = COMP.map((_, id) => id).sort(() => Math.random() - 0.5),
    mid = ids.filter(id => COMP[id][2] >= 40 && COMP[id][2] <= 90).slice(0, 4),
    rest = ids.filter(id => !mid.includes(id)).slice(0, 4);
  PL.forEach((p, i) => {
    (
      [
        [mid[i], 20],
        [rest[i], 8],
      ] as [CompanyId, number][]
    ).forEach(([id, q]) => {
      p.hold[id] = q;
      p.cost[id] = q * COMP[id][2];
    });
    p.cash = Math.round(START_WORTH - stockVal(i)) + (SEAT_BONUS[i] || 0) + (abOf(i) === 'rich' ? RICH_BONUS : 0) + (i !== 0 && CFG.ai === 'hard' ? HARD_BONUS : 0);
    const fin = FIN_KEYS.filter(k => !CARD[k].passive);
    p.cards = [0, 1].map(() => pickWeighted(fin)).concat(pickWeighted(ATK_KEYS));
  });
  COMP.forEach((_, id) => updateChair(id, true));
}

/** 抽一張卡（手牌滿了就不加入，但仍回傳抽到的卡） */
export function drawCard(i: PlayerIndex, kind: 'fin' | 'atk' = 'fin'): CardKey {
  const k = pickWeighted(kind === 'atk' ? ATK_KEYS : FIN_KEYS);
  if (PL[i].cards.length < HAND_MAX) PL[i].cards.push(k);
  if (i === 0) {
    if (CARD[k].rarity === 'L') {
      achUnlock('legend');
      achAdd('legend');
    }
    if (PL[0].cards.length >= HAND_MAX) achUnlock('full_hand');
  }
  return k;
}

/** 真人玩家現在能不能操作（自己的回合、擲骰前、沒被凍結） */
export const canAct = (): boolean => G.cur === 0 && G.waiting && !G.busy && !G.auto && !PL[0].frozen;

/** 其他還沒出局的玩家 */
export const others = (i: PlayerIndex): PlayerIndex[] => PL.map((_, k) => k).filter(k => k !== i && !PL[k].out);

/** 持股市值最大的公司（沒有持股回傳 null） */
export const mostHeld = (t: PlayerIndex): CompanyId | null => {
  let best: CompanyId | null = null,
    bv = 0;
  Object.entries(PL[t].hold).forEach(([id, q]) => {
    const v = q * COMP[+id][2];
    if (v > bv) {
      bv = v;
      best = +id;
    }
  });
  return best;
};

// 卡片現在能不能用（t：目標，沒給就只檢查自己這邊）
export function cardOk(i: PlayerIndex, k: CardKey, t?: PlayerIndex | null): string {
  const p = PL[i],
    c = CARD[k];
  if (c.passive) return '被動卡放在手上就會自動生效，不需要主動使用。';
  if ((k === 'call' || k === 'put' || k === 'crypto') && p.cash < 300) return '現金不足 $300。';
  if (k === 'bond' && p.cash < 500) return '現金不足 $500。';
  if (k === 'buyback' && !Object.keys(p.hold).length) return '你還沒有持股。';
  if (t == null) return '';
  const q = PL[t];
  if (k === 'steal' && !q.cards.length) return q.name + ' 手上沒有卡片。';
  if (k === 'rumor' && mostHeld(t) == null) return q.name + ' 沒有持股。';
  if (k === 'takeover') {
    const ids = Object.keys(q.hold).filter(id => q.hold[id] >= 3);
    if (!ids.length) return q.name + ' 沒有任何一家持股達 3 股。';
    if (!ids.some(id => p.cash >= COMP[+id][2] * 3)) return '你的現金付不起收購股款。';
  }
  if (k === 'police' && q.jail) return q.name + ' 已經在監獄裡了。';
  if ((k === 'audit' || k === 'police' || k === 'freeze') && abOf(t) === 'alien') return q.name + ' 不受地球法律管轄，查稅、報警、檢舉都對他無效。';
  if ((k === 'robin' || k === 'treat' || k === 'deptax') && abOf(t) === 'rich') return q.name + ' 有家族信託保護，這張卡對她無效。';
  if (k === 'robin' && q.cash <= p.cash) return q.name + ' 的現金沒有比你多。';
  if (k === 'deptax' && !(q.dep > 0)) return q.name + ' 沒有定存。';
  if ((k === 'discard' || k === 'copy') && !q.cards.length) return q.name + ' 手上沒有卡片。';
  if (k === 'copy' && p.cards.length >= HAND_MAX) return '你的手牌已滿。';
  if ((k === 'dumpstock' || k === 'crashind') && mostHeld(t) == null) return q.name + ' 沒有持股。';
  if (k === 'demolish' && !COMP.some((_, id) => chairOf[id] === t && BTYPE[id] > 0))
    return q.name + ' 沒有可以拆的建築（要當董事長且不是店面）。';
  if (k === 'voidpos' && !(q.opts.length || q.shorts.length || q.crypto || q.bet)) return q.name + ' 沒有進行中的部位。';
  if (k === 'magnet' && where[t] === where[i]) return '你們已經在同一格了。';
  if (k === 'virus' && q.hosp) return q.name + ' 已經在住院了。';
  return '';
}
