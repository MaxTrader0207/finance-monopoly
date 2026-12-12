/// <reference types="vite/client" />
declare module 'virtual:game';

interface Window {
  /** 模擬模式統計：特殊卡使用次數 */
  __atkN?: number;
  /** 模擬模式統計：服務費總額、破產紀錄、每日資料等（見 src/game/23-sim.ts） */
  /** 模擬用：關掉電腦「偏好攻擊 1 號位（真人）」的加權，追查座位差距 */
  __noBias?: boolean;
  /** 模擬用：1 號位（代替真人）的電腦難度，和對手分開設定 */
  __p0ai?: string;
  /** 關卡模擬：1 號位在岔路固定走的路（ring／short） */
  __routePref?: string;
  /** 關卡模擬：1 號位不買股票（存現金的關卡） */
  __noBuy?: boolean;
  /** 模擬：1 號位玩小遊戲的實力（0～1，模仿真人） */
  __mgSkill?: number;
  __ST?: { toll: number; busts?: { cid: number; why?: string; day: number }[]; [k: string]: any };
  /** 測試用：強制動畫速度 */
  __forceSpd?: number;
}
