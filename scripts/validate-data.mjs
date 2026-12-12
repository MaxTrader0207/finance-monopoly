// 資料檢查：npm run check:data（建置前會自動執行）。改了 src/data/*.json 之後跑一次，格式有錯會列出來。
import fs from 'node:fs';
const D = n => JSON.parse(fs.readFileSync(new URL(`../src/data/${n}.json`, import.meta.url), 'utf8'));
const err = [], ok = (c, m) => { if (!c) err.push(m); };
const color = s => typeof s === 'string' && /^#[0-9a-f]{3,8}$/i.test(s);
const ind = D('industries'), bld = D('buildings'), comp = D('companies'), news = D('news'), cards = D('cards'), quiz = D('quiz'), chars = D('characters'), npcs = D('npcs'), camp = D('campaign'), finq = D('finq'), fate = D('fate'), ach = D('achievements'), mgd = D('minigames');
const IK = Object.keys(ind), BK = bld.map(b => b.k);
for (const [k, v] of Object.entries(ind)) { ok(v.name, `產業 ${k} 缺名稱`); ok(color(v.color), `產業 ${k} 顏色格式錯誤`); }
bld.forEach((b, i) => ok(b.k && b.name && b.rate > 0 && b.mul >= 0, `建築 #${i} 欄位不完整`));
// 地圖上的公司格（src/board/layout.ts 的 RING）要和 companies.json 一一對應
const lay = fs.readFileSync(new URL('../src/board/layout.ts', import.meta.url), 'utf8');
const ringIds = [...(lay.match(/export const RING[^=]*=\s*\[([\s\S]*?)\];/)?.[1] ?? '').matchAll(/'c(\d+)'/g)].map(m => +m[1]);
ok(ringIds.length === comp.length, `地圖有 ${ringIds.length} 個公司格，但 companies.json 有 ${comp.length} 家公司`);
ok(new Set(ringIds).size === ringIds.length, '地圖上有公司格重複');
ringIds.forEach(id => ok(id < comp.length, `地圖公司格 c${id} 在 companies.json 找不到`));
const names = new Set();
comp.forEach((c, i) => { ok(IK.includes(c.industry), `公司「${c.name}」產業代號錯誤：${c.industry}`); ok(BK.includes(c.building), `公司「${c.name}」建築代號錯誤：${c.building}`);
  ok(c.price > 0, `公司「${c.name}」股價需大於 0`); ok(!names.has(c.name), `公司名稱重複：${c.name}`); names.add(c.name); });
news.forEach((n, i) => { ok(n.title, `新聞 #${i} 缺標題`); for (const [k, v] of Object.entries(n.effect || {})) { ok([...IK, 'all'].includes(k), `新聞「${n.title}」產業代號錯誤：${k}`); ok(Math.abs(v) <= 0.3, `新聞「${n.title}」漲跌幅 ${v} 超過 ±30%`); } });
for (const [k, c] of Object.entries(cards)) { ok(c.name && c.desc && c.svg, `卡牌 ${k} 欄位不完整`); ok(color(c.col), `卡牌 ${k} 顏色格式錯誤`); ok(!(c.atk && c.passive), `卡牌 ${k} 不能同時是特殊卡和被動卡`); }
const qs = new Set();
quiz.forEach((q, i) => { const at = `題目 #${i + 1}「${String(q.q).slice(0, 18)}…」`;
  ok([1, 2, 3].includes(q.level), `${at} 難度需為 1~3`); ok(q.topic, `${at} 缺主題`); ok(Array.isArray(q.options) && q.options.length === 4, `${at} 需要 4 個選項`);
  ok(new Set(q.options).size === 4, `${at} 選項重複`); ok(q.explain, `${at} 缺解說`); ok(!qs.has(q.q), `${at} 題目重複`); qs.add(q.q); });
fate.forEach((f, i) => { const at = `命運 #${i + 1}「${f.text}」`; ok(f.text, `命運 #${i + 1} 缺文字`);
  ok([f.cash, f.pct, f.shares, f.card].filter(x => x != null).length <= 1, `${at} 只能有一種效果（cash／pct／shares／card）`);
  if (f.ind) ok(IK.includes(f.ind), `${at} 產業代號錯誤：${f.ind}`); if (f.cash) ok(Math.abs(f.cash) <= 2000, `${at} 金額太大`); });
ok(fate.some(f => (f.cash || 0) >= 0 && (f.pct || 0) >= 0), '命運至少要有一個不扣錢的事件（小莉用）');
ok(new Set(ach.map(a => a.id)).size === ach.length, '成就 id 重複');
ach.forEach((a, i) => ok(a.id && a.name && a.desc && a.icon, `成就 #${i + 1} 缺欄位`));
ok(mgd.budget.filter(x => x.need).length >= 6 && mgd.budget.filter(x => !x.need).length >= 6, '需要還是想要：「需要」與「想要」各至少 6 項');
ok(mgd.scam.filter(x => x.scam).length >= 4 && mgd.scam.filter(x => !x.scam).length >= 4, '詐騙識破王：詐騙與正常訊息各至少 4 則');
ok(mgd.clues.filter(x => x.up).length >= 4 && mgd.clues.filter(x => !x.up).length >= 4, '漲跌猜猜看：利多與利空消息各至少 4 則');
const cnames = new Set(comp.map(c => c.name));
news.forEach((n, i) => Object.entries(n.co || {}).forEach(([name, v]) => { ok(cnames.has(name), `新聞 #${i + 1}「${n.title}」的公司「${name}」不存在`); ok(Math.abs(v) <= 0.1, `新聞 #${i + 1} 公司漲跌幅超過 10%`); }));
const fqs = new Set();
finq.forEach((q, i) => { const at = `財經快問 #${i + 1}「${String(q.q).slice(0, 18)}…」`;
  ok(q.topic && q.explain && q.good && q.bad, `${at} 缺主題、解說或情境文字`); ok(Array.isArray(q.options) && q.options.length === 4 && new Set(q.options).size === 4, `${at} 需要 4 個不重複的選項`);
  ok(!fqs.has(q.q), `${at} 題目重複`); fqs.add(q.q); });
const AB = ['salary', 'divi', 'trade', 'lucky', 'alien', 'rich', 'landlord', 'robot'];
chars.forEach((c, i) => { ok(AB.includes(c.ab), `角色「${c.name}」能力代號錯誤：${c.ab}（能力規則寫在程式中，新增能力要改程式）`);
  ok(c.lines?.length && c.chat?.length && c.taunt?.length, `角色「${c.name}」台詞不能是空的`); ok(Number.isInteger(c.roll) && c.roll >= 0 && c.roll < 8, `角色「${c.name}」擲骰動作編號需為 0~7`); });
for (const [k, n] of Object.entries(npcs)) ok(n.name && n.desc && n.lines?.length && typeof n.good === 'boolean', `NPC ${k} 欄位不完整`);
const GOALS = ['networth', 'quiz', 'chairs', 'skyscraper', 'stockvalue', 'diversify', 'futures', 'comeback', 'invasion', 'final', 'fq', 'tour', 'monopoly', 'cash', 'tollin', 'anyq', 'damage', 'mgpay', 'mgkinds'];
camp.forEach((l, i) => { const at = `關卡 ${i + 1}「${l.name}」`; ok(GOALS.includes(l.goal), `${at} 目標代號錯誤：${l.goal}`); if (l.ind) ok(IK.includes(l.ind), `${at} 產業代號錯誤：${l.ind}`);
  ok(l.cid === null || (l.cid >= 0 && l.cid < chars.length), `${at} 角色編號錯誤`); ok(l.days >= 3 && l.days <= 40, `${at} 天數需在 3~40`);
  ok(['easy', 'normal', 'hard'].includes(l.ai), `${at} 電腦難度錯誤`); ok(l.target > 0, `${at} 目標數值需大於 0`); });
const stat = `公司 ${comp.length}、新聞 ${news.length}、卡牌 ${Object.keys(cards).length}、題目 ${quiz.length}、財經快問 ${finq.length}、命運 ${fate.length}、成就 ${ach.length}、角色 ${chars.length}、NPC ${Object.keys(npcs).length}、關卡 ${camp.length}`;
if (err.length) { console.error(`❌ 資料檢查發現 ${err.length} 個問題：\n- ` + err.join('\n- ')); process.exit(1); }
console.log(`✅ 資料檢查通過（${stat}）`);
