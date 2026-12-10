// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ---------- 角色庫：8 位可選角色，各有專屬能力 ---------- */
PL.forEach(p => Object.assign(p, { cash: 5000, hold: {}, cost: {}, cards: [], opts: [], loan: 0, guard: false, margin: false, fixed: 0, frozen: 0, orders: 3, streak: 0, dep: 0, bet: null, gachaUsed: false }, PFRESH()));
