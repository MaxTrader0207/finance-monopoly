// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { G } from '../core/game';

export const next = (t, ch = 'ring') => t === G.FORK ? (ch === 'short' ? G.NR : G.FORK + 1) : t >= G.NR ? (t === G.NR + G.SHORT.length - 1 ? G.JOIN : t + 1) : (t === G.NR - 1 ? 0 : t + 1);
