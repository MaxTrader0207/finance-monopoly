// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import * as THREE from 'three';
import { G } from '../core/game';
import { PL } from '../core/state';
import { logEv } from '../ui/event-log';
import { SIM, fmt, toast, tween } from '../core/util';
import { sellShares, updateChair } from '../market/economy';
import { ask } from '../ui/dialog';

export const alive = i => !PL[i].out;

export const aliveIdx = () => PL.map((_, k) => k).filter(alive);

// 現金不足：定存 → 賣股（先賣市值大的） → 仍不足就破產
export async function settleDebt(i, why) {
  const p = PL[i]; if (p.out || p.cash >= 0) return false;
  if (p.dep > 0) { const d = Math.min(p.dep, -p.cash); p.dep -= d; p.cash += d; if (d) logEv(`${p.name} 現金不足，動用定存 $${fmt(d)}`); }
  const sold = [];
  while (p.cash < 0 && Object.keys(p.hold).length) { const id = +Object.keys(p.hold).sort((a, b) => p.hold[b] * G.COMP[b][2] - p.hold[a] * G.COMP[a][2])[0], q = p.hold[id]; sold.push(G.COMP[id][0]); sellShares(i, id, q); p.cash -= Math.round(G.COMP[id][2] * q * 0.15); }
  if (p.cash < 0) G.prodLiquidate(i);
  if (sold.length) { toast(`${p.name} 現金不足<small>被迫以 85 折急售：${sold.join('、')}</small>`, 2200); }
  if (p.cash >= 0) { G.hud(); return false; }
  await bankrupt(i, why); return true;
}

export async function bankrupt(i, why) {
  if (SIM) (window.__ST.busts ||= []).push({ cid: PL[i].cid, why, day: G.day });
  const p = PL[i], ch = G.chars[i]; p.out = true; p.cash = 0; p.dep = 0; p.loan = 0; p.cards = []; p.opts = []; p.shorts = []; p.bonds = []; p.crypto = 0; p.bet = null;
  Object.keys(p.hold).forEach(id => { delete p.hold[id]; delete p.cost[id]; updateChair(+id, true); }); p.fut = 0; p.futM = 0; p.bondU = 0; p.coin = 0;
  G.sfx('ng'); G.pop('破產!', '#e5484d', ch.position.clone().add(new THREE.Vector3(0, 2.2, 0))); logEv(`💥 ${p.name} 破產出局${why ? '（' + why + '）' : ''}`, '#e5484d');
  await tween(700, k => { ch.rotation.y += 0.25; ch.scale.setScalar(1.35 * (1 - k)); }); ch.visible = false;
  if (i === 0) return;   // 人類破產由呼叫端結束遊戲
  await ask(`${p.name} 破產出局！`, `<p class="qq">💥 ${p.name} 付不出${why || '欠款'}，賣光股票也不夠，宣告破產。</p><p>他的持股全部回到市場，董事長席次重新計算。</p>`, [{ label: '繼續', value: 1, cls: 'pri' }], { hd: 'c', timeout: G.auto ? 2500 : 0 });
  G.hud();
}
