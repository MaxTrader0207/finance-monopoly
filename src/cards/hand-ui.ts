// 手牌介面：畫面下方的手牌列、點卡片後的使用選單
import { ask } from '../ui/dialog';
import { PL } from '../core/state';
import { G } from '../core/game';
import { CARD, cardBg, cardSvg, cardTag, rcls } from './catalog';
import { canAct, cardOk } from './rules';

/** 重畫真人玩家的手牌 */
export function renderHand(): void {
  const h = PL[0].cards;
  G.$('hand').innerHTML = h.length
    ? h
        .map(
          (k, n) =>
            `<div class="cd${CARD[k].atk ? ' atk' : ''}${CARD[k].passive ? ' pas' : ''}${rcls(k)}" style="--r:${(n - (h.length - 1) / 2) * 6}deg;${cardBg(k)}" data-n="${n}">${cardSvg(k)}<span class="ct">${CARD[k].name}</span></div>`,
        )
        .join('')
    : '<div class="cd empty" style="--r:0deg">沒有卡片</div>';
  G.$('hand')
    .querySelectorAll<HTMLElement>('.cd[data-n]')
    .forEach(el => (el.onclick = () => cardMenu(+el.dataset.n!)));
}

/** 點手牌第 n 張：顯示說明，可以使用就問要不要用 */
export async function cardMenu(n: number): Promise<void> {
  const k = PL[0].cards[n],
    c = CARD[k],
    why = PL[0].nocard ? '你被下了禁卡令，這回合不能用卡。' : cardOk(0, k),
    ok = canAct() && !why;
  const v = await ask(
    c.atk ? '特殊卡' : '金融卡',
    `<div class="bigcard${c.atk ? ' atk' : ''}${rcls(k)}" style="${cardBg(k)}">${cardSvg(k)}${c.name}</div>${cardTag(k)}<p>${c.desc}</p>${!canAct() ? '<p style="color:#e5484d">只能在你的回合、擲骰前使用。</p>' : why ? `<p style="color:#e5484d">${why}</p>` : ''}`,
    ok
      ? [
          { label: c.atk ? '選擇目標' : '使用', value: 1, cls: 'pri' },
          { label: '先留著', value: 0 },
        ]
      : [{ label: '關閉', value: 0 }],
    { hd: 'c' },
  );
  if (v) await G.useCard(0, n);
}
