// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== AI 擲骰前行動 ===== */

/* ===== 積極型 AI：出牌策略 ===== */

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
