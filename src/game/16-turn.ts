// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 收盤：每輪 4 人走完 = 1 個交易日 ===== */

/* ===== 回合 ===== */
$('go').onclick = () => { if (cur === 0 && waiting && !busy) turn(); };
$('auto').onclick = () => { auto = !auto; $('auto').classList.toggle('on', auto); if (auto && cur === 0 && waiting && !busy) turn(); };
