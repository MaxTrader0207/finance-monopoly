// 電腦對手策略：擲骰前要做的事、特殊卡打誰、金融卡何時用、遙控骰子要擲幾點
// 積極程度由難度設定 aip()（溫和／標準／積極）控制
import { NR, tiles } from '../board/layout';
import { chars, hud, where } from '../characters/model';
import { compTex } from '../scene/ground';
import { placeBuilding } from '../scene/buildings';
import { BT, BTYPE, COMP, IND } from '../market/companies';
import { NPC_DEF, npcs } from '../npc/lifecycle';
import { say } from '../ui/dialog';
import { PL, ROSTER } from '../core/state';
import { aip } from './difficulty';
import { next } from '../board/path';
import { CHAIR_MIN, FREE_MIN, chairOf, feeOf, floatOf, give, loanRoom, sellShares, stockVal, worth } from '../market/economy';
import { SIM, fmt, toast, wait } from '../core/util';
import { G } from '../core/game';
import * as THREE from 'three';
import type { CardKey, PlayerIndex } from '../core/types';
import { CARD, hasShield } from '../cards/catalog';
import { cardOk, mostHeld, others } from '../cards/rules';

/** 電腦擲骰前的行動：金融樂園設施、出金融卡與特殊卡、加碼買股、融資、商品交易、擴建、還款 */
export async function aiPre(i: PlayerIndex): Promise<void> {
  const p = PL[i];
  p.gachaUsed = false;
  if (p.frozen) return;
  if (Math.random() < 0.2 && p.cash > 1500) {
    await G.useFacility('gacha', i);
    await wait(500);
  }
  if (!p.bet && Math.random() < 0.3) {
    await G.useFacility('predict', i);
    await wait(400);
  }
  await G.useFacility('bank', i);
  if (G.balloonDay !== G.day && Math.random() < 0.15) {
    await G.useFacility('balloon', i);
    await wait(500);
  }
  await aiFinCards(i); // 金融卡：每回合最多 2 張，依局勢判斷
  if (Math.random() < aip(i).peek) aiPeek(i); // 積極難度：搶先依明天的新聞布局
  // 特殊卡：手上有就積極出，每回合最多 2 張（保留 1 張留給「狹路相逢」時用）
  for (let n = 0; n < aip(i).max; n++) {
    const atkN = p.cards.filter(k => CARD[k].atk).length;
    if (!atkN || (n && atkN < 2) || Math.random() > aip(i).atk) break;
    if (!(await aiAttack(i))) break;
  }
  if (p.cash > 2500 && Math.random() < 0.55 && !(SIM && i === 0 && window.__noBuy)) {
    const near = Object.keys(p.hold)
      .map(Number)
      .filter(id => chairOf[id] !== i && floatOf(id) >= 5 && p.hold[id] + 5 >= CHAIR_MIN - 5)
      .sort((a, b) => p.hold[b] - p.hold[a]);
    const id = near.length ? near[0] : Math.floor(Math.random() * COMP.length);
    const cost = COMP[id][2] * 5 * (1 + feeOf(p)),
      lo = Math.round(COMP[id][2] * 5 * 0.6);
    if (floatOf(id) >= 5 && p.cash > cost + 1200) {
      p.cash -= cost;
      give(i, id, 5, COMP[id][2]);
    } else if (floatOf(id) >= 5 && near.length && p.cash > cost - lo + 300 && loanRoom(i) >= lo && Math.random() < aip(i).lev) {
      p.loan += lo;
      p.cash -= cost - lo;
      give(i, id, 5, COMP[id][2]);
      toast(`${p.name} 融資買進 ${COMP[id][0]} 5 股<small>借款 $${fmt(lo)}，目前借款 $${fmt(p.loan)}</small>`, 1600);
    }
  }
  G.aiProd(i);
  // 電腦也會在行情頁擴建自己當董事長的公司
  if (Math.random() < aip(i).build) {
    const mine = COMP.map((_, k) => k)
      .filter(k => chairOf[k] === i && BTYPE[k] < 3)
      .sort((a, b) => COMP[b][2] - COMP[a][2]);
    for (const id of mine) {
      const ups = [3, 2, 1].filter(u => u > BTYPE[id] && p.cash - G.buildCost(id, u) > 1200);
      if (ups.length) {
        const u = ups[0],
          cost = G.buildCost(id, u);
        p.cash -= cost;
        BTYPE[id] = u;
        placeBuilding(id, true);
        compTex[id].userData.redraw && compTex[id].userData.redraw();
        toast(`${p.name} 把 ${COMP[id][0]} 改建成${BT[u].name}<small>租金變成 股價 × ${BT[u].rate}</small>`, 1800);
        break;
      }
    }
  }
  if (p.loan > 0 && p.cash > p.loan + 2500) {
    const v = p.loan;
    p.cash -= v;
    p.loan = 0;
    toast(`${p.name} 還清融資 $${fmt(v)}`);
  }
}

/** 舊版嘲諷台詞（目前改用 characters.json 的 taunt，保留相容） */
export const TAUNT: (string[] | undefined)[] = [
  ,
  ['年輕人，學著點！', '老謝出招了！', '不好意思囉～', '這叫經驗！'],
  ['看招！', '技術面告訴我該出手了', '不要怪我～', '突破！'],
  ['嘿嘿～送你一張！', '小莉的驚喜！', '吃我這招！', '不要哭喔～'],
];

/** 電腦出特殊卡前喊一句角色專屬的嘲諷台詞 */
export const taunt = (i: PlayerIndex): void => {
  const L = ROSTER[PL[i].cid].taunt;
  if (L) G.pop(L[Math.floor(Math.random() * L.length)], PL[i].col, chars[i].position.clone().add(new THREE.Vector3(0, 2.7, 0)));
};

// 特殊卡打誰、用哪張的分數
/** 特殊卡 k 打玩家 t 的分數（-1＝不能用）；偏好打領先者，難度越高越愛針對真人玩家 */
export function atkScore(i: PlayerIndex, k: CardKey, t: PlayerIndex): number {
  if (cardOk(i, k, t)) return -1;
  const q = PL[t],
    lead = PL.map((_, j) => worth(j)).sort((a, b) => b - a)[0];
  let s = 10 + (worth(t) / Math.max(1, lead)) * 20;
  if (t === 0 && !(SIM && window.__noBias)) s += aip(i).bias; // 偏好打領先者；積極難度特別愛找真人玩家麻煩
  if (hasShield(q.cards) >= 0) s -= 25;
  if (k === 'audit') s += q.cash / 200;
  if (k === 'scam' || k === 'collect') s += Math.min(q.cash, 400) / 40;
  if (k === 'police' || k === 'virus') s += 18 + (q.cards.includes('lawyer') ? -20 : 0);
  if (k === 'freeze') s += q.orders ? 10 : 4;
  if (k === 'steal') s += q.cards.length * 6;
  if (k === 'rumor') {
    const id = mostHeld(t);
    s += id != null ? (q.hold[id] * COMP[id][2]) / 150 : 0;
  }
  if (k === 'takeover') s += 22;
  if (k === 'swap') {
    const d = (where[t] - where[i] + NR) % NR;
    s += where[t] < NR && where[i] < NR && d > 3 && d < NR / 2 ? 12 : -30;
  }
  if (k === 'banana') s += 6;
  if (k === 'nosalary') s += 8;
  if (k === 'margincall') s += q.loan ? 20 : 8;
  if (k === 'robin') s += (q.cash - PL[i].cash) / 150;
  if (k === 'treat') s += 10;
  if (k === 'deptax') s += (q.dep || 0) / 100;
  if (k === 'traffic') s += 7;
  if (k === 'nocard') s += q.cards.filter(c => !CARD[c].passive).length * 5;
  if (k === 'nobuy') s += 6;
  if (k === 'sendstart') s += where[t] < NR && where[t] > NR * 0.6 ? 4 : 14;
  if (k === 'magnet') s += 2;
  if (k === 'discard') s += q.cards.length * 5;
  if (k === 'copy') s += q.cards.length * 4;
  if (k === 'dumpstock' || k === 'crashind') {
    const id = mostHeld(t);
    s += id != null ? (q.hold[id] * COMP[id][2]) / 160 : 0;
    if (k === 'crashind' && id != null && (PL[i].hold[id] || 0) > 0) s -= 10;
  }
  if (k === 'demolish') s += 25;
  if (k === 'voidpos') s += 15;
  if (k === 'tollx2') s += 6;
  if (k === 'jinx') s += 9;
  if (k === 'tired') s += 5;
  return s;
}

/** 挑分數最高的特殊卡與目標出手（onlyT：只考慮這位目標；why：出手原因提示）；有出手回傳 true */
export async function aiAttack(i: PlayerIndex, onlyT?: PlayerIndex | null, why?: string): Promise<boolean> {
  const p = PL[i];
  if (p.frozen || p.nocard) return false;
  let best: { n: number; t: PlayerIndex; sc: number; k: CardKey } | null = null as {
    n: number;
    t: PlayerIndex;
    sc: number;
    k: CardKey;
  } | null;
  p.cards.forEach((k, n) => {
    if (!CARD[k].atk) return;
    (onlyT != null ? [onlyT] : others(i)).forEach(t => {
      const sc = atkScore(i, k, t);
      if (sc > 0 && (!best || sc > best.sc)) best = { n, t, sc, k };
    });
  });
  if (!best) return false;
  const B = best;
  G.follow = chars[B.t];
  if (why) toast(`${why}<small>${p.name} 對 ${PL[B.t].name} 出手！</small>`, 1500);
  taunt(i);
  await wait(why ? 800 : 400);
  await G.useCard(i, B.n, B.t);
  await wait(500);
  G.follow = chars[G.cur];
  return true;
}

// 骰子落點評分（給遙控骰子用）
/** 骰子落點評分（給遙控骰子用）：NPC、自己的公司、獎勵格加分，罰款格扣分 */
export function tileScore(i: PlayerIndex, t: number): number {
  const tl = tiles[t],
    ty = tl.t;
  let s = 0;
  const nn = npcs.find(n => n.t === t);
  if (nn) s += NPC_DEF[nn.k].good ? 90 : -70;
  if (/^c\d/.test(ty)) {
    const id = +ty.slice(1),
      ch = chairOf[id];
    if (ch === i) s += 40;
    else if (ch != null && (PL[i].hold[id] || 0) < FREE_MIN) s -= (COMP[id][2] * BT[BTYPE[id]].rate) / 20;
    else s += 15;
  } else
    s +=
      { quiz: 35, fq: 10, mg: 12, card: 30, spcard: 40, fate: 5, news: 0, park: 0, start: 20, jail: 0, tax: -35, fsc: -45, police: -100, hospital: -15 }[
        ty
      ] || 0;
  return s;
}

/** 遙控骰子：1～6 點裡落點分數最高的點數 */
export function bestDice(i: PlayerIndex): { n: number; sc: number } {
  let t = where[i],
    best = 4,
    bs = -1e9;
  for (let n = 1; n <= 6; n++) {
    t = next(t, 'ring');
    const sc = tileScore(i, t);
    if (sc > bs) {
      bs = sc;
      best = n;
    }
  }
  return { n: best, sc: bs };
}

/** 下一則收盤新聞對大盤的平均影響（內線消息用） */
export function newsBias(): number {
  const e = G.nextNews.e as Partial<Record<string, number>>,
    inds = Object.keys(IND);
  return (e.all || 0) + inds.reduce((s, k) => s + (e[k] || 0), 0) / inds.length;
}

/** 依明天新聞布局：賣掉會跌的、買進會漲的（含單一公司新聞）。積極難度每回合常用（老手直覺），其他難度在用了內線消息卡後使用 */
export function aiPeek(i: PlayerIndex): void {
  const p = PL[i],
    n = G.nextNews,
    eff = (id: number): number => (n.e.all || 0) + ((n.e as Record<string, number>)[COMP[id][1]] || 0) + (n.c?.[id] || 0);
  Object.keys(p.hold)
    .map(Number)
    .filter(id => eff(id) <= -0.03 && chairOf[id] !== i)
    .forEach(id => sellShares(i, id, p.hold[id]));
  // 會漲的前兩家，各買 10 股（現金要留 $1,000）
  COMP.map((_, id) => id)
    .filter(id => eff(id) >= 0.03 && floatOf(id) >= 10)
    .sort((a, b) => eff(b) - eff(a))
    .slice(0, 2)
    .forEach(id => {
      const cost = COMP[id][2] * 10 * (1 + feeOf(p));
      if (p.cash > cost + 1000) {
        p.cash -= cost;
        give(i, id, 10, COMP[id][2]);
      }
    });
}

/** 電腦使用金融卡：每回合最多 aip(i).fin 張，依局勢判斷 */
export async function aiFinCards(i: PlayerIndex): Promise<void> {
  const p = PL[i];
  let used = 0,
    knows = false;
  if (p.nocard) return;
  for (let guard = 0; guard < 6 && used < aip(i).fin; guard++) {
    const want = (k: CardKey): boolean => {
      if (cardOk(i, k)) return false;
      if (k === 'dice') return bestDice(i).sc >= 30;
      if (k === 'insider') return p.cards.includes('call') || p.cards.includes('put') || Math.random() < 0.5;
      if (k === 'call') return p.cash > 700 && (knows ? newsBias() > 0 : G.marketMood === 'bull' || Math.random() < 0.4);
      if (k === 'put') return p.cash > 700 && (knows ? newsBias() < 0 : G.marketMood === 'bear' || Math.random() < 0.3);
      if (k === 'crypto') return p.cash > 2200 && Math.random() < 0.6;
      if (k === 'bond') return p.cash > 1800;
      if (k === 'guard') return stockVal(i) > 1500;
      if (k === 'dividend') return stockVal(i) > 1200;
      if (k === 'margin') return p.cash > 1200;
      if (k === 'short') return Math.random() < 0.5;
      return true;
    };
    const n = p.cards.findIndex(k => !CARD[k].atk && !CARD[k].passive && want(k));
    if (n < 0) break;
    const k = p.cards[n];
    if (k === 'dice') {
      const b = bestDice(i);
      p.cards.splice(n, 1);
      p.fixed = b.n;
      say(i, '遙控骰子！');
      toast(`${p.name} 使用金融卡<small>遙控骰子：指定擲出 ${b.n} 點</small>`);
      hud();
    } else {
      await G.useCard(i, n);
      toast(`${p.name} 使用金融卡<small>${CARD[k].name}</small>`);
      if (k === 'insider') {
        knows = true;
        aiPeek(i); // 知道明天的新聞：依產業與單一公司的利多利空買賣
      }
    }
    used++;
    await wait(600);
  }
}
