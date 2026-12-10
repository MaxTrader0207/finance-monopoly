// 破關條件：四種獲勝方式、局長、開新局設定畫面、目標進度列
import { COMP } from './companies';
import { AIP } from '../ai/difficulty';
import { ask } from '../ui/dialog';
import { PL } from '../core/state';
import { G } from '../core/game';
import type { PlayerIndex } from '../core/types';
import { fmt } from '../core/util';
import { chairOf, worth } from './economy';

/** 獲勝方式：goal＝短／標準／長局的目標值；val(i)＝玩家 i 目前的進度；unit(v)＝顯示格式 */
export interface GameMode {
  icon: string;
  name: string;
  short: string;
  desc: string;
  goal?: [number, number, number];
  unit?: (v: number) => string;
  val?: (i: PlayerIndex) => number;
}
export type ModeKey = 'wealth' | 'target' | 'chair' | 'quiz';

export const MODES: Record<ModeKey, GameMode> = {
  wealth: {
    icon: '🏆',
    name: '財富冠軍',
    short: '最後淨值最高',
    desc: '比到最後一天收盤，總淨值（現金＋定存＋股票－借款）最高的人獲勝。最單純的玩法。',
  },
  target: {
    icon: '🎯',
    name: '致富目標',
    short: '淨值先達標',
    desc: '誰的總淨值最先達到目標金額就立刻獲勝；時間到都沒人達標，就比淨值。',
    goal: [15000, 25000, 35000],
    unit: v => '$' + fmt(v),
    val: i => worth(i),
  },
  chair: {
    icon: '👑',
    name: '董事長霸主',
    short: '董事長席次先達標',
    desc: '誰最先當上指定數量公司的董事長就立刻獲勝（持股 15 股以上且最多）；時間到都沒人達標，就比淨值。',
    goal: [3, 5, 7],
    unit: v => v + ' 席',
    val: i => COMP.filter((_, id) => chairOf[id] === i).length,
  },
  quiz: {
    icon: '📚',
    name: '知識王',
    short: '答對題數先達標',
    desc: '誰最先在知識挑戰累積答對指定題數就立刻獲勝；時間到都沒人達標，就比淨值。',
    goal: [5, 8, 12],
    unit: v => v + ' 題',
    val: i => PL[i].qok || 0,
  },
};

/** 局長：d＝交易日數 */
export const LENS: { d: number; name: string; note: string }[] = [
  { d: 10, name: '短局', note: '約 20 分鐘' },
  { d: 20, name: '標準', note: '約 40 分鐘' },
  { d: 30, name: '長局', note: '約 60 分鐘' },
];

/** 這一局的設定：獲勝方式、局長（LENS 索引）、電腦難度 */
export const CFG: { mode: ModeKey; len: number; ai: string } = { mode: 'wealth', len: 1, ai: 'normal' };

/** 這一局的目標值（比淨值的玩法為 null） */
export const goalOf = (): number | null => {
  const m = MODES[CFG.mode];
  return m.goal ? m.goal[CFG.len] : null;
};

export function goalText(): string {
  const m = MODES[CFG.mode],
    g = goalOf();
  return g
    ? `${m.name}：最先達到 ${m.unit!(g)} 獲勝（第 ${G.MAXDAY} 日收盤仍未達標則比淨值）`
    : `${m.name}：第 ${G.MAXDAY} 日收盤時淨值最高者獲勝`;
}

/** 有人達標就回傳贏家（多人同時達標取進度高、再比淨值）；比淨值的玩法回傳 null */
export function checkWin(): PlayerIndex | null {
  const m = MODES[CFG.mode],
    g = goalOf();
  if (!g) return null;
  const val = m.val!;
  const hit = PL.map((_, i) => i).filter(i => !PL[i].out && val(i) >= g);
  if (!hit.length) return null;
  return hit.sort((a, b) => val(b) - val(a) || worth(b) - worth(a))[0];
}

/** 畫面上方的目標列 */
export function renderGoal(): void {
  const m = MODES[CFG.mode],
    g = goalOf(),
    el = G.$('goal');
  if (!el) return;
  let bar = '';
  if (g) {
    const val = m.val!,
      unit = m.unit!;
    const lead = PL.map((_, i) => i)
        .filter(i => !PL[i].out)
        .sort((a, b) => val(b) - val(a))[0],
      me = Math.min(1, val(0) / g),
      ld = Math.min(1, val(lead) / g);
    bar = `<span class="gpb"><u style="width:${me * 100}%;background:${PL[0].col}"></u><s style="left:${ld * 100}%;background:${PL[lead].col}" title="領先：${PL[lead].name}"></s></span><small>${unit(Math.round(val(0)))} / ${unit(g)}</small>`;
  } else {
    const lead = PL.map((_, i) => i)
      .filter(i => !PL[i].out)
      .sort((a, b) => worth(b) - worth(a))[0];
    bar = `<small>領先：<b style="color:${PL[lead].col}">${PL[lead].name}</b>・剩 ${Math.max(0, G.MAXDAY - G.day + 1)} 天</small>`;
  }
  el.innerHTML = `<b>${m.icon} ${m.name}</b><span class="gs">${m.short}</span>${bar}`;
}

/** 破關條件說明與所有人的進度 */
export function goalBody(): string {
  const m = MODES[CFG.mode],
    g = goalOf(),
    V = (i: PlayerIndex): number => (g ? m.val!(i) : worth(i)),
    max = g || Math.max(1, ...PL.map((_, i) => worth(i)));
  return `<p class="qq">${m.icon} ${goalText()}</p><p>${m.desc}</p><div class="glist">${PL.map((q, i) => ({ q, i, v: V(i) }))
    .sort((a, b) => b.v - a.v)
    .map(
      ({ q, i, v }) =>
        `<div class="gl"><img src="${q.img}" alt=""><b>${q.name}</b><span class="gpb big"><u style="width:${Math.min(100, (v / max) * 100)}%;background:${q.col}"></u></span><i>${g ? m.unit!(Math.round(v)) : '$' + fmt(v)}</i></div>`,
    )
    .join('')}</div>
    <p class="cxnote">局長：${LENS[CFG.len].name}（${G.MAXDAY} 個交易日），目前第 ${Math.min(G.day, G.MAXDAY)} 天。${g ? '' : '淨值＝現金＋定存＋股票市值－融資借款。'}</p>`;
}

export const openGoal = (): Promise<number> => ask('破關條件', G.goalBody(), [{ label: '知道了', value: 0, cls: 'pri' }], { hd: 'c' });

// 開新局前的設定畫面
/** 開新局設定畫面（獲勝方式、局長、電腦難度）；按「開始遊戲」回傳 1 */
export function setupGame(): Promise<number> {
  return new Promise<number>(res => {
    const body = () => `<p class="cxnote">選擇這一局的獲勝方式和長度。</p><h4>🏁 獲勝方式</h4><div class="mdgrid">${Object.entries(MODES)
      .map(
        ([k, m]) =>
          `<button data-md="${k}" class="md${CFG.mode === k ? ' on' : ''}"><b>${m.icon} ${m.name}</b><small>${m.desc}</small>${m.goal ? `<em>目標：${m.unit!(m.goal[CFG.len])}</em>` : '<em>比最後淨值</em>'}</button>`,
      )
      .join('')}</div>
    <h4>⏱ 局長</h4><div class="lngrid">${LENS.map((l, k) => `<button data-ln="${k}" class="md${CFG.len === k ? ' on' : ''}"><b>${l.name}</b><small>${l.d} 個交易日・${l.note}</small></button>`).join('')}</div>
    <h4>🤖 電腦難度</h4><div class="lngrid">${Object.entries(AIP)
      .map(([k, a]) => `<button data-ai="${k}" class="md${CFG.ai === k ? ' on' : ''}"><b>${a.name}</b><small>${a.note}</small></button>`)
      .join('')}</div>`;
    ask(
      '開新局',
      body(),
      [
        { label: '開始遊戲', value: 1, cls: 'pri' },
        { label: '返回', value: 0 },
      ],
      { hd: 'c' },
    ).then(res);
    const bind = () => {
      const bd = G.$('modal').querySelector<HTMLElement>('.mbd')!;
      bd.querySelectorAll<HTMLElement>('[data-md]').forEach(
        b =>
          (b.onclick = () => {
            CFG.mode = b.dataset.md as ModeKey;
            bd.innerHTML = body();
            bind();
            G.sfx('click');
          }),
      );
      bd.querySelectorAll<HTMLElement>('[data-ln]').forEach(
        b =>
          (b.onclick = () => {
            CFG.len = +b.dataset.ln!;
            bd.innerHTML = body();
            bind();
            G.sfx('click');
          }),
      );
      bd.querySelectorAll<HTMLElement>('[data-ai]').forEach(
        b =>
          (b.onclick = () => {
            CFG.ai = b.dataset.ai!;
            bd.innerHTML = body();
            bind();
            G.sfx('click');
          }),
      );
    };
    bind();
    G.$('modal').querySelector('.mbox')!.classList.add('wide');
  });
}
