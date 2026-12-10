// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== AI 擲骰前行動 ===== */
async function aiPre(i) {
  const p = PL[i]; p.gachaUsed = false;
  if (p.frozen) return;
  if (Math.random() < 0.2 && p.cash > 1500) { await useFacility('gacha', i); await wait(500); }
  if (!p.bet && Math.random() < 0.3) { await useFacility('predict', i); await wait(400); }
  await useFacility('bank', i);
  if (balloonDay !== day && Math.random() < 0.15) { await useFacility('balloon', i); await wait(500); }
  await aiFinCards(i);   // 金融卡：每回合最多 2 張，依局勢判斷
  // 特殊卡：手上有就積極出，每回合最多 2 張（保留 1 張留給「狹路相逢」時用）
  for (let n = 0; n < aip().max; n++) { const atkN = p.cards.filter(k => CARD[k].atk).length; if (!atkN || (n && atkN < 2) || Math.random() > aip().atk) break; if (!(await aiAttack(i))) break; }
  if (p.cash > 2500 && Math.random() < 0.55) {
    const near = Object.keys(p.hold).map(Number).filter(id => chairOf[id] !== i && floatOf(id) >= 5 && p.hold[id] + 5 >= CHAIR_MIN - 5).sort((a, b) => p.hold[b] - p.hold[a]);
    const id = near.length ? near[0] : Math.floor(Math.random() * COMP.length);
    const cost = COMP[id][2] * 5 * (1 + feeOf(p)), lo = Math.round(COMP[id][2] * 5 * 0.6);
    if (floatOf(id) >= 5 && p.cash > cost + 1200) { p.cash -= cost; give(i, id, 5, COMP[id][2]); }
    else if (floatOf(id) >= 5 && near.length && p.cash > cost - lo + 300 && loanRoom(i) >= lo && Math.random() < aip().lev) { p.loan += lo; p.cash -= cost - lo; give(i, id, 5, COMP[id][2]); toast(`${p.name} 融資買進 ${COMP[id][0]} 5 股<small>借款 $${fmt(lo)}，目前借款 $${fmt(p.loan)}</small>`, 1600); } }
  aiProd(i);
  // 電腦也會在行情頁擴建自己當董事長的公司
  if (Math.random() < aip().build) { const mine = COMP.map((_, k) => k).filter(k => chairOf[k] === i && BTYPE[k] < 3).sort((a, b) => COMP[b][2] - COMP[a][2]);
    for (const id of mine) { const ups = [3, 2, 1].filter(u => u > BTYPE[id] && p.cash - buildCost(id, u) > 1200); if (ups.length) { const u = ups[0], cost = buildCost(id, u); p.cash -= cost; BTYPE[id] = u; placeBuilding(id, true); compTex[id].userData.redraw && compTex[id].userData.redraw(); toast(`${p.name} 把 ${COMP[id][0]} 改建成${BT[u].name}<small>租金變成 股價 × ${BT[u].rate}</small>`, 1800); break; } } }
  if (p.loan > 0 && p.cash > p.loan + 2500) { const v = p.loan; p.cash -= v; p.loan = 0; toast(`${p.name} 還清融資 $${fmt(v)}`); }
}

/* ===== 積極型 AI：出牌策略 ===== */
const TAUNT = [, ['年輕人，學著點！', '老謝出招了！', '不好意思囉～', '這叫經驗！'], ['看招！', '技術面告訴我該出手了', '不要怪我～', '突破！'], ['嘿嘿～送你一張！', '小莉的驚喜！', '吃我這招！', '不要哭喔～']];
const taunt = i => { const L = ROSTER[PL[i].cid].taunt; if (L) pop(L[Math.floor(Math.random() * L.length)], PL[i].col, chars[i].position.clone().add(new THREE.Vector3(0, 2.7, 0))); };
// 特殊卡打誰、用哪張的分數
function atkScore(i, k, t) {
  if (cardOk(i, k, t)) return -1; const q = PL[t], lead = PL.map((_, j) => worth(j)).sort((a, b) => b - a)[0];
  let s = 10 + worth(t) / Math.max(1, lead) * 20; if (t === 0) s += aip().bias;   // 偏好打領先者；積極難度特別愛找真人玩家麻煩
  if (q.cards.includes('shield')) s -= 25;
  if (k === 'audit') s += q.cash / 200; if (k === 'scam' || k === 'collect') s += Math.min(q.cash, 400) / 40;
  if (k === 'police' || k === 'virus') s += 18 + (q.cards.includes('lawyer') ? -20 : 0); if (k === 'freeze') s += q.orders ? 10 : 4;
  if (k === 'steal') s += q.cards.length * 6; if (k === 'rumor') { const id = mostHeld(t); s += id != null ? q.hold[id] * COMP[id][2] / 150 : 0; }
  if (k === 'takeover') s += 22; if (k === 'swap') { const d = (where[t] - where[i] + NR) % NR; s += where[t] < NR && where[i] < NR && d > 3 && d < NR / 2 ? 12 : -30; }
  if (k === 'banana') s += 6; if (k === 'nosalary') s += 8;
  if (k === 'margincall') s += q.loan ? 20 : 8; if (k === 'robin') s += (q.cash - PL[i].cash) / 150; if (k === 'treat') s += 10; if (k === 'deptax') s += (q.dep || 0) / 100;
  if (k === 'traffic') s += 7; if (k === 'nocard') s += q.cards.filter(c => !CARD[c].passive).length * 5; if (k === 'nobuy') s += 6; if (k === 'sendstart') s += where[t] < NR && where[t] > NR * 0.6 ? 4 : 14;
  if (k === 'magnet') s += 2; if (k === 'discard') s += q.cards.length * 5; if (k === 'copy') s += q.cards.length * 4;
  if (k === 'dumpstock' || k === 'crashind') { const id = mostHeld(t); s += id != null ? q.hold[id] * COMP[id][2] / 160 : 0; if (k === 'crashind' && id != null && (PL[i].hold[id] || 0) > 0) s -= 10; }
  if (k === 'demolish') s += 25; if (k === 'voidpos') s += 15; if (k === 'tollx2') s += 6; if (k === 'jinx') s += 9; if (k === 'tired') s += 5;
  return s;
}
async function aiAttack(i, onlyT, why) {
  const p = PL[i]; if (p.frozen || p.nocard) return false; let best = null;
  p.cards.forEach((k, n) => { if (!CARD[k].atk) return; (onlyT != null ? [onlyT] : others(i)).forEach(t => { const sc = atkScore(i, k, t); if (sc > 0 && (!best || sc > best.sc)) best = { n, t, sc, k }; }); });
  if (!best) return false;
  follow = chars[best.t]; if (why) toast(`${why}<small>${p.name} 對 ${PL[best.t].name} 出手！</small>`, 1500); taunt(i); await wait(why ? 800 : 400);
  await useCard(i, best.n, best.t); await wait(500); follow = chars[cur]; return true;
}
// 骰子落點評分（給遙控骰子用）
function tileScore(i, t) {
  const tl = tiles[t], ty = tl.t; let s = 0;
  const nn = npcs.find(n => n.t === t); if (nn) s += NPC_DEF[nn.k].good ? 90 : -70;
  if (/^c\d/.test(ty)) { const id = +ty.slice(1), ch = chairOf[id]; if (ch === i) s += 40; else if (ch != null && (PL[i].hold[id] || 0) < FREE_MIN) s -= COMP[id][2] * BT[BTYPE[id]].rate / 20; else s += 15; }
  else s += { quiz: 35, card: 30, spcard: 40, fate: 5, news: 0, park: 0, start: 20, jail: 0, tax: -35, fsc: -45, police: -100, hospital: -15 }[ty] || 0;
  return s;
}
function bestDice(i) { let t = where[i], best = 4, bs = -1e9; for (let n = 1; n <= 6; n++) { t = next(t, 'ring'); const sc = tileScore(i, t); if (sc > bs) { bs = sc; best = n; } } return { n: best, sc: bs }; }
function newsBias() { const e = nextNews.e, inds = Object.keys(IND); return (e.all || 0) + inds.reduce((s, k) => s + (e[k] || 0), 0) / inds.length; }
async function aiFinCards(i) {
  const p = PL[i]; let used = 0, knows = false; if (p.nocard) return;
  for (let guard = 0; guard < 6 && used < aip().fin; guard++) {
    const want = k => { if (cardOk(i, k)) return false;
      if (k === 'dice') return bestDice(i).sc >= 30; if (k === 'insider') return p.cards.includes('call') || p.cards.includes('put') || Math.random() < 0.5;
      if (k === 'call') return p.cash > 700 && (knows ? newsBias() > 0 : marketMood === 'bull' || Math.random() < 0.4); if (k === 'put') return p.cash > 700 && (knows ? newsBias() < 0 : marketMood === 'bear' || Math.random() < 0.3);
      if (k === 'crypto') return p.cash > 2200 && Math.random() < 0.6; if (k === 'bond') return p.cash > 1800; if (k === 'guard') return stockVal(i) > 1500;
      if (k === 'dividend') return stockVal(i) > 1200; if (k === 'margin') return p.cash > 1200; if (k === 'short') return Math.random() < 0.5;
      return true; };
    const n = p.cards.findIndex(k => !CARD[k].atk && !CARD[k].passive && want(k)); if (n < 0) break;
    const k = p.cards[n];
    if (k === 'dice') { const b = bestDice(i); p.cards.splice(n, 1); p.fixed = b.n; say(i, '遙控骰子！'); toast(`${p.name} 使用金融卡<small>遙控骰子：指定擲出 ${b.n} 點</small>`); hud(); }
    else { await useCard(i, n); toast(`${p.name} 使用金融卡<small>${CARD[k].name}</small>`); if (k === 'insider') knows = true; }
    used++; await wait(600);
  }
}

/* ===== 擲骰前台詞＋每位玩家專屬擲骰動作 ===== */
const ROLL_LINES = [
  ['看我的！', '骰子大神保佑', '這把一定大！', '六六六！', '衝了衝了～', '手氣來了！', '今天是我的日子', '走一步算一步', '拜託別踩到稅務局', '董事長位子我來了', '要買股票囉', '幸運骰出擊！'],
  ['年輕人看好了', '穩穩擲就好', '慢慢來比較快', '老夫吹口仙氣', '當年我可是骰王', '做人要穩健', '巴菲特也會擲骰吧', '先看報紙再說', '這叫價值投擲', '不追高、不殺低', '退休金靠這把', '老謝出馬！'],
  ['數據顯示會是 6', '我算過機率了', '技術面看漲！', '這是黃金交叉', 'K 棒突破！', '停損點設好了', '量能放大中', '根據回測…', '均線多頭排列', '演算法啟動', '布林通道上緣見', '阿凱的必勝骰'],
  ['嘿嘿～看我的', '幸運星來了✨', '骰子乖乖喔～', '珍奶加持！', '小莉衝呀～', '要大要大要大', '今天穿幸運色', '可愛的骰子～', '許願：好運連連', '咻～飛出去', '跳一下再丟', '小確幸骰！'] ];
const SIT_LINES = { lead: ['第一名就是我～', '繼續保持領先！', '追不上我吧？'], last: ['要逆轉了！', '最後一名不是我', '反攻開始！'], poor: ['錢錢快回來…', '口袋好空…', '要省一點了'],
  atk: ['手上有好牌喔～', '等等送你一張卡', '嘿嘿，我有秘密武器'], rich: ['現金滿滿！', '錢多到不知道怎麼花'] };
function rollLine(i) {
  const p = PL[i], ws = PL.map((_, k) => worth(k)), me = ws[i], pool = [...ROSTER[PL[i].cid].lines];
  if (me >= Math.max(...ws)) pool.push(...SIT_LINES.lead); if (me <= Math.min(...ws)) pool.push(...SIT_LINES.last);
  if (p.cash < 1000) pool.push(...SIT_LINES.poor); if (p.cash > 8000) pool.push(...SIT_LINES.rich); if (p.cards.some(k => CARD[k].atk)) pool.push(...SIT_LINES.atk);
  let t = where[i]; for (let s = 1; s <= 6; s++) { t = next(t, 'ring'); const nn = npcs.find(n => n.t === t); if (nn) { pool.push(NPC_DEF[nn.k].good ? `${NPC_DEF[nn.k].name}等我！` : `別讓我碰到${NPC_DEF[nn.k].name}…`); break; } }
  return pool[Math.floor(Math.random() * pool.length)];
}
// 跟著角色的對話泡泡
function bubble(i, text, ms = 2000) {
  ms += READ_EXTRA;
  const ch = chars[i]; if (ch.userData.bub) { ch.remove(ch.userData.bub); ch.userData.bub = null; }
  const cv = document.createElement('canvas'), x = cv.getContext('2d'), F = '900 34px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; x.font = F;
  const w = Math.min(500, Math.ceil(x.measureText(text).width) + 44); cv.width = w; cv.height = 92; x.font = F;
  x.fillStyle = '#fff'; x.strokeStyle = PL[i].col; x.lineWidth = 6; x.beginPath(); x.roundRect(4, 4, w - 8, 64, 30); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(w / 2 - 12, 66); x.lineTo(w / 2, 88); x.lineTo(w / 2 + 12, 66); x.closePath(); x.fill(); x.beginPath(); x.moveTo(w / 2 - 12, 68); x.lineTo(w / 2, 88); x.lineTo(w / 2 + 12, 68); x.stroke();
  x.fillStyle = '#4a3420'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 37);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); sp.renderOrder = 12; const h = 0.42; sp.scale.set(h * w / 92, h, 1); sp.position.y = 1.75; capSp(sp, 46);
  ch.add(sp); ch.userData.bub = sp; const t0 = performance.now();
  (function f() { if (ch.userData.bub !== sp) return; const a = (performance.now() - t0) / ms; const pop = Math.min(1, a * 8); sp.scale.set(h * w / 92 * pop, h * pop, 1);
    sp.material.opacity = a > 0.85 ? Math.max(0, (1 - a) / 0.15) : 1; if (a < 1) requestAnimationFrame(f); else { ch.remove(sp); ch.userData.bub = null; tex.dispose(); sp.material.dispose(); } })();
}
async function preRollTalk(i) { bubble(i, rollLine(i), 1900); await wait(750); }
// 擲骰動作
const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
async function rollAnim(i, v) {
  const ch = chars[i], A = ch.userData.arms, base = ch.position.clone(), ry = ch.rotation.y, sy = ch.scale.y, gy = standY(where[i]);
  const f = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), side = new THREE.Vector3(f.z, 0, -f.x);
  const L = base.clone().addScaledVector(f, 1.15).addScaledVector(side, (Math.random() - 0.5) * 0.5); L.y = gy + 0.28;
  const handPos = () => { ch.updateMatrixWorld(true); return A[1].localToWorld(new THREE.Vector3(0.1, -0.3, 0.1)); };
  const arc = (a, b, k, h) => { die.position.lerpVectors(a, b, k); die.position.y += Math.sin(k * Math.PI) * h; };
  ch.userData.act = true; die.visible = true; die.scale.setScalar(0.75); sfx('dice');
  const resetArms = () => { A.forEach(a => a.rotation.set(0, 0, 0)); };
  const style = ROSTER[PL[i].cid].roll;
  if (style === 0) {   // 阿發：雙手高舉搖骰 → 蹲 → 跳起來往上拋
    const top = () => base.clone().add(new THREE.Vector3(0, 2.1, 0));
    await tween(520, k => { const e = ease(Math.min(1, k * 2)); A[0].rotation.x = A[1].rotation.x = -2.9 * e; A[0].rotation.z = -0.35 * e; A[1].rotation.z = 0.35 * e;
      die.position.copy(top()).add(new THREE.Vector3(Math.sin(k * 70) * 0.07 * e, Math.abs(Math.sin(k * 50)) * 0.05, 0)); die.rotation.set(k * 9, k * 7, Math.sin(k * 60) * 0.4); });
    await tween(200, k => { ch.scale.y = sy * (1 - 0.16 * k); die.position.y = top().y - 0.25 * k; });
    const a = die.position.clone();
    await tween(720, k => { ch.scale.y = sy * (0.84 + 0.16 * Math.min(1, k * 3)); ch.position.y = base.y + Math.sin(Math.min(1, k * 1.6) * Math.PI) * 0.6;
      A[0].rotation.x = A[1].rotation.x = -2.9 + 1.6 * k; arc(a, L, k, 2.4); die.rotation.set(9 + k * 16, 7 + k * 13, k * 10); });
  } else if (style === 1) {   // 老謝：彎腰對骰子吹口仙氣 → 往後擺手 → 低手滾出去
    let puffed = false;
    await tween(680, k => { const e = ease(k); ch.rotation.x = 0.25 * e; A[1].rotation.x = -1.75 * e; A[1].rotation.z = 0.5 * e; die.position.copy(handPos()); die.rotation.set(0, k * 2, 0);
      if (k > 0.55 && !puffed) { puffed = true; pop('呼～', '#9fb4c8', base.clone().add(new THREE.Vector3(0, 2.0, 0))); } });
    await tween(320, k => { const e = ease(k); A[1].rotation.x = -1.75 + 2.7 * e; A[1].rotation.z = 0.5 * (1 - e); ch.rotation.x = 0.25 - 0.1 * e; die.position.copy(handPos()); });
    const a = die.position.clone();
    await tween(900, k => { A[1].rotation.x = 0.95 - 2.0 * Math.min(1, k * 3); ch.rotation.x = 0.15 * (1 - k);
      die.position.lerpVectors(a, L, ease(k)); die.position.y = a.y + (L.y - a.y) * Math.min(1, k * 2.5) + Math.abs(Math.sin(k * Math.PI * 3)) * 0.32 * (1 - k); die.rotation.set(k * 14, 0, k * 3); });
  } else if (style === 2) {   // 阿凱：原地轉一圈 → 指天擺 pose → 彈指把骰子彈上天
    await tween(620, k => { const e = ease(k); ch.rotation.y = ry + e * Math.PI * 2; A[0].rotation.z = -1.3 * Math.sin(k * Math.PI); A[1].rotation.z = 1.3 * Math.sin(k * Math.PI); die.position.copy(handPos()); die.rotation.y = k * 8; });
    pop('算好了！', PL[i].col, base.clone().add(new THREE.Vector3(0, 2.4, 0)));
    await tween(260, k => { const e = ease(k); ch.rotation.y = ry; A[1].rotation.x = -2.9 * e; A[0].rotation.z = -0.9 * e; die.position.copy(handPos()); });
    const a = die.position.clone();
    await tween(780, k => { A[1].rotation.x = -2.9 + 1.2 * k; arc(a, L, k, 3.0); die.rotation.set(k * 4, k * 28, k * 4); });
  } else if (style >= 4) { await rollAnim2(i, style, ch, A, base, ry, sy, L, f, handPos, arc, ease); } else {   // 小莉：抱著骰子跳兩下 → 雙手高舉丟出 → 冒愛心
    pop('♥', '#ff5fa2', base.clone().add(new THREE.Vector3(0.3, 2.3, 0)));
    const hold = () => base.clone().addScaledVector(f, 0.38).add(new THREE.Vector3(0, ch.position.y - base.y + 0.75, 0));
    await tween(720, k => { ch.position.y = base.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.32; A[0].rotation.x = A[1].rotation.x = -1.0; A[0].rotation.z = -0.3 + Math.sin(k * 12) * 0.25; A[1].rotation.z = 0.3 + Math.sin(k * 12) * 0.25;
      die.position.copy(hold()); die.rotation.set(0, Math.sin(k * 12) * 0.5, Math.sin(k * 12) * 0.3); });
    const a = die.position.clone();
    await tween(700, k => { const e = ease(Math.min(1, k * 2.5)); A[0].rotation.x = A[1].rotation.x = -1.0 - 1.8 * e; A[0].rotation.z = -0.3 * (1 - e); A[1].rotation.z = 0.3 * (1 - e); ch.position.y = base.y;
      arc(a, L, k, 1.9); die.rotation.set(k * 10, k * 6, k * 12); });
    pop('♥', '#ff5fa2', L.clone().add(new THREE.Vector3(0, 0.9, 0)));
  }
  // 落地：小彈跳後定格在點數
  die.rotation.set(...UP[v]); sfx('hop'); const g0 = die.position.clone(); g0.y = L.y;
  await tween(260, k => { die.position.copy(g0); die.position.y = L.y + Math.sin(k * Math.PI) * 0.22 * (1 - k * 0.5); });
  ch.position.copy(base); ch.rotation.set(0, ry, 0); ch.scale.y = sy; resetArms(); ch.userData.act = false;
  pop(v + ' 點', '#c25f00', L.clone().add(new THREE.Vector3(0, 0.9, 0)));
  await wait(520); die.visible = false; die.scale.setScalar(1);
  return v;
}
