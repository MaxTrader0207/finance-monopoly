// 地圖路徑：外環 NR 格＋中間橋上捷徑；在分岔格（FORK）可選擇走外環或捷徑，捷徑最後一格接回外環（JOIN）
import { G } from '../core/game';

/** 下一格：ch＝'short' 時在分岔格轉進捷徑，其餘沿外環走 */
export const next = (t: number, ch: 'ring' | 'short' | string = 'ring'): number =>
  t === G.FORK
    ? ch === 'short'
      ? G.NR
      : G.FORK + 1
    : t >= G.NR
      ? t === G.NR + G.SHORT.length - 1
        ? G.JOIN
        : t + 1
      : t === G.NR - 1
        ? 0
        : t + 1;
