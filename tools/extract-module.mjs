// 把 src/game/ 串接片段裡的指定宣告搬成真正的 ES 模組（重構工具，保留供日後搬其他區塊時使用）
// 用法：node tools/extract-module.mjs plan.json
//   plan.json：{ "files": { "src/cards/catalog.ts": ["CARD", ...], ... }, "glueAlias": "/src/cards/index.ts" ... }
// 規則：
//  - 被搬走的宣告前面加 export；外部（仍在串接片段裡）的名稱一律改成 G.名稱（透過 src/core/game.ts 的即時存取器）
//  - 被其他片段「重新指派」的名稱（例如 useCard 會被模擬模式包裝）即使在模組內也改走 G，確保呼叫到最新版本
//  - 會印出：每個模組用到的外部名稱、需要在 G 上提供 setter 的名稱
import fs from 'node:fs';
import * as acorn from 'acorn';
const ROOT = new URL('..', import.meta.url).pathname, DIR = ROOT + 'src/game/';
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const files = fs.readdirSync(DIR).filter(f => /^\d\d[a-z]?-.*\.ts$/.test(f)).sort();
const texts = Object.fromEntries(files.map(f => [f, fs.readFileSync(DIR + f, 'utf8')]));
const asts = Object.fromEntries(files.map(f => [f, acorn.parse(texts[f], { ecmaVersion: 'latest', sourceType: 'module', allowImportExportEverywhere: true })]));
// 全部頂層名稱 → 所屬片段
const top = {}, declNode = {};
const patNames = (p, out = []) => { if (!p) return out; if (p.type === 'Identifier') out.push(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(q => patNames(q.type === 'RestElement' ? q.argument : q.value, out)); else if (p.type === 'ArrayPattern') p.elements.forEach(e => patNames(e, out)); else if (p.type === 'RestElement') patNames(p.argument, out); else if (p.type === 'AssignmentPattern') patNames(p.left, out); return out; };
for (const f of files) for (const n of asts[f].body) {
  if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') { top[n.id.name] = f; declNode[n.id.name] = [f, n]; }
  if (n.type === 'VariableDeclaration') for (const d of n.declarations) for (const nm of patNames(d.id)) { top[nm] = f; declNode[nm] = [f, n]; }
  if (n.type === 'ImportDeclaration') n.specifiers.forEach(s => { top[s.local.name] = f; });
}
// 被重新指派的頂層名稱（任何片段裡 name = ... 或 name++）
const reassigned = new Set();
const walkAll = (n, fn, parent, key) => { if (!n || typeof n.type !== 'string') return; fn(n, parent, key); for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach(c => walkAll(c, fn, n, k)); else if (v && typeof v.type === 'string') walkAll(v, fn, n, k); } };
const assignSites = {};   // 名稱 → 在哪些頂層敘述裡被重新指派
for (const f of files) for (const st of asts[f].body) walkAll(st, (n) => { const nm = n.type === 'AssignmentExpression' && n.left.type === 'Identifier' ? n.left.name : n.type === 'UpdateExpression' && n.argument.type === 'Identifier' ? n.argument.name : null; if (nm) { reassigned.add(nm); (assignSites[nm] ||= new Set()).add(st); } });
plan.files ||= {};
const owner = {}; for (const [file, names] of Object.entries(plan.files)) for (const nm of names) { if (!declNode[nm]) throw new Error('找不到宣告：' + nm); owner[nm] = file; }
// 整檔搬移（plan.chunks：{ 片段檔名: 模組檔 }）：除了 plan.keep 列出的宣告，所有頂層敘述（含載入時執行的程式）依原順序搬進模組
const chunkStmts = [];   // [敘述, 模組檔]
const keep = new Set(plan.keep || []);
for (const [f, file] of Object.entries(plan.chunks || {})) {
  if (!asts[f]) throw new Error('找不到片段：' + f);
  plan.files[file] ||= [];
  for (const st of asts[f].body) {
    if (st.type === 'ImportDeclaration') continue;
    const names = st.type === 'FunctionDeclaration' ? [st.id.name] : st.type === 'VariableDeclaration' ? st.declarations.flatMap(d => patNames(d.id)) : [];
    if (names.length && names.every(n => keep.has(n))) continue;
    if (names.some(n => keep.has(n))) throw new Error('要保留的宣告和其他名稱寫在同一行：' + names.join(','));
    names.forEach(n => { owner[n] = file; }); chunkStmts.push([st, file]);
  }
}
// 模組載入順序（plan.order）：前面的模組不能直接 import 後面的模組（會改變載入時執行順序），改經由 G
const orderIdx = Object.fromEntries((plan.order || []).map((f, i) => [f, i]));
const later = (from, to) => orderIdx[from] !== undefined && orderIdx[to] !== undefined && orderIdx[to] > orderIdx[from];
// 之前已經搬成模組的名稱（plan.known：{ 名稱: 檔案 }）：新模組直接 import，不經過 G
const known = plan.known || {};
// 頂層宣告節點若同時宣告多個名稱，必須都在同一個模組
const nodeOwner = new Map();
for (const [st, file] of chunkStmts) nodeOwner.set(st, file);
for (const nm of Object.keys(owner)) { const [, n] = declNode[nm]; const o = nodeOwner.get(n); if (o && o !== owner[nm]) throw new Error('同一行宣告被分到不同模組：' + nm); nodeOwner.set(n, owner[nm]); }
// 只在自己模組裡被重新指派的名稱（例如 toast 的計時器）視為模組內部變數
for (const nm of Object.keys(owner)) if (reassigned.has(nm) && [...assignSites[nm]].every(st => nodeOwner.get(st) === owner[nm])) reassigned.delete(nm);
for (const [n, o] of nodeOwner) if (n.type === 'VariableDeclaration') for (const d of n.declarations) for (const nm of patNames(d.id)) if (owner[nm] !== o) throw new Error(`宣告 ${nm} 和同行其他名稱必須一起搬（${o}）`);

// --- 範圍分析：找出每個 Identifier 是否被區域宣告遮蔽 ---
function localsOf(fnNode) { const s = new Set(); fnNode.params.forEach(p => patNames(p, [...[]]).forEach(x => s.add(x)));
  if (fnNode.type === 'FunctionExpression' && fnNode.id) s.add(fnNode.id.name);
  const visit = (n, isRoot) => { if (!n || typeof n.type !== 'string') return; if (!isRoot && /Function/.test(n.type)) { if (n.type === 'FunctionDeclaration') s.add(n.id.name); return; }
    if (n.type === 'VariableDeclaration') n.declarations.forEach(d => patNames(d.id).forEach(x => s.add(x)));
    if (n.type === 'CatchClause' && n.param) patNames(n.param).forEach(x => s.add(x)); if (n.type === 'ClassDeclaration') s.add(n.id.name);
    for (const k of Object.keys(n)) { if (k === 'params' && isRoot) continue; const v = n[k]; if (Array.isArray(v)) v.forEach(c => visit(c, false)); else if (v && typeof v.type === 'string') visit(v, false); } };
  visit(fnNode, true); fnNode.params.forEach(p => patNames(p).forEach(x => s.add(x))); return s; }
const out = {}, usedExt = {}, needSet = new Set(), importsOf = {};
for (const [file] of Object.entries(plan.files)) { out[file] = []; usedExt[file] = new Set(); importsOf[file] = {}; }
for (const [n, file] of nodeOwner) {
  const f = files.find(ff => asts[ff].body.includes(n)), src = texts[f];
  const edits = [];  // [start, end, text]
  const rec = (node, scopes, parent, key) => {
    if (!node || typeof node.type !== 'string') return;
    if (/Function/.test(node.type) && node !== n) scopes = [...scopes, localsOf(node)];
    if (node.type === 'Identifier') {
      const isProp = (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) || ((parent?.type === 'Property' || parent?.type === 'MethodDefinition' || parent?.type === 'PropertyDefinition') && key === 'key' && !parent.computed);
      const isDeclId = parent && ((parent.type === 'FunctionDeclaration' || parent.type === 'FunctionExpression' || parent.type === 'ClassDeclaration') && key === 'id');
      const isLabel = parent && (parent.type === 'LabeledStatement' || parent.type === 'BreakStatement' || parent.type === 'ContinueStatement');
      const nm = node.name;
      if (!isProp && !isDeclId && !isLabel && top[nm] !== undefined && !scopes.some(s => s.has(nm))) {
        const shorthand = parent?.type === 'Property' && parent.shorthand && key === 'value';
        let repl = null;
        if (owner[nm] === file && !reassigned.has(nm)) repl = null;                       // 同模組
        else if (owner[nm] && !reassigned.has(nm) && !later(file, owner[nm])) { importsOf[file][nm] = owner[nm]; repl = null; }   // 其他新模組
        else if (known[nm] && !reassigned.has(nm) && !later(file, known[nm])) { importsOf[file][nm] = known[nm]; repl = null; }    // 既有模組
        else { repl = 'G.' + nm; usedExt[file].add(nm); if (parent?.type === 'AssignmentExpression' && key === 'left' || parent?.type === 'UpdateExpression') needSet.add(nm); }
        if (repl) edits.push([node.start, node.end, shorthand ? `${nm}: ${repl}` : repl]);
      }
    }
    for (const k of Object.keys(node)) { const v = node[k]; if (Array.isArray(v)) v.forEach(c => rec(c, scopes, node, k)); else if (v && typeof v.type === 'string') rec(v, scopes, node, k); }
  };
  // 頂層的區塊、迴圈等敘述：裡面宣告的區域變數也要當成遮蔽
  const stmtLocals = () => { const s = new Set(); const visit = (x, root) => { if (!x || typeof x.type !== 'string') return; if (!root && /Function/.test(x.type)) return;
      if (x.type === 'VariableDeclaration' && !root) x.declarations.forEach(d => patNames(d.id).forEach(v => s.add(v))); if (x.type === 'CatchClause' && x.param) patNames(x.param).forEach(v => s.add(v));
      for (const k of Object.keys(x)) { const v = x[k]; if (Array.isArray(v)) v.forEach(c => visit(c, false)); else if (v && typeof v.type === 'string') visit(v, false); } }; visit(n, true); return s; };
  rec(n, [n.type === 'FunctionDeclaration' ? localsOf(n) : n.type === 'VariableDeclaration' ? new Set() : stmtLocals()], null, null);
  // 去重（shorthand property 的 key 和 value 是同一個節點）
  const seen = new Set(); let txt = src.slice(n.start, n.end);
  edits.filter(e => { const k = e[0]; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b[0] - a[0]).forEach(([s, e, t]) => { txt = txt.slice(0, s - n.start) + t + txt.slice(e - n.start); });
  // 前面的註解一起帶走
  const before = src.slice(0, n.start), lineStart = before.lastIndexOf('\n') + 1; let cStart = lineStart; const lines = before.slice(0, lineStart).split('\n'); lines.pop();
  let com = []; while (lines.length && /^\s*\/\//.test(lines[lines.length - 1])) com.unshift(lines.pop());
  const isDecl = n.type === 'FunctionDeclaration' || n.type === 'VariableDeclaration' || n.type === 'ClassDeclaration';
  out[file].push((com.length ? com.join('\n') + '\n' : '') + (isDecl ? 'export ' : '') + txt);
  const remStart = lineStart - (com.length ? com.join('\n').length + 1 : 0);
  plan._remove = plan._remove || {}; (plan._remove[f] ||= []).push([remStart, n.end]);
}
for (const [file, parts] of Object.entries(out)) {
  const imp = Object.entries(importsOf[file]).reduce((m, [nm, fl]) => ((m[fl] ||= []).push(nm), m), {});
  const relPath = (from, to) => { const a = from.split('/').slice(0, -1), b = to.replace(/\.ts$/, '').split('/'); let k = 0; while (k < a.length && a[k] === b[k]) k++; const up = a.length - k; return (up ? '../'.repeat(up) : './') + b.slice(k).join('/'); };
  const gPath = relPath(file, 'src/core/game.ts');
  const head = [`// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取`, usedExt[file].size ? `import { G } from '${gPath}';` : '', ...Object.entries(imp).filter(([fl]) => fl !== file).map(([fl, nms]) => `import { ${nms.sort().join(', ')} } from '${relPath(file, fl)}';`)].filter(Boolean);
  fs.mkdirSync(ROOT + file.split('/').slice(0, -1).join('/'), { recursive: true });
  fs.writeFileSync(ROOT + file, head.join('\n') + '\n\n' + parts.join('\n\n') + '\n');
}
// 從片段中刪掉已搬走的宣告
for (const [f, rs] of Object.entries(plan._remove)) {
  // 同一行有多個宣告時範圍會重疊，先合併再刪除
  rs.sort((a, b) => a[0] - b[0]); const merged = [];
  for (const r of rs) { const last = merged[merged.length - 1]; if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push([...r]); }
  let s = texts[f]; merged.reverse().forEach(([a, b]) => { s = s.slice(0, a) + s.slice(b).replace(/^[ \t]*\n/, ''); }); fs.writeFileSync(DIR + f, s); }
const allExt = new Set(Object.values(usedExt).flatMap(s => [...s]));
fs.writeFileSync('/tmp/extract-result.json', JSON.stringify({ external: [...allExt].sort(), setters: [...needSet].sort(), exported: Object.keys(owner), reassignedExported: Object.keys(owner).filter(n => reassigned.has(n)), byFile: Object.fromEntries(Object.entries(usedExt).map(([k, v]) => [k, [...v].sort()])) }, null, 1));
console.log('外部名稱', allExt.size, '需要 setter', [...needSet], '被重新指派的匯出', Object.keys(owner).filter(n => reassigned.has(n)));
