// 畫質設定：自動／高／中／低／省電，調整解析度、陰影、飛鳥與行人數量、特效數量與幀率
// 「自動」會邊玩邊量 FPS，太卡時自動往下降一級（記在 localStorage，下次開啟直接用降過的等級）
import { walkers } from '../scene/pedestrians';
import { birds } from '../scene/buildings';
import { renderer, sun } from '../scene/core';
import { setCoinN } from '../scene/fx';
import { G } from '../core/game';
import { toast } from '../core/util';

/** 畫質等級，由高到低 */
export const GFX_LADDER = ['high', 'medium', 'low', 'saver'] as const;
export type GfxLevel = (typeof GFX_LADDER)[number];
export const GFX_NAME: Record<GfxLevel, string> = { high: '高', medium: '中', low: '低', saver: '省電' };

/** 每個等級的細節：解析度上限、陰影、陰影貼圖大小、飛鳥、行人數、金幣數、幀率上限（0＝不限）、旗子等小動畫每幾幀更新一次 */
interface GfxSpec { pr: number; shadow: boolean; map: number; birds: boolean; walkers: number; coins: number; fps: number; deco: number }
export const GFX_SPEC: Record<GfxLevel, GfxSpec> = {
  high: { pr: 2, shadow: true, map: 3072, birds: true, walkers: 99, coins: 9, fps: 0, deco: 1 },
  medium: { pr: 1.25, shadow: true, map: 1536, birds: true, walkers: 8, coins: 9, fps: 0, deco: 1 },
  low: { pr: 1, shadow: false, map: 1536, birds: false, walkers: 4, coins: 6, fps: 0, deco: 2 },
  saver: { pr: 0.85, shadow: false, map: 1536, birds: false, walkers: 2, coins: 4, fps: 30, deco: 3 },
};

/** 自動模式下已經往下降了幾級 */
const DROP_KEY = 'fm_gfxdrop';
const dropNow = (): number => {
  try {
    return Math.max(0, Math.min(3, +(localStorage.getItem(DROP_KEY) || 0)));
  } catch {
    return 0;
  }
};

/** 自動模式一開始用的等級：觸控裝置或窄螢幕用中畫質，再往下扣掉自動降過的級數 */
export function autoLevel(): GfxLevel {
  const base = matchMedia('(pointer:coarse)').matches || innerWidth < 900 ? 1 : 0;
  return GFX_LADDER[Math.min(GFX_LADDER.length - 1, base + dropNow())];
}

/** 目前實際採用的等級細節 */
export const gfxSpec = (): GfxSpec => GFX_SPEC[(applyGfx.q as GfxLevel) || 'medium'];

/** 套用畫質設定；實際採用的等級記在 applyGfx.q */
export function applyGfx(): void {
  const q: GfxLevel = G.SET.gfx === 'auto' ? autoLevel() : (G.SET.gfx as GfxLevel) in GFX_SPEC ? (G.SET.gfx as GfxLevel) : 'medium';
  const s = GFX_SPEC[q];
  renderer.setPixelRatio(Math.min(s.pr, devicePixelRatio));
  sun.castShadow = s.shadow;
  if (sun.shadow.mapSize.x !== s.map) {
    sun.shadow.mapSize.set(s.map, s.map);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  birds.forEach(b => (b.visible = s.birds));
  walkers.forEach((w, k: number) => {
    const v = k < s.walkers;
    w.g.visible = v;
    if (w.dog) w.dog.visible = v;
    if (w.lead) w.lead.visible = v;
  });
  setCoinN(s.coins);
  renderer.setSize(innerWidth, innerHeight, false);
  applyGfx.q = q;
  perf.win = [];
}
applyGfx.q = undefined as string | undefined;

/* ---------- 每幀效能控制：幀率上限、FPS 量測、自動降畫質、?perf=1 效能面板 ---------- */
const perf = {
  last: 0, // 上一次真正畫出畫面的時間
  frames: 0, // 這一秒內畫了幾幀
  secT: 0, // 這一秒從何時開始
  fps: 60,
  win: [] as number[], // 最近幾秒的 FPS（自動降級用）
  slow: 0, // 連續幾次判定為太卡
  n: 0, // 總幀數（小動畫隔幀更新用）
  box: null as HTMLElement | null,
  hidden: false,
};
/** 自動降級條件：連續 2 個 4 秒區間平均 FPS 都低於 SLOW_FPS（遊戲開始 6 秒後才開始量） */
export const SLOW_FPS = 38;

/** 這一幀要不要畫（省電模式限 30 FPS）；回傳 false 就跳過整幀 */
export function perfFrame(now: number): boolean {
  const s = gfxSpec();
  if (s.fps && now - perf.last < 1000 / s.fps - 2) return false;
  // 分頁切到背景再回來時，不要把那段空白算成卡頓
  if (now - perf.last > 1000) { perf.secT = now; perf.frames = 0; }
  perf.last = now;
  perf.n++;
  perf.frames++;
  if (now - perf.secT >= 1000) {
    perf.fps = (perf.frames * 1000) / (now - perf.secT);
    perf.frames = 0;
    perf.secT = now;
    watchSlow(now);
    drawPerf();
  }
  return true;
}

/** 這一幀是否更新旗子、船旗等裝飾小動畫（低畫質隔幀更新） */
export const decoFrame = (): boolean => perf.n % gfxSpec().deco === 0;

function watchSlow(now: number): void {
  if (G.SET.gfx !== 'auto' || now < 6000 || document.hidden) return;
  const s = gfxSpec();
  perf.win.push(perf.fps);
  if (perf.win.length < 4) return;
  const avg = perf.win.reduce((a, b) => a + b, 0) / perf.win.length;
  perf.win = [];
  // 省電模式本來就限 30 FPS，用較低的門檻
  const bar = s.fps ? s.fps * 0.8 : SLOW_FPS;
  perf.slow = avg < bar ? perf.slow + 1 : 0;
  if (perf.slow < 2) return;
  perf.slow = 0;
  const d = dropNow();
  if (GFX_LADDER.indexOf(applyGfx.q as GfxLevel) >= GFX_LADDER.length - 1) return;
  try {
    localStorage.setItem(DROP_KEY, String(d + 1));
  } catch {
    /* 無痕模式存不了就只影響這一次 */
  }
  applyGfx();
  toast(`📉 畫面有點卡，已自動把畫質調成「${GFX_NAME[applyGfx.q as GfxLevel]}」`, 2600);
}

/** 「自動」畫質重新從頭偵測（設定裡切回自動時呼叫） */
export function resetAutoGfx(): void {
  try {
    localStorage.removeItem(DROP_KEY);
  } catch {
    /* 忽略 */
  }
  perf.slow = 0;
  perf.win = [];
}

/** ?perf=1 時在左上角顯示 FPS、畫質、Draw call、三角形數，方便在手機實機上測 */
function drawPerf(): void {
  if (!/[?&]perf=1/.test(location.search)) return;
  if (!perf.box) {
    perf.box = document.createElement('div');
    perf.box.id = 'perfBox';
    perf.box.style.cssText = 'position:fixed;left:6px;top:6px;z-index:9999;background:#000a;color:#7fffa0;font:12px/1.35 monospace;padding:4px 7px;border-radius:6px;pointer-events:none;white-space:pre';
    document.body.appendChild(perf.box);
  }
  const i = renderer.info;
  perf.box.textContent = `FPS ${perf.fps.toFixed(0)}  畫質 ${GFX_NAME[applyGfx.q as GfxLevel] || '?'}${G.SET.gfx === 'auto' ? '(自動)' : ''}\nDraw ${i.render.calls}  三角形 ${(i.render.triangles / 1000).toFixed(0)}k\n解析度 ×${renderer.getPixelRatio().toFixed(2)}  ${innerWidth}×${innerHeight}`;
}

/** 測試用：目前量到的 FPS 與狀態 */
export const perfState = (): { fps: number; q: string | undefined; drop: number } => ({ fps: perf.fps, q: applyGfx.q, drop: dropNow() });
