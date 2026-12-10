// 畫質設定：自動／高／中／低，調整解析度、陰影、飛鳥與行人數量
import { G } from '../core/game';

/** 套用畫質設定（auto：觸控裝置或窄螢幕用中畫質）；實際採用的等級記在 applyGfx.q */
export function applyGfx(): void {
  const q = G.SET.gfx === 'auto' ? (matchMedia('(pointer:coarse)').matches || innerWidth < 900 ? 'medium' : 'high') : G.SET.gfx;
  G.renderer.setPixelRatio(q === 'high' ? Math.min(2, devicePixelRatio) : q === 'medium' ? Math.min(1.25, devicePixelRatio) : 1);
  G.sun.castShadow = q !== 'low';
  const ms = q === 'high' ? 3072 : 1536;
  if (G.sun.shadow.mapSize.x !== ms) {
    G.sun.shadow.mapSize.set(ms, ms);
    if (G.sun.shadow.map) {
      G.sun.shadow.map.dispose();
      G.sun.shadow.map = null;
    }
  }
  G.birds.forEach(b => (b.visible = q !== 'low'));
  G.walkers.forEach((w, k: number) => {
    const v = q === 'high' || (q === 'medium' ? k < 8 : k < 4);
    w.g.visible = v;
    if (w.dog) w.dog.visible = v;
    if (w.lead) w.lead.visible = v;
  });
  G.renderer.setSize(innerWidth, innerHeight, false);
  applyGfx.q = q;
}
applyGfx.q = undefined as string | undefined;
