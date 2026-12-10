// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ---------- 回合與規則 ---------- */
let cur = 0, busy = false, auto = false, day = 1, waiting = false;
let MAXDAY = 20;
/* ===== 破關條件：開局選模式與局長 ===== */
const MODES = {
  wealth: { icon: '🏆', name: '財富冠軍', short: '最後淨值最高', desc: '比到最後一天收盤，總淨值（現金＋定存＋股票－借款）最高的人獲勝。最單純的玩法。' },
  target: { icon: '🎯', name: '致富目標', short: '淨值先達標', desc: '誰的總淨值最先達到目標金額就立刻獲勝；時間到都沒人達標，就比淨值。', goal: [15000, 25000, 35000], unit: v => '$' + fmt(v), val: i => worth(i) },
  chair:  { icon: '👑', name: '董事長霸主', short: '董事長席次先達標', desc: '誰最先當上指定數量公司的董事長就立刻獲勝（持股 15 股以上且最多）；時間到都沒人達標，就比淨值。', goal: [3, 5, 7], unit: v => v + ' 席', val: i => COMP.filter((_, id) => chairOf[id] === i).length },
  quiz:   { icon: '📚', name: '知識王', short: '答對題數先達標', desc: '誰最先在知識挑戰累積答對指定題數就立刻獲勝；時間到都沒人達標，就比淨值。', goal: [5, 8, 12], unit: v => v + ' 題', val: i => PL[i].qok || 0 } };
const LENS = [{ d: 10, name: '短局', note: '約 20 分鐘' }, { d: 20, name: '標準', note: '約 40 分鐘' }, { d: 30, name: '長局', note: '約 60 分鐘' }];
const CFG = { mode: 'wealth', len: 1, ai: 'normal' };
const goalOf = () => { const m = MODES[CFG.mode]; return m.goal ? m.goal[CFG.len] : null; };
function goalText() { const m = MODES[CFG.mode], g = goalOf(); return g ? `${m.name}：最先達到 ${m.unit(g)} 獲勝（第 ${MAXDAY} 日收盤仍未達標則比淨值）` : `${m.name}：第 ${MAXDAY} 日收盤時淨值最高者獲勝`; }
function checkWin() { const m = MODES[CFG.mode], g = goalOf(); if (!g) return null;
  const hit = PL.map((_, i) => i).filter(i => !PL[i].out && m.val(i) >= g); if (!hit.length) return null; return hit.sort((a, b) => m.val(b) - m.val(a) || worth(b) - worth(a))[0]; }
function renderGoal() { const m = MODES[CFG.mode], g = goalOf(), el = $('goal'); if (!el) return;
  let bar = ''; if (g) { const lead = PL.map((_, i) => i).filter(i => !PL[i].out).sort((a, b) => m.val(b) - m.val(a))[0], me = Math.min(1, m.val(0) / g), ld = Math.min(1, m.val(lead) / g);
    bar = `<span class="gpb"><u style="width:${me * 100}%;background:${PL[0].col}"></u><s style="left:${ld * 100}%;background:${PL[lead].col}" title="領先：${PL[lead].name}"></s></span><small>${m.unit(Math.round(m.val(0)))} / ${m.unit(g)}</small>`; }
  else { const lead = PL.map((_, i) => i).filter(i => !PL[i].out).sort((a, b) => worth(b) - worth(a))[0]; bar = `<small>領先：<b style="color:${PL[lead].col}">${PL[lead].name}</b>・剩 ${Math.max(0, MAXDAY - day + 1)} 天</small>`; }
  el.innerHTML = `<b>${m.icon} ${m.name}</b><span class="gs">${m.short}</span>${bar}`; }
function goalBody() { const m = MODES[CFG.mode], g = goalOf(), V = i => g ? m.val(i) : worth(i), max = g || Math.max(1, ...PL.map((_, i) => worth(i)));
  return `<p class="qq">${m.icon} ${goalText()}</p><p>${m.desc}</p><div class="glist">${PL.map((q, i) => ({ q, i, v: V(i) })).sort((a, b) => b.v - a.v).map(({ q, i, v }) => `<div class="gl"><img src="${q.img}" alt=""><b>${q.name}</b><span class="gpb big"><u style="width:${Math.min(100, v / max * 100)}%;background:${q.col}"></u></span><i>${g ? m.unit(Math.round(v)) : '$' + fmt(v)}</i></div>`).join('')}</div>
    <p class="cxnote">局長：${LENS[CFG.len].name}（${MAXDAY} 個交易日），目前第 ${Math.min(day, MAXDAY)} 天。${g ? '' : '淨值＝現金＋定存＋股票市值－融資借款。'}</p>`; }
const openGoal = () => ask('破關條件', goalBody(), [{ label: '知道了', value: 0, cls: 'pri' }], { hd: 'c' });
// 開新局前的設定畫面
function setupGame() { return new Promise(res => {
  const body = () => `<p class="cxnote">選擇這一局的獲勝方式和長度。</p><h4>🏁 獲勝方式</h4><div class="mdgrid">${Object.entries(MODES).map(([k, m]) => `<button data-md="${k}" class="md${CFG.mode === k ? ' on' : ''}"><b>${m.icon} ${m.name}</b><small>${m.desc}</small>${m.goal ? `<em>目標：${m.unit(m.goal[CFG.len])}</em>` : '<em>比最後淨值</em>'}</button>`).join('')}</div>
    <h4>⏱ 局長</h4><div class="lngrid">${LENS.map((l, k) => `<button data-ln="${k}" class="md${CFG.len === k ? ' on' : ''}"><b>${l.name}</b><small>${l.d} 個交易日・${l.note}</small></button>`).join('')}</div>
    <h4>🤖 電腦難度</h4><div class="lngrid">${Object.entries(AIP).map(([k, a]) => `<button data-ai="${k}" class="md${CFG.ai === k ? ' on' : ''}"><b>${a.name}</b><small>${a.note}</small></button>`).join('')}</div>`;
  ask('開新局', body(), [{ label: '開始遊戲', value: 1, cls: 'pri' }, { label: '返回', value: 0 }], { hd: 'c' }).then(res);
  const bind = () => { const bd = $('modal').querySelector('.mbd'); bd.querySelectorAll('[data-md]').forEach(b => b.onclick = () => { CFG.mode = b.dataset.md; bd.innerHTML = body(); bind(); sfx('click'); });
    bd.querySelectorAll('[data-ln]').forEach(b => b.onclick = () => { CFG.len = +b.dataset.ln; bd.innerHTML = body(); bind(); sfx('click'); });
    bd.querySelectorAll('[data-ai]').forEach(b => b.onclick = () => { CFG.ai = b.dataset.ai; bd.innerHTML = body(); bind(); sfx('click'); }); };
  bind(); $('modal').querySelector('.mbox').classList.add('wide'); }); }
const fmt = v => Math.round(v).toLocaleString();
const next = (t, ch = 'ring') => t === FORK ? (ch === 'short' ? NR : FORK + 1) : t >= NR ? (t === NR + SHORT.length - 1 ? JOIN : t + 1) : (t === NR - 1 ? 0 : t + 1);
let SPD = 1;
const SIM = new URLSearchParams(location.search).has('sim');
const simYield = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
const tween = (ms, fn) => SIM ? (fn(1), simYield()) : new Promise(r => { const st = performance.now(); (function f() { const k = Math.min(1, (performance.now() - st) / (ms * SPD)); fn(k); k < 1 ? requestAnimationFrame(f) : r(); })(); });
const wait = ms => SIM ? simYield() : new Promise(r => setTimeout(r, ms * SPD));
const READ_EXTRA = 1000;   // 所有訊息多停留 1 秒，讓玩家看得完
let toastT; function toast(h, ms = 1500) { ms += READ_EXTRA; if (started && typeof logEv === 'function') logEv(h.replace(/<small>/g, '｜').replace(/<[^>]+>/g, '')); $('toast').innerHTML = h; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }

/* ===== 行情、持股、董事長 ===== */
const CHAIR_MIN = 15, FREE_MIN = 5, FEE = 0.001425, TAX = 0.003;
const feeOf = p => p.nofee || (ROSTER[p.cid] && ROSTER[p.cid].ab === 'trade') ? 0 : FEE;
const floatOf = id => 100 - PL.reduce((s, p) => s + (p.hold[id] || 0), 0);
const stockVal = i => Object.entries(PL[i].hold).reduce((s, [id, q]) => s + q * COMP[id][2], 0);
const worth = i => PL[i].cash + PL[i].dep + stockVal(i) - PL[i].loan + prodVal(i);
// 融資：借款會一直保留，每天收盤付 1.5% 利息；維持率（股票市值 ÷ 借款）低於 130% 就斷頭
const LOAN_RATE = 0.015, MAINT = 1.3, LOAN_CAP = 0.9;
const mRatio = i => PL[i].loan > 0 ? stockVal(i) / PL[i].loan : 9;
const loanRoom = i => Math.max(0, stockVal(i) * LOAN_CAP - PL[i].loan);
async function marginCall(i) {
  const p = PL[i], sv = stockVal(i), ratio = mRatio(i);
  Object.keys(p.hold).forEach(id => { const q = p.hold[id]; sellShares(i, +id, q); p.cash -= Math.round(COMP[id][2] * q * 0.15); });
  p.cash -= p.loan; const debt = p.loan; p.loan = 0; sfx('ng');
  pop('斷頭!', '#e5484d', chars[i].position.clone().add(new THREE.Vector3(0, 2.2, 0)));
  toast(`💥 ${p.name} 融資斷頭<small>維持率只剩 ${Math.round(ratio * 100)}%，股票 $${fmt(sv)} 全部被以 85 折強制賣出，償還借款 $${fmt(debt)}</small>`, 2600);
  if (i === 0 && !auto) await ask('融資斷頭！', `<p class="qq">💥 你的維持率只剩 ${Math.round(ratio * 100)}%，低於 ${MAINT * 100}%。</p><p>券商把你的股票全部以 85 折強制賣出，償還融資借款 $${fmt(debt)}。</p><div class="exp">融資是向券商借錢買股票。股價下跌時，股票市值 ÷ 借款的「維持率」會降低，太低就會被追繳，補不出錢就會被「斷頭」強制賣出。</div>`, [{ label: '知道了', value: 1, cls: 'pri' }], { hd: 'q' });
  hud();
}
const indexNow = () => Math.round(COMP.reduce((s, c, k) => s + c[2] / INIT[k], 0) / COMP.length * INDEX_BASE);
const chairOf = [];
function updateChair(id, quiet) {
  let best = null, bq = 0, tie = false;
  PL.forEach((p, i) => { const q = p.hold[id] || 0; if (q > bq) { bq = q; best = i; tie = false; } else if (q === bq && q > 0) tie = true; });
  const old = chairOf[id];
  let now = bq < CHAIR_MIN ? null : tie && old != null && (PL[old].hold[id] || 0) === bq ? old : tie ? (old ?? best) : best;
  chairOf[id] = now;
  const fo = flagOf[id]; fo.pole.visible = fo.f.visible = now != null; if (now != null) fo.f.material.color.set(PL[now].col);
  if (!quiet && now !== old && now != null) { say(now, PL[now].name + ' 成為 ' + COMP[id][0] + ' 董事長！'); }
}
function give(i, id, q, unit) { const p = PL[i]; p.hold[id] = (p.hold[id] || 0) + q; p.cost[id] = (p.cost[id] || 0) + unit * q; updateChair(id); }
function sellShares(i, id, q) { const p = PL[i], have = p.hold[id] || 0; q = Math.min(q, have); if (q < 1) return 0;
  const got = COMP[id][2] * q * (1 - feeOf(p) - TAX); p.cost[id] = (p.cost[id] || 0) * (have - q) / have; p.hold[id] = have - q; if (!p.hold[id]) { delete p.hold[id]; delete p.cost[id]; }
  p.cash += got; updateChair(id); return got; }
// 開局持股：讓幾家公司先有董事長
[[0,0,25],[2,2,22],[5,1,30],[7,3,24],[10,1,22],[12,2,20],[15,3,26],[17,0,21],[19,2,23],[16,0,5]].forEach(([id, i, q]) => { PL[i].hold[id] = q; PL[i].cost[id] = q * COMP[id][2]; });
COMP.forEach((_, id) => { placeBuilding(id); updateChair(id, true); });

/* ===== 新聞與行情 ===== */
const NEWS = NEWS_DATA.map(n => ({ t: n.title, e: n.effect }));
const pickNews = () => NEWS[Math.floor(Math.random() * NEWS.length)];
let nextNews = pickNews();
function effectText(e) { return Object.keys(IND).map(k => { const v = (e.all || 0) + (e[k] || 0); return v ? `<span class="${v > 0 ? 'up' : 'dn'}">${IND[k][1]} ${v > 0 ? '▲' : '▼'}${Math.abs(v * 100).toFixed(0)}%</span>` : ''; }).filter(Boolean).join('　') || '影響不大'; }
function applyNews(n) {
  COMP.forEach((c, id) => { const r = (n.e.all || 0) + (n.e[c[1]] || 0) + (Math.random() - 0.5) * 0.03, p0 = c[2];
    c[2] = Math.max(1, Math.round(Math.min(p0 * 1.1, Math.max(p0 * 0.9, p0 * (1 + r))) * 10) / 10); compTex[id].userData.redraw(); });
  $('newsT').textContent = n.t;
}
