// 共用遊戲狀態：角色庫與 4 位玩家
import { CHARACTERS } from '../data';
import type { Character, Player } from './types';

/** 8 位可選角色（由 data/characters.json 複製；頭像 img 在啟動後產生） */
export const ROSTER: (Character & { img?: string })[] = structuredClone(CHARACTERS);

/** 4 位玩家（0 為真人）；其餘欄位由 src/game/02-roster.ts 在啟動時補齊 */
export const PL = [0, 1, 2, 3].map(cid => ({ cid, name: ROSTER[cid].name, col: ROSTER[cid].col })) as Player[];

/** 每局開始（或讀檔）時要重設的玩家狀態 */
export const PFRESH = () => ({
  jail: 0,
  hosp: 0,
  slow: 0,
  double: false,
  nofee: false,
  taxfree: false,
  quizx2: false,
  nosalary: false,
  crypto: 0,
  shorts: [],
  bonds: [],
  qok: 0,
  fqok: 0,
  tours: 0,
  tollIn: 0,
  dmg: 0,
  mgPay: 0,
  mgKinds: [],
  one: false,
  nocard: 0,
  nobuy: false,
  quizfail: false,
  tollx2: false,
  out: false,
  fut: 0,
  futM: 0,
  bondU: 0,
  coin: 0,
  futPnl: 0,
});
