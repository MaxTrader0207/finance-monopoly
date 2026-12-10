/// <reference types="vite/client" />
declare module 'virtual:game';

interface Window {
  /** 模擬模式統計：特殊卡使用次數 */
  __atkN?: number;
  /** 模擬模式統計：服務費總額、破產紀錄、每日資料等（見 src/game/23-sim.ts） */
  __ST?: { toll: number; busts?: { cid: number; why?: string; day: number }[]; [k: string]: any };
  /** 測試用：強制動畫速度 */
  __forceSpd?: number;
}
