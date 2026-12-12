// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 獨立模組 4-4：單人關卡模式 =====
   22 個關卡（資料在 data/campaign.json），各有固定角色、天數、難度、目標與教學重點；進度存在 fm_camp
   v0.18 在第 13、19 關插入兩個小遊戲關卡，舊進度用 campMapOld 換成新編號 */
const chairsOf = i => COMP.filter((_, id) => chairOf[id] === i).length;
// 每種關卡目標的判定方式（關卡文字與數值在 data/campaign.json，用 goal 代號對應）
const CAMP_GOALS = {
  networth: { val: () => worth(0) },
  quiz: { val: () => PL[0].qok || 0 },
  chairs: { val: () => chairsOf(0) },
  skyscraper: { val: () => COMP.filter((_, id) => chairOf[id] === 0 && BTYPE[id] === 3).length },
  stockvalue: { val: () => stockVal(0) },
  diversify: { val: L => Math.min(PL[0].bondU || 0, L.bonds || 6) / (L.bonds || 6) + Math.min(Object.keys(PL[0].hold).length, L.stocks || 4) / (L.stocks || 4) >= 2 ? 1 : 0, prog: L => `公債 ${PL[0].bondU || 0}/${L.bonds || 6}・持股 ${Object.keys(PL[0].hold).length}/${L.stocks || 4} 家` },
  futures: { val: () => PL[0].futPnl || 0 },
  // rank：要擠進前幾名（預設第 1 名）
  comeback: { val: L => { const r = PL.map((_, k) => k).filter(k => !PL[k].out).sort((a, b) => worth(b) - worth(a)).indexOf(0); return r >= 0 && r < (L.rank || 1) ? 1 : 0; }, setup: L => { PL[0].cash = Math.max(500, PL[0].cash - (L.need || 3000)); }, prog: () => `目前第 ${PL.map((_, k) => k).filter(k => !PL[k].out).sort((a, b) => worth(b) - worth(a)).indexOf(0) + 1} 名` },
  invasion: { val: () => PL.filter((p, k) => k && p.out).length },
  fq: { val: () => PL[0].fqok || 0 },
  anyq: { val: () => (PL[0].qok || 0) + (PL[0].fqok || 0), prog: () => `知識挑戰 ${PL[0].qok || 0} 題＋財經快問 ${PL[0].fqok || 0} 題` },
  damage: { val: () => Math.round(PL[0].dmg || 0) },
  tour: { val: () => PL[0].tours || 0 },
  cash: { val: () => PL[0].cash },
  tollin: { val: () => PL[0].tollIn || 0 },
  mgpay: { val: () => PL[0].mgPay || 0, prog: L => `小遊戲累計 ${(PL[0].mgPay || 0) < 0 ? '-' : ''}$${fmt(Math.abs(PL[0].mgPay || 0))} / $${fmt(L.target)}` },
  mgkinds: { val: () => (PL[0].mgKinds || []).length, prog: L => `已賺錢 ${(PL[0].mgKinds || []).length} / ${L.target} 款：${(PL[0].mgKinds || []).map(k => MG[k].icon).join('') || '還沒有'}` },
  monopoly: { val: L => Math.max(...Object.keys(IND).filter(k => !L.ind || k === L.ind).map(k => COMP.filter((c, id) => c[1] === k && chairOf[id] === 0).length)),
    prog: L => `${L.ind ? IND[L.ind][1] : '同一產業'}董事長 ${CAMP_GOALS.monopoly.val(L)} / ${L.target} 家` },
  final: { val: L => { const r = PL.map((_, k) => k).filter(k => !PL[k].out).sort((a, b) => worth(b) - worth(a)).indexOf(0); return r >= 0 && r < (L.rank || 1) && worth(0) >= (L.need || 12000) ? 1 : 0; }, prog: () => `淨值 $${fmt(worth(0))}` }
};
// 判定函式都接收關卡本身（L），可以讀 need／ind 等參數
const CAMP_LV = CAMPAIGN.map(L => { const G0 = CAMP_GOALS[L.goal], o = { ...L }; o.val = () => G0.val(o); if (G0.prog) o.prog = () => G0.prog(o); if (G0.setup) o.setup = () => G0.setup(o); return o; });
const CAMP = { lv: null, idx: -1 };
// 舊版（20 關）的關卡編號 → 新編號：第 13、19 關是新插入的小遊戲關卡
const campMapOld = k => k < 12 ? k : k <= 16 ? k + 1 : k + 2;
const campSave = () => { const sv = LS.get('fm_camp') || {};
  if (sv._v !== 2) { const nv = { _v: 2 }; Object.keys(sv).forEach(k => { if (k !== '_v') nv[campMapOld(+k)] = sv[k]; }); LS.set('fm_camp', nv); return nv; }
  return sv; };
const campStars = k => campSave()[k] || 0;
const campOpen = k => k === 0 || campStars(k - 1) > 0;
function campProgText(L) { if (L.prog) return L.prog(); const v = L.val(); return L.money ? `$${fmt(Math.round(v))} / $${fmt(L.target)}` : L.target > 100 ? `$${fmt(Math.round(v))} / $${fmt(L.target)}` : `${Math.round(v)} / ${L.target} ${L.unit || ''}`; }
const campDone = () => CAMP.lv && CAMP.lv.val() >= CAMP.lv.target;
// 關卡選單
function campMenu() {
  const body = () => `<p class="cxnote">依序挑戰 ${CAMP_LV.length} 個關卡，每關有固定角色和目標。過關才會解鎖下一關；越快過關星星越多。</p><div class="cpgrid">${CAMP_LV.map((L, k) => { const st = campStars(k), op = campOpen(k);
    return `<button class="cp${op ? '' : ' lock'}" data-cp="${k}" ${op ? '' : 'disabled'}><i>${k + 1}</i><b>${L.name}</b><small>${op ? L.goalText : '🔒 先通過上一關'}</small><span>${'★'.repeat(st)}<u>${'★'.repeat(3 - st)}</u></span>${L.cid != null && ROSTER[L.cid].img ? `<img src="${ROSTER[L.cid].img}" alt="">` : '<em>自選</em>'}</button>`; }).join('')}</div>`;
  const pr = ask('🏆 關卡挑戰', body(), [{ label: '返回', value: 0 }], { hd: 'c' });
  const bd = $('modal').querySelector('.mbd'); bd.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { LS.set('fm_campnext', +b.dataset.cp); location.reload(); });
  $('modal').querySelector('.mbox').classList.add('wide', 'csbox'); return pr;
}
// 開局：由 startGame 呼叫
async function campSetup() {
  const L = CAMP.lv; let cid = L.cid; if (cid == null) { cid = await selectChar(); if (cid == null) cid = 0; }
  CFG.mode = 'wealth'; CFG.ai = L.ai; const rest = ROSTER.map((_, k) => k).filter(k => k !== cid).sort(() => Math.random() - 0.5).slice(0, 3);
  setCast([cid, ...rest]); dealStart(); if (L.setup) L.setup();
}
// 交易特訓：關卡設定 mgEvery 時，每幾天收盤後 1 號位玩一場小遊戲
{ const _cd2 = closeDay; closeDay = async () => { await _cd2(); const L = CAMP.lv;
    if (L && L.mgEvery && !PL[0].out && day % L.mgEvery === 0) { const c = chars[0].position.clone(); c.y += 2; await miniGame(0, c, '交易特訓'); renderGoal(); hud(0); } }; }
// 記錄 1 號位用特殊卡讓對手少掉的淨值（關卡「外星入侵」類目標用）
{ const _uc2 = useCard; useCard = async (i, n, tgt) => { const k = PL[i].cards[n], t0 = i === 0 && tgt != null && k && CARD[k].atk ? worth(tgt) : null;
    await _uc2(i, n, tgt); if (t0 != null) PL[0].dmg = (PL[0].dmg || 0) + Math.max(0, t0 - worth(tgt)); }; }
// 掛勾：勝負判定、目標列、開局說明、結算
{ const _cw = checkWin; checkWin = () => CAMP.lv ? (!CAMP.lv.end && campDone() ? 0 : null) : _cw(); }
{ const _rg = renderGoal; renderGoal = () => { if (!CAMP.lv) return _rg(); const el = $('goal'); if (!el) return; const L = CAMP.lv;
    el.innerHTML = `<b>🏆 第 ${CAMP.idx + 1} 關：${L.name}</b><span class="gs">${L.goalText}</span><small>${campProgText(L)}・剩 ${Math.max(0, MAXDAY - day + 1)} 天</small>`; }; }
{ const _gb = goalBody; goalBody = () => { if (!CAMP.lv) return _gb(); const L = CAMP.lv;
    return `<p class="qq">🏆 第 ${CAMP.idx + 1} 關：${L.name}</p><p>${L.story}</p><p>🎯 <b>目標：</b>${L.goalText}（${L.days} 天內${L.end ? '，最後一天收盤時判定' : '，達成就立刻過關'}）</p><p>🤖 電腦難度：${AIP[L.ai].name}</p><div class="gtip">💡 ${L.tip}</div><p class="cxnote">⭐ 過關 1 星；${L.end ? '最後淨值比第二名多 20% 以上 2 星、多 50% 以上 3 星' : '用不到 70% 的天數過關 2 星、不到 50% 3 星'}。</p>`; }; }
{ const _go = gameOver; gameOver = async (w, kind) => { if (!CAMP.lv) return _go(w, kind);
    busy = true; auto = false; const L = CAMP.lv, k = CAMP.idx, win = kind !== 'bust' && (L.end ? L.val() >= L.target : (kind === 'last' && campDone()) || (w === 0 && campDone()) || campDone());
    if (SIM) { window.__simDone && window.__simDone({ level: k + 1, win, kind: kind || 'time', day, val: L.val(), target: L.target, out: !!PL[0].out, cid: PL[0].cid, w0: Math.round(worth(0)) }); return; }
    let st = 0; if (win) { if (L.end) { const ws = PL.map((_, j) => j).filter(j => j && !PL[j].out).map(worth), r = worth(0) / Math.max(1, ...ws); st = r >= 1.5 ? 3 : r >= 1.2 ? 2 : 1; }
      else { const used = Math.min(day, MAXDAY) / MAXDAY; st = used <= 0.5 ? 3 : used <= 0.7 ? 2 : 1; } const sv = campSave(); sv[k] = Math.max(sv[k] || 0, st); LS.set('fm_camp', sv); }
    sfx(win ? 'bell' : 'ng'); LS.del('fm_auto'); LS.del('fm_timed');
    const btns = win ? (k < CAMP_LV.length - 1 ? [{ label: '下一關 ▶', value: 'next', cls: 'pri' }] : []).concat([{ label: '關卡選單', value: 'menu' }, { label: '回標題', value: 'title' }]) : [{ label: '再挑戰一次', value: 'retry', cls: 'pri' }, { label: '關卡選單', value: 'menu' }, { label: '回標題', value: 'title' }];
    const v = await ask(win ? `🎉 第 ${k + 1} 關過關！` : `第 ${k + 1} 關挑戰失敗`, `<p class="qq">${win ? '<span class="bigstar">' + '★'.repeat(st) + '<u>' + '★'.repeat(3 - st) + '</u></span>' : (kind === 'bust' ? '💥 你破產了……' : '⏰ 時間到，沒有達成目標。')}</p><p>目標：${L.goalText}　結果：${campProgText(L)}</p><p>天數：${Math.min(day, MAXDAY)} / ${MAXDAY}　淨值：$${fmt(Math.max(0, worth(0)))}</p>${win && k === CAMP_LV.length - 1 ? '<p class="qq">🏆 恭喜你通過全部關卡，成為真正的金融大玩家！</p>' : ''}`, btns, { hd: win ? 'c' : '' });
    if (v === 'next') LS.set('fm_campnext', k + 1); else if (v === 'retry') LS.set('fm_campnext', k); else if (v === 'menu') LS.set('fm_campmenu', 1);
    location.reload(); }; }
{ const _gs = gameSnap; gameSnap = () => Object.assign(_gs(), { camp: CAMP.lv ? CAMP.idx : null, campV: 2 }); }
{ const _as = applySave; applySave = d => { if (d.camp != null && d.campV !== 2) d.camp = campMapOld(d.camp); if (d.camp != null && CAMP_LV[d.camp]) { CAMP.idx = d.camp; CAMP.lv = CAMP_LV[d.camp]; MAXDAY = CAMP.lv.days; } _as(d); }; }

// 模擬模式的「目標導向玩家」：1 號位由電腦操作時，每回合結束前依關卡目標多做一點事（模仿想過關的真人）
function goalBot(L) { const p = PL[0], spare = () => p.cash - 900;
  const buy5 = id => { const c = COMP[id][2] * 5 * 1.01; if (floatOf(id) >= 5 && spare() > c) { p.cash -= c; give(0, id, 5, COMP[id][2]); return true; } return false; };
  const toward = ids => ids.filter(id => chairOf[id] !== 0 && floatOf(id) >= 5).sort((a, b) => (p.hold[b] || 0) - (p.hold[a] || 0) || COMP[a][2] - COMP[b][2]);
  const g = L.goal;
  if (g === 'chairs' || g === 'skyscraper' || g === 'monopoly') {
    let pool = COMP.map((_, id) => id);
    if (g === 'monopoly') { const ind = L.ind || Object.keys(IND).sort((a, b) => COMP.filter((c, id) => c[1] === b && (chairOf[id] === 0 || p.hold[id])).length - COMP.filter((c, id) => c[1] === a && (chairOf[id] === 0 || p.hold[id])).length)[0]; pool = pool.filter(id => COMP[id][1] === ind); }
    for (let n = 0; n < 3; n++) { const t = toward(pool)[0]; if (t == null || !buy5(t)) break; updateChair(t); }
    if (g === 'skyscraper') COMP.forEach((_, id) => { if (chairOf[id] === 0 && BTYPE[id] < 3 && spare() > buildCost(id, 3)) { p.cash -= buildCost(id, 3); BTYPE[id] = 3; placeBuilding(id); } });
  }
  if (g === 'stockvalue') for (let n = 0; n < 3; n++) { const ids = COMP.map((_, id) => id).filter(id => floatOf(id) >= 5).sort((a, b) => COMP[b][2] - COMP[a][2]); if (!ids.length || !buy5(ids[0])) break; }
  if (g === 'diversify') { if ((p.bondU || 0) < 6) bondBuy(0, Math.min(6 - (p.bondU || 0), Math.floor(spare() / bondPx()))); if (Object.keys(p.hold).length < 4) buy5(COMP.map((_, id) => id).filter(id => !p.hold[id]).sort((a, b) => COMP[a][2] - COMP[b][2])[0]); }
  if (g === 'futures') { if (p.fut && Math.random() < 0.3) futClose(0); if (!p.fut) { const dir = marketMood === 'bear' ? -1 : 1; for (let n = 0; n < 5 && spare() > futIM(); n++) futOpen(0, dir); } }
  if (g === 'cash') {   // 想累積現金：股票、定存、公債、加密幣、期貨都換回現金
    Object.keys(p.hold).forEach(id => sellShares(0, +id, p.hold[id])); p.cash += p.dep || 0; p.dep = 0;
    if (p.bondU) bondSell(0, p.bondU); if (p.coin) coinSell(0, p.coin); if (p.fut) futClose(0); }
}

// 模擬模式：用電腦代替真人跑關卡，算過關率（tests/campsim.py）。p0ai＝1 號位的難度，對手用關卡設定的難度
if (SIM) { const _et3 = endTurn; endTurn = async i => { if (i === 0 && CAMP.lv && window.__goalBot) goalBot(CAMP.lv); return _et3(i); }; }
if (SIM) window.__simCamp = (k, cid, p0ai, bot = true) => new Promise(res => { window.__simDone = res; window.__p0ai = p0ai || 'normal';
  const L = CAMP_LV[k]; window.__goalBot = bot;
  // 目標導向：答題關走木橋（題目格多）、巡禮關走外環；要讓對手破產的關卡用積極難度出手
  window.__routePref = bot ? ({ quiz: 'short', fq: 'short', anyq: 'short', tour: 'ring' })[L.goal] : undefined; if (bot && (L.goal === 'invasion' || L.goal === 'damage')) window.__p0ai = 'hard'; window.__noBuy = bot && L.goal === 'cash'; window.__mgSkill = bot && L.mgEvery ? 0.75 : undefined; CAMP.idx = k; CAMP.lv = L; CFG.mode = 'wealth'; CFG.ai = L.ai; MAXDAY = L.days;
  started = true; document.body.classList.remove('intitle'); $('title').hidden = true;
  const c0 = L.cid ?? cid ?? 0, rest = ROSTER.map((_, j) => j).filter(j => j !== c0).sort(() => Math.random() - 0.5).slice(0, 3);
  setCast([c0, ...rest]); dealStart(); if (L.setup) L.setup();
  auto = true; cur = 0; busy = false; turn(); });
