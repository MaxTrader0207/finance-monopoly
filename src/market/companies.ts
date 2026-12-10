// 產業、公司、建築種類（資料在 data/industries.json、companies.json、buildings.json）
import { BUILDINGS, COMPANIES, INDUSTRIES } from '../data';
import type { Building, Company } from '../core/types';

/** 產業：代號 → [顏色, 名稱] */
export const IND: Record<string, [color: string, name: string]> = Object.fromEntries(
  Object.entries(INDUSTRIES).map(([k, v]) => [k, [v.color, v.name] as [string, string]]),
);

/** 公司：[名稱, 產業, 現價, 前收]（遊戲中會改股價） */
export const COMP: Company[] = COMPANIES.map((c): Company => [c.name, c.industry, c.price, c.price]);

/** 開局股價（算大盤指數用） */
export const INIT: number[] = COMP.map(c => c[2]);

/** 建築種類：租金倍率 rate（× 股價）、造價倍率 mul（× 股價） */
export const BT: Building[] = BUILDINGS.map(b => ({ ...b }));

/** 每家公司目前的建築等級（BT 的索引，擴建時會改） */
export const BTYPE: number[] = COMPANIES.map(c => BT.findIndex(b => b.k === c.building));

/** 開局時每家公司原本的建築（地圖預設，不算進任何人的淨值） */
export const BTYPE0: readonly number[] = [...BTYPE];
