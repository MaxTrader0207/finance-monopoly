// 收盤新聞：每天收盤抽一則新聞，依產業或單一公司影響股價（文字與數值在 data/news.json）
import { compTex } from '../scene/ground';
import { COMP, IND } from './companies';
import { NEWS_DATA } from '../data';
import { G } from '../core/game';
import type { News } from '../core/types';

export const NEWS: News[] = NEWS_DATA.map(n => ({
  t: n.title,
  e: n.effect,
  c: n.co ? Object.fromEntries(Object.entries(n.co).map(([name, v]) => [COMP.findIndex(c => c[0] === name), v])) : undefined,
}));

/** 隨機抽一則新聞 */
export const pickNews = (): News => NEWS[Math.floor(Math.random() * NEWS.length)];

/** 新聞影響的文字（例：半導體 ▲7%） */
export function effectText(e: News['e'], c?: News['c']): string {
  const co = Object.entries(c || {}).map(([id, v]) => {
    const t = v + (e.all || 0) + ((e as Record<string, number>)[COMP[+id][1]] || 0);
    return `<span class="${t > 0 ? 'up' : 'dn'}">🏢 ${COMP[+id][0]} ${t > 0 ? '▲' : '▼'}${Math.abs(t * 100).toFixed(0)}%</span>`;
  });
  return (
    [
      ...co,
      ...Object.keys(IND).map(k => {
        const v = (e.all || 0) + ((e as Record<string, number>)[k] || 0);
        return v ? `<span class="${v > 0 ? 'up' : 'dn'}">${IND[k][1]} ${v > 0 ? '▲' : '▼'}${Math.abs(v * 100).toFixed(0)}%</span>` : '';
      }),
    ]
      .filter(Boolean)
      .join('　') || '影響不大'
  );
}

/** 套用新聞：各股依產業（和單一公司）漲跌，再加 ±1.5% 隨機波動，單日漲跌幅限制 ±10% */
export function applyNews(n: News): void {
  COMP.forEach((c, id) => {
    const r = (n.e.all || 0) + (n.e[c[1]] || 0) + (n.c?.[id] || 0) + (Math.random() - 0.5) * 0.03,
      p0 = c[2];
    c[2] = Math.max(1, Math.round(Math.min(p0 * 1.1, Math.max(p0 * 0.9, p0 * (1 + r))) * 10) / 10);
    compTex[id].userData.redraw();
  });
  G.$('newsT').textContent = n.t;
}
