# 金融大玩家

Wei Studio 開發中的 3D 卡通小鎮金融桌遊《金融大玩家》：買股票當董事長、用金融卡和特殊卡對戰、答金融知識題，單人對戰電腦。

- 技術：Three.js 0.160 + Vite + TypeScript
- 建置結果：**單一 HTML 檔**（`dist/index.html`），雙擊或放到任何網頁空間就能玩
- 目前版本：v0.18.3（角色對話泡泡改用 HTML：完整顯示不截斷、自動換行、永遠在畫面內、避開介面元件與其他泡泡）
- v0.18.2：陰影跟著鏡頭走：範圍依鏡頭距離分級、中心對齊陰影貼圖格線，鏡頭移動時樹影不再閃動，陰影也更清楚
- v0.18.1：樹木 8 種造型；修正陰影閃動：normalBias、樹葉不接收陰影、陰影範圍貼合整個城市、鏡頭停穩不再微動；陰影貼圖 高 4096／中 2048
- v0.18：小遊戲增為 5 款：新增複利比一比、詐騙識破王；新增 2 個小遊戲關卡「交易特訓班」「全能交易員」，關卡共 22 關；成就 22 個
- v0.17：新增 3 格交易小遊戲（低買高賣、漲跌猜猜看、需要還是想要），取代 3 格新聞
- v0.16：成就系統、CI 平行化、能源區加溫、普通難度少針對真人
- v0.15：關卡過關率模擬與門檻調整、難度驗證與積極難度強化
- v0.14：卡片稀有度、防火牆擋 2 次、關卡 20 關、題庫分工、單一公司新聞
- v0.13：後手補償、新聞 60 則、命運 30 種、Robo 財經快問加成
- v0.12：地圖擴大為 90 格，新增 10 格財經快問
- v0.11：走外環的環城巡禮獎金
- v0.10：地圖重排，金融公司 7→10 家並移到熱區；每格被踩次數統計
- v0.9：建築價值算進淨值；省電模式與自動降畫質
- v0.8：第 3 階段重構，由單一 HTML 檔拆成模組與資料檔；遊戲規則核心已全部是有型別的獨立模組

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
src/core/               共用型別（types.ts）、玩家與角色庫（state.ts）、共用狀態存取點 G（game.ts）、小工具（util.ts）
src/board/              ★ 地圖格局（90 格、座標換算）與走法（外環與捷徑）
src/market/             ★ 股市：持股、董事長、融資（economy）、收盤新聞（news）、破關條件（goal）、行情面板（panel）
src/turn/               ★ 回合流程：擲骰移動、落點處理、破產、擲骰動作、回合結束、收盤結算、遊戲結束
src/characters/         ★ 角色模型與玩家資訊列、角色能力、角色選擇畫面
src/ui/                 ★ 彈窗、事件紀錄、畫質設定
src/minigame/           ★ 交易小遊戲 5 款（低買高賣、漲跌猜猜看、需要還是想要、複利比一比、詐騙識破王），真人實際操作、電腦依難度模擬成績
src/quiz/               ★ 知識挑戰（分難度抽題、獎金＋金融卡）與財經快問（答對／答錯有機會影響現金）
src/npc/                ★ 五位 NPC：模型、登場與離場、相遇效果、玩家閒聊
src/scene/              ★ 3D 場景：渲染器與燈光、地面與格子、建築、地標、金融樂園、行人與遊船、骰子與浮動文字
src/cards/              ★ 卡牌模組
src/ai/                 ★ 電腦對手模組
src/game/NN-*.ts        其餘遊戲主程式（依檔名順序串接執行，逐步搬成模組中）
scripts/validate-data.mjs  資料檢查
tests/                  自動測試（Playwright）
tools/migrate.mjs       一次性遷移工具（由舊版單檔拆出，僅供追溯）
tools/extract-module.mjs 把 src/game/ 裡的宣告搬成獨立模組
tools/link-modules.mjs  模組之間改成直接 import，並檢查 Game 介面
tools/gen-glue.mjs      產生 00-core.ts 裡的模組銜接與 bindGame 程式
legacy/                 重構前的單檔版本（對照用）
```

### 遊戲主程式 `src/game/`

| 檔案 | 內容 |
|---|---|
| 00-core | 匯入所有模組（自動產生）、`bindGame`、`$` |
| 02-roster | 補齊玩家初始欄位（角色庫與玩家陣列已搬到 `src/core/state.ts`） |
| 06-park | 樂園狀態變數 `marketMood`、`balloonDay`（樂園模型已搬到 `src/scene/park.ts`） |
| 09-dice-camera | 鏡頭跟隨對象 `follow`（骰子與浮動文字已搬到 `src/scene/fx.ts`） |
| 10-rules-market | 回合狀態變數（cur、day、busy…）、開局持股、第一則新聞（規則已搬到 `src/market/`） |
| 11-cards | 開局示範手牌（卡牌邏輯已搬到 `src/cards/`） |
| 14-ai | 擲骰前台詞、對話泡泡、專屬擲骰動作（AI 策略已搬到 `src/ai/`） |
| 16-turn | 擲骰與自動按鈕（流程已搬到 `src/turn/`） |
| 17-park-build | 金融樂園設施、蓋建築 |
| 18-save-audio | 存檔、自動存檔、設定、音樂音效 |
| 19-menu-title | 選單、標題畫面、效能合併 |
| 20-codex-assets | 卡片圖鑑、玩家資產面板 |
| 21-npc | NPC 停留時間變數（NPC 已搬到 `src/npc/`） |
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

## 獨立模組（★ 標記的資料夾）

| 檔案 | 內容 |
|---|---|
| `core/util.ts` | 金額格式 `fmt`、補間動畫 `tween`、等待 `wait`（套用遊戲速度、模擬模式立即完成）、提示訊息 `toast` |
| `board/path.ts` | 下一格 `next`：外環與木橋捷徑的分岔、匯合 |
| `market/economy.ts` | 手續費與證交稅、流通股數、持股市值 `stockVal`、淨值 `worth`、融資與斷頭 `marginCall`、大盤指數、董事長 `updateChair`、買賣股票 `give`／`sellShares` |
| `market/news.ts` | 收盤新聞抽選與套用（單日漲跌 ±10%） |
| `market/goal.ts` | 四種獲勝方式 `MODES`、局長 `LENS`、本局設定 `CFG`、勝負判定 `checkWin`、目標列與開新局畫面 |
| `scene/core.ts` | 渲染器、場景、鏡頭與滑鼠控制、燈光，建模小工具（材質 `M`、畫布貼圖 `canvasTex`、合併網格 `mergeLocal`） |
| `scene/ground.ts` | 草地、道路、運河、中央小島、80 個格子（公司格貼圖會隨股價重畫） |
| `scene/buildings.ts` | 店面／辦公大樓／百貨公司／摩天大樓 `placeBuilding`、董事長旗子、樹、路燈、住宅、雲、飛鳥、3D 標籤尺寸上限 |
| `scene/landmarks.ts` | 世界地標（開局隨機）、大盤指數與中央看板 |
| `scene/park.ts` | 中央金融樂園的設施模型與可點擊名牌、警察局、醫院、監獄 |
| `scene/pedestrians.ts` | 島上行人與小狗、樂園設施動畫、運河遊船 |
| `scene/fx.ts` | 骰子、浮動文字與金幣 `pop`、開局鏡頭位置 |
| `board/layout.ts` | 棋盤格局 `RING`／`SHORT`、90 格 `tiles`、座標換算 `wp` |
| `market/companies.ts` | 產業 `IND`、公司 `COMP`、建築種類 `BT`、各公司建築等級 `BTYPE` |
| `characters/model.ts` | 8 位角色模型、玩家位置 `where`／`spot`、頭像、玩家資訊列 `hud` |
| `core/state.ts` | 角色庫 `ROSTER`、4 位玩家 `PL`、每局重設的玩家狀態 `PFRESH` |
| `ui/dialog.ts` | 彈窗 `ask`（模擬模式直接回傳主要按鈕）、角色頭上短句 `say` |
| `ui/event-log.ts` | 事件紀錄 `logEv`、紀錄面板 |
| `ui/graphics.ts` | 畫質設定 `applyGfx` |
| `characters/abilities.ts` | 能力代號 `abOf`、小莉的幸運星 `luckyDraw` |
| `characters/select.ts` | 角色選擇畫面 `selectChar` |
| `market/panel.ts` | 行情面板：買賣、融資買進、擴建、走勢圖入口 |
| `turn/landing.ts` | 落點處理 `landOn`：公司格服務費與認購、新聞、命運、稅務局、銀管會、知識挑戰、財經快問、抽卡、警察局、醫院、金融樂園… |
| `turn/bankruptcy.ts` | 欠款處理 `settleDebt`（定存 → 急售股票 → 變現商品）、破產出局 `bankrupt` |
| `turn/roll-fx.ts` | 後加入角色的專屬擲骰動作、快速擲骰、是否快轉 |
| `quiz/quiz.ts` | 題目 `QUIZ`、難度設定 `QLV`、依進度選難度 `pickLevel`、抽題 `nextQuiz`、答題 `quiz` |
| `npc/model.ts` | NPC 3D 模型與頭上名牌 |
| `npc/lifecycle.ts` | NPC 設定 `NPC_DEF`、場上 NPC `npcs`、登場 `spawnNPC`、離場 `removeNPC`、移動、每格更新 `npcTick` |
| `npc/meet.ts` | 碰到 NPC 的效果 `npcMeet` |
| `npc/chatter.ts` | 玩家角色隨機閒聊 |
| `ai/difficulty.ts` | 電腦難度參數 `AIP`、本局難度 `aip()` |
| `turn/turn.ts` | 真人準備 `readyHuman`、一回合 `turn`、回合結束 `endTurn`、收盤 `closeDay`、遊戲結束 `gameOver` |
| `cards/catalog.ts` | 卡牌清單與分類（`CARD`、`FIN_KEYS`、`ATK_KEYS`、`HAND_MAX`）、圖示與底色 |
| `cards/rules.ts` | 公平開局發牌 `dealStart`、抽牌 `drawCard`、能否使用 `cardOk`、`others`、`mostHeld` |
| `cards/effects.ts` | 金融卡效果 `useCard`、特殊卡效果 `attack`，以及選公司、調股價、瞬移、送監獄／醫院 |
| `cards/hand-ui.ts` | 畫面下方手牌 `renderHand`、點卡片後的選單 `cardMenu` |
| `ai/strategy.ts` | 擲骰前行動 `aiPre`、特殊卡評分 `atkScore`／出手 `aiAttack`、金融卡判斷 `aiFinCards`、遙控骰子落點 `tileScore`／`bestDice` |

這些模組以 TypeScript 嚴格模式撰寫，`npm run typecheck` 會檢查。模組之間直接 `import`；還在串接片段裡的共用狀態（玩家 `PL`、股價 `COMP`、回合 `cur`、彈窗 `ask`…）透過 **`G`** 取得：

- `src/core/game.ts` 定義 `Game` 介面（每個共用名稱的型別與說明），`G` 是它的實例。
- `src/game/00-core.ts` 在啟動時呼叫 `bindGame({...})`，每個屬性都是 getter，永遠取到最新值；被其他片段包裝過的函式（例如模擬模式包裝的 `useCard`）也一樣。
- 會被其他片段「包裝」的函式（`closeDay`、`endTurn`、`gameOver`、`checkWin`、`renderGoal`、`goalBody`、`useCard`、`npcMeet`，清單在 `tools/wrapped.json`），模組之間也一律經由 `G` 呼叫，確保走勢圖、商品、模擬模式、勝利動畫加上的功能都會執行。
- 串接片段那一側，則從模組取出同名常數繼續使用，所以其他片段不用改。
- `npm run typecheck` 也會檢查 `Game` 介面是否剛好列出模組實際用到的名稱。

**載入順序**：`src/scene/`、`board/layout`、`market/companies`、`characters/model` 這 10 個模組在載入時就會建立 3D 場景（並用到亂數，例如隨機挑地標），所以必須照原本的順序執行，清單在 `tools/load-order.json`。
- `00-core.ts` 最前面依序 `import` 這些模組。
- 前面的模組不能直接 `import` 後面的模組（否則 ES 模組會先執行後面那個），改經由 `G` 在執行時取得。
- 這些模組載入時不能使用 `G`（那時 `bindGame` 還沒執行）。
- `npm run typecheck` 會用 `tools/check-load-order.mjs` 檢查以上規則。

**之後要搬其他區塊**（例如 NPC、存檔、關卡）：
1. 寫搬移計畫 JSON（哪些宣告搬到哪個檔、`known` 列出既有模組的匯出），執行 `node tools/extract-module.mjs plan.json`
2. `node tools/link-modules.mjs --write`：模組之間改成直接 import，印出仍需經由 G 的名稱（載入時會執行程式的區塊用 `chunks` 整檔搬移，並加進 `tools/load-order.json`）
3. `node tools/gen-glue.mjs`：重新產生 00-core 的模組銜接與 bindGame
4. 補型別、更新 `Game` 介面，跑 `npm run typecheck`
5. 用一致性測試確認行為和 v0.7 相同

## 加內容不用改程式：`src/data/`

| 檔案 | 內容 | 怎麼加 |
|---|---|---|
| `quiz.json` | 知識挑戰題庫（178 題，專注市場知識：股票、衍生品、財報、台股制度、總經、風險、基金 ETF、債券、技術分析、加密） | 加一筆 `{ level: 1~3, topic, q, options: [正確, 錯1, 錯2, 錯3], explain }`，選項會自動打亂 |
| `achievements.json` | 成就（20 個） | `{ id, icon, name, desc, need? }`；id 不要改（之後對應 Steam 成就），need 是累計型的目標次數；觸發條件寫在 `src/game/29-achievements.ts` 和各模組的 `achUnlock`／`achAdd` |
| `fate.json` | 命運事件（30 種） | 加一筆 `{ text, cash }`（固定金額）、`{ text, pct, min, max }`（現金比例）、`{ text, shares, ind? }`（送股）或 `{ text, card: true }`（抽金融卡）；小莉只會抽到不扣錢的事件 |
| `minigames.json` | 小遊戲題材：`budget`（需要還是想要的開銷，need=true 是需要）、`clues`（漲跌猜猜看的消息，up=true 是利多）、`scam`（詐騙識破王的訊息，scam=true 是詐騙）；複利比一比的題目是隨機產生的 | 加一筆 `{ t, need }`、`{ t, up }` 或 `{ t, scam }` |
| `finq.json` | 財經快問題庫（44 題，專注生活理財：預算、儲蓄、信用卡、貸款、保險、防詐、租屋、網購、退休） | 加一筆 `{ topic, q, options: [正確, 錯1, 錯2, 錯3], explain, good, bad }`；good／bad 是答對賺錢、答錯賠錢時的情境（後面會自動接「賺到／賠掉 $金額」） |
| `news.json` | 收盤與突發新聞（90 則，其中 30 則只影響單一公司） | `{ title, effect: { semi: 0.05, all: -0.01 }, co: { "芯星球": 0.08 } }`；effect 是產業／大盤，co 是單一公司（用公司名稱，可省略）；產業代號見 `industries.json` |
| `companies.json` | 33 家公司 | 改名稱、產業、開局股價、建築外觀（第 N 筆對應地圖上的 `cN` 格；新增公司要同時在 `src/board/layout.ts` 的 RING 放一格，`npm run check:data` 會檢查） |
| `cards.json` | 50 張卡牌的名稱、說明、顏色、圖示、稀有度 | `rarity`：C 普通（權重 6）、R 稀有（3）、L 傳說（1），`weight` 可單獨覆蓋（防火牆 10）；`nodraw` 表示不會被抽到（擋過一次的防火牆）；只改文字和外觀；新卡片的**效果**仍要寫程式（`src/cards/effects.ts`） |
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
python3 tests/cards_ui_test.py              # 卡牌介面：點手牌使用金融卡、選公司、對電腦用特殊卡
python3 tests/market_ui_test.py             # 行情與落點：買股、賣股、融資買進、走到公司格九折認購
python3 tests/quiz_npc_ui_test.py           # 知識挑戰答對／答錯、NPC 登場、財氣哥與多頭哥效果
python3 tests/building_worth_test.py        # 建築算進淨值：蓋房子淨值不變、隨股價浮動、換董事長跟著換人
python3 tests/achievements_test.py          # 成就：成就頁、各種觸發條件、累計進度、重新整理後保留
python3 tests/talk_test.py                  # 對話泡泡：桌機／手機橫向／手機直向，角色站在地圖各處時台詞都完整顯示、不被介面擋住
python3 tests/minigame_test.py              # 交易小遊戲：5 款用真的介面玩一遍、計分公式、電腦成績範圍
python3 tests/depth_test.py                 # 卡片稀有度與抽卡機率、防火牆擋 2 次、單一公司新聞
python3 tests/campaign_test.py              # 關卡模式：22 關逐一開局、新目標類型判定、舊進度轉換、交易特訓
python3 tests/rules_misc_test.py            # 開局後手補償與金小姐加成、嗶嗶經過起點補給、舊存檔格子對應
python3 tests/fate_news_test.py             # 命運 30 種逐一觸發、小莉不扣錢、新聞 60 則都能套用
python3 tests/finq_test.py                  # 財經快問：10 格、出題、答對／答錯金額範圍、題目袋存檔
python3 tests/tour_test.py                  # 環城巡禮：岔路視窗、外環接回領獎金、木橋接回不領、存檔
python3 tests/save_quiz_test.py             # 存檔：題目袋存檔／讀檔後一致、不重複出題、舊存檔相容
python3 tests/perf_test.py                  # 效能機制：?perf=1 面板、卡頓自動降畫質並記住、省電模式
python3 tests/simrun.py 80 sim.jsonl 8820   # 平衡模擬 80 局
python3 tests/analyze.py sim.jsonl          # 模擬結果分析：角色勝率、破產率、座位勝率
python3 tests/campsim.py 30 camp.jsonl 8731 [1號位難度] [關卡 1-20]   # 關卡過關率模擬（電腦扮演想過關的玩家）
python3 tests/campsim.py --report camp.jsonl # 各關過關率、破產率、平均過關日
P0AI=normal python3 tests/simrun.py 200 out.jsonl 8736 hard   # 1 號位用普通難度、對手用積極，驗證難度差距
python3 tests/seat_stats.py sim.jsonl       # 依座位：相對淨值（第 3／10 天與最終）、服務費收付、被攻擊、董事長數（NOBIAS=1 可關掉電腦偏好攻擊 1 號位）
python3 tests/tile_stats.py sim.jsonl       # 每格被踩次數、各產業每家被踩次數與服務費、分岔選擇
```

**重構一致性測試**（只用在「不改規則」的重構）：同一個亂數種子下，舊版單檔和新版各跑一局模擬，結果必須完全相同。

```bash
npm run build:nomin                                   # 不壓縮建置到 /tmp/fm-nomin
python3 tests/parity_test.py /tmp/fm-nomin/index.html # 預設和 legacy/ 的 v0.7 比對
python3 tests/parity_test.py /tmp/fm-nomin/index.html legacy/town-v0.7-single.html 11,12 1,2,3,6 hard  # 指定種子、角色、難度
python3 tests/visual_parity.py /tmp/fm-nomin/index.html  # 3D 畫面比對（舊版／新版／差異三欄圖；只有會動的物件不同）
```

推上 GitHub 後，`.github/workflows/ci.yml` 會自動跑資料檢查、型別檢查、建置、冒煙測試與部分勝利動畫測試，建置好的 `index.html` 可在 Actions 頁面下載。

## 平衡紀錄

- **淨值含建築**：淨值＝現金＋定存＋股票－融資＋期貨／公債／泡泡幣＋建築。建築價值只算遊戲中加蓋的部分（地圖原本的建築不算），照目前股價計算，歸目前的董事長；所以蓋房子當下淨值不變，之後收更多服務費才是賺到的。比例由 `src/market/economy.ts` 的 `BUILD_KEEP` 調整。
- **角色平衡（v0.9.1）**：以 320 局模擬為一輪、看各角色「淨值減該局平均」，誤差約 ±450。調整：阿發 打工 $50→$25、薪水 $700→$600；阿凱 賣股免證交稅、電腦版更積極用 8 折認購（他的「下單 4 次」只限制真人，電腦本來就不限，所以電腦版另外補強）；小莉 多抽卡機率 50%→60%；嗶嗶 手牌滿時外星補給改領 $250。最後一輪 8 位角色相對淨值都在 −330～+590 之間（都在 1.3 個誤差內），勝率 17～30%。金小姐連續幾輪略低（約 −250），之後可再觀察。
- **地圖與金融區（v0.10）**：`tests/tile_stats.py` 統計每格被踩次數（模擬時記錄 land／tollBy／fork）。舊地圖第 10～41 格會被木橋捷徑跳過，每格每局只被踩約 0.84 次（分岔前上排 1.55 次），金融區 7 家全在這段，每家每局服務費只有 $184。新增 3 家金融公司（證券鷹、基金鹿、金控龍）放在熱區、金庫貓和晶光羽對調，金融公司擴到 10 家，每家每局被踩 0.85→1.10 次、服務費 $184→$373；另把能源的氫氣球和網路的雲朵站對調。能源區仍最冷（0.91 次、$216），之後可再調整。
- **財經快問與 90 格地圖（v0.12）**：棋盤 19×16 → 21×18，外環每邊多 2 格、木橋多 2 格，新增的 10 格都是財經快問（`src/quiz/finq.ts`，題庫 `finq.json`）。答對 50% 機會 +$100～$300、答錯 50% 機會 −$100～$300（`FQ_GOOD_P`／`FQ_BAD_P`／`FQ_MIN`／`FQ_MAX`）。Robo 的高答對率只用在知識挑戰；嗶嗶答錯不賠。320 局：每局約 8 題（每人 2 題），答對率 60%，每局全場淨加約 $240。地圖變大後每局服務費略降、破產局 50→45。嗶嗶在大地圖連續三輪偏弱（−900～−1,500）。
- **嗶嗶加強（v0.12.1）**：「查稅通知」「報警」「銀管會檢舉」對他無效（電腦也不會對他出這三張）；經過起點的外星補給改為 $200＋一張金融卡（手牌滿改領 $450，`ALIEN_BONUS`／`ALIEN_CASH`）。320 局：相對淨值 −1,542 → −129，破產率 7.3% → 3.1%。Robo 在財經快問改成一般答對率後連兩輪偏低（−401、−939），之後觀察。
- **環城巡禮（v0.11）**：在岔路選外環、走到下排接回點可領 $300＋沿途（會被木橋跳過的那段）每家有持股的公司 $30。電腦沿途持股越多越想走外環（基本 55%，每家 +4%，最多 85%）。320 局結果：選外環 50%→63%，第 10～41 格每格每局被踩 0.84→0.94 次，能源每家服務費 $216→$234。獎金在 `src/turn/turn.ts` 的 `TOUR_BASE`／`TOUR_PER`。
- **座位差距（v0.13 已處理）**：`tests/seat_stats.py` 依座位統計後找到原因——開局地圖上的公司都沒主人，先擲骰的人第一圈先搶到公司，第 3 天時 3、4 號位平均落後 $350／$540；1 號位的優勢則被「電腦偏好攻擊 1 號位（真人）」抵掉（被攻擊次數是別人的 2.4 倍）。加上後手補償 `SEAT_BONUS`＝[0, 0, $300, $500] 後，第 3 天各座位差距都在誤差內（−63～+91）。最終淨值 2 號位兩輪為 +183、+968，之後持續觀察。
- **v0.16**：普通難度針對真人的攻擊加權 5 → 2（1 號位相對淨值 −1,031 → −213，被攻擊損失 $524 → $454）；光合葉、浪潮能、太陽橘開局升級為辦公大樓（能源每家每局服務費 $205 → $248）；所有難度的電腦用了內線消息卡後都會依明天新聞（含單一公司）買賣。同輪有人破產的局 12% → 18%，嗶嗶 −848（約 2 個誤差），之後觀察。
- **小遊戲關卡（v0.18）**：第 13 關「交易特訓班」（12 天內小遊戲累計賺 $600）、第 19 關「全能交易員」（18 天內 5 款小遊戲都各賺到一次錢）；這兩關每 3 天收盤後有一場「交易特訓」。模擬玩家以接近真人的實力（0.75）玩小遊戲，各 30 局過關率 47%、53%。舊版 20 關的星星會自動換到新編號（第 13 關以後往後挪）。
- **關卡過關率與難度（v0.15）**：`tests/campsim.py` 讓電腦扮演「想過關的玩家」（答題關走木橋、巡禮關走外環、集中買同產業、買公債／期貨、存現金關把資產換成現金等），每關 30 局。依結果調整了 17 關的門檻（例如：擲骰平均 3.5 步、繞一圈約 21 天，巡禮關改為 1 次；讓對手破產太看運氣，改為「特殊卡造成損失」；排名第一的關卡在實力相當時只有約 25% 機會，部分改為前 2 名）。最終過關率：1～5 關 55～100%、6～10 關 30～67%、11～15 關 35～87%、16～20 關 17～80%（產業霸主類關卡因模擬玩家買股很積極，過關率偏高）。
- **難度驗證（v0.15）**：1 號位用普通難度，對手分別用溫和／普通／積極各 200～320 局：勝率 34%／21%／14.5%。原本的積極難度只是更常攻擊，自己也常融資爆掉，勝率和普通一樣（22%）；調整後積極難度融資機率 80%→50%、答對率 65%→75%、每回合 80% 機率搶先依明天新聞布局（`peek`），並且電腦開局多 $1,000（`HARD_BONUS`）。
- **玩法深度（v0.14）**：卡片分普通／稀有／傳說（權重 6／3／1），防火牆權重 10 且可擋 2 次；財經快問改為生活理財、知識挑戰專注市場知識（理財、防詐 22 題移到財經快問）；新增 30 則單一公司新聞；關卡 10 → 20 關（新目標：財經快問、環城巡禮、現金、收服務費、產業霸主）。320 局：8 位角色相對淨值 −629～+763（誤差約 ±420），1 號位被攻擊損失 $608 → $524。
- **金小姐與 2 號位確認（v0.13.1）**：金小姐開局加成 $500 → $800（`RICH_BONUS`，集中在 `dealStart`）。640 局：金小姐 −73、各座位最終淨值 −54～+107（誤差 ±210），勝場 159／150／163／144；合併補償後 3 輪共 1,280 局，2 號位 +288 ±159，不顯著。同輪阿發 +681、老謝 −654（約 2 個誤差），之後觀察。
- **Robo 與阿發（v0.13）**：Robo 知識挑戰答對獎金 ×1.5（`ROBO_QUIZ`），財經快問刪去 1 個錯誤選項、答對一定賺錢（電腦答對率 +10%）：相對淨值 −1,019 → +607。阿發每天打工 $25 → $40（`SALARY_DAY`）：−748 → +19。同輪金小姐 −1,726、包租公 +1,253，之後觀察。
- **座位順序（v0.9 單輪）**：v0.9 跑 320 局（一般難度、隨機角色）座位勝率 1～4 號為 24.1%／28.0%／22.1%／25.7%，卡方 2.28（自由度 3，p≈0.5），看不出先手優勢，因此不加後手補償。改動回合規則後要重跑 `simrun.py` 再確認。

## 畫質與效能

- 畫質分 自動／高／中／低／省電（`src/ui/graphics.ts` 的 `GFX_SPEC`）：解析度倍率、陰影、飛鳥、路人數、金幣特效數、幀率上限、旗子等小動畫更新頻率。
- 自動：手機或窄螢幕從「中」開始；開局 6 秒後每 4 秒量一次平均 FPS，連續兩次低於 38 就降一級並提示，降過的級數存在 `localStorage`（`fm_gfxdrop`），下次直接用；在設定裡重新選「自動」會清除。
- 省電：限 30 FPS、關陰影、只留 2 個路人、金幣特效減為 3 枚。

## 開發中的網址參數

- `?sim=1`：模擬模式（不渲染畫面，供平衡測試）
- `?perf=1`：左上角顯示 FPS、畫質等級、Draw call、三角形數，用來在手機實機上測效能
- `window.__t`、`window.__demo`：測試用掛鉤
