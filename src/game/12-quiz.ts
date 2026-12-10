// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 金融知識題庫（規則已搬到 src/quiz/，題目在 data/quiz.json） ===== */
// 舊版抽題用的題目袋：目前出題改用 src/quiz 的分難度題目袋，這裡只為了讀取舊存檔時相容而保留
let quizBag = [];
