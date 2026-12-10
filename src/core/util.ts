// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { G } from './game';

export const fmt = v => Math.round(v).toLocaleString();

export const SIM = new URLSearchParams(location.search).has('sim');

export const simYield = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

export const tween = (ms, fn) => SIM ? (fn(1), simYield()) : new Promise(r => { const st = performance.now(); (function f() { const k = Math.min(1, (performance.now() - st) / (ms * G.SPD)); fn(k); k < 1 ? requestAnimationFrame(f) : r(); })(); });

export const wait = ms => SIM ? simYield() : new Promise(r => setTimeout(r, ms * G.SPD));

export const READ_EXTRA = 1000;

export let toastT;

export function toast(h, ms = 1500) { ms += READ_EXTRA; if (G.started && typeof G.logEv === 'function') G.logEv(h.replace(/<small>/g, '｜').replace(/<[^>]+>/g, '')); G.$('toast').innerHTML = h; G.$('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => G.$('toast').classList.remove('on'), ms); }
