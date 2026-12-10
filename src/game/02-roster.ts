// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ---------- 角色庫：8 位可選角色，各有專屬能力 ---------- */
const ROSTER = structuredClone(CHARACTERS);
const abOf = i => ROSTER[PL[i].cid].ab;
const PL = [0, 1, 2, 3].map(cid => ({ cid, name: ROSTER[cid].name, col: ROSTER[cid].col }));
const PFRESH = () => ({ jail: 0, hosp: 0, slow: 0, double: false, nofee: false, taxfree: false, quizx2: false, nosalary: false, crypto: 0, shorts: [], bonds: [], qok: 0, one: false, nocard: 0, nobuy: false, quizfail: false, tollx2: false, out: false, fut: 0, futM: 0, bondU: 0, coin: 0, futPnl: 0 });
PL.forEach(p => Object.assign(p, { cash: 5000, hold: {}, cost: {}, cards: [], opts: [], loan: 0, guard: false, margin: false, fixed: 0, frozen: 0, orders: 3, streak: 0, dep: 0, bet: null, gachaUsed: false }, PFRESH()));
