// 模組連結工具：整理「已搬成獨立模組」與「串接片段」之間的關係（每次搬完模組後執行）
//  1. 掃描 src/ 下各模組的 export
//  2. 模組裡的 G.名稱，如果該名稱已由某個模組匯出、且不會被其他片段重新指派 → 改成直接 import
//  3. 印出模組仍需要從 G 取得的名稱清單（給 src/core/game.ts 的 Game 介面與 00-core 的 bindGame 使用）
// 用法：node tools/link-modules.mjs [--write]   （--write 才會改檔）
import fs from 'node:fs';
import path from 'node:path';
import { parseAst } from 'rolldown/parseAst';
const ROOT = new URL('..', import.meta.url).pathname;
const MOD_DIRS = ['core', 'board', 'market', 'turn', 'cards', 'ai', 'characters', 'ui', 'quiz', 'npc', 'scene', 'minigame'];
// 載入時會執行程式的模組（依原本順序）：前面的模組不能直接 import 後面的，改經由 G
const ORDER = JSON.parse(fs.readFileSync(ROOT + 'tools/load-order.json', 'utf8'));
const later = (from, to) => ORDER.includes(from) && ORDER.includes(to) && ORDER.indexOf(to) > ORDER.indexOf(from);
const write = process.argv.includes('--write');
// 會被串接片段重新指派（包裝）的函式：一律經由 G 取得最新版本
const WRAPPED = new Set(JSON.parse(fs.readFileSync(ROOT + 'tools/wrapped.json', 'utf8')));
const files = MOD_DIRS.flatMap(d => fs.existsSync(ROOT + 'src/' + d) ? fs.readdirSync(ROOT + 'src/' + d).filter(f => f.endsWith('.ts') && f !== 'index.ts').map(f => `src/${d}/${f}`) : []);
const exportsOf = {};   // 名稱 → 檔案
for (const f of files) {
  const ast = parseAst(fs.readFileSync(ROOT + f, 'utf8'), { lang: 'ts' });
  for (const n of ast.body) if (n.type === 'ExportNamedDeclaration' && n.declaration) {
    const d = n.declaration;
    if (d.id?.name) exportsOf[d.id.name] = f;
    if (d.declarations) for (const x of d.declarations) if (x.id.type === 'Identifier') exportsOf[x.id.name] = f;
  }
}
const relPath = (from, to) => { const a = from.split('/').slice(0, -1), b = to.replace(/\.ts$/, '').split('/'); let k = 0; while (k < a.length && a[k] === b[k]) k++; const up = a.length - k; return (up ? '../'.repeat(up) : './') + b.slice(k).join('/'); };
const stillG = new Set(), setters = new Set();
for (const f of files) {
  let s = fs.readFileSync(ROOT + f, 'utf8'); const add = {};
  s = s.replace(/\bG\.([A-Za-z_$][\w$]*)/g, (m, nm) => {
    if (exportsOf[nm] && !WRAPPED.has(nm) && !later(f, exportsOf[nm])) { if (exportsOf[nm] !== f) (add[exportsOf[nm]] ||= new Set()).add(nm); return nm; }
    stillG.add(nm); return m; });
  for (const m of s.matchAll(/\bG\.([A-Za-z_$][\w$]*)\s*(?:[+\-*/]?=(?!=)|\+\+|--)/g)) setters.add(m[1]);
  for (const [fl, nms] of Object.entries(add)) {
    const spec = relPath(f, fl), re = new RegExp(`import \\{([^}]*)\\} from '${spec.replace(/[./]/g, '\\$&')}';`);
    if (re.test(s)) s = s.replace(re, (m, inner) => `import { ${[...new Set(inner.split(',').map(x => x.trim()).filter(Boolean).concat([...nms]))].sort().join(', ')} } from '${spec}';`);
    else s = s.replace(/^((?:\/\/[^\n]*\n)*)/, `$1import { ${[...nms].sort().join(', ')} } from '${spec}';\n`);
  }
  if (!/\bG\./.test(s)) s = s.replace(/import \{ G \} from '[^']*';\n/, '');
  if (write) fs.writeFileSync(ROOT + f, s);
}
const out = { stillG: [...stillG].sort(), setters: [...setters].sort(), exports: exportsOf };
fs.writeFileSync('/tmp/link-result.json', JSON.stringify(out, null, 1));
console.log(`模組 ${files.length} 個、匯出 ${Object.keys(exportsOf).length} 個名稱`);
console.log(`仍經由 G 取得（${stillG.size}）：`, [...stillG].sort().join(' '));
console.log('需要 setter：', [...setters].sort().join(' '));
// 檢查 src/core/game.ts 的 Game 介面是否剛好列出這些名稱
{
  const ast = parseAst(fs.readFileSync(ROOT + 'src/core/game.ts', 'utf8'), { lang: 'ts' });
  const decl = ast.body.map(n => n.declaration || n).find(n => n.type === 'TSInterfaceDeclaration' && n.id.name === 'Game');
  const members = new Set(decl.body.body.map(m => m.key?.name).filter(Boolean));
  const missing = [...stillG].filter(n => !members.has(n)), extra = [...members].filter(n => !stillG.has(n));
  if (missing.length) console.log('❌ Game 介面缺少：', missing.join(' '));
  if (extra.length) console.log('⚠ Game 介面多出（模組已不需要，可刪除）：', extra.join(' '));
  if (!missing.length && !extra.length) console.log('✅ Game 介面與模組使用的 G 名稱一致');
  if (process.argv.includes('--check') && (missing.length || extra.length)) process.exit(1);
}
