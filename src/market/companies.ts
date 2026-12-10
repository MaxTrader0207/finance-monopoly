// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { INDUSTRIES } from '../data';
import { BUILDINGS } from '../data';
import { COMPANIES } from '../data';

export const IND = Object.fromEntries(Object.entries(INDUSTRIES).map(([k, v]) => [k, [v.color, v.name]]));

// [名稱, 產業, 現價, 前收]
export const COMP = COMPANIES.map(c => [c.name, c.industry, c.price, c.price]);

export const INIT = COMP.map(c => c[2]);

// 建築種類：租金倍率 rate（× 股價），造價倍率 mul（× 股價）
export const BT = BUILDINGS.map(b => ({ ...b }));

export const BTYPE = COMPANIES.map(c => BT.findIndex(b => b.k === c.building));
