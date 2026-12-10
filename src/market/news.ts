// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { NEWS_DATA } from '../data';
import { G } from '../core/game';

export const NEWS = NEWS_DATA.map(n => ({ t: n.title, e: n.effect }));

export const pickNews = () => NEWS[Math.floor(Math.random() * NEWS.length)];

export function effectText(e) { return Object.keys(G.IND).map(k => { const v = (e.all || 0) + (e[k] || 0); return v ? `<span class="${v > 0 ? 'up' : 'dn'}">${G.IND[k][1]} ${v > 0 ? '▲' : '▼'}${Math.abs(v * 100).toFixed(0)}%</span>` : ''; }).filter(Boolean).join('　') || '影響不大'; }

export function applyNews(n) {
  G.COMP.forEach((c, id) => { const r = (n.e.all || 0) + (n.e[c[1]] || 0) + (Math.random() - 0.5) * 0.03, p0 = c[2];
    c[2] = Math.max(1, Math.round(Math.min(p0 * 1.1, Math.max(p0 * 0.9, p0 * (1 + r))) * 10) / 10); G.compTex[id].userData.redraw(); });
  G.$('newsT').textContent = n.t;
}
