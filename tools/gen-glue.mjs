// 產生 src/game/00-core.ts 裡「模組銜接」與「bindGame」兩段程式（每次搬完模組、跑完 link-modules 之後執行）
// 讀取 link-modules 寫出的 /tmp/link-result.json；新增模組資料夾時，記得加進下面的 MODS 與 link-modules 的 MOD_DIRS
// 模組銜接：把各模組的匯出取成同名常數，讓其餘串接片段照舊使用；會被包裝的函式用 let
// bindGame：模組仍需經由 G 取得的名稱，產生 getter（被模組寫入的另外產生 setter）
import fs from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname, P = ROOT + 'src/game/00-core.ts';
const link = JSON.parse(fs.readFileSync('/tmp/link-result.json', 'utf8'));
const WRAPPED = new Set(JSON.parse(fs.readFileSync(ROOT + 'tools/wrapped.json', 'utf8')));
const MODS = [['SceneModule', '/src/scene/index.ts', 'src/scene/'], ['UtilModule', '/src/core/util.ts', 'src/core/util.ts'], ['StateModule', '/src/core/state.ts', 'src/core/state.ts'], ['UiModule', '/src/ui/index.ts', 'src/ui/'], ['CharactersModule', '/src/characters/index.ts', 'src/characters/'], ['BoardModule', '/src/board/index.ts', 'src/board/'], ['MarketModule', '/src/market/index.ts', 'src/market/'],
  ['TurnModule', '/src/turn/index.ts', 'src/turn/'], ['CardsModule', '/src/cards/index.ts', 'src/cards/'], ['AiModule', '/src/ai/index.ts', 'src/ai/'], ['QuizModule', '/src/quiz/index.ts', 'src/quiz/'], ['NpcModule', '/src/npc/index.ts', 'src/npc/'], ['MinigameModule', '/src/minigame/index.ts', 'src/minigame/']];
// 先依原本順序載入「載入時會建立 3D 場景」的模組（見 tools/load-order.json）
const ORDER = JSON.parse(fs.readFileSync(ROOT + 'tools/load-order.json', 'utf8'));
const lines = ORDER.map(f => `import '/${f}';`);
lines.push(...MODS.map(([v, spec]) => `import * as ${v} from '${spec}';`));
lines.push("import { bindGame } from '/src/core/game.ts';", '// 已搬成獨立模組的程式：取出成共用名稱，其餘片段照舊使用（會被其他片段包裝的函式用 let）');
for (const [v, , prefix] of MODS) {
  const names = Object.entries(link.exports).filter(([, f]) => f.startsWith(prefix)).map(([n]) => n);
  const c = names.filter(n => !WRAPPED.has(n)), w = names.filter(n => WRAPPED.has(n));
  if (c.length) lines.push(`const { ${c.join(', ')} } = ${v};`);
  w.forEach(n => lines.push(`let ${n} = ${v}.${n};`));
}
const sets = new Set(link.setters);
const bind = ['// 讓獨立模組透過 G 即時存取串接片段裡的共用變數與函式（見 src/core/game.ts）', 'bindGame({',
  ...link.stillG.map(n => `  get ${n}() { return ${n}; },` + (sets.has(n) ? ` set ${n}(v) { ${n} = v; },` : '')), '});'];
let s = fs.readFileSync(P, 'utf8');
const put = (tag, body) => { const a = `// <${tag}>`, b = `// </${tag}>`; const i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < 0) throw new Error('找不到標記 ' + tag); s = s.slice(0, i + a.length) + '\n' + body.join('\n') + '\n' + s.slice(j); };
put('modules', lines); put('bind', bind);
fs.writeFileSync(P, s);
console.log('已更新 00-core：模組', MODS.length, '個、G 名稱', link.stillG.length, '個');
