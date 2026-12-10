// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ---------- 回合與規則 ---------- */
let cur = 0, busy = false, auto = false, day = 1, waiting = false;
let MAXDAY = 20;
/* ===== 破關條件：開局選模式與局長 ===== */
let SPD = 1;

/* ===== 行情、持股、董事長 ===== */
// 開局持股：讓幾家公司先有董事長
[[0,0,25],[2,2,22],[5,1,30],[7,3,24],[10,1,22],[12,2,20],[15,3,26],[17,0,21],[19,2,23],[16,0,5]].forEach(([id, i, q]) => { PL[i].hold[id] = q; PL[i].cost[id] = q * COMP[id][2]; });
COMP.forEach((_, id) => { placeBuilding(id); updateChair(id, true); });

/* ===== 新聞與行情 ===== */
let nextNews = pickNews();
