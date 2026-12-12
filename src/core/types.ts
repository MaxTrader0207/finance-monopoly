// 遊戲共用的領域型別（玩家、公司、選項…）
import type * as THREE from 'three';
import type cardsJson from '../data/cards.json';
import type { AbilityKey, Building, Character, IndustryKey, Npc } from '../data/types';
export type { AbilityKey, Building, Character, IndustryKey, Npc };

/** 卡牌代號（取自 data/cards.json 的鍵） */
export type CardKey = keyof typeof cardsJson;
/** 公司：[名稱, 產業, 目前股價, 開局股價] */
export type Company = [name: string, industry: IndustryKey, price: number, initPrice: number];
export type CompanyId = number;
/** 玩家編號 0~3（0 為真人玩家） */
export type PlayerIndex = number;

export interface ShortPosition {
  id: CompanyId;
  p0: number;
  q: number;
}
export interface BondCard {
  due: number;
}
export interface Player {
  cid: number;
  /** 頭像圖片（data URL） */
  img?: string;
  name: string;
  col: string;
  cash: number;
  dep: number;
  loan: number;
  /** 持股：鍵為公司編號（JS 物件的鍵是字串） */
  hold: Record<string, number>;
  cost: Record<string, number>;
  cards: CardKey[];
  opts: ('call' | 'put')[];
  shorts: ShortPosition[];
  bonds: BondCard[];
  crypto: number;
  /** 金融樂園的漲跌預測 */
  bet: { dir: 'up' | 'down'; amt: number } | null;
  fixed: number;
  orders: number;
  streak: number;
  qok: number;
  /** 財經快問答對題數 */
  fqok: number;
  /** 完成環城巡禮次數 */
  tours: number;
  /** 累計收到的服務費（含股東分紅） */
  tollIn: number;
  /** 用特殊卡讓對手累計少掉的淨值 */
  dmg: number;
  /** 小遊戲累計輸贏 */
  mgPay: number;
  /** 這局在哪幾款小遊戲賺到錢 */
  mgKinds: string[];
  guard: boolean;
  margin: boolean;
  double: boolean;
  nofee: boolean;
  taxfree: boolean;
  quizx2: boolean;
  nosalary: boolean;
  one: boolean;
  nobuy: boolean;
  quizfail: boolean;
  tollx2: boolean;
  out: boolean;
  gachaUsed: boolean;
  frozen: number;
  jail: number;
  hosp: number;
  slow: number;
  /** 這次在岔路選了外環，走到接回點可領環城巡禮獎金 */
  tour?: boolean;
  nocard: number;
  fut: number;
  futM: number;
  bondU: number;
  coin: number;
  futPnl: number;
}
export interface Tile {
  t: string;
  xy: [number, number];
  bridge?: boolean;
}
/** 場上的 NPC */
export interface NpcOnBoard {
  /** NPC 代號（npcs.json 的鍵） */
  k: string;
  /** 所在格子 */
  t: number;
  /** 3D 模型 */
  g: THREE.Group;
  /** 登場時間、下次移動、下次說話（performance.now() 毫秒） */
  born: number;
  nextMove: number;
  nextTalk: number;
  moving: boolean;
  /** 已經離場 */
  gone: boolean;
}
export interface News {
  t: string;
  e: Partial<Record<IndustryKey | 'all', number>>;
  /** 單一公司的漲跌（公司編號 → 幅度） */
  c?: Record<number, number>;
}
/** 電腦難度設定 */
export interface AiProfile {
  name: string;
  build: number;
  lev: number;
  atk: number;
  max: number;
  enc: number;
  rea: number;
  bias: number;
  fin: number;
  quiz: number;
  /** 每回合偷看明天新聞、先布局的機率（積極難度才有） */
  peek: number;
}
export interface AskButton<T> {
  label: string;
  value: T;
  cls?: string;
  dis?: boolean;
}
/** 彈窗選項 */
export interface AskOptions {
  /** 幾毫秒後自動關閉（0＝不自動關閉；10 秒以下會再多停留 1 秒） */
  timeout?: number;
  /** 自動關閉或模擬模式時回傳的值 */
  timeoutValue?: unknown;
  /** 標題列樣式（c＝置中、q＝題目…） */
  hd?: string;
  /** 按鈕直排 */
  col?: boolean;
  /** 彈窗出現後呼叫，可自行綁定事件；fin(v) 以 v 關閉彈窗 */
  onOpen?: (m: HTMLElement, fin: (v: any) => void) => void;
}
