// 一次性遷移工具：把 legacy 單檔 HTML 拆成 Vite 專案（保留供追溯，平常不需要再跑）
import fs from 'node:fs';
import * as acorn from 'acorn';
const ROOT = new URL('..', import.meta.url).pathname;
const html = fs.readFileSync(ROOT + 'legacy/town-v0.7-single.html', 'utf8');
const mod = html.match(/<script type="module">([\s\S]*?)<\/script>/);
let js = mod[1];
const ast = acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'module' });
const decl = name => { for (const n of ast.body) if (n.type === 'VariableDeclaration') for (const d of n.declarations) if (d.id.name === name) return { n, d }; throw new Error('no ' + name); };
const src = node => js.slice(node.start, node.end);
const ev = s => new Function('return (' + s + ')')();
const reps = [];   // [start, end, text]
const out = {};

// ---- 產業、公司、建築 ----
const IND = ev(src(decl('IND').d.init));
out.industries = Object.fromEntries(Object.entries(IND).map(([k, [color, name]]) => [k, { name, color }]));
const BT = ev(src(decl('BT').d.init));
out.buildings = BT;
const compInit = decl('COMP').d.init;                       // [...].map(c => (c.push(c[2]), c))
const COMP = ev(src(compInit.callee.object));
const BTYPE = ev(src(decl('BTYPE').d.init));
if (COMP.length !== BTYPE.length) throw new Error('COMP/BTYPE 長度不同');
out.companies = COMP.map(([name, industry, price], i) => ({ name, industry, price, building: BT[BTYPE[i]].k }));
reps.push([compInit.start, compInit.end, 'COMPANIES.map(c => [c.name, c.industry, c.price, c.price])']);
reps.push([decl('BTYPE').d.init.start, decl('BTYPE').d.init.end, 'COMPANIES.map(c => BT.findIndex(b => b.k === c.building))']);
reps.push([decl('BT').d.init.start, decl('BT').d.init.end, 'BUILDINGS.map(b => ({ ...b }))']);
reps.push([decl('IND').d.init.start, decl('IND').d.init.end, 'Object.fromEntries(Object.entries(INDUSTRIES).map(([k, v]) => [k, [v.color, v.name]]))']);

// ---- 新聞 ----
const NEWS = ev(src(decl('NEWS').d.init));
out.news = NEWS.map(n => { const o = { title: n.t, effect: n.e }; for (const k of Object.keys(n)) if (!['t', 'e'].includes(k)) o[k] = n[k]; return o; });
if (NEWS.some(n => Object.keys(n).some(k => !['t', 'e'].includes(k)))) throw new Error('NEWS 有額外欄位，需要處理');
reps.push([decl('NEWS').d.init.start, decl('NEWS').d.init.end, 'NEWS_DATA.map(n => ({ t: n.title, e: n.effect }))']);

// ---- 卡牌：先套用原本的「換色」處理，JSON 直接存最終顏色 ----
const CARD = ev(src(decl('CARD').d.init)), NEWCOL = ev(src(decl('NEWCOL').d.init));
for (const k of Object.keys(CARD)) { const c = CARD[k]; c.svg = c.svg.split(c.col).join('currentColor'); c.col = NEWCOL[k] || c.col; }
out.cards = CARD;
reps.push([decl('CARD').d.init.start, decl('CARD').d.init.end, 'structuredClone(CARDS)']);
{ const n = decl('NEWCOL').n; reps.push([n.start, n.end, '']); }
const tf = ast.body.find(n => n.type === 'ExpressionStatement' && src(n).startsWith('CARD_KEYS.forEach(k => { const c = CARD[k]; c.svg'));
reps.push([tf.start, tf.end, '// 卡牌顏色已直接寫在 data/cards.json']);

// ---- 題庫：原 50 題依原本規則標上難度與主題，和 150 題合併成同一格式 ----
const qInit = decl('QUIZ').d.init, QTOPIC = ev(src(decl('QTOPIC').d.init));
const base = ev(src(qInit.callee.object)).map(([q, o, e]) => ({ q, o, e }));
base.forEach(Q => { Q.lv = /價內|履約價|72 法則|VIX|ROE|殖利率」和/.test(Q.q) ? 2 : 1; Q.tp = (QTOPIC.find(([re]) => re.test(Q.q)) || [0, Q.q.includes('台股') ? '台股制度' : '股票'])[1]; });
const extra = ev(src(decl('QUIZ_EXTRA').d.init)).map(([lv, tp, q, o, e]) => ({ q, o, e, lv, tp }));
out.quiz = [...base, ...extra].map(Q => ({ level: Q.lv, topic: Q.tp, q: Q.q, options: Q.o, explain: Q.e }));
reps.push([qInit.start, qInit.end, 'QUIZ_DATA.map(x => ({ q: x.q, o: [...x.options], e: x.explain, lv: x.level, tp: x.topic }))']);
{ const n = decl('QUIZ_EXTRA').n; reps.push([n.start, n.end, '// 題庫已移到 data/quiz.json']); }
{ const n = decl('QTOPIC').n; reps.push([n.start, n.end, '']); }
for (const st of ast.body) { const s = src(st);
  if (st.type === 'ExpressionStatement' && (s.startsWith('QUIZ.forEach(Q => { Q.lv =') || s.startsWith('QUIZ_EXTRA.forEach('))) reps.push([st.start, st.end, '']); }

// ---- 角色、NPC ----
out.characters = ev(src(decl('ROSTER').d.init));
reps.push([decl('ROSTER').d.init.start, decl('ROSTER').d.init.end, 'structuredClone(CHARACTERS)']);
out.npcs = ev(src(decl('NPC_DEF').d.init));
reps.push([decl('NPC_DEF').d.init.start, decl('NPC_DEF').d.init.end, 'structuredClone(NPCS)']);

// ---- 關卡：資料進 JSON，判定函式留在程式（用 goal 代號對應）----
const GOAL_IDS = ['networth', 'quiz', 'chairs', 'skyscraper', 'stockvalue', 'diversify', 'futures', 'comeback', 'invasion', 'final'];
const campInit = decl('CAMP_LV').d.init; const goals = [];
out.campaign = campInit.elements.map((el, i) => { const o = { goal: GOAL_IDS[i] }, f = [];
  for (const p of el.properties) { const k = p.key.name;
    if (p.value.type === 'ArrowFunctionExpression') f.push(`${k}: ${src(p.value)}`); else o[k] = ev(src(p.value)); }
  goals.push(`  ${GOAL_IDS[i]}: { ${f.join(', ')} }`); return o; });
reps.push([campInit.start, campInit.end, 'CAMPAIGN.map(L => ({ ...L, ...CAMP_GOALS[L.goal] }))']);
const campDecl = decl('CAMP_LV').n;
reps.push([campDecl.start, campDecl.start, `// 每種關卡目標的判定方式（關卡文字與數值在 data/campaign.json，用 goal 代號對應）\nconst CAMP_GOALS = {\n${goals.join(',\n')}\n};\n`]);

// ---- 套用替換 ----
reps.sort((a, b) => b[0] - a[0]);
for (const [s, e, t] of reps) js = js.slice(0, s) + t + js.slice(e);
js = js.replace(/\n{3,}/g, '\n\n');

// ---- 資料檔 ----
for (const [k, v] of Object.entries(out)) fs.writeFileSync(`${ROOT}src/data/${k}.json`, JSON.stringify(v, null, 2) + '\n');

// ---- 依區段標記切成多個模組檔（建置時依檔名順序串接，執行結果與原單檔相同）----
const PARTS = [
  ['00-core', null], ['01-board', '/* ---------- 地圖格局'], ['02-roster', '/* ---------- 角色庫'], ['03-world-ground', '/* ---------- 地面、運河'],
  ['04-world-buildings', '/* ---------- 建築 ----------'], ['05-landmarks', '/* ---------- 世界地標'], ['06-park', '/* ---------- 中央金融樂園'],
  ['07-pedestrians', '/* ---------- 島上行人'], ['08-characters', '/* ---------- Q 版角色'], ['09-dice-camera', '/* ---------- 骰子'],
  ['10-rules-market', '/* ---------- 回合與規則'], ['11-cards', '/* ===== 金融卡 ====='], ['12-quiz', '/* ===== 金融知識題庫 ====='],
  ['13-ui-landing', '/* ===== 對話泡泡'], ['14-ai', '/* ===== AI 擲骰前行動'], ['15-abilities', '/* ===== 角色選擇＋角色專屬能力'],
  ['16-turn', '/* ===== 收盤：每輪'], ['17-park-build', '/* ===== 金融樂園：設施規則'], ['18-save-audio', '/* ===== 本機儲存'],
  ['19-menu-title', '/* ===== 選單：'], ['20-codex-assets', '/* ===== 卡片圖鑑'], ['21-npc', '/* ===== NPC：'], ['22-guide', '/* ===== 新手指引'],
  ['23-sim', '/* ===== 模擬模式'], ['24-charts', '/* ===== 獨立模組 4-2'], ['25-products', '/* ===== 獨立模組 4-3'], ['26-campaign', '/* ===== 獨立模組 4-4'],
  ['27-victory', '// ===== 4-5 角色專屬勝利'], ['28-loop', '/* ---------- 動畫 ----------'] ];
const pos = PARTS.map(([n, m]) => { if (!m) return 0; const i = js.indexOf(m); if (i < 0 || js.indexOf(m, i + 1) >= 0) throw new Error('標記不唯一或不存在：' + m); return js.lastIndexOf('\n', i) + 1; });
for (let k = 1; k < pos.length; k++) if (pos[k] <= pos[k - 1]) throw new Error('標記順序錯誤：' + PARTS[k][0]);
const HEAD = '// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。\n';
const DATA_IMPORT = "import { INDUSTRIES, BUILDINGS, COMPANIES, NEWS_DATA, CARDS, QUIZ_DATA, CHARACTERS, NPCS, CAMPAIGN } from '/src/data/index.ts';\n";
fs.rmSync(ROOT + 'src/game', { recursive: true, force: true }); fs.mkdirSync(ROOT + 'src/game');
PARTS.forEach(([n], k) => { let body = js.slice(pos[k], k + 1 < pos.length ? pos[k + 1] : js.length).replace(/^\n+/, '');
  if (k === 0) body = body.replace(/(import \{ mergeGeometries \}[^\n]*\n)/, `$1${DATA_IMPORT}`);
  fs.writeFileSync(`${ROOT}src/game/${n}.ts`, HEAD + body.trimEnd() + '\n'); });

// ---- CSS 與 HTML 外殼 ----
const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1].trim());
const CSSN = ['base', 'hud', 'panels', 'main'];
styles.forEach((s, k) => fs.writeFileSync(`${ROOT}src/styles/${String(k).padStart(2, '0')}-${CSSN[k] || 'extra' + k}.css`, s + '\n'));
let shell = html.replace(/<style[^>]*>[\s\S]*?<\/style>\s*/g, '').replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '')
  .replace(/<script type="module">[\s\S]*?<\/script>/, '<script type="module" src="/src/main.ts"></script>');
fs.writeFileSync(ROOT + 'index.html', shell);
fs.writeFileSync(ROOT + 'src/main.ts', styles.map((_, k) => `import './styles/${String(k).padStart(2, '0')}-${CSSN[k] || 'extra' + k}.css';`).join('\n') + "\nimport 'virtual:game';\n");
console.log('ok', Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Array.isArray(v) ? v.length : Object.keys(v).length])));
