// 行情面板：股價、走勢線、持股、董事長，擲骰前可下單買賣（每回合 3 筆、每筆 5 股），可切換融資買進
import { hud } from '../characters/model';
import { BT, BTYPE, COMP, IND } from './companies';
import { G } from '../core/game';
import { PL } from '../core/state';
import { canAct } from '../cards/rules';
import { fmt, toast } from '../core/util';
import { LOAN_CAP, chairOf, feeOf, floatOf, give, loanRoom, mRatio, sellShares } from './economy';
import { ask } from '../ui/dialog';

/** 行情表 HTML；融資買進開關記在 marketHTML.mg */
export function marketHTML(): string {
  const me = PL[0],
    act = canAct() && me.orders > 0;
  return `<p style="margin-top:0">${canAct() ? `本回合還能下單 <b style="color:#ff8a1f">${me.orders}</b> 筆。` : '只能在你的回合、擲骰前下單。'}買進手續費 0.1425%，賣出另收證交稅 0.3%。</p>
  <div class="mgbar"><label><input type="checkbox" id="mgOn" ${marketHTML.mg ? 'checked' : ''}> 融資買進（自備 4 成，借 6 成）</label><span>借款 <b>$${fmt(me.loan)}</b>・維持率 <b class="${me.loan && mRatio(0) < 1.6 ? 'dn' : ''}">${me.loan ? Math.round(mRatio(0) * 100) + '%' : '—'}</b>・還能借 $${fmt(loanRoom(0))}</span>${me.loan ? `<button class="s" id="mgPay" ${canAct() && me.cash > 0 ? '' : 'disabled'}>還款</button>` : ''}</div>
  <p class="cxnote" style="margin:2px 0 6px">融資每天收盤付 1.5% 利息；維持率（股票市值 ÷ 借款）低於 130% 會被斷頭，股票全部以 85 折強制賣出。</p>
  <p style="margin:0 0 6px"><button class="b idxb" data-idx="1">📈 大盤走勢</button> <button class="k idxb" data-prod="1">🏦 期貨／公債／加密幣</button> <span class="cxnote">點公司名稱可以看詳細走勢圖。</span></p><table class="mkt"><tr><th>公司</th><th>股價</th><th>走勢</th><th>漲跌</th><th>建築</th><th>董</th><th>持股</th><th></th></tr>${COMP.map(
    (c, id) => {
      const ch = (c[2] / c[3] - 1) * 100,
        h = me.hold[id] || 0,
        f = floatOf(id),
        cost5 = c[2] * 5 * (1 + feeOf(me));
      return `<tr><td><button class="nmb" data-ch="${id}"><i class="dot" style="background:${IND[c[1]][0]}"></i> ${c[0]}</button></td><td>${c[2].toFixed(1)}</td><td>${G.sparkSVG(id)}</td><td class="${ch > 0 ? 'up' : ch < 0 ? 'dn' : ''}">${ch > 0 ? '+' : ''}${ch.toFixed(1)}%</td><td style="font-size:11.5px">${BT[BTYPE[id]].name}</td><td>${chairOf[id] != null ? `<i class="dot" style="background:${PL[chairOf[id]].col}"></i>` : '–'}</td><td>${h}</td>
    <td style="white-space:nowrap"><button class="b" data-b="${id}" ${act && f >= 5 && (marketHTML.mg ? me.cash >= cost5 * 0.4 && loanRoom(0) + c[2] * 5 * 0.6 * LOAN_CAP >= c[2] * 5 * 0.6 : me.cash >= cost5) ? '' : 'disabled'}>買5</button> <button class="s" data-s="${id}" ${act && h >= 5 ? '' : 'disabled'}>賣5</button>${chairOf[id] === 0 && BTYPE[id] < 3 ? ` <button class="k" data-k="${id}" ${act ? '' : 'disabled'}>蓋</button>` : ''}</td></tr>`;
    },
  ).join('')}</table>`;
}

/** 打開行情面板並綁定買賣、擴建、走勢圖、融資等按鈕 */
export function openMarket(): Promise<number> {
  return ask('行情', marketHTML(), [{ label: '關閉', value: 0 }], {
    onOpen: (m, fin) => {
      const bind = () => {
        const mg = m.querySelector<HTMLElement>('#mgOn');
        if (mg)
          mg.onchange = e => {
            marketHTML.mg = (e.target as HTMLInputElement).checked;
            m.querySelector<HTMLElement>('.mbd')!.innerHTML = marketHTML();
            bind();
          };
        const pay = m.querySelector<HTMLElement>('#mgPay');
        if (pay)
          pay.onclick = () => {
            const me = PL[0],
              v = Math.min(me.cash, me.loan);
            me.cash -= v;
            me.loan -= v;
            toast(`償還融資 $${fmt(v)}<small>剩餘借款 $${fmt(me.loan)}</small>`);
            hud();
            m.querySelector<HTMLElement>('.mbd')!.innerHTML = marketHTML();
            bind();
          };
        bindRows();
      };
      const bindRows = () => {
        const ib = m.querySelector<HTMLElement>('[data-idx]');
        if (ib)
          ib.onclick = async () => {
            fin(0);
            await G.showIndexChart();
            openMarket();
          };
        const pb = m.querySelector<HTMLElement>('[data-prod]');
        if (pb)
          pb.onclick = async () => {
            fin(0);
            await G.openProducts();
            openMarket();
          };
        m.querySelectorAll<HTMLElement>('.mkt button').forEach(
          b =>
            (b.onclick = async () => {
              if (b.dataset.ch != null) {
                fin(0);
                await G.showChart(+b.dataset.ch);
                openMarket();
                return;
              }
              const me = PL[0];
              if (b.dataset.k != null) {
                fin(0);
                if (await G.buildMenu(0, +b.dataset.k, false)) me.orders--;
                hud();
                openMarket();
                return;
              }
              if (b.dataset.b != null) {
                const id = +b.dataset.b,
                  cost = COMP[id][2] * 5 * (1 + feeOf(me));
                if (marketHTML.mg) {
                  const lo = Math.round(COMP[id][2] * 5 * 0.6);
                  me.loan += lo;
                  me.cash -= cost - lo;
                  give(0, id, 5, COMP[id][2]);
                  toast(`融資買進 ${COMP[id][0]} 5 股<small>自備 $${fmt(cost - lo)}，借款 $${fmt(lo)}</small>`);
                } else {
                  me.cash -= cost;
                  give(0, id, 5, COMP[id][2]);
                  toast(`買進 ${COMP[id][0]} 5 股<small>花費 $${fmt(cost)}</small>`);
                }
              } else {
                const id = +b.dataset.s!,
                  got = sellShares(0, id, 5);
                toast(`賣出 ${COMP[id][0]} 5 股<small>入帳 $${fmt(got)}</small>`);
              }
              me.orders--;
              hud();
              m.querySelector<HTMLElement>('.mbd')!.innerHTML = marketHTML();
              bind();
            }),
        );
      };
      bind();
    },
  });
}
marketHTML.mg = undefined as boolean | undefined;
