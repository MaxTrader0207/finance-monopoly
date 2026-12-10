// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { CHARACTERS } from '../data';

export const ROSTER = structuredClone(CHARACTERS);

export const PL = [0, 1, 2, 3].map(cid => ({ cid, name: ROSTER[cid].name, col: ROSTER[cid].col }));

export const PFRESH = () => ({ jail: 0, hosp: 0, slow: 0, double: false, nofee: false, taxfree: false, quizx2: false, nosalary: false, crypto: 0, shorts: [], bonds: [], qok: 0, one: false, nocard: 0, nobuy: false, quizfail: false, tollx2: false, out: false, fut: 0, futM: 0, bondU: 0, coin: 0, futPnl: 0 });
