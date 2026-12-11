// 卡牌效果：使用金融卡、對對手使用特殊卡，以及相關的共用動作（選公司、調股價、瞬移、送監獄／醫院）
import { achUnlock } from '../ui/achievements';
import { HOSP, JAIL } from '../board/layout';
import { drawBoard } from '../scene/landmarks';
import { compTex } from '../scene/ground';
import { placeBuilding } from '../scene/buildings';
import { BT, BTYPE, COMP, IND } from '../market/companies';
import { chars, hud, spot, where } from '../characters/model';
import { ask, say } from '../ui/dialog';
import { PL } from '../core/state';
import { chairOf, floatOf, give, sellShares, stockVal } from '../market/economy';
import { effectText } from '../market/news';
import { fmt, toast, tween, wait } from '../core/util';
import { G } from '../core/game';
import * as THREE from 'three';
import type { AskButton, CardKey, CompanyId, PlayerIndex } from '../core/types';
import { CARD, HAND_MAX, hasShield } from './catalog';
import { cardOk, mostHeld, others } from './rules';

/** 玩家 i 使用手牌第 n 張；特殊卡需要目標 tgt（真人玩家沒給目標時會跳出選單） */
export async function useCard(i: PlayerIndex, n: number, tgt?: PlayerIndex | null): Promise<void> {
  const p = PL[i],
    k = p.cards[n],
    c = CARD[k],
    human = i === 0 && !G.auto,
    head = () => chars[i].position.clone().add(new THREE.Vector3(0, 2.0, 0));
  if (c.atk) {
    if (tgt == null) {
      if (!human) return;
      const opts: AskButton<number | null>[] = others(0).map(t => {
        const why = cardOk(0, k, t);
        return { label: `${PL[t].name}（$${fmt(PL[t].cash)}）`, value: why ? -1 - t : t };
      });
      tgt = await ask('「' + c.name + '」要用在誰身上？', `<p>${c.desc}</p>`, opts.concat([{ label: '取消', value: null }]));
      if (tgt == null) return;
      if (tgt < 0) {
        const t2 = -1 - tgt;
        await ask('無法使用', `<p>${cardOk(0, k, t2)}</p>`, [{ label: '知道了', value: 0 }]);
        return;
      }
    }
    const T: PlayerIndex = tgt;
    if (cardOk(i, k, T)) return;
    p.cards.splice(n, 1);
    G.sfx('card');
    window.__atkN = (window.__atkN || 0) + 1;
    say(i, c.name + '！');
    toast(`${p.name} 對 ${PL[T].name} 使用特殊卡<small>「${c.name}」</small>`, 1600);
    await wait(700);
    const q = PL[T],
      th = () => chars[T].position.clone().add(new THREE.Vector3(0, 2.0, 0)),
      S2 = hasShield(q.cards);
    if (S2 >= 0) {
      if (T === 0) achUnlock('shield');
      // 防火牆可以擋 2 次：第一次擋下後變成「剩 1 次」，第二次才用掉
      const last = q.cards[S2] === 'shield1';
      if (last) q.cards.splice(S2, 1);
      else q.cards[S2] = 'shield1';
      G.pop('防火牆擋下!', '#0f766e', th());
      toast(`${q.name} 的防火牆擋下了「${c.name}」<small>${last ? '防火牆卡已用掉' : '防火牆還能再擋 1 次'}</small>`, 1900);
      hud();
      await wait(900);
      return;
    }
    await attack(i, tgt, k, th);
    hud();
    return;
  }
  p.cards.splice(n, 1);
  if (k === 'dice') {
    p.fixed = human
      ? await ask(
          '遙控骰子',
          '<p>要擲出幾點？</p>',
          [1, 2, 3, 4, 5, 6].map(v => ({ label: v + ' 點', value: v })),
        )
      : 4 + Math.floor(Math.random() * 3);
  } else if (k === 'insider') {
    if (human)
      await ask(
        '內線消息',
        `<p>下次收盤的新聞會是：</p><p class="qq">「${G.nextNews.t}」</p><p>${effectText(G.nextNews.e, G.nextNews.c)}</p><p style="font-size:12.5px;color:#8a6b4a">現實中利用內線消息交易是違法的，遊戲裡才能這樣玩。</p>`,
        [{ label: '知道了', value: 1, cls: 'pri' }],
        { hd: 'c' },
      );
  } else if (k === 'call' || k === 'put') {
    p.cash -= 300;
    p.opts.push(k);
  } else if (k === 'guard') p.guard = true;
  else if (k === 'margin') p.margin = true;
  else if (k === 'double') p.double = true;
  else if (k === 'dividend') {
    const v = Math.round(stockVal(i) * 0.03);
    p.cash += v;
    G.pop('+$' + v, '#16a34a', head());
    if (human) toast(`除息日<small>領到現金股利 $${fmt(v)}</small>`);
  } else if (k === 'buyback') {
    const ids = Object.keys(p.hold).map(Number);
    const id = human
      ? await pickCompany('庫藏股：要拉抬哪一家？', ids)
      : ids.sort((a, b) => p.hold[b] * COMP[b][2] - p.hold[a] * COMP[a][2])[0];
    if (id == null) {
      p.cards.splice(n, 0, k);
      return;
    }
    bumpPrice(id, 0.08);
    G.pop(COMP[id][0] + ' ▲8%', '#e5484d', head());
    toast(`${COMP[id][0]} 宣布庫藏股<small>股價上漲 8%，現在 $${COMP[id][2].toFixed(1)}</small>`);
  } else if (k === 'etf') {
    const got: string[] = [];
    Object.keys(IND).forEach(ind => {
      const ids = COMP.map((_, id) => id).filter(id => COMP[id][1] === ind && floatOf(id) >= 2);
      if (ids.length) {
        const id = ids[Math.floor(Math.random() * ids.length)];
        give(i, id, 2, COMP[id][2]);
        got.push(COMP[id][0]);
      }
    });
    G.pop('+' + got.length * 2 + ' 股', '#6366f1', head());
    if (human) toast(`ETF 一籃子<small>獲得 ${got.join('、')} 各 2 股</small>`, 2200);
  } else if (k === 'bond') {
    p.cash -= 500;
    p.bonds.push({ due: G.day + 3 });
    G.pop('-$500', '#64748b', head());
  } else if (k === 'crypto') {
    p.cash -= 300;
    p.crypto += 300;
  } else if (k === 'nofee') p.nofee = true;
  else if (k === 'salary') {
    p.cash += 500;
    G.pop('+$500 加薪', '#22c55e', head());
  } else if (k === 'taxfree') p.taxfree = true;
  else if (k === 'ipo') {
    const ids = COMP.map((_, id) => id).filter(id => floatOf(id) >= 10),
      id = ids[Math.floor(Math.random() * ids.length)];
    if (id != null) {
      const u = COMP[id][2] * 0.7,
        q = Math.min(10, Math.floor(p.cash / u));
      if (q > 0) {
        p.cash -= u * q;
        give(i, id, q, u);
        G.pop('+' + q + ' 股', '#d946ef', head());
        toast(`${p.name} 抽中新股<small>${COMP[id][0]} 以 7 折認購 ${q} 股</small>`, 2000);
      } else toast('現金不足，放棄認購');
    }
  } else if (k === 'quizx2') p.quizx2 = true;
  else if (k === 'short') {
    const all = COMP.map((_, id) => id);
    const id = human
      ? await pickCompany('放空單：要放空哪一家？', all)
      : all.sort((a, b) => COMP[b][2] / COMP[b][3] - COMP[a][2] / COMP[a][3])[0];
    if (id == null) {
      p.cards.splice(n, 0, k);
      return;
    }
    p.shorts.push({ id, p0: COMP[id][2], q: 30 });
    toast(`${p.name} 放空 ${COMP[id][0]} 30 股<small>放空價 $${COMP[id][2].toFixed(1)}，下次收盤結算</small>`, 2000);
  }
  say(i, '使用 ' + c.name + '！');
  hud();
}

/** 特殊卡效果：i 對 t 使用 k；th() 回傳目標頭上的位置（顯示浮動文字用） */
export async function attack(i: PlayerIndex, t: PlayerIndex, k: CardKey, th: () => THREE.Vector3): Promise<void> {
  const p = PL[i],
    q = PL[t];
  if (k === 'audit') {
    const v = Math.max(200, Math.round(q.cash * 0.1));
    q.cash -= v;
    G.pop('-$' + v, '#e5484d', th());
    toast(`國稅局查 ${q.name} 的稅<small>補繳 $${fmt(v)}</small>`);
  } else if (k === 'freeze') {
    q.frozen = Math.max(q.frozen, 1);
    G.pop('凍結!', '#e5484d', th());
    toast(`${q.name} 被銀管會調查<small>下一回合不能交易、不能用卡</small>`);
  } else if (k === 'police') await sendTo(t, 'jail', '被檢舉炒作股價');
  else if (k === 'virus') {
    const ok = await sendTo(t, 'hosp', '得了流感');
    if (ok) {
      const v = payMed(t, 300);
      if (v) G.pop('-$' + v, '#e5484d', th());
    }
  } else if (k === 'steal') {
    const j = Math.floor(Math.random() * q.cards.length),
      kk = q.cards.splice(j, 1)[0];
    if (p.cards.length < HAND_MAX) p.cards.push(kk);
    G.pop('被偷!', '#e5484d', th());
    toast(`${p.name} 偷走了 ${q.name} 的卡<small>「${CARD[kk].name}」</small>`);
  } else if (k === 'rumor') {
    const id = mostHeld(t)!;
    bumpPrice(id, -0.1);
    G.pop(COMP[id][0] + ' ▼10%', '#16a34a', th());
    toast(`市場謠言：${COMP[id][0]} 出包？<small>股價下跌 10%，現在 $${COMP[id][2].toFixed(1)}</small>`);
  } else if (k === 'swap') {
    const a = where[i],
      b = where[t];
    await Promise.all([warp(i, b), warp(t, a)]);
    toast(`${p.name} 和 ${q.name} 交換位置`);
  } else if (k === 'collect') {
    const v = Math.min(300, Math.max(0, q.cash));
    q.cash -= v;
    p.cash += v;
    G.pop('-$' + v, '#e5484d', th());
    toast(`${q.name} 被催收<small>付給 ${p.name} $${v}</small>`);
  } else if (k === 'banana') {
    q.slow = 1;
    G.pop('滑倒!', '#e5484d', th());
    toast(`${q.name} 踩到香蕉皮<small>下一次擲骰點數減半</small>`);
  } else if (k === 'takeover') {
    const ids = Object.keys(q.hold)
      .filter(id => q.hold[id] >= 3 && p.cash >= COMP[+id][2] * 3)
      .map(Number);
    let id: CompanyId | null;
    if (i === 0 && !G.auto) {
      id = await pickCompany(`惡意收購：要買下 ${q.name} 哪一家的 3 股？`, ids);
      if (id == null) id = ids[0];
    } else id = ids.sort((a, b) => COMP[b][2] - COMP[a][2])[0];
    id = id!;
    const pr = COMP[id][2],
      have = q.hold[id];
    q.cost[id] = ((q.cost[id] || 0) * (have - 3)) / have;
    q.hold[id] = have - 3;
    if (!q.hold[id]) {
      delete q.hold[id];
      delete q.cost[id];
    }
    q.cash += pr * 3;
    p.cash -= pr * 3;
    give(i, id, 3, pr);
    G.pop('-3 股', '#e5484d', th());
    toast(
      `${p.name} 惡意收購 ${q.name}<small>以 $${pr.toFixed(1)} 強制買下 ${COMP[id][0]} 3 股${chairOf[id] === i ? '，成為董事長！' : ''}</small>`,
      2200,
    );
  } else if (k === 'scam') {
    const v = Math.min(400, Math.max(0, q.cash));
    q.cash -= v;
    G.pop('-$' + v, '#e5484d', th());
    toast(`${q.name} 點了詐騙簡訊<small>損失 $${v}。真實生活中要小心可疑連結！</small>`, 2000);
  } else if (k === 'nosalary') {
    q.nosalary = true;
    G.pop('停薪!', '#e5484d', th());
    toast(`${q.name} 的公司周轉不靈<small>下一次經過起點領不到薪水</small>`);
  } else if (k === 'margincall') {
    if (q.loan > 0) {
      const v = Math.round(q.loan * 1.02);
      q.cash -= v;
      q.loan = 0;
      q.margin = false;
      G.pop('-$' + v, '#e5484d', th());
      toast(`${q.name} 被追繳<small>融資借款連利息 $${fmt(v)} 立刻還清</small>`);
    } else {
      q.cash -= 350;
      G.pop('-$350', '#e5484d', th());
      toast(`${q.name} 收到追繳令<small>沒有借款，罰 $350</small>`);
    }
  } else if (k === 'robin') {
    const v = Math.round((q.cash - p.cash) * 0.2);
    q.cash -= v;
    p.cash += v;
    G.pop('-$' + v, '#e5484d', th());
    toast(`劫富濟貧<small>${q.name} 的 $${fmt(v)} 轉給 ${p.name}</small>`);
  } else if (k === 'treat') {
    let tot = 0;
    PL.forEach((o, j) => {
      if (j === t) return;
      const v = Math.min(150, Math.max(0, q.cash));
      q.cash -= v;
      o.cash += v;
      tot += v;
    });
    G.pop('-$' + tot, '#e5484d', th());
    toast(`${q.name} 請全場吃飯<small>每人 $150，共花 $${tot}</small>`);
  } else if (k === 'deptax') {
    const v = Math.round(q.dep * 0.15);
    q.dep -= v;
    G.pop('定存 -$' + v, '#e5484d', th());
    toast(`${q.name} 被課存款稅<small>定存少了 $${fmt(v)}</small>`);
  } else if (k === 'traffic') {
    q.one = true;
    G.pop('塞車!', '#e5484d', th());
    toast(`${q.name} 遇上大塞車<small>下一次只能走 1 步</small>`);
  } else if (k === 'nocard') {
    q.nocard = 1;
    G.pop('禁卡!', '#e5484d', th());
    toast(`${q.name} 被下禁卡令<small>下一回合不能用卡</small>`);
  } else if (k === 'nobuy') {
    q.nobuy = true;
    G.pop('禁止認購', '#e5484d', th());
    toast(`${q.name} 被禁止認購<small>下一次踩到公司格不能買股票</small>`);
  } else if (k === 'sendstart') {
    toast(`${q.name} 被遣返起點<small>不會領到薪水</small>`);
    await warp(t, 0);
  } else if (k === 'magnet') {
    toast(`${p.name} 用磁鐵把 ${q.name} 吸過來`);
    await warp(t, where[i]);
  } else if (k === 'discard') {
    const gone: CardKey[] = [];
    for (let n = 0; n < 2 && q.cards.length; n++) gone.push(q.cards.splice(Math.floor(Math.random() * q.cards.length), 1)[0]);
    G.pop('撕卡!', '#e5484d', th());
    toast(`${q.name} 的卡被撕了<small>${gone.map(k2 => '「' + CARD[k2].name + '」').join('、')}</small>`);
  } else if (k === 'copy') {
    const kk = q.cards[Math.floor(Math.random() * q.cards.length)];
    p.cards.push(kk);
    toast(`${p.name} 複製了 ${q.name} 的卡<small>「${CARD[kk].name}」</small>`);
  } else if (k === 'dumpstock') {
    const id = mostHeld(t)!,
      n2 = Math.min(8, q.hold[id]),
      loss = Math.round(COMP[id][2] * n2 * 0.2);
    sellShares(t, id, n2);
    q.cash -= loss;
    G.pop('-' + n2 + ' 股', '#e5484d', th());
    toast(`${q.name} 恐慌拋售<small>${COMP[id][0]} ${n2} 股被 8 折賣出</small>`);
  } else if (k === 'demolish') {
    const ids = COMP.map((_, id) => id)
        .filter(id => chairOf[id] === t && BTYPE[id] > 0)
        .sort((a, b) => BTYPE[b] - BTYPE[a]),
      id = ids[0],
      from = BT[BTYPE[id]].name;
    BTYPE[id]--;
    placeBuilding(id, true);
    compTex[id].userData.redraw();
    G.pop('拆除!', '#e5484d', th());
    toast(`${COMP[id][0]} 收到拆除令<small>${from} 降為 ${BT[BTYPE[id]].name}</small>`, 2000);
  } else if (k === 'voidpos') {
    const n2 = q.opts.length + q.shorts.length + (q.crypto ? 1 : 0) + (q.bet ? 1 : 0);
    q.opts = [];
    q.shorts = [];
    q.crypto = 0;
    q.bet = null;
    G.pop('部位作廢!', '#e5484d', th());
    toast(`${q.name} 交割違約<small>${n2} 個進行中的部位全部作廢</small>`);
  } else if (k === 'crashind') {
    const ind = COMP[mostHeld(t)!][1];
    COMP.forEach((c, id) => {
      if (c[1] === ind) bumpPrice(id, -0.05);
    });
    G.pop(IND[ind][1] + ' ▼5%', '#16a34a', th());
    toast(`產業利空：${IND[ind][1]}<small>整個產業的股價下跌 5%</small>`);
  } else if (k === 'tollx2') {
    q.tollx2 = true;
    G.pop('過路費×2', '#e5484d', th());
    toast(`${q.name} 被詛咒<small>下一次付服務費要付雙倍</small>`);
  } else if (k === 'jinx') {
    if (Math.random() < 0.5 && q.cards.length) {
      const kk = q.cards.splice(Math.floor(Math.random() * q.cards.length), 1)[0];
      G.pop('弄丟 ' + CARD[kk].name, '#e5484d', th());
      toast(`${q.name} 中了霉運符<small>弄丟「${CARD[kk].name}」</small>`);
    } else {
      const v = Math.min(Math.max(0, q.cash), 100 * (2 + Math.floor(Math.random() * 5)));
      q.cash -= v;
      G.pop('-$' + v, '#e5484d', th());
      toast(`${q.name} 中了霉運符<small>損失 $${v}</small>`);
    }
  } else if (k === 'tired') {
    q.quizfail = true;
    G.pop('熬夜…', '#e5484d', th());
    toast(`${q.name} 熬夜頭昏<small>下一次知識挑戰直接答錯</small>`);
  }
  if (q.cash < 0) q.cash = 0;
  await wait(700);
}

// 選一家公司（人類用：先選產業再選公司）
export async function pickCompany(title: string, ids: CompanyId[]): Promise<CompanyId | null> {
  if (!ids.length) return null;
  if (ids.length > 8) {
    const inds = Object.keys(IND).filter(k => ids.some(id => COMP[id][1] === k));
    const ind = await ask(
      title,
      '<p>先選產業：</p>',
      (inds.map(k => ({ label: IND[k][1], value: k })) as AskButton<string | null>[]).concat([{ label: '取消', value: null }]),
    );
    if (!ind) return null;
    ids = ids.filter(id => COMP[id][1] === ind);
  }
  return ask(
    title,
    '<p>選擇公司：</p>',
    (ids.map(id => ({ label: `${COMP[id][0]} $${COMP[id][2].toFixed(1)}`, value: id })) as AskButton<CompanyId | null>[]).concat([
      { label: '取消', value: null },
    ]),
  );
}

/** 調整股價（r：漲跌幅，例如 0.08＝+8%），股價最低 $1 */
export function bumpPrice(id: CompanyId, r: number): void {
  const c = COMP[id];
  c[2] = Math.max(1, +(c[2] * (1 + r)).toFixed(1));
  compTex[id].userData.redraw();
  drawBoard();
}

// 角色瞬間移動到某格（跳一下）
export async function warp(i: PlayerIndex, t: number): Promise<void> {
  const ch = chars[i],
    a = ch.position.clone(),
    b = spot(i, t);
  where[i] = t;
  await tween(700, k => {
    ch.position.lerpVectors(a, b, k);
    ch.position.y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * 4;
    ch.rotation.y = k * Math.PI * 4;
  });
  ch.rotation.y = 0.3;
  G.sfx('hop');
}

// 送進監獄 / 醫院（律師團可擋）
/** 送進監獄或醫院；手上有律師團卡會被擋下（回傳 false） */
export async function sendTo(i: PlayerIndex, place: 'jail' | 'hosp', why: string): Promise<boolean> {
  const p = PL[i],
    head = () => chars[i].position.clone().add(new THREE.Vector3(0, 2.0, 0)),
    L = p.cards.indexOf('lawyer');
  if (L >= 0) {
    p.cards.splice(L, 1);
    G.pop('律師團救援!', '#7c3aed', head());
    toast(`${p.name} 的律師團出面<small>免去${place === 'jail' ? '牢獄之災' : '住院'}（律師團卡已用掉）</small>`, 2000);
    hud();
    await wait(900);
    return false;
  }
  G.pop(place === 'jail' ? '入獄!' : '住院!', '#e5484d', head());
  toast(
    `${p.name} ${why}<small>${place === 'jail' ? '移送監獄，下一回合不能擲骰（可付 $500 保釋）' : '送醫院住院，休息 1 回合'}</small>`,
    2200,
  );
  await warp(i, place === 'jail' ? JAIL : HOSP);
  if (place === 'jail') p.jail = 1;
  else p.hosp = 1;
  hud();
  return true;
}

/** 付醫藥費（有退稅單就免付），回傳實際付的金額 */
export function payMed(i: PlayerIndex, v: number): number {
  const p = PL[i];
  if (p.taxfree) {
    p.taxfree = false;
    return 0;
  }
  p.cash -= v;
  return v;
}
