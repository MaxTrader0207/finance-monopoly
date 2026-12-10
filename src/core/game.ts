// 遊戲共用狀態的即時存取點。
// 尚未搬成模組的程式仍在 src/game/ 的串接片段裡；已搬成獨立模組的程式（工具、股市、回合、卡牌、AI）透過 G 讀寫那些共用變數與函式。
// G 由 src/game/00-core.ts 在啟動時用 bindGame() 綁定（該段由 tools/gen-glue.mjs 產生），
// 每個屬性都是 getter，永遠取到最新值，包含被其他片段包裝過的函式（例如收盤 closeDay 會被走勢圖、商品、模擬模式包裝）。
// 這裡的成員清單應與 tools/link-modules.mjs 印出的「仍經由 G 取得」一致。
import type * as THREE from 'three';
import type { CompanyId, News, NpcOnBoard, PlayerIndex } from './types';

/** 角色模型：Three.js 群組，userData 放手臂、動作狀態等 */
export type CharModel = THREE.Group & { userData: Record<string, any> };
/** 遊戲結束方式：bust＝真人玩家破產、last＝只剩一人、time／goal 等＝時間到或達標 */
export type GameOverKind = string;

export interface Game {
  /** 玩家設定（音樂、音效、速度、鏡頭、畫質…） */
  readonly SET: { music: boolean; vol: number; sfx: boolean; speed: string; cam: boolean; shuffle: boolean; aiFast: boolean; gfx: string };
  /** 本機儲存（localStorage 包裝） */
  readonly LS: { get(k: string): any; set(k: string, v: unknown): boolean; del(k: string): void };

  // ---- 回合狀態（可寫） ----
  cur: PlayerIndex;
  day: number;
  busy: boolean;
  waiting: boolean;
  auto: boolean;
  nextNews: News;
  marketMood: string;
  /** 動畫速度倍率（越小越快） */
  SPD: number;
  /** 鏡頭跟隨的對象 */
  follow: CharModel;
  readonly MAXDAY: number;
  readonly balloonDay: number;
  /** 遊戲是否已開始（標題畫面時為 false） */
  readonly started: boolean;
  /** NPC 停留時間（毫秒，測試時可調短） */
  readonly npcLife: number;

  // ---- 規則（仍在串接片段，或會被包裝的函式） ----
  aiProd(i: PlayerIndex): void;
  prodVal(i: PlayerIndex): number;
  buildCost(id: CompanyId, t: number): number;
  /** 擴建選單（bot＝電腦自動決定） */
  buildMenu(i: PlayerIndex, id: CompanyId, bot?: boolean): Promise<unknown>;
  /** 破產時把期貨、公債、泡泡幣全部變現 */
  prodLiquidate(i: PlayerIndex): void;
  /** 期貨／公債／加密幣交易畫面 */
  openProducts(): Promise<unknown>;
  /** 個股走勢圖、大盤走勢圖、行情表裡的迷你走勢線 */
  showChart(id: CompanyId): Promise<void>;
  showIndexChart(): Promise<void>;
  sparkSVG(id: CompanyId, w?: number, h?: number): string;
  checkWin(): PlayerIndex | null;
  closeDay(): Promise<void>;
  endTurn(i: PlayerIndex): Promise<void>;
  gameOver(w?: PlayerIndex | null, kind?: GameOverKind): Promise<void>;
  goalBody(): string;
  npcMeet(i: PlayerIndex, n: NpcOnBoard): Promise<void>;
  useCard(i: PlayerIndex, n: number, tgt?: PlayerIndex | null): Promise<void>;
  useFacility(k: string, i?: PlayerIndex): Promise<unknown>;
  gameSnap(): unknown;
  trySave(safe?: boolean): void;

  // ---- 速度與動畫 ----
  baseSpd(): number;
  /** 擲骰動畫，回傳點數 v */
  rollAnim(i: PlayerIndex, v: number): Promise<number>;
  preRollTalk(i: PlayerIndex): Promise<void>;
  /** 角色頭上的對話泡泡 */
  bubble(i: PlayerIndex, text: string, ms?: number): void;

  // ---- 畫面與互動 ----
  $(id: string): HTMLElement;
  pop(text: string, col: string, at: THREE.Vector3): void;
  sfx(k: string): void;
  // ---- 還在串接片段裡的畫面函式 ----
  /** 目標列（會被關卡模式包裝） */
  renderGoal(): void;
  /** 玩家資產視窗 */
  openPlayer(i?: PlayerIndex): Promise<unknown>;
  /** 樂園設施現在能不能用（每回合限用一次等） */
  facReady(k: string): boolean;
}

export let G: Game;
export function bindGame(g: Game): void {
  G = g;
}
