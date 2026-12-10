// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { G } from '../core/game';

// 畫質
export function applyGfx() {
  const q = G.SET.gfx === 'auto' ? (matchMedia('(pointer:coarse)').matches || innerWidth < 900 ? 'medium' : 'high') : G.SET.gfx;
  G.renderer.setPixelRatio(q === 'high' ? Math.min(2, devicePixelRatio) : q === 'medium' ? Math.min(1.25, devicePixelRatio) : 1);
  G.sun.castShadow = q !== 'low'; const ms = q === 'high' ? 3072 : 1536;
  if (G.sun.shadow.mapSize.x !== ms) { G.sun.shadow.mapSize.set(ms, ms); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } }
  G.birds.forEach(b => b.visible = q !== 'low');
  G.walkers.forEach((w, k) => { const v = q === 'high' || (q === 'medium' ? k < 8 : k < 4); w.g.visible = v; if (w.dog) w.dog.visible = v; if (w.lead) w.lead.visible = v; });
  G.renderer.setSize(innerWidth, innerHeight, false); applyGfx.q = q;
}
