// 畫質設定：自動／高／中／低，調整解析度、陰影、飛鳥與行人數量
import { walkers } from '../scene/pedestrians';
import { birds } from '../scene/buildings';
import { renderer, sun } from '../scene/core';
import { G } from '../core/game';

/** 套用畫質設定（auto：觸控裝置或窄螢幕用中畫質）；實際採用的等級記在 applyGfx.q */
export function applyGfx(): void {
  const q = G.SET.gfx === 'auto' ? (matchMedia('(pointer:coarse)').matches || innerWidth < 900 ? 'medium' : 'high') : G.SET.gfx;
  renderer.setPixelRatio(q === 'high' ? Math.min(2, devicePixelRatio) : q === 'medium' ? Math.min(1.25, devicePixelRatio) : 1);
  sun.castShadow = q !== 'low';
  const ms = q === 'high' ? 3072 : 1536;
  if (sun.shadow.mapSize.x !== ms) {
    sun.shadow.mapSize.set(ms, ms);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  birds.forEach(b => (b.visible = q !== 'low'));
  walkers.forEach((w, k: number) => {
    const v = q === 'high' || (q === 'medium' ? k < 8 : k < 4);
    w.g.visible = v;
    if (w.dog) w.dog.visible = v;
    if (w.lead) w.lead.visible = v;
  });
  renderer.setSize(innerWidth, innerHeight, false);
  applyGfx.q = q;
}
applyGfx.q = undefined as string | undefined;
