// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 角色選擇＋角色專屬能力（續） ===== */
function luckyDraw(i, kind, head) { if (abOf(i) !== 'lucky' || Math.random() >= 0.5 || PL[i].cards.length >= HAND_MAX - 1) return;
  const k = drawCard(i, kind); pop('幸運星 +1 張', '#22b573', head.clone().add(new THREE.Vector3(0, 0.6, 0))); toast(`${PL[i].name} 的幸運星發動<small>多抽到一張「${CARD[k].name}」</small>`, 1800); }
// 新角色的擲骰動作
async function rollAnim2(i, style, ch, A, base, ry, sy, L, f, handPos, arc, ease) {
  if (style === 4) {   // 嗶嗶：天線發光、骰子漂浮旋轉（反重力）→ 咻一聲射出去
    pop('嗶嗶～', ROSTER[4].col, base.clone().add(new THREE.Vector3(0, 2.5, 0)));
    const hover = () => base.clone().addScaledVector(f, 0.45).add(new THREE.Vector3(0, 1.25 + (ch.position.y - base.y), 0));
    await tween(900, k => { const e = ease(Math.min(1, k * 2)); ch.position.y = base.y + 0.35 * e + Math.sin(k * 14) * 0.04; A[0].rotation.x = A[1].rotation.x = -1.4 * e; A[0].rotation.z = -0.6 * e; A[1].rotation.z = 0.6 * e;
      die.position.copy(hover()); die.position.y += Math.sin(k * 10) * 0.12; die.rotation.set(k * 6, k * 14, k * 4); die.scale.setScalar(0.75 + Math.sin(k * 20) * 0.04); });
    const a = die.position.clone();
    await tween(520, k => { ch.position.y = base.y + 0.35 * (1 - k); A[0].rotation.x = A[1].rotation.x = -1.4 + 2.2 * Math.min(1, k * 3); die.position.lerpVectors(a, L, ease(k)); die.position.y += Math.sin(k * Math.PI) * 0.3; die.rotation.set(6 + k * 20, 14, 4); });
  } else if (style === 5) {   // 金小姐：優雅轉一圈、撩頭髮，輕輕一拋（閃亮亮）
    await tween(650, k => { const e = ease(k); ch.rotation.y = ry + e * Math.PI * 2; A[0].rotation.x = -2.6 * Math.sin(k * Math.PI); A[0].rotation.z = -0.4 * Math.sin(k * Math.PI); die.position.copy(handPos()); });
    pop('✨', '#ffcc33', base.clone().add(new THREE.Vector3(0.3, 2.3, 0))); ch.rotation.y = ry;
    await tween(260, k => { A[1].rotation.x = -0.9 * ease(k); A[1].rotation.z = 0.3 * k; die.position.copy(handPos()); });
    const a = die.position.clone();
    await tween(760, k => { A[1].rotation.x = -0.9 - 1.0 * Math.min(1, k * 4); arc(a, L, k, 1.1); die.rotation.set(k * 5, k * 3, k * 6); if (k > 0.5 && !rollAnim2.sp) { rollAnim2.sp = 1; pop('✨', '#ffcc33', L.clone().add(new THREE.Vector3(0, 0.7, 0))); } });
    rollAnim2.sp = 0;
  } else if (style === 6) {   // 包租公：搧扇子 → 骰子舉高 → 用力往地上一拍「碰！」
    await tween(700, k => { A[1].rotation.x = -1.3 + Math.sin(k * 30) * 0.35; A[1].rotation.z = 0.4; A[0].rotation.x = -2.5 * ease(Math.min(1, k * 1.5)); ch.updateMatrixWorld(true);
      die.position.copy(A[0].localToWorld(new THREE.Vector3(-0.1, -0.3, 0.1))); die.rotation.set(0, k * 3, 0); });
    const a = die.position.clone(), hi = L.clone(); hi.y += 2.2;
    await tween(260, k => { die.position.lerpVectors(a, hi, ease(k)); die.rotation.set(k * 4, 3, k * 2); ch.position.y = base.y + Math.sin(k * Math.PI) * 0.2; });
    await tween(220, k => { die.position.lerpVectors(hi, L, k * k); die.rotation.set(4 + k * 6, 3, 2); A[0].rotation.x = -2.5 + 2.2 * k; ch.scale.y = sy * (1 - 0.12 * k); });
    pop('碰！', '#a16207', L.clone().add(new THREE.Vector3(0, 0.8, 0))); sfx('ng');
    await tween(260, k => { ch.scale.y = sy * (0.88 + 0.12 * k); die.scale.set(0.75 * (1 + 0.25 * (1 - k)), 0.75 * (1 - 0.25 * (1 - k)), 0.75 * (1 + 0.25 * (1 - k))); });
  } else {   // Robo：手臂像螺旋槳狂轉 → 骰子水平彈射，嗶一聲
    pop('運算中…', ROSTER[7].col, base.clone().add(new THREE.Vector3(0, 2.5, 0)));
    await tween(800, k => { A[1].rotation.x = -k * Math.PI * 6 * ease(k); A[0].rotation.z = -0.3; ch.rotation.y = ry + Math.sin(k * 40) * 0.05; die.position.copy(handPos()); die.rotation.set(k * 20, 0, 0); });
    pop('嗶—！', ROSTER[7].col, base.clone().add(new THREE.Vector3(0, 2.3, 0)));
    const a = die.position.clone();
    await tween(560, k => { A[1].rotation.x = -Math.PI / 2; ch.rotation.y = ry; die.position.lerpVectors(a, L, k); die.position.y += Math.sin(k * Math.PI) * 0.35; die.rotation.set(20 + k * 30, 0, k * 4); });
  }
}
// 角色選擇頁
function selectChar() { return new Promise(res => {
  let pick = selectChar.last ?? 0;
  const body = () => `<p class="cxnote">選一位角色陪你闖蕩金融小鎮！每位角色都有自己的專屬能力，其餘 3 位會隨機成為你的對手。</p>
    <div class="csgrid">${ROSTER.map((r, k) => `<button data-cs="${k}" class="cs${k === pick ? ' on' : ''}" style="--c:${r.col}"><img src="${r.img}" alt=""><b>${r.name}</b><small>${r.tag}</small></button>`).join('')}</div>
    <div class="csinfo" style="--c:${ROSTER[pick].col}"><img src="${ROSTER[pick].img}" alt=""><div><b>${ROSTER[pick].name}</b><span>${ROSTER[pick].tag}</span><p class="csab">⭐ ${ROSTER[pick].abName}：${ROSTER[pick].abDesc}</p><p class="csq">「${ROSTER[pick].lines[0]}」「${ROSTER[pick].chat[1]}」</p></div></div>`;
  ask('選擇角色', body(), [{ label: '就決定是你了！', value: 1, cls: 'pri' }, { label: '隨機', value: 'rnd' }, { label: '返回', value: 0 }], { hd: 'c' }).then(v => { if (v === 'rnd') pick = Math.floor(Math.random() * ROSTER.length); selectChar.last = pick; res(v ? pick : null); });
  const bind = () => { const bd = $('modal').querySelector('.mbd'); bd.querySelectorAll('[data-cs]').forEach(b => { b.onclick = () => { pick = +b.dataset.cs; bd.innerHTML = body(); bind(); sfx('click'); }; b.ondblclick = () => { pick = +b.dataset.cs; $('modal').querySelector('.mbtns button.pri').click(); }; }); };
  bind(); $('modal').querySelector('.mbox').classList.add('wide', 'csbox'); }); }

/* ===== 第 1 階段：破產出局、AI 難度、事件紀錄、畫質 ===== */
const alive = i => !PL[i].out;
const aliveIdx = () => PL.map((_, k) => k).filter(alive);
// 現金不足：定存 → 賣股（先賣市值大的） → 仍不足就破產
async function settleDebt(i, why) {
  const p = PL[i]; if (p.out || p.cash >= 0) return false;
  if (p.dep > 0) { const d = Math.min(p.dep, -p.cash); p.dep -= d; p.cash += d; if (d) logEv(`${p.name} 現金不足，動用定存 $${fmt(d)}`); }
  const sold = [];
  while (p.cash < 0 && Object.keys(p.hold).length) { const id = +Object.keys(p.hold).sort((a, b) => p.hold[b] * COMP[b][2] - p.hold[a] * COMP[a][2])[0], q = p.hold[id]; sold.push(COMP[id][0]); sellShares(i, id, q); p.cash -= Math.round(COMP[id][2] * q * 0.15); }
  if (p.cash < 0) prodLiquidate(i);
  if (sold.length) { toast(`${p.name} 現金不足<small>被迫以 85 折急售：${sold.join('、')}</small>`, 2200); }
  if (p.cash >= 0) { hud(); return false; }
  await bankrupt(i, why); return true;
}
async function bankrupt(i, why) {
  if (SIM) (window.__ST.busts ||= []).push({ cid: PL[i].cid, why, day });
  const p = PL[i], ch = chars[i]; p.out = true; p.cash = 0; p.dep = 0; p.loan = 0; p.cards = []; p.opts = []; p.shorts = []; p.bonds = []; p.crypto = 0; p.bet = null;
  Object.keys(p.hold).forEach(id => { delete p.hold[id]; delete p.cost[id]; updateChair(+id, true); }); p.fut = 0; p.futM = 0; p.bondU = 0; p.coin = 0;
  sfx('ng'); pop('破產!', '#e5484d', ch.position.clone().add(new THREE.Vector3(0, 2.2, 0))); logEv(`💥 ${p.name} 破產出局${why ? '（' + why + '）' : ''}`, '#e5484d');
  await tween(700, k => { ch.rotation.y += 0.25; ch.scale.setScalar(1.35 * (1 - k)); }); ch.visible = false;
  if (i === 0) return;   // 人類破產由呼叫端結束遊戲
  await ask(`${p.name} 破產出局！`, `<p class="qq">💥 ${p.name} 付不出${why || '欠款'}，賣光股票也不夠，宣告破產。</p><p>他的持股全部回到市場，董事長席次重新計算。</p>`, [{ label: '繼續', value: 1, cls: 'pri' }], { hd: 'c', timeout: auto ? 2500 : 0 });
  hud();
}
// AI 難度
const AIP = { easy: { name: '溫和', build: 0.25, lev: 0.2, atk: 0.35, max: 1, enc: 0.25, rea: 0.15, bias: 0, fin: 1, quiz: 0.5, note: '電腦較少出特殊卡，也不會特別針對你。適合新手。' },
  normal: { name: '普通', build: 0.5, lev: 0.5, atk: 0.7, max: 1, enc: 0.5, rea: 0.3, bias: 5, fin: 2, quiz: 0.6, note: '電腦會出牌也會反擊，但不會窮追猛打。' },
  hard: { name: '積極', build: 0.75, lev: 0.8, atk: 1, max: 2, enc: 0.85, rea: 0.6, bias: 15, fin: 2, quiz: 0.65, note: '電腦有卡就出、碰到就打，而且特別愛找你麻煩。' } };
const aip = () => AIP[CFG.ai] || AIP.normal;
// 事件紀錄
const EVLOG = [];
function logEv(text, col) { EVLOG.unshift({ d: Math.min(day, MAXDAY), text, col }); if (EVLOG.length > 120) EVLOG.length = 120; if (!$('logp').hidden) renderLog(); const b = $('logBtn'); if (b && $('logp').hidden) b.classList.add('new'); }
function renderLog() { $('logp').querySelector('.lgl').innerHTML = EVLOG.length ? EVLOG.map(e => `<div class="lg"><i>D${e.d}</i><span${e.col ? ` style="color:${e.col}"` : ''}>${e.text}</span></div>`).join('') : '<p class="cxnote">還沒有事件。</p>'; }
function toggleLog(on) { const lp = $('logp'); lp.hidden = on == null ? !lp.hidden : !on; if (!lp.hidden) { renderLog(); $('logBtn').classList.remove('new'); } }
// 畫質
function applyGfx() {
  const q = SET.gfx === 'auto' ? (matchMedia('(pointer:coarse)').matches || innerWidth < 900 ? 'medium' : 'high') : SET.gfx;
  renderer.setPixelRatio(q === 'high' ? Math.min(2, devicePixelRatio) : q === 'medium' ? Math.min(1.25, devicePixelRatio) : 1);
  sun.castShadow = q !== 'low'; const ms = q === 'high' ? 3072 : 1536;
  if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  birds.forEach(b => b.visible = q !== 'low');
  walkers.forEach((w, k) => { const v = q === 'high' || (q === 'medium' ? k < 8 : k < 4); w.g.visible = v; if (w.dog) w.dog.visible = v; if (w.lead) w.lead.visible = v; });
  renderer.setSize(innerWidth, innerHeight, false); applyGfx.q = q;
}
// 快速擲骰（極速／快轉時用）
async function quickRoll(i, v) { const ch = chars[i]; die.visible = true; die.scale.setScalar(1); sfx('dice');
  await tween(450, k => { die.position.set(ch.position.x, ch.position.y + 2.3 + Math.sin(k * Math.PI) * 0.6, ch.position.z); die.rotation.set(k * 15, k * 12, k * 9); });
  die.rotation.set(...UP[v]); await wait(300); die.visible = false; return v; }
const fxSkip = i => SET.speed === 'turbo' || (i !== 0 && SET.aiFast) || (i === 0 && auto && SET.aiFast);
