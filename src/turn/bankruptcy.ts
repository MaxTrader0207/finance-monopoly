// 破產：現金不足時依序動用定存 → 以 85 折急售股票 → 變現期貨／公債／泡泡幣，仍不足就破產出局
import { chars, hud } from '../characters/model';
import { COMP } from '../market/companies';
import * as THREE from 'three';
import { G } from '../core/game';
import { PL } from '../core/state';
import { logEv } from '../ui/event-log';
import { SIM, fmt, toast, tween } from '../core/util';
import { sellShares, updateChair } from '../market/economy';
import { ask } from '../ui/dialog';
import type { PlayerIndex } from '../core/types';

/** 還沒破產 */
export const alive = (i: PlayerIndex): boolean => !PL[i].out;

/** 還沒破產的玩家 */
export const aliveIdx = (): PlayerIndex[] => PL.map((_, k) => k).filter(alive);

/** 處理欠款（先賣市值大的股票）；破產回傳 true */
export async function settleDebt(i: PlayerIndex, why?: string): Promise<boolean> {
  const p = PL[i];
  if (p.out || p.cash >= 0) return false;
  if (p.dep > 0) {
    const d = Math.min(p.dep, -p.cash);
    p.dep -= d;
    p.cash += d;
    if (d) logEv(`${p.name} 現金不足，動用定存 $${fmt(d)}`);
  }
  const sold: string[] = [];
  while (p.cash < 0 && Object.keys(p.hold).length) {
    const id = +Object.keys(p.hold).sort((a, b) => p.hold[b] * COMP[+b][2] - p.hold[a] * COMP[+a][2])[0],
      q = p.hold[id];
    sold.push(COMP[id][0]);
    sellShares(i, id, q);
    p.cash -= Math.round(COMP[id][2] * q * 0.15);
  }
  if (p.cash < 0) G.prodLiquidate(i);
  if (sold.length) {
    toast(`${p.name} 現金不足<small>被迫以 85 折急售：${sold.join('、')}</small>`, 2200);
  }
  if (p.cash >= 0) {
    hud();
    return false;
  }
  await bankrupt(i, why);
  return true;
}

/** 破產出局：清空資產、交出董事長、角色倒下 */
export async function bankrupt(i: PlayerIndex, why?: string): Promise<void> {
  if (SIM) (window.__ST!.busts ||= []).push({ cid: PL[i].cid, why, day: G.day });
  const p = PL[i],
    ch = chars[i];
  p.out = true;
  p.cash = 0;
  p.dep = 0;
  p.loan = 0;
  p.cards = [];
  p.opts = [];
  p.shorts = [];
  p.bonds = [];
  p.crypto = 0;
  p.bet = null;
  Object.keys(p.hold).forEach(id => {
    delete p.hold[id];
    delete p.cost[id];
    updateChair(+id, true);
  });
  p.fut = 0;
  p.futM = 0;
  p.bondU = 0;
  p.coin = 0;
  G.sfx('ng');
  G.pop('破產!', '#e5484d', ch.position.clone().add(new THREE.Vector3(0, 2.2, 0)));
  logEv(`💥 ${p.name} 破產出局${why ? '（' + why + '）' : ''}`, '#e5484d');
  await tween(700, k => {
    ch.rotation.y += 0.25;
    ch.scale.setScalar(1.35 * (1 - k));
  });
  ch.visible = false;
  if (i === 0) return; // 人類破產由呼叫端結束遊戲
  await ask(
    `${p.name} 破產出局！`,
    `<p class="qq">💥 ${p.name} 付不出${why || '欠款'}，賣光股票也不夠，宣告破產。</p><p>他的持股全部回到市場，董事長席次重新計算。</p>`,
    [{ label: '繼續', value: 1, cls: 'pri' }],
    { hd: 'c', timeout: G.auto ? 2500 : 0 },
  );
  hud();
}
