# 金融大富翁（暫定）

Wei Studio 開發中的 3D 卡通小鎮金融大富翁：買股票當董事長、用金融卡和特殊卡對戰、答金融知識題，單人對戰電腦。

- 技術：Three.js 0.160 + Vite + TypeScript
- 建置結果：**單一 HTML 檔**（`dist/index.html`），雙擊或放到任何網頁空間就能玩
- 目前版本：v0.8（第 3 階段重構：由單一 HTML 檔拆成模組與資料檔）

## 快速開始

```bash
npm install
npm run dev        # 開發模式：http://localhost:5173，存檔後瀏覽器自動重新載入
npm run build      # 資料檢查 → 建置 dist/index.html
npm run typecheck  # TypeScript 型別檢查
npm run check:data # 只檢查 src/data/*.json
```

## 專案結構

```
index.html              頁面外殼（HUD、按鈕、彈窗容器）
src/main.ts             進入點：載入樣式與遊戲主程式
src/styles/*.css        樣式
src/data/*.json         ★ 遊戲內容資料（改這裡就能加內容）
src/data/types.ts       資料格式的型別定義
src/data/index.ts       讀入 JSON 並套上型別
src/game/NN-*.ts        遊戲主程式（依檔名順序執行）
scripts/validate-data.mjs  資料檢查
tests/                  自動測試（Playwright）
tools/migrate.mjs       一次性遷移工具（由舊版單檔拆出，僅供追溯）
legacy/                 重構前的單檔版本（對照用）
```

### 遊戲主程式 `src/game/`

| 檔案 | 內容 |
|---|---|
| 00-core | 3D 場景、燈光、共用工具 |
| 01-board | 80 格地圖、公司與產業設定 |
| 02-roster | 8 位可選角色 |
| 03～07 | 地面運河、建築、世界地標、中央金融樂園、島上行人 |
| 08-characters | Q 版角色模型與頭像 |
| 09-dice-camera | 骰子、浮動文字、鏡頭跟隨 |
| 10-rules-market | 破關條件、行情、持股、董事長、收盤新聞 |
| 11-cards | 金融卡與特殊卡效果 |
| 12-quiz | 知識挑戰（難度依遊戲進度調整） |
| 13-ui-landing | 對話泡泡、彈窗、行情面板、落點處理 |
| 14-ai | 電腦對手策略、擲骰台詞與動作 |
| 15-abilities | 角色選擇、角色能力、破產、AI 難度、事件紀錄、畫質 |
| 16-turn | 收盤結算與回合流程 |
| 17-park-build | 金融樂園設施、蓋建築 |
| 18-save-audio | 存檔、自動存檔、設定、音樂音效 |
| 19-menu-title | 選單、標題畫面、效能合併 |
| 20-codex-assets | 卡片圖鑑、玩家資產面板 |
| 21-npc | 五位 NPC |
| 22-guide | 新手指引與互動導覽 |
| 23-sim | 模擬模式（`?sim=1`，平衡測試用） |
| 24-charts | 股價走勢圖 |
| 25-products | 指數期貨、公債、泡泡幣 |
| 26-campaign | 關卡挑戰（目標判定函式 `CAMP_GOALS`） |
| 27-victory | 角色專屬勝利動畫 |
| 28-loop | 每格畫面更新 |

> 這些檔案在建置時會**依檔名順序串接成同一個模組**（見 `vite.config.ts` 的 `gameParts`），所以彼此共用變數，執行結果和舊版單檔完全相同。
> 這是為了安全重構的第一步；之後可以一檔一檔改成有 `import`/`export` 的獨立模組並補上型別（目前檔頭有 `// @ts-nocheck`）。
> 新增檔案時，用兩位數編號決定執行順序。

## 加內容不用改程式：`src/data/`

| 檔案 | 內容 | 怎麼加 |
|---|---|---|
| `quiz.json` | 知識題庫（200 題） | 加一筆 `{ level: 1~3, topic, q, options: [正確, 錯1, 錯2, 錯3], explain }`，選項會自動打亂 |
| `news.json` | 收盤新聞 | `{ title, effect: { semi: 0.05, all: -0.01 } }`，產業代號見 `industries.json` |
| `companies.json` | 30 家公司 | 改名稱、產業、開局股價、建築外觀（數量固定 30，對應地圖格） |
| `cards.json` | 50 張卡牌的名稱、說明、顏色、圖示 | 只改文字和外觀；新卡片的**效果**仍要寫程式（11-cards） |
| `characters.json` | 8 位角色的外觀、台詞、能力說明 | 台詞可隨意增減；能力代號 `ab` 對應程式中的規則 |
| `npcs.json` | 5 位 NPC | 名稱、顏色、台詞、說明 |
| `campaign.json` | 10 個關卡 | 天數、電腦難度、目標數值、故事、提示；`goal` 代號對應判定方式 |
| `industries.json`、`buildings.json` | 產業顏色、建築服務費與造價倍率 | 直接改數字即可調整平衡 |

改完執行 `npm run check:data`，格式有誤會列出是哪一筆、哪個欄位。

## 測試

需要 Python 3 與 Playwright：`pip install playwright && python -m playwright install chromium`

```bash
npm run build
python3 tests/smoke_test.py                 # 冒煙測試：載入、無錯誤、可開局
python3 tests/victory_test.py               # 8 位角色＋電腦獲勝＋關卡破關的勝利動畫（約 15 分鐘）
python3 tests/victory_test.py --only 0,4    # 只測部分角色
python3 tests/simrun.py 80 sim.jsonl 8820   # 平衡模擬 80 局
python3 tests/analyze.py sim.jsonl          # 模擬結果分析：角色勝率、破產率、座位勝率
```

**重構一致性測試**（只用在「不改規則」的重構）：同一個亂數種子下，舊版單檔和新版各跑一局模擬，結果必須完全相同。

```bash
npm run build:nomin                                   # 不壓縮建置到 /tmp/fm-nomin
python3 tests/parity_test.py /tmp/fm-nomin/index.html # 預設和 legacy/ 的 v0.7 比對
```

推上 GitHub 後，`.github/workflows/ci.yml` 會自動跑資料檢查、型別檢查、建置、冒煙測試與部分勝利動畫測試，建置好的 `index.html` 可在 Actions 頁面下載。

## 開發中的網址參數

- `?sim=1`：模擬模式（不渲染畫面，供平衡測試）
- `window.__t`、`window.__demo`：測試用掛鉤
