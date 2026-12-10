// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import * as THREE from 'three';
import { G } from '../core/game';
import { fmt, toast } from '../core/util';

export const CHAIR_MIN = 15, FREE_MIN = 5, FEE = 0.001425, TAX = 0.003;

export const feeOf = p => p.nofee || (G.ROSTER[p.cid] && G.ROSTER[p.cid].ab === 'trade') ? 0 : FEE;

export const floatOf = id => 100 - G.PL.reduce((s, p) => s + (p.hold[id] || 0), 0);

export const stockVal = i => Object.entries(G.PL[i].hold).reduce((s, [id, q]) => s + q * G.COMP[id][2], 0);

export const worth = i => G.PL[i].cash + G.PL[i].dep + stockVal(i) - G.PL[i].loan + G.prodVal(i);

// 融資：借款會一直保留，每天收盤付 1.5% 利息；維持率（股票市值 ÷ 借款）低於 130% 就斷頭
export const LOAN_RATE = 0.015, MAINT = 1.3, LOAN_CAP = 0.9;

export const mRatio = i => G.PL[i].loan > 0 ? stockVal(i) / G.PL[i].loan : 9;

export const loanRoom = i => Math.max(0, stockVal(i) * LOAN_CAP - G.PL[i].loan);

export async function marginCall(i) {
  const p = G.PL[i], sv = stockVal(i), ratio = mRatio(i);
  Object.keys(p.hold).forEach(id => { const q = p.hold[id]; sellShares(i, +id, q); p.cash -= Math.round(G.COMP[id][2] * q * 0.15); });
  p.cash -= p.loan; const debt = p.loan; p.loan = 0; G.sfx('ng');
  G.pop('斷頭!', '#e5484d', G.chars[i].position.clone().add(new THREE.Vector3(0, 2.2, 0)));
  toast(`💥 ${p.name} 融資斷頭<small>維持率只剩 ${Math.round(ratio * 100)}%，股票 $${fmt(sv)} 全部被以 85 折強制賣出，償還借款 $${fmt(debt)}</small>`, 2600);
  if (i === 0 && !G.auto) await G.ask('融資斷頭！', `<p class="qq">💥 你的維持率只剩 ${Math.round(ratio * 100)}%，低於 ${MAINT * 100}%。</p><p>券商把你的股票全部以 85 折強制賣出，償還融資借款 $${fmt(debt)}。</p><div class="exp">融資是向券商借錢買股票。股價下跌時，股票市值 ÷ 借款的「維持率」會降低，太低就會被追繳，補不出錢就會被「斷頭」強制賣出。</div>`, [{ label: '知道了', value: 1, cls: 'pri' }], { hd: 'q' });
  G.hud();
}

export const indexNow = () => Math.round(G.COMP.reduce((s, c, k) => s + c[2] / G.INIT[k], 0) / G.COMP.length * G.INDEX_BASE);

export const chairOf = [];

export function updateChair(id, quiet) {
  let best = null, bq = 0, tie = false;
  G.PL.forEach((p, i) => { const q = p.hold[id] || 0; if (q > bq) { bq = q; best = i; tie = false; } else if (q === bq && q > 0) tie = true; });
  const old = chairOf[id];
  let now = bq < CHAIR_MIN ? null : tie && old != null && (G.PL[old].hold[id] || 0) === bq ? old : tie ? (old ?? best) : best;
  chairOf[id] = now;
  const fo = G.flagOf[id]; fo.pole.visible = fo.f.visible = now != null; if (now != null) fo.f.material.color.set(G.PL[now].col);
  if (!quiet && now !== old && now != null) { G.say(now, G.PL[now].name + ' 成為 ' + G.COMP[id][0] + ' 董事長！'); }
}

export function give(i, id, q, unit) { const p = G.PL[i]; p.hold[id] = (p.hold[id] || 0) + q; p.cost[id] = (p.cost[id] || 0) + unit * q; updateChair(id); }

export function sellShares(i, id, q) { const p = G.PL[i], have = p.hold[id] || 0; q = Math.min(q, have); if (q < 1) return 0;
  const got = G.COMP[id][2] * q * (1 - feeOf(p) - TAX); p.cost[id] = (p.cost[id] || 0) * (have - q) / have; p.hold[id] = have - q; if (!p.hold[id]) { delete p.hold[id]; delete p.cost[id]; }
  p.cash += got; updateChair(id); return got; }
