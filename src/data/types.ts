// 遊戲資料的型別定義：修改 src/data/*.json 時，TypeScript 會依這些型別檢查格式
export type IndustryKey = 'semi' | 'fin' | 'energy' | 'net';
export type BuildingKey = 'shop' | 'office' | 'mall' | 'tower';
export type AiLevel = 'easy' | 'normal' | 'hard';

export interface Industry {
  name: string;
  color: string;
}
/** 建築：rate＝服務費倍率（× 股價），mul＝造價倍率（× 股價） */
export interface Building {
  k: BuildingKey;
  name: string;
  rate: number;
  mul: number;
}
/** 公司：industry 對應 industries.json；price 為開局股價；building 為地圖上的建築外觀 */
export interface Company {
  name: string;
  industry: IndustryKey;
  price: number;
  building: BuildingKey;
}
/** 收盤新聞：effect 為各產業漲跌幅（all＝全市場），例如 { semi: 0.07 } 代表半導體 +7% */
export interface News {
  title: string;
  effect: Partial<Record<IndustryKey | 'all', number>>;
  /** 只影響單一公司的漲跌（鍵是公司名稱），會再加上產業／大盤的影響 */
  co?: Record<string, number>;
}
/** 卡牌：atk＝對手用的特殊卡；passive＝放在手上就有效的被動卡；svg 用 currentColor 上色 */
export interface Card {
  name: string;
  col: string;
  desc: string;
  svg: string;
  atk?: boolean;
  passive?: boolean;
  /** 稀有度：C 普通、R 稀有、L 傳說（決定抽到的機率） */
  rarity?: 'C' | 'R' | 'L';
  /** 自訂抽卡權重（覆蓋稀有度的預設權重） */
  weight?: number;
  /** 不會被抽到（例如用過一次的防火牆） */
  nodraw?: boolean;
}
/** 知識題：options 第一個是正確答案（出題時會打亂順序）；level 1~3 對應初級／中級／高級 */
export interface QuizItem {
  level: 1 | 2 | 3;
  topic: string;
  q: string;
  options: [string, string, string, string];
  explain: string;
}
/** 財經快問：options 第一個是正確答案；good／bad 是答對加錢、答錯扣錢時的情境說明 */
export interface FinqItem {
  topic: string;
  q: string;
  options: [string, string, string, string];
  explain: string;
  good: string;
  bad: string;
}
/** 命運事件：cash＝固定金額；pct＝現金的比例（min／max 為金額上下限）；shares＝送股（ind 限定產業）；card＝抽一張金融卡；都沒有＝沒事 */
export interface FateItem {
  text: string;
  cash?: number;
  pct?: number;
  min?: number;
  max?: number;
  shares?: number;
  ind?: IndustryKey;
  card?: boolean;
}
/** 成就：need＝累計型成就要達到的次數 */
export interface AchItem {
  id: string;
  icon: string;
  name: string;
  desc: string;
  need?: number;
}
/** 交易小遊戲的題材：需要還是想要的開銷、漲跌猜猜看的消息 */
export interface MinigameData {
  budget: { t: string; need: boolean }[];
  clues: { t: string; up: boolean }[];
  scam: { t: string; scam: boolean }[];
}
export type AbilityKey = 'salary' | 'divi' | 'trade' | 'lucky' | 'alien' | 'rich' | 'landlord' | 'robot';
/** 角色：ab 為能力代號（規則寫在程式）；roll 為專屬擲骰動作編號 */
export interface Character {
  name: string;
  col: string;
  look: string;
  prop: string;
  outfit: string;
  legs: string;
  skin?: string;
  roll: number;
  tag: string;
  ab: AbilityKey;
  abName: string;
  abDesc: string;
  lines: string[];
  chat: string[];
  taunt: string[];
}
export interface Npc {
  name: string;
  col: string;
  body: string;
  trim: string;
  emoji: string;
  good: boolean;
  desc: string;
  lines: string[];
}
export type GoalKey =
  | 'networth' | 'quiz' | 'chairs' | 'skyscraper' | 'stockvalue' | 'diversify' | 'futures' | 'comeback' | 'invasion' | 'final'
  | 'fq' | 'tour' | 'monopoly' | 'cash' | 'tollin' | 'anyq' | 'damage' | 'mgpay' | 'mgkinds';
/** 關卡：goal 為判定方式代號（判定函式在 src/game/26-campaign.ts 的 CAMP_GOALS）；cid 為指定角色（null＝自選） */
export interface CampaignLevel {
  goal: GoalKey;
  name: string;
  cid: number | null;
  days: number;
  ai: AiLevel;
  story: string;
  goalText: string;
  target: number;
  unit?: string;
  money?: boolean;
  end?: boolean;
  tip: string;
  /** 交易特訓：每幾天收盤後真人玩一場小遊戲 */
  mgEvery?: number;
  /** final：淨值門檻（預設 12000）；comeback：開局扣掉的現金（預設 3000） */
  need?: number;
  /** monopoly：限定產業（不填＝任一產業） */
  ind?: IndustryKey;
  /** comeback／final：要擠進前幾名（預設 1） */
  rank?: number;
  /** diversify：需要的公債單位與持股家數（預設 6／4） */
  bonds?: number;
  stocks?: number;
}
