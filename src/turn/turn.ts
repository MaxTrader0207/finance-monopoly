// 回合流程：真人玩家準備、擲骰移動、落點與相遇、回合結束換人、收盤結算、遊戲結束
// closeDay／gameOver／endTurn 會被其他片段包裝（走勢圖、商品、模擬模式、勝利動畫），所以彼此呼叫一律經由 G
import { achUnlock } from '../ui/achievements';
import { tileMeshes } from '../scene/ground';
import { FORK, JOIN, RING, SHORT } from '../board/layout';
import { coins } from '../scene/fx';
import { chars, hud, spot, where } from '../characters/model';
import { drawBoard, indexHist } from '../scene/landmarks';
import { COMP } from '../market/companies';
import { npcs } from '../npc/lifecycle';
import { landOn } from './landing';
import { aip } from '../ai/difficulty';
import { fxSkip, quickRoll } from './roll-fx';
import { ask } from '../ui/dialog';
import { aliveIdx, settleDebt } from './bankruptcy';
import { abOf } from '../characters/abilities';
import { PL } from '../core/state';
import * as THREE from 'three';
import { G } from '../core/game';
import type { GameOverKind } from '../core/game';
import type { NpcOnBoard, PlayerIndex } from '../core/types';
import { LOAN_RATE, MAINT, indexNow, mRatio, marginCall, buildVal, stockVal, worth } from '../market/economy';
import { applyNews, effectText, pickNews } from '../market/news';
import { CARD, HAND_MAX } from '../cards/catalog';
import { SIM, fmt, toast, tween, wait } from '../core/util';
import { CFG, MODES, goalOf } from '../market/goal';
import { aiAttack, aiPre } from '../ai/strategy';
import { next } from '../board/path';
import { drawCard } from '../cards/rules';

/** 環城巡禮：在岔路選外環、一路走到接回點（JOIN）可領的獎金＝基本獎金＋沿途每家「你有持股」的公司 */
export const TOUR_BASE = 300,
  TOUR_PER = 30;

/** 外環上會被木橋跳過的公司（FORK 與 JOIN 之間） */
export const TOUR_COMPS: number[] = RING.slice(FORK + 1, JOIN)
  .filter(t => /^c\d/.test(t))
  .map(t => +t.slice(1));

/** 玩家 i 現在走完外環能領多少、沿途有幾家持股 */
export function tourPay(i: PlayerIndex): { held: number; pay: number } {
  const held = TOUR_COMPS.filter(id => (PL[i].hold[id] || 0) > 0).length;
  return { held, pay: TOUR_BASE + held * TOUR_PER };
}

/** 收盤：套用新聞、結算選擇權／漲跌預測／定存／護盤／角色能力／融資利息／加密幣／放空／公債，檢查斷頭與欠款，抽下一則新聞 */

/** 阿發每天收盤的打工收入 */
export const SALARY_DAY = 40;

/** 嗶嗶經過起點的外星補給：一定拿 ALIEN_BONUS 現金＋一張金融卡；手牌已滿時改多拿 ALIEN_CASH */
export const ALIEN_BONUS = 200,
  ALIEN_CASH = 250;
export async function closeDay(): Promise<void> {
  const before = PL.map((_, i) => stockVal(i)),
    idx0 = indexNow(),
    n = G.nextNews;
  COMP.forEach(c => (c[3] = c[2]));
  applyNews(n);
  const idx1 = indexNow();
  indexHist.push(idx1);
  drawBoard();
  const up = idx1 > idx0,
    notes: string[] = [];
  PL.forEach((p, i) => {
    p.opts.forEach(k => {
      const win = (k === 'call' && up) || (k === 'put' && idx1 < idx0);
      if (win) p.cash += 900;
      if (i === 0) notes.push(`${CARD[k].name}：${win ? '獲利 +$900' : '權利金歸零'}`);
    });
    p.opts = [];
    if (p.bet) {
      const win = (p.bet.dir === 'up' && idx1 > idx0) || (p.bet.dir === 'down' && idx1 < idx0),
        pay = Math.round(p.bet.amt * 1.8);
      if (win) p.cash += pay;
      if (i === 0) notes.push(`漲跌預測押${p.bet.dir === 'up' ? '漲' : '跌'} $${p.bet.amt}：${win ? '猜對 +$' + pay : '猜錯，本金歸零'}`);
      p.bet = null;
    }
    if (p.dep > 0) {
      const it = Math.round(p.dep * 0.01);
      p.dep += it;
      if (i === 0) notes.push(`定存利息 +$${it}（定存 $${fmt(p.dep)}）`);
    }
    if (p.guard) {
      const d = before[i] - stockVal(i);
      if (d > 0) {
        p.cash += d;
        if (i === 0) notes.push(`護盤卡補回 $${fmt(d)}`);
      }
      p.guard = false;
    }
    if (abOf(i) === 'salary') {
      p.cash += SALARY_DAY;
      if (i === 0) notes.push(`新手運：打工收入 $${SALARY_DAY}`);
    }
    if (abOf(i) === 'divi') {
      const dv = Math.round(stockVal(i) * 0.006);
      if (dv > 0) {
        p.cash += dv;
        if (i === 0) notes.push(`存股達人：領到股利 $${fmt(dv)}`);
      }
    }
    if (p.loan > 0) {
      const it = Math.round(p.loan * LOAN_RATE);
      p.cash -= it;
      if (i === 0) notes.push(`融資利息 $${fmt(it)}（借款 $${fmt(p.loan)}，維持率 ${Math.round(mRatio(i) * 100)}%）`);
    }
    if (p.crypto) {
      const r = Math.random(),
        m = r < 0.45 ? 0 : r < 0.8 ? 2 : 4,
        got = p.crypto * m;
      p.cash += got;
      if (i === 0) notes.push(`加密幣 $${p.crypto}：${m ? '翻 ' + m + ' 倍，拿回 $' + got : '歸零了…'}`);
      p.crypto = 0;
    }
    p.shorts.forEach(o => {
      const pnl = Math.round((o.p0 - COMP[o.id][2]) * o.q);
      p.cash += pnl;
      if (i === 0)
        notes.push(
          `放空 ${COMP[o.id][0]} ${o.q} 股（$${o.p0.toFixed(1)} → $${COMP[o.id][2].toFixed(1)}）：${pnl >= 0 ? '賺 $' + fmt(pnl) : '賠 $' + fmt(-pnl)}`,
        );
    });
    p.shorts = [];
    p.bonds = p.bonds.filter(b => {
      if (G.day >= b.due) {
        p.cash += 600;
        if (i === 0) notes.push('公債到期，拿回本息 $600');
        return false;
      }
      return true;
    });
    p.nofee = false;
  });
  for (let i = 0; i < 4; i++) if (!PL[i].out && PL[i].loan > 0 && mRatio(i) < MAINT) await marginCall(i);
  for (let i = 0; i < 4; i++) if (!PL[i].out && PL[i].cash < 0) await settleDebt(i, '收盤結算（融資、放空等部位）');
  G.nextNews = pickNews();
  G.day++;
  G.sfx('bell');
  G.marketMood = up ? 'bull' : 'bear';
  hud(0);
  await ask(
    `第 ${G.day - 1} 日收盤`,
    `<p class="qq">「${n.t}」</p><p>${effectText(n.e, n.c)}</p><p>大盤指數 <b>${idx0.toLocaleString()}</b> → <b class="${up ? 'up' : 'dn'}">${idx1.toLocaleString()}（${up ? '+' : ''}${((idx1 / idx0 - 1) * 100).toFixed(2)}%）</b></p>${notes.length ? '<div class="exp">' + notes.join('<br>') + '</div>' : ''}`,
    [{ label: '開始下一個交易日', value: 1, cls: 'pri' }],
    { timeout: G.auto ? 2500 : 0 },
  );
}

/** 遊戲結束：顯示排名與結束原因，按「再玩一局」重新載入 */
export async function gameOver(w?: PlayerIndex | null, kind?: GameOverKind): Promise<void> {
  const m = MODES[CFG.mode],
    g = goalOf();
  G.busy = true;
  G.auto = false;
  let rk = PL.map((p, i) => ({ i, v: p.out ? -1 : worth(i) })).sort((a, b) => b.v - a.v);
  if (kind === 'last') w = aliveIdx()[0];
  if (w != null) rk = [rk.find(r => r.i === w)!, ...rk.filter(r => r.i !== w)];
  const why =
    kind === 'bust'
      ? `💥 你破產出局了…現金和股票都付不出欠款。目前領先的是 ${PL[rk[0].i].name}。`
      : kind === 'last'
        ? `🏆 其他玩家都破產了，${PL[w!].name} 是最後的贏家！`
        : w != null
          ? `${m.icon} ${PL[w].name} 最先達成「${m.name}」目標 ${m.unit!(g!)}，第 ${Math.min(G.day, G.MAXDAY)} 天提前獲勝！`
          : `${MODES[CFG.mode].icon} 第 ${G.MAXDAY} 日收盤，比總淨值：${PL[rk[0].i].name} 最高。`;
  G.sfx('bell');
  await ask(
    kind === 'bust' ? '你破產了' : rk[0].i === 0 ? '恭喜你獲勝！' : `${PL[rk[0].i].name} 獲勝`,
    `<p class="qq">${why}</p>` +
      rk
        .map(
          (r, k) =>
            `<p>${k + 1}. <img src="${PL[r.i].img}" style="width:28px;vertical-align:-8px"> ${PL[r.i].name}${PL[r.i].out ? ' <b style="color:#e5484d">破產</b>' : ''}　淨值 <b>$${fmt(Math.max(0, r.v))}</b>${!PL[r.i].out && buildVal(r.i) ? `<small style="color:#8a6d3b">（含建築 $${fmt(buildVal(r.i))}）</small>` : ''}</p>`,
        )
        .join(''),
    [{ label: '再玩一局', value: 1, cls: 'pri' }],
  );
  G.LS.del('fm_auto');
  G.LS.del('fm_timed');
  location.reload();
}

/** 輪到真人玩家：可以下單、用卡，等待按擲骰（自動模式會直接擲） */
export function readyHuman(): void {
  G.SPD = G.baseSpd();
  G.waiting = true;
  G.busy = false;
  PL[0].orders = abOf(0) === 'trade' ? 4 : 3;
  PL[0].gachaUsed = false;
  hud(0);
  G.LS.set('fm_auto', G.gameSnap());
  G.trySave(true);
  (G.$('go') as HTMLButtonElement).disabled = false;
  if (PL[0].frozen) toast('帳戶凍結中<small>這回合不能交易、不能用卡，直接擲骰</small>', 2000);
  if (G.auto) setTimeout(() => turn(), 500);
}

/** 目前玩家的一回合：擲骰前行動 → 監獄／醫院 → 擲骰（遙控、雙倍、塞車、香蕉皮）→ 逐格移動 → NPC 與狹路相逢 → 落點 → 回合結束 */
export async function turn(): Promise<void> {
  if (G.busy) return;
  G.busy = true;
  G.waiting = false;
  (G.$('go') as HTMLButtonElement).disabled = true;
  const i = G.cur,
    p = PL[i],
    ch = chars[i];
  G.follow = ch;
  hud(i);
  await wait(400);
  if (i !== 0 || G.auto) await aiPre(i);
  const head0 = () => ch.position.clone().add(new THREE.Vector3(0, 2.0, 0));
  if (p.jail) {
    // 監獄：付保釋金或關一回合
    const bail =
      p.cash >= 500 &&
      (i === 0 && !G.auto
        ? await ask('在監獄裡', '<p>你被關在監獄裡。</p><p>要付 <b>$500 保釋金</b>馬上出獄擲骰，還是乖乖待一回合？</p>', [
            { label: '付 $500 保釋', value: 1, cls: 'pri' },
            { label: '待一回合', value: 0 },
          ])
        : p.cash > 2500);
    p.jail = 0;
    if (bail) {
      p.cash -= 500;
      G.pop('-$500 保釋', '#e5484d', head0());
      toast(`${p.name} 付保釋金出獄`);
      hud(i);
      await wait(700);
    } else {
      G.pop('關禁閉…', '#7c8796', head0());
      toast(`${p.name} 在監獄待一回合<small>下回合就能出來</small>`);
      if (p.frozen) p.frozen--;
      if (p.nocard) p.nocard--;
      await wait(1100);
      return G.endTurn(i);
    }
  }
  if (p.hosp) {
    p.hosp = 0;
    G.pop('住院休養…', '#7c8796', head0());
    toast(`${p.name} 在醫院休養一回合`);
    if (p.frozen) p.frozen--;
    if (p.nocard) p.nocard--;
    await wait(1100);
    return G.endTurn(i);
  }
  if (!fxSkip(i)) await G.preRollTalk(i);
  const roll = async (fx?: number): Promise<number> => (fxSkip(i) ? quickRoll : G.rollAnim)(i, fx || 1 + Math.floor(Math.random() * 6));
  let n: number;
  if (p.fixed) {
    const fx = p.fixed;
    p.fixed = 0;
    n = await roll(fx);
  } else n = await roll();
  if (p.double) {
    p.double = false;
    const n2 = await roll();
    n += n2;
    G.pop('雙倍骰 ' + n + ' 點', '#f97316', head0());
    await wait(500);
  }
  if (p.one) {
    p.one = false;
    n = 1;
    G.pop('大塞車 只走 1 步', '#e5484d', head0());
    await wait(700);
  }
  if (p.slow) {
    p.slow = 0;
    n = Math.max(1, Math.ceil(n / 2));
    G.pop('香蕉皮 只走 ' + n + ' 步', '#e5484d', head0());
    await wait(700);
  }
  let route = 'ring';
  const met: NpcOnBoard[] = [],
    metP = new Set<PlayerIndex>();
  for (let s = 0; s < n; s++) {
    if (where[i] === FORK)
      route =
        i === 0 && !G.auto
          ? await ask(
              '岔路',
              `<p>要走哪一條路？</p><p><b>外環</b>（${JOIN - FORK} 格）：公司格多、認購機會多，也會經過稅務局、銀管會和醫院。走完到下排接回點可領 <b>環城巡禮獎金 $${tourPay(i).pay}</b>（基本 $${TOUR_BASE}＋沿途 ${tourPay(i).held} 家持股公司各 $${TOUR_PER}）。<br><b>中間木橋</b>（${SHORT.length + 1} 格）：路比較短，知識挑戰、金融卡和特殊卡比較多。</p>`,
              [
                { label: '走外環', value: 'ring', cls: 'pri' },
                { label: '走木橋', value: 'short' },
              ],
            )
          : // 電腦：沿途持股越多越想走外環領巡禮獎金（基本 55%，每家持股 +4%，最多 85%）
            Math.random() < Math.max(0.15, 0.45 - tourPay(i).held * 0.04)
            ? 'short'
            : 'ring';
    if (SIM && i === 0 && where[i] === FORK && window.__routePref) route = window.__routePref as typeof route; // 關卡模擬：照目標選路
    if (where[i] === FORK) p.tour = route === 'ring';
    if (SIM && where[i] === FORK) {
      const fk: Record<string, number> = (window.__ST!.fork ||= {});
      fk[route] = (fk[route] || 0) + 1;
    }
    const from = where[i],
      nt = next(from, route),
      a = ch.position.clone(),
      b = spot(i, nt);
    ch.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    await tween(280, k => {
      ch.position.lerpVectors(a, b, k);
      ch.position.y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * 0.55;
      const sq = 1 - Math.sin(k * Math.PI) * 0.1;
      ch.scale.set(1.35, 1.35 * sq, 1.35);
    });
    G.sfx('hop');
    const tg = tileMeshes[nt];
    tween(200, k => (tg.position.y = 0.4 - Math.sin(k * Math.PI) * 0.08));
    where[i] = nt;
    npcs.forEach(nn => {
      if (nn.t === nt && !met.includes(nn)) met.push(nn);
    });
    PL.forEach((_, j) => {
      if (j !== i && !PL[j].out && where[j] === nt) metP.add(j);
    });
    if (nt === JOIN && from === JOIN - 1 && p.tour) {
      p.tour = false;
      p.tours = (p.tours || 0) + 1;
      if (i === 0) achUnlock('tour');
      const { held, pay } = tourPay(i);
      p.cash += pay;
      coins(ch.position.clone().add(new THREE.Vector3(0, 0.8, 0)), true);
      G.pop('+$' + pay, '#22b573', ch.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
      toast(`🏙 ${p.name} 完成環城巡禮<small>獎金 $${TOUR_BASE}${held ? `＋沿途 ${held} 家持股公司 $${held * TOUR_PER}` : ''}</small>`, 1800);
      if (SIM) window.__ST!.tour = (window.__ST!.tour || 0) + 1;
    }
    if (nt === 0) {
      if (p.nosalary) {
        p.nosalary = false;
        G.pop('停發薪水…', '#e5484d', ch.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
      } else {
        const sal = abOf(i) === 'salary' ? 600 : 500;
        p.cash += sal;
        if (abOf(i) === 'alien') {
          p.cash += ALIEN_BONUS;
          if (p.cards.length < HAND_MAX) {
            const kk = drawCard(i);
            toast(`${p.name} 收到外星補給<small>$${ALIEN_BONUS} 和一張「${CARD[kk].name}」</small>`, 1600);
          } else {
            p.cash += ALIEN_CASH;
            toast(`${p.name} 收到外星補給<small>手牌滿了，改領 $${ALIEN_BONUS + ALIEN_CASH}</small>`, 1600);
          }
        }
        G.pop('+$' + sal, '#22b573', ch.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
      }
    }
  }
  ch.rotation.y = 0.3;
  if (p.frozen) p.frozen--;
  if (p.nocard) p.nocard--;
  for (const nn of met) if (!nn.gone) await G.npcMeet(i, nn);
  // 狹路相逢：電腦走過別人身邊會出特殊卡；被人走過的電腦也會反擊
  for (const j of metP) {
    if ((i !== 0 || G.auto) && Math.random() < aip(i).enc && (await aiAttack(i, j, '⚔ 狹路相逢！'))) continue;
    if (j !== 0 && Math.random() < aip(j).rea && !PL[j].jail && !PL[j].hosp) await aiAttack(j, i, `⚔ ${PL[j].name} 反擊！`);
  }
  await landOn(i, ch.position.clone().add(new THREE.Vector3(0, 2.0, 0)));
  if (PL[0].out) return G.gameOver(null, 'bust');
  await wait(i === 0 ? 500 : 900);
  return G.endTurn(i);
}

/** 回合結束：存檔、檢查破產與勝負、換下一位；一輪回到真人玩家時先收盤 */
export async function endTurn(i: PlayerIndex): Promise<void> {
  G.trySave(true);
  if (PL[0].out) return G.gameOver(null, 'bust');
  if (aliveIdx().length === 1) return G.gameOver(0, 'last');
  do {
    G.cur = (G.cur + 1) % 4;
  } while (PL[G.cur].out && G.cur !== 0);
  {
    const w = G.checkWin();
    if (w != null) return G.gameOver(w);
  }
  if (G.cur === 0) {
    await G.closeDay();
    if (PL[0].out) return G.gameOver(null, 'bust');
    if (aliveIdx().length === 1) return G.gameOver(0, 'last');
    const w = G.checkWin();
    if (w != null) return G.gameOver(w);
    if (G.day > G.MAXDAY) return G.gameOver();
  }
  G.SPD = G.baseSpd() * (G.cur !== 0 && G.SET.aiFast ? 0.4 : 1);
  G.follow = chars[G.cur];
  hud(G.cur);
  if (G.cur === 0) readyHuman();
  else {
    G.busy = false;
    await wait(300);
    turn();
  }
}
