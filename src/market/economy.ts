// 股市經濟：交易成本、流通股數、持股市值與淨值、融資與斷頭、大盤指數、董事長、買賣股票
import { flagOf } from '../scene/buildings';
import { INDEX_BASE } from '../scene/landmarks';
import { chars, hud } from '../characters/model';
import { BT, BTYPE, BTYPE0, COMP, INIT } from './companies';
import { ask, say } from '../ui/dialog';
import { PL, ROSTER } from '../core/state';
import * as THREE from 'three';
import { G } from '../core/game';
import type { CompanyId, Player, PlayerIndex } from '../core/types';
import { fmt, toast } from '../core/util';

/** CHAIR_MIN：當董事長最少持股；FREE_MIN：持股達此數踩到別人的公司免服務費；FEE：手續費率；TAX：證交稅率 */
export const CHAIR_MIN = 15,
  FREE_MIN = 5,
  FEE = 0.001425,
  TAX = 0.003;

/** 手續費率（免手續費卡或阿凱的能力為 0） */
export const feeOf = (p: Player): number => (p.nofee || (ROSTER[p.cid] && ROSTER[p.cid].ab === 'trade') ? 0 : FEE);

/** 證交稅率（阿凱的能力免稅） */
export const taxOf = (p: Player): number => (ROSTER[p.cid] && ROSTER[p.cid].ab === 'trade' ? 0 : TAX);

/** 市場上還能買的股數（每家公司共 100 股） */
export const floatOf = (id: CompanyId): number => 100 - PL.reduce((s, p) => s + (p.hold[id] || 0), 0);

/** 持股市值 */
export const stockVal = (i: PlayerIndex): number => Object.entries(PL[i].hold).reduce((s, [id, q]) => s + q * COMP[+id][2], 0);

/** BUILD_KEEP：建築算進淨值的比例（1＝蓋多少錢就算多少，隨股價浮動） */
export const BUILD_KEEP = 1;

/** 建築價值：目前擔任董事長的公司上，遊戲中加蓋的部分（照現在股價算的造價；地圖原本就有的建築不算）。換董事長時建築價值跟著換人 */
export const buildVal = (i: PlayerIndex): number =>
  Math.round(
    COMP.reduce((s, c, id) => (chairOf[id] === i ? s + c[2] * Math.max(0, BT[BTYPE[id]].mul - BT[BTYPE0[id]].mul) * BUILD_KEEP : s), 0),
  );

/** 淨值＝現金＋定存＋股票－融資借款＋期貨／公債／泡泡幣＋建築 */
export const worth = (i: PlayerIndex): number => PL[i].cash + PL[i].dep + stockVal(i) - PL[i].loan + G.prodVal(i) + buildVal(i);

// 融資：借款會一直保留，每天收盤付 1.5% 利息；維持率（股票市值 ÷ 借款）低於 130% 就斷頭
export const LOAN_RATE = 0.015,
  MAINT = 1.3,
  LOAN_CAP = 0.9;

/** 融資維持率（股票市值 ÷ 借款；沒借款視為 9） */
export const mRatio = (i: PlayerIndex): number => (PL[i].loan > 0 ? stockVal(i) / PL[i].loan : 9);

/** 還能再借的融資額度 */
export const loanRoom = (i: PlayerIndex): number => Math.max(0, stockVal(i) * LOAN_CAP - PL[i].loan);

/** 融資斷頭：所有股票以 85 折強制賣出並還清借款 */
export async function marginCall(i: PlayerIndex): Promise<void> {
  const p = PL[i],
    sv = stockVal(i),
    ratio = mRatio(i);
  Object.keys(p.hold).forEach(id => {
    const q = p.hold[id];
    sellShares(i, +id, q);
    p.cash -= Math.round(COMP[+id][2] * q * 0.15);
  });
  p.cash -= p.loan;
  const debt = p.loan;
  p.loan = 0;
  G.sfx('ng');
  G.pop('斷頭!', '#e5484d', chars[i].position.clone().add(new THREE.Vector3(0, 2.2, 0)));
  toast(
    `💥 ${p.name} 融資斷頭<small>維持率只剩 ${Math.round(ratio * 100)}%，股票 $${fmt(sv)} 全部被以 85 折強制賣出，償還借款 $${fmt(debt)}</small>`,
    2600,
  );
  if (i === 0 && !G.auto)
    await ask(
      '融資斷頭！',
      `<p class="qq">💥 你的維持率只剩 ${Math.round(ratio * 100)}%，低於 ${MAINT * 100}%。</p><p>券商把你的股票全部以 85 折強制賣出，償還融資借款 $${fmt(debt)}。</p><div class="exp">融資是向券商借錢買股票。股價下跌時，股票市值 ÷ 借款的「維持率」會降低，太低就會被追繳，補不出錢就會被「斷頭」強制賣出。</div>`,
      [{ label: '知道了', value: 1, cls: 'pri' }],
      { hd: 'q' },
    );
  hud();
}

/** 目前的大盤指數（各股相對開局的平均漲跌 × 基準點） */
export const indexNow = (): number => Math.round((COMP.reduce((s, c, k) => s + c[2] / INIT[k], 0) / COMP.length) * INDEX_BASE);

/** 每家公司的董事長（玩家編號；沒有則為 null／undefined） */
export const chairOf: (PlayerIndex | null | undefined)[] = [];

/** 重新判定董事長：持股最多且達 CHAIR_MIN；同票時原董事長續任；quiet＝不顯示上任台詞 */
export function updateChair(id: CompanyId, quiet?: boolean): void {
  let best: PlayerIndex | null = null,
    bq = 0,
    tie = false;
  PL.forEach((p, i) => {
    const q = p.hold[id] || 0;
    if (q > bq) {
      bq = q;
      best = i;
      tie = false;
    } else if (q === bq && q > 0) tie = true;
  });
  const old = chairOf[id];
  let now: PlayerIndex | null | undefined =
    bq < CHAIR_MIN ? null : tie && old != null && (PL[old].hold[id] || 0) === bq ? old : tie ? (old ?? best) : best;
  chairOf[id] = now;
  const fo = flagOf[id];
  fo.pole.visible = fo.f.visible = now != null;
  if (now != null) fo.f.material.color.set(PL[now].col);
  if (!quiet && now !== old && now != null) {
    say(now, PL[now].name + ' 成為 ' + COMP[id][0] + ' 董事長！');
  }
}

/** 給玩家 q 股（unit＝每股成本，記入平均成本）並更新董事長 */
export function give(i: PlayerIndex, id: CompanyId, q: number, unit: number): void {
  const p = PL[i];
  p.hold[id] = (p.hold[id] || 0) + q;
  p.cost[id] = (p.cost[id] || 0) + unit * q;
  updateChair(id);
}

/** 賣出最多 q 股（扣手續費與證交稅），回傳拿到的現金 */
export function sellShares(i: PlayerIndex, id: CompanyId, q: number): number {
  const p = PL[i],
    have = p.hold[id] || 0;
  q = Math.min(q, have);
  if (q < 1) return 0;
  const got = COMP[id][2] * q * (1 - feeOf(p) - taxOf(p));
  p.cost[id] = ((p.cost[id] || 0) * (have - q)) / have;
  p.hold[id] = have - q;
  if (!p.hold[id]) {
    delete p.hold[id];
    delete p.cost[id];
  }
  p.cash += got;
  updateChair(id);
  return got;
}
