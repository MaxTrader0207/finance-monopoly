// 檢查「載入時就會執行程式」的模組（tools/load-order.json）：
//  1. 載入時（不在函式內）不能使用 G —— G 要等 src/game/00-core.ts 執行 bindGame 才有值
//  2. 依 ES 模組的實際載入順序，這些模組必須照 load-order.json 的順序執行（和原本單檔相同）
// 用法：node tools/check-load-order.mjs
import fs from 'node:fs';
import path from 'node:path';
import { parseAst } from 'rolldown/parseAst';
const ROOT = new URL('..', import.meta.url).pathname;
const ORDER = JSON.parse(fs.readFileSync(ROOT + 'tools/load-order.json', 'utf8'));
let bad = 0;
const parse = f => parseAst(fs.readFileSync(ROOT + f, 'utf8'), { lang: 'ts' });
for (const f of ORDER) {
  const hits = new Set();
  const walk = (n, inFn) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(c => walk(c, inFn));
    if (typeof n.type !== 'string') return;
    const fn = inFn || /Function/.test(n.type);
    if (!fn && n.type === 'MemberExpression' && n.object?.type === 'Identifier' && n.object.name === 'G') hits.add(n.property.name);
    for (const k of Object.keys(n)) if (k !== 'parent') walk(n[k], fn);
  };
  walk(parse(f).body, false);
  if (hits.size) { bad++; console.log(`❌ ${f} 載入時使用了 G：${[...hits].join(' ')}`); }
}
// 模擬 ES 模組載入順序：從 00-core 的 import 依序深度優先
const resolve = (from, spec) => { if (spec.startsWith('/src/')) return spec.slice(1); if (!spec.startsWith('.')) return null; let p = path.normalize(path.join(path.dirname(from), spec)); for (const c of [p, p + '.ts', p + '/index.ts']) if (fs.existsSync(ROOT + c) && fs.statSync(ROOT + c).isFile()) return c; return null; };
const importsOf = f => parse(f).body.filter(n => n.type === 'ImportDeclaration' && n.importKind !== 'type' || n.type === 'ExportAllDeclaration' || (n.type === 'ExportNamedDeclaration' && n.source)).map(n => resolve(f, n.source.value)).filter(Boolean);
const seen = new Set(), evalOrder = [];
const visit = f => { if (seen.has(f)) return; seen.add(f); for (const d of importsOf(f)) if (d.endsWith('.ts')) visit(d); evalOrder.push(f); };
const core = fs.readFileSync(ROOT + 'src/game/00-core.ts', 'utf8');
for (const m of core.matchAll(/^import (?:[^'"]* from )?'([^']+)';/gm)) { const r = resolve('src/game/00-core.ts', m[1]); if (r) visit(r); }
const actual = evalOrder.filter(f => ORDER.includes(f));
if (JSON.stringify(actual) !== JSON.stringify(ORDER)) { bad++; console.log('❌ 實際載入順序和 load-order.json 不同：\n  實際：' + actual.join(' → ') + '\n  應為：' + ORDER.join(' → ')); }
if (!bad) console.log(`✅ 載入順序正確，${ORDER.length} 個場景模組載入時都沒有使用 G`);
process.exit(bad ? 1 : 0);
