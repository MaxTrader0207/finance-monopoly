// 遊戲共用狀態的即時存取點。
// 大部分遊戲程式仍在 src/game/ 的串接片段裡；已搬成獨立模組的程式（卡牌、AI）透過 G 讀寫那些共用變數與函式。
// G 由 src/game/00-core.ts 在啟動時用 bindGame() 綁定，每個屬性都是 getter，永遠取到最新值（包含被其他片段包裝過的函式）。
import type * as THREE from 'three';
import type {
  AiProfile,
  AskButton,
  AskOptions,
  Building,
  CardKey,
  Character,
  Company,
  CompanyId,
  News,
  Npc,
  NpcOnBoard,
  Player,
  PlayerIndex,
  Tile,
  AbilityKey,
} from './types';

/** 角色模型：Three.js 群組，userData 放手臂、動作狀態等 */
export type CharModel = THREE.Group & { userData: Record<string, any> };

export interface Game {
  // ---- 資料與盤面 ----
  readonly PL: Player[];
  readonly ROSTER: (Character & { img?: string })[];
  readonly COMP: Company[];
  readonly IND: Record<string, [color: string, name: string]>;
  readonly BT: Building[];
  /** 每家公司目前的建築等級（BT 的索引） */
  readonly BTYPE: number[];
  /** 每家公司的董事長（玩家編號），沒有則為 null/undefined */
  readonly chairOf: (PlayerIndex | null | undefined)[];
  readonly NPC_DEF: Record<string, Npc>;
  readonly npcs: NpcOnBoard[];
  readonly tiles: Tile[];
  /** 外環格數 */
  readonly NR: number;
  readonly JAIL: number;
  readonly HOSP: number;
  readonly CHAIR_MIN: number;
  readonly FREE_MIN: number;
  /** 每位玩家所在的格子 */
  readonly where: number[];
  readonly chars: CharModel[];
  readonly compTex: (THREE.Texture & { userData: { redraw: () => void } })[];
  // ---- 回合狀態 ----
  readonly cur: PlayerIndex;
  readonly day: number;
  readonly busy: boolean;
  readonly waiting: boolean;
  readonly auto: boolean;
  readonly nextNews: News;
  readonly marketMood: string;
  readonly balloonDay: number;
  /** 鏡頭跟隨的對象（可寫） */
  follow: CharModel;
  // ---- 規則函式 ----
  abOf(i: PlayerIndex): AbilityKey;
  fmt(v: number): string;
  aip(): AiProfile;
  aiProd(i: PlayerIndex): void;
  buildCost(id: CompanyId, t: number): number;
  feeOf(p: Player): number;
  floatOf(id: CompanyId): number;
  give(i: PlayerIndex, id: CompanyId, q: number, unit: number): void;
  sellShares(i: PlayerIndex, id: CompanyId, q: number): number;
  loanRoom(i: PlayerIndex): number;
  stockVal(i: PlayerIndex): number;
  worth(i: PlayerIndex): number;
  updateChair(id: CompanyId, quiet?: boolean): void;
  next(t: number, ch?: string): number;
  effectText(e: News['e']): string;
  useCard(i: PlayerIndex, n: number, tgt?: PlayerIndex | null): Promise<void>;
  useFacility(k: string, i?: PlayerIndex): Promise<unknown>;
  // ---- 畫面與互動 ----
  $(id: string): HTMLElement;
  ask<T>(title: string, body: string, buttons: AskButton<T>[], opts?: AskOptions): Promise<T>;
  toast(html: string, ms?: number): void;
  pop(text: string, col: string, at: THREE.Vector3): void;
  say(i: PlayerIndex, text: string): void;
  hud(c?: PlayerIndex): void;
  sfx(k: string): void;
  wait(ms: number): Promise<void>;
  tween(ms: number, fn: (k: number) => void): Promise<void>;
  spot(i: PlayerIndex, t: number): THREE.Vector3;
  drawBoard(): void;
  placeBuilding(id: CompanyId, fx?: boolean): void;
}

export let G: Game;
export function bindGame(g: Game): void {
  G = g;
}
export type { CardKey };
