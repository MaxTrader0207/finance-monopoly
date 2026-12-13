// 角色的對話泡泡（擲骰前的台詞、閒聊、勝利台詞）
// 用 HTML 疊在畫面上，每幀跟著角色頭頂移動，並且：
//   1. 永遠完整留在畫面內（不會超出上下左右邊緣）
//   2. 避開介面元件（玩家面板、新聞列、手牌、擲骰按鈕…），被擋到就往旁邊或下方挪
//   3. 太長的話自動換行（最多 3 行），不會被截斷
import * as THREE from 'three';
import { camera } from '../scene/core';
import { chars } from '../characters/model';
import { PL } from '../core/state';
import { READ_EXTRA } from '../core/util';
import type { PlayerIndex } from '../core/types';

interface Talk {
  i: PlayerIndex;
  el: HTMLDivElement;
  t0: number;
  ms: number;
}
const talks: Talk[] = [];
let layer: HTMLDivElement | null = null;
/** 泡泡要避開的介面元件 */
const AVOID = [
  '#toast.on',
  '#date',
  '#news',
  '#goal',
  '#menu',
  '#players',
  '#npcbar',
  '#me',
  '#meName',
  '#hand',
  '#go',
  '#bar',
  '#tag',
  '#logp',
];
const M = 8; // 和畫面邊緣、介面元件保持的距離
const _v = new THREE.Vector3();

type R = { l: number; t: number; r: number; b: number };
const hit = (a: R, b: R): boolean => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

/** 目前畫面上看得到的介面元件範圍 */
export function talkObstacles(): R[] {
  const out: R[] = [];
  for (const s of AVOID)
    document.querySelectorAll<HTMLElement>(s).forEach(e => {
      // 固定定位的元件 offsetParent 是 null，改用 getClientRects 判斷是否顯示
      if (e.hidden || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return;
      const c = e.getBoundingClientRect();
      if (c.width > 2 && c.height > 2) out.push({ l: c.left - M, t: c.top - M, r: c.right + M, b: c.bottom + M });
    });
  return out;
}

/** 依頭頂的螢幕座標 (sx, sy) 找一個完整在畫面內、不被介面擋住的位置；回傳左上角與尾巴的 x */
export function placeTalk(sx: number, sy: number, w: number, h: number, obs: R[]): { x: number; y: number; tail: number; below: boolean } {
  const W = innerWidth,
    H = innerHeight;
  const fits = (r: R) => r.l >= M && r.t >= M && r.r <= W - M && r.b <= H - M && !obs.some(o => hit(r, o));
  const mk = (x: number, y: number): R => ({ l: x, t: y, r: x + w, b: y + h });
  const clampX = (x: number) => Math.max(M, Math.min(W - M - w, x));
  const clampY = (y: number) => Math.max(M, Math.min(H - M - h, y));
  // 候選位置：頭頂正上方 → 左右挪 → 往上下找空位（依離原位的距離排序）
  const x0 = clampX(sx - w / 2),
    y0 = clampY(sy - h - 12);
  const cands: [number, number][] = [[x0, y0]];
  for (const o of obs) {
    cands.push([clampX(o.l - w), y0], [clampX(o.r), y0], [x0, clampY(o.b)], [x0, clampY(o.t - h)]);
  }
  for (let dy = -240; dy <= 240; dy += 24) for (let dx = -360; dx <= 360; dx += 40) cands.push([clampX(x0 + dx), clampY(y0 + dy)]);
  let best: [number, number] | null = null,
    bd = Infinity;
  for (const [x, y] of cands) {
    if (!fits(mk(x, y))) continue;
    const d = Math.hypot(x - x0, (y - y0) * 1.3);
    if (d < bd) {
      bd = d;
      best = [x, y];
    }
  }
  const [x, y] = best || [x0, y0];
  return { x, y, tail: Math.max(14, Math.min(w - 14, sx - x)), below: y > sy };
}

let running = false;
function tick(): void {
  placeAll();
  running = talks.length > 0;
  if (running) requestAnimationFrame(tick);
}
function placeAll(): void {
  const now = performance.now(),
    obs = talkObstacles();
  // 先清掉過期的泡泡，再依出現順序擺放；擺好的泡泡也當成障礙物，後面的泡泡不會疊上去
  for (let k = talks.length - 1; k >= 0; k--) {
    const T = talks[k],
      ch = chars[T.i];
    if ((now - T.t0) / T.ms >= 1 || !ch || !ch.parent) {
      T.el.remove();
      talks.splice(k, 1);
    }
  }
  for (let k = 0; k < talks.length; k++) {
    const T = talks[k],
      a = (now - T.t0) / T.ms,
      ch = chars[T.i];
    // 頭頂位置（角色有縮放，泡泡放在頭上方一點）
    _v.copy(ch.position);
    _v.y += 2.35 * (ch.scale.y / 1.35);
    _v.project(camera);
    const off = _v.z > 1 || _v.z < -1;
    const sx = ((_v.x + 1) / 2) * innerWidth,
      sy = ((1 - _v.y) / 2) * innerHeight;
    const w = T.el.offsetWidth,
      h = T.el.offsetHeight;
    // 角色在畫面外：泡泡夾在最近的畫面邊緣，仍然完整顯示
    const p = placeTalk(Math.max(0, Math.min(innerWidth, sx)), Math.max(0, Math.min(innerHeight, off ? innerHeight / 2 : sy)), w, h, obs);
    T.el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
    T.el.style.setProperty('--tail', `${Math.round(p.tail)}px`);
    T.el.classList.toggle('below', p.below);
    obs.push({ l: p.x - M, t: p.y - M, r: p.x + w + M, b: p.y + h + M });
    T.el.style.opacity = String(a < 0.06 ? a / 0.06 : a > 0.88 ? (1 - a) / 0.12 : 1);
  }
}

/** 顯示角色 i 的對話泡泡 ms 毫秒（同一個角色的舊泡泡會先收掉） */
export function talkBubble(i: PlayerIndex, text: string, ms = 2000): void {
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'talkLayer';
    document.body.appendChild(layer);
  }
  for (let k = talks.length - 1; k >= 0; k--)
    if (talks[k].i === i) {
      talks[k].el.remove();
      talks.splice(k, 1);
    }
  const el = document.createElement('div');
  el.className = 'talk';
  el.style.setProperty('--c', PL[i]?.col || '#ff8a1f');
  el.textContent = text;
  layer.appendChild(el);
  talks.push({ i, el, t0: performance.now(), ms: ms + READ_EXTRA });
  // 立刻擺好位置（不要在左上角閃一下）；動畫迴圈沒在跑才啟動
  if (running) placeAll();
  else tick();
}
/** 測試用：目前顯示中的泡泡 */
export const talkNow = (): { i: number; text: string; rect: DOMRect }[] =>
  talks.map(t => ({ i: t.i, text: t.el.textContent || '', rect: t.el.getBoundingClientRect() }));
