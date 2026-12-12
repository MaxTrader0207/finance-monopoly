// 落點處理：角色停在一格之後發生的事
import { BT, BTYPE, COMP, IND } from '../market/companies';
import { hud, where } from '../characters/model';
import { TNAME, tiles } from '../board/layout';
import { quiz } from '../quiz/quiz';
import { finq } from '../quiz/finq';
import { miniGame } from '../minigame/minigame';
import { G } from '../core/game';
import { PL } from '../core/state';
import { abOf, luckyDraw } from '../characters/abilities';
import { SIM, fmt, toast, wait } from '../core/util';
import { FREE_MIN, chairOf, floatOf, give } from '../market/economy';
import { ask } from '../ui/dialog';
import { drawCard } from '../cards/rules';
import { CARD, HAND_MAX, cardBg, cardSvg, cardTag, rcls } from '../cards/catalog';
import { payMed, sendTo } from '../cards/effects';
import { applyNews, effectText, pickNews } from '../market/news';
import { FATE_DATA } from '../data';
import type { FateItem } from '../data/types';

/** 命運事件（data/fate.json） */
export const FATE: readonly FateItem[] = FATE_DATA;
import { settleDebt } from './bankruptcy';
import type { AskButton, PlayerIndex } from '../core/types';

/**
 * 落點處理：起點、公司格（服務費、認購、擴建）、新聞、命運、稅務局、銀管會、知識挑戰、金融卡、特殊卡、
 * 休市、警察局、醫院、監獄、金融樂園等；head＝角色頭上位置（顯示浮動文字用）
 */
export async function landOn(i: PlayerIndex, head: THREE.Vector3): Promise<void> {
  const p = PL[i],
    tl = tiles[where[i]],
    t = tl.t,
    bot = i !== 0 || G.auto;
  if (SIM) {
    // 平衡統計：每格被踩次數
    const land: Record<number, number> = (window.__ST!.land ||= {});
    land[where[i]] = (land[where[i]] || 0) + 1;
  }
  if (abOf(i) === 'alien' && (t === 'police' || t === 'tax' || t === 'fsc')) {
    G.pop('外星豁免!', '#8b5cf6', head);
    toast(`${p.name} 踩到${TNAME[t]}<small>外星人不受地球法律管轄，什麼事都沒發生～嗶嗶！</small>`, 2000);
    await wait(900);
    return;
  }
  if (/^c\d/.test(t)) {
    const id = +t.slice(1),
      c = COMP[id],
      ch = chairOf[id];
    if (ch === i) {
      await G.buildMenu(i, id, bot);
      hud(i);
      return;
    }
    if (ch != null && ch !== i && (p.hold[id] || 0) < FREE_MIN) {
      const mono = COMP.filter((cc, k2) => chairOf[k2] === ch && cc[1] === c[1]).length,
        mm = mono >= 3 ? 2 : mono === 2 ? 1.5 : 1;
      const x2 = p.tollx2,
        fee = Math.round(c[2] * BT[BTYPE[id]].rate * mm * (x2 ? 2 : 1)),
        half = fee / 2,
        held = 100 - floatOf(id);
      p.tollx2 = false;
      const lord = abOf(ch) === 'landlord' ? Math.round(fee * 0.3) : 0;
      if (SIM) {
        window.__ST!.toll += fee + lord;
        const tb: Record<number, number> = (window.__ST!.tollBy ||= {});
        tb[id] = (tb[id] || 0) + fee + lord;
      }
      p.cash -= fee + lord;
      PL.forEach((q, k) => {
        const share = held ? (half * (q.hold[id] || 0)) / held : 0;
        q.cash += share + (k === ch ? half + lord : 0);
        q.tollIn = (q.tollIn || 0) + share + (k === ch ? half + lord : 0);
        if (SIM) window.__ST!.seat.tollGot[k] += share + (k === ch ? half + lord : 0);
      });
      if (SIM) window.__ST!.seat.tollPaid[i] += fee + lord;
      G.pop('-$' + (fee + lord), '#e5484d', head);
      toast(
        `${p.name} 踩到 ${c[0]}<small>付服務費 $${fmt(fee + lord)}${mm > 1 ? `（${PL[ch].name} 壟斷${IND[c[1]][1]} ${mono} 家，×${mm}）` : ''}${x2 ? '（過路費加倍！）' : ''}${lord ? `（含包租公加收 $${lord}）` : ''}：一半給董事長 ${PL[ch].name}，一半按持股分給股東</small>`,
        2000,
      );
      await wait(900);
    }
    const f = floatOf(id),
      cap = p.margin ? 25 : 15,
      unit = c[2] * (abOf(i) === 'trade' ? 0.8 : 0.9),
      pay = p.margin ? 0.6 : 1;
    const nob = p.nobuy;
    if (nob) {
      p.nobuy = false;
      G.pop('禁止認購', '#e5484d', head);
      toast(`${p.name} 被禁止認購<small>這次不能買 ${c[0]}</small>`);
    }
    const maxQ = nob ? 0 : Math.min(cap, f, Math.floor(p.cash / (unit * pay)));
    if (maxQ >= 1) {
      let q;
      if (bot)
        q =
          // 阿凱擅長撿便宜：8 折認購時電腦版的阿凱更積極出手
          p.cash > (abOf(i) === 'trade' ? 1500 : 1800) && Math.random() < (abOf(i) === 'trade' ? 0.85 : 0.75) && !(SIM && i === 0 && window.__noBuy)
            ? Math.min(maxQ, ch == null || ch === i || (PL[ch].hold[id] || 0) - (p.hold[id] || 0) < 12 ? maxQ : 5)
            : 0;
      else {
        const opts: AskButton<number>[] = [{ label: '不買', value: 0 }];
        if (maxQ >= 5) opts.push({ label: '認購 5 股', value: 5 });
        opts.push({ label: `認購 ${maxQ} 股`, value: maxQ, cls: 'pri' });
        q = await ask(
          c[0] + '（' + IND[c[1]][1] + '）',
          `<p>現價 <b>$${c[2].toFixed(1)}</b>，現場可用 <b>${abOf(i) === 'trade' ? '8 折' : '9 折'} $${unit.toFixed(1)}</b> 認購，最多 ${cap} 股${p.margin ? '（融資加碼中，先付 6 成）' : ''}。</p>
          <p>董事長：${ch != null ? PL[ch].name + `（${PL[ch].hold[id]} 股）` : '懸缺'}　你目前持有 ${p.hold[id] || 0} 股，市場剩 ${f} 股。</p><p style="font-size:12.5px;color:#8a6b4a">持股達 15 股且最多就能當董事長；持股 5 股以上踩到免付服務費。</p>`,
          opts,
        );
      }
      if (q > 0) {
        const cost = unit * q;
        p.cash -= cost * pay;
        if (p.margin) {
          p.loan += cost * (1 - pay);
          p.margin = false;
        }
        give(i, id, q, unit);
        if (SIM) {
          window.__ST!.seat.buyN[i]++;
          window.__ST!.seat.buyV[i] += cost;
        }
        G.pop('+' + q + ' 股', '#3b82f6', head);
        if (bot) toast(`${p.name} ${abOf(i) === 'trade' ? '8 折' : '9 折'}認購 ${c[0]} ${q} 股`);
      }
    }
  } else if (t === 'quiz') await quiz(i, head);
  else if (t === 'fq') await finq(i, head);
  else if (t === 'mg') await miniGame(i, head);
  else if (t === 'spcard') {
    luckyDraw(i, 'atk', head);
    const k = drawCard(i, 'atk');
    G.pop('特殊卡!', '#3a3f58', head);
    G.sfx('card');
    if (!bot)
      await ask(
        '抽到特殊卡',
        `<div class="bigcard${CARD[k].atk ? ' atk' : ''}${rcls(k)}" style="${cardBg(k)}">${cardSvg(k)}${CARD[k].name}</div>${cardTag(k)}<p>${CARD[k].desc}</p>${PL[0].cards.length >= HAND_MAX ? '<p style="color:#e5484d">手牌已滿 6 張，這張沒拿到。</p>' : '<p>在你的回合、擲骰前點手牌就能對對手使用。</p>'}`,
        [{ label: '收下', value: 1, cls: 'pri' }],
        { hd: 'c' },
      );
    else toast(`${p.name} 抽到特殊卡<small>${CARD[k].name}</small>`);
  } else if (t === 'police') {
    G.pop('臨檢!', '#2f6fe4', head);
    await wait(500);
    await sendTo(i, 'jail', '在警察局被查到內線交易');
  } else if (t === 'hospital') {
    const v = payMed(i, 200);
    G.pop(v ? '-$' + v : '健檢免費', v ? '#e5484d' : '#22b573', head);
    const cured = p.frozen || p.slow || p.nosalary || p.one || p.nocard || p.nobuy || p.quizfail || p.tollx2;
    p.frozen = 0;
    p.slow = 0;
    p.nosalary = false;
    p.one = false;
    p.nocard = 0;
    p.nobuy = false;
    p.quizfail = false;
    p.tollx2 = false;
    toast(`醫院健康檢查<small>${v ? '付健檢費 $' + v : '退稅單抵掉健檢費'}${cured ? '，順便把身上的負面狀態都治好了' : ''}</small>`, 1900);
  } else if (t === 'jail') {
    G.pop('探監', '#7c8796', head);
    toast('監獄探監<small>只是路過，沒事～</small>');
  } else if (t === 'card') {
    luckyDraw(i, 'fin', head);
    const k = drawCard(i);
    G.pop('抽卡!', '#5b7cfa', head);
    G.sfx('card');
    if (!bot)
      await ask(
        '抽到金融卡',
        `<div class="bigcard${CARD[k].atk ? ' atk' : ''}${rcls(k)}" style="${cardBg(k)}">${cardSvg(k)}${CARD[k].name}</div><p>${CARD[k].desc}</p>${cardTag(k)}${PL[0].cards.length >= HAND_MAX ? '<p style="color:#e5484d">手牌最多 6 張。</p>' : ''}`,
        [{ label: '收下', value: 1, cls: 'pri' }],
        { hd: 'c' },
      );
    else toast(`${p.name} 抽到金融卡<small>${CARD[k].name}</small>`);
  } else if (t === 'news') {
    const n = pickNews();
    applyNews(n);
    G.pop('新聞!', '#ff8a1f', head);
    toast(`突發新聞<small>${n.t}<br>${effectText(n.e, n.c)}</small>`, 2200);
    await wait(800);
  } else if (t === 'fate') {
    // 命運事件在 data/fate.json；小莉只會遇到好事（不扣錢的事件）
    const FF = abOf(i) === 'lucky' ? FATE.filter(f => (f.cash || 0) >= 0 && (f.pct || 0) >= 0) : FATE,
      F = FF[Math.floor(Math.random() * FF.length)];
    let v = F.cash || 0;
    if (F.pct) v = Math.sign(F.pct) * Math.min(F.max ?? Infinity, Math.max(F.min ?? 0, Math.round(Math.abs(p.cash * F.pct) / 10) * 10));
    if (v) {
      p.cash += v;
      G.pop((v > 0 ? '+$' : '-$') + Math.abs(v), v > 0 ? '#22b573' : '#e5484d', head);
      toast(`命運：${F.text}<small>${v > 0 ? '+' : '-'}$${Math.abs(v)}</small>`, 1800);
    } else if (F.shares) {
      const pool = COMP.map((_, id) => id).filter(id => (!F.ind || COMP[id][1] === F.ind) && floatOf(id) >= F.shares!),
        id = pool[Math.floor(Math.random() * pool.length)];
      if (id != null) {
        give(i, id, F.shares, COMP[id][2]);
        G.pop(`+${F.shares} 股`, '#3b82f6', head);
        toast(`命運：${F.text}<small>${COMP[id][0]} ${F.shares} 股</small>`);
      } else toast(`命運：${F.text}<small>可惜市場上沒有股票可以送了</small>`);
    } else if (F.card) {
      if (p.cards.length < HAND_MAX) {
        const k = drawCard(i);
        G.pop('+1 卡', '#3b82f6', head);
        toast(`命運：${F.text}<small>得到「${CARD[k].name}」</small>`);
      } else {
        p.cash += 200;
        G.pop('+$200', '#22b573', head);
        toast(`命運：${F.text}<small>手牌滿了，改領 $200</small>`);
      }
    } else toast(`命運：${F.text}`);
    if (SIM) {
      const fs: Record<string, number> = (window.__ST!.fate ||= {});
      fs[F.text] = (fs[F.text] || 0) + 1;
    }
  } else if (t === 'tax') {
    if (p.taxfree) {
      p.taxfree = false;
      G.pop('退稅單!', '#22b573', head);
      toast('稅務局查帳<small>退稅單抵掉了這次的稅</small>');
    } else {
      const v = Math.max(200, Math.round(p.cash * 0.08));
      p.cash -= v;
      G.pop('-$' + v, '#e5484d', head);
      toast(`稅務局查帳<small>繳稅 $${v}</small>`);
    }
  } else if (t === 'fsc') {
    p.frozen = 1;
    G.pop('凍結!', '#e5484d', head);
    toast('銀管會調查<small>下回合不能交易、不能用卡</small>');
  } else if (t === 'park') {
    G.pop('休市', '#3b82f6', head);
  }
  // 現金不足：定存 → 賣股 → 仍不足就破產出局
  await settleDebt(i, TNAME[t] || (COMP[+t.slice(1)] ? COMP[+t.slice(1)][0] + ' 的服務費' : '欠款'));
  hud(i);
}
