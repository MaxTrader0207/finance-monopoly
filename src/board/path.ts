// 地圖路徑：外環 NR 格＋中間橋上捷徑；在分岔格（FORK）可選擇走外環或捷徑，捷徑最後一格接回外環（JOIN）
import { FORK, JOIN, NR, SHORT } from './layout';

/** 下一格：ch＝'short' 時在分岔格轉進捷徑，其餘沿外環走 */
export const next = (t: number, ch: 'ring' | 'short' | string = 'ring'): number =>
  t === FORK
    ? ch === 'short'
      ? NR
      : FORK + 1
    : t >= NR
      ? t === NR + SHORT.length - 1
        ? JOIN
        : t + 1
      : t === NR - 1
        ? 0
        : t + 1;
