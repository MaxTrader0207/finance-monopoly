// 遊戲共用狀態的即時存取點。
// 尚未搬成模組的程式仍在 src/game/ 的串接片段裡；已搬成獨立模組的程式（工具、股市、回合、卡牌、AI）透過 G 讀寫那些共用變數與函式。
// G 由 src/game/00-core.ts 在啟動時用 bindGame() 綁定（該段由 tools/gen-glue.mjs 產生），
// 每個屬性都是 getter，永遠取到最新值，包含被其他片段包裝過的函式（例如收盤 closeDay 會被走勢圖、商品、模擬模式包裝）。
// 這裡的成員清單應與 tools/link-modules.mjs 印出的「仍經由 G 取得」一致。
import type * as THREE from 'three';
import type {
  AbilityKey,
  AiProfile,
  AskButton,
  AskOptions,
  Building,
  Character,
  Company,
  CompanyId,
  News,
  Npc,
  NpcOnBoard,
  Player,
  PlayerIndex,
  Tile,
} from './types';

/** 角色模型：Three.js 群組，userData 放手臂、動作狀態等 */
export type CharModel = THREE.Group & { userData: Record<string, any> };
/** 遊戲結束方式：bust＝真人玩家破產、last＝只剩一人、time／goal 等＝時間到或達標 */
export type GameOverKind = string;

export interface Game {
  // ---- 盤面與資料 ----
  readonly PL: Player[];
  readonly ROSTER: (Character & { img?: string })[];
  readonly COMP: Company[];
  /** 開局股價（算大盤指數用） */
  readonly INIT: number[];
  readonly IND: Record<string, [color: string, name: string]>;
  readonly BT: Building[];
  /** 每家公司目前的建築等級（BT 的索引） */
  readonly BTYPE: number[];
  readonly NPC_DEF: Record<string, Npc>;
  readonly npcs: NpcOnBoard[];
  readonly tiles: Tile[];
  /** 外環格數、捷徑分岔格、捷徑匯合格、捷徑格清單 */
  readonly NR: number;
  readonly FORK: number;
  readonly JOIN: number;
  readonly SHORT: string[];
  readonly JAIL: number;
  readonly HOSP: number;
  /** 每位玩家所在的格子 */
  readonly where: number[];
  readonly chars: CharModel[];
  readonly compTex: (THREE.Texture & { userData: { redraw: () => void } })[];
  /** 每家公司的董事長旗子 */
  readonly flagOf: { pole: THREE.Object3D; f: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> }[];
  /** 格子的 3D 物件（落點閃光用） */
  readonly tileMeshes: THREE.Mesh[];
  /** 大盤指數：基準點與每日歷史 */
  readonly INDEX_BASE: number;
  readonly indexHist: number[];
  /** 電腦難度設定表（溫和／標準／積極） */
  readonly AIP: Record<string, AiProfile & { note: string }>;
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

  // ---- 規則（仍在串接片段，或會被包裝的函式） ----
  abOf(i: PlayerIndex): AbilityKey;
  aip(): AiProfile;
  aiProd(i: PlayerIndex): void;
  prodVal(i: PlayerIndex): number;
  buildCost(id: CompanyId, t: number): number;
  aliveIdx(): PlayerIndex[];
  settleDebt(i: PlayerIndex, why?: string): Promise<boolean>;
  checkWin(): PlayerIndex | null;
  closeDay(): Promise<void>;
  endTurn(i: PlayerIndex): Promise<void>;
  gameOver(w?: PlayerIndex | null, kind?: GameOverKind): Promise<void>;
  goalBody(): string;
  landOn(i: PlayerIndex, head: THREE.Vector3): Promise<void>;
  npcMeet(i: PlayerIndex, n: NpcOnBoard): Promise<void>;
  useCard(i: PlayerIndex, n: number, tgt?: PlayerIndex | null): Promise<void>;
  useFacility(k: string, i?: PlayerIndex): Promise<unknown>;
  gameSnap(): unknown;
  trySave(safe?: boolean): void;
  logEv(text: string, col?: string): void;

  // ---- 速度與動畫 ----
  baseSpd(): number;
  /** 這位玩家的動作要不要快轉（極速模式或電腦快轉） */
  fxSkip(i: PlayerIndex): boolean;
  /** 擲骰動畫，回傳點數 v */
  quickRoll(i: PlayerIndex, v: number): Promise<number>;
  rollAnim(i: PlayerIndex, v: number): Promise<number>;
  preRollTalk(i: PlayerIndex): Promise<void>;

  // ---- 畫面與互動 ----
  $(id: string): HTMLElement;
  ask<T>(title: string, body: string, buttons: AskButton<T>[], opts?: AskOptions): Promise<T>;
  pop(text: string, col: string, at: THREE.Vector3): void;
  say(i: PlayerIndex, text: string): void;
  hud(c?: PlayerIndex): void;
  sfx(k: string): void;
  spot(i: PlayerIndex, t: number): THREE.Vector3;
  drawBoard(): void;
  placeBuilding(id: CompanyId, fx?: boolean): void;
}

export let G: Game;
export function bindGame(g: Game): void {
  G = g;
}
