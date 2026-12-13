// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
// ===== 4-5 角色專屬勝利／破關動畫（獨立模組）=====
const VFX = [];
const vtw = (ms, fn, sk) => new Promise(r => { const st = performance.now(); (function f() { const k = sk && sk.on ? 1 : Math.min(1, (performance.now() - st) / ms); fn(k); k < 1 ? requestAnimationFrame(f) : r(); })(); });
function vfxAdd(m, v, life, o = {}) { m.userData.vf = { v, t0: performance.now(), life, g: o.g ?? -7, spin: o.spin || 0, grow: o.grow || 0, floor: o.floor ?? -99 }; scene.add(m); VFX.push(m); return m; }
function vfxTick(dt) {
  const now = performance.now();
  for (let k = VFX.length - 1; k >= 0; k--) { const m = VFX[k], u = m.userData.vf, a = (now - u.t0) / u.life;
    if (a >= 1) { scene.remove(m); m.traverse(o => { if (o.material) o.material.dispose(); }); VFX.splice(k, 1); continue; }
    u.v.y += u.g * dt; m.position.addScaledVector(u.v, dt); if (m.position.y < u.floor) { m.position.y = u.floor; u.v.set(u.v.x * 0.5, Math.abs(u.v.y) * 0.3, u.v.z * 0.5); }
    if (u.spin) { m.rotation.x += u.spin * dt; m.rotation.y += u.spin * 1.3 * dt; }
    if (u.grow) m.scale.multiplyScalar(1 + u.grow * dt);
    const op = a > 0.7 ? 1 - (a - 0.7) / 0.3 : 1; m.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = op; } }); }
}
const VCOL = ['#ff5a4e', '#ffb000', '#2ec27e', '#3b82f6', '#a855f7', '#ff7ab6', '#ffffff'];
const vMat = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true });
const vGeo = { conf: new THREE.PlaneGeometry(0.13, 0.08), star: new THREE.OctahedronGeometry(0.1), cube: new THREE.BoxGeometry(0.12, 0.12, 0.12) };
const EMO = {};
function emoSp(e, s = 0.45) { if (!EMO[e]) { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.font = '76px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 48, 54); EMO[e] = new THREE.CanvasTexture(c); EMO[e].colorSpace = THREE.SRGBColorSpace; }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: EMO[e], transparent: true, depthWrite: false })); sp.scale.set(s, s, 1); return sp; }
const vr = (a, b) => a + Math.random() * (b - a);
function confetti(at, n = 40, cols = VCOL, up = 6) { for (let k = 0; k < n; k++) { const m = new THREE.Mesh(vGeo.conf, vMat(cols[k % cols.length])); m.position.copy(at); m.rotation.set(vr(0, 6), vr(0, 6), 0);
  vfxAdd(m, new THREE.Vector3(vr(-2.4, 2.4), vr(up * 0.6, up), vr(-2.4, 2.4)), vr(1600, 2400), { g: -6, spin: vr(4, 9) }); } }
function emoBurst(at, list, n = 10, sp = 2, up = 4, g = -3) { for (let k = 0; k < n; k++) vfxAdd(emoSp(list[k % list.length], vr(0.32, 0.5)).translateX(0), new THREE.Vector3(vr(-sp, sp), vr(up * 0.6, up), vr(-sp, sp)), vr(1500, 2200), { g }).position.copy(at); }
function winFanfare() { if (!AU.ctx || !SET.sfx) return; const t = AU.ctx.currentTime + 0.02, d = AU.fx; [523, 659, 784, 1047, 784, 1047].forEach((f, k) => tone(f, t + k * 0.13 + (k > 3 ? 0.1 : 0), k === 5 ? 0.5 : 0.14, 'square', 0.12, d)); }
const VLINE = ['我就說今天是我的日子！', '穩穩領息，笑到最後。', '技術面完美突破，收工！', '運氣也是實力的一部分～', '嗶嗶嗶！地球錢錢好好賺！', '這點小錢，灑灑水啦～', '收租收到手軟，哈哈哈！', '勝率計算結果：100%。'];
const VNAME = ['熱血勝利跳', '老神在在領股息', '多頭突破旋風', '幸運星光', '外星光束', '貴婦華麗轉圈', '包租公收租舞', 'Robo 機械舞'];
async function victoryAnim(i, title) {
  if (SIM || i == null || !chars[i]) return;
  const ch = chars[i], A = ch.userData.arms, cid = PL[i].cid ?? i, sk = { on: false };
  const gy = standY(where[i]), base = ch.position.clone(), sy = ch.scale.y, ry0 = ch.rotation.y;
  const T = (ms, fn) => vtw(ms, fn, sk), top = (h = 2) => base.clone().add(new THREE.Vector3(0, h, 0));
  // 鏡頭拉近、角色面向鏡頭
  const hid = chars.filter((c, j) => j !== i && c.visible && c.position.distanceTo(base) < 1.6); hid.forEach(c => c.visible = false);
  const ov = overview, sc = SET.cam; overview = false; SET.cam = true; follow = ch;
  const c0 = camera.position.clone(), t0 = controls.target.clone(), tg = base.clone().setY(gy + 1.6), cdst = tg.clone().add(OFFSET.clone().multiplyScalar(innerWidth < innerHeight ? 0.95 : 0.58));
  await T(650, k => { const e = ease(k); controls.target.lerpVectors(t0, tg, e); camera.position.lerpVectors(c0, cdst, e); });
  const face = Math.atan2(camera.position.x - base.x, camera.position.z - base.z);
  // 橫幅（點一下可略過）
  const bn = document.createElement('div'); bn.id = 'vban'; bn.innerHTML = `<b>${title}</b><span>${PL[i].name}・${VNAME[cid] || ''}</span><small>點一下略過</small>`; document.body.appendChild(bn);
  bn.onclick = () => { sk.on = true; }; winFanfare();
  let run = true; (function lp() { vfxTick(1 / 60); if (run || VFX.length) requestAnimationFrame(lp); })();
  ch.userData.act = true; await T(300, k => { ch.rotation.y = ry0 + (face - ry0) * ease(k); });
  bubble(i, VLINE[cid] || '贏啦！', 2600);
  const arms = (l, r, lz = 0, rz = 0) => { A[0].rotation.set(l, 0, lz); A[1].rotation.set(r, 0, rz); };
  try {
    if (cid === 0) {          // 阿發：三連跳＋輪流揮拳＋彩帶
      for (let n = 0; n < 3; n++) { await T(160, k => { ch.scale.y = sy * (1 - 0.18 * k); });
        confetti(top(1.6), 26, ['#ff8a1f', '#ffd23f', '#ff5a4e', '#fff']);
        await T(560, k => { ch.scale.y = sy * (0.82 + 0.18 * Math.min(1, k * 3)); ch.position.y = base.y + Math.sin(k * Math.PI) * 1.1; const up = n % 2 ? [-0.4, -3.0] : [-3.0, -0.4]; arms(up[0] * Math.sin(k * Math.PI), up[1] * Math.sin(k * Math.PI), -0.3, 0.3); }); }
      pop('YES！', '#ff8a1f', top(2.4)); await T(500, k => arms(-3 * ease(k), -3 * ease(k), -0.4, 0.4));
    } else if (cid === 1) {   // 老謝：點頭微笑，金幣從天而降
      arms(0.15, 0.15, -0.6, 0.6); let last = 0;
      await T(2800, k => { ch.rotation.x = Math.sin(k * Math.PI * 6) * 0.12; const n = Math.floor(k * 40);
        while (last < n) { last++; const c = new THREE.Mesh(coinGeo, new THREE.MeshStandardMaterial({ color: '#ffcf33', emissive: '#c98a00', emissiveIntensity: 0.55, metalness: 0.3, roughness: 0.35 })); c.rotation.x = Math.PI / 2; const ca = vr(0, 6.3), cr = vr(0.5, 1.2); c.position.copy(top(vr(1.9, 2.5))).add(new THREE.Vector3(Math.cos(ca) * cr, 0, Math.sin(ca) * cr));
          vfxAdd(c, new THREE.Vector3(0, -0.5, 0), 2400, { g: -4.5, spin: 5, floor: gy + 0.05 }); if (last % 8 === 0) sfx('coin'); } });
      ch.rotation.x = 0; pop('+股息', '#c98a00', top(2.3)); await T(400, k => arms(-1.2 * ease(k), 0.15, -0.6, 0.6));
    } else if (cid === 2) {   // 阿凱：旋風轉圈，身邊長出綠色 K 棒
      const bars = []; for (let n = 0; n < 8; n++) { const a = n / 8 * Math.PI * 2, h = 0.6 + n * 0.22, g = new THREE.Group();
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, 0.2), new THREE.MeshStandardMaterial({ color: n % 3 === 2 ? '#e5484d' : '#2ec27e', emissive: '#0a3', emissiveIntensity: 0.15 })); b.position.y = h / 2; g.add(b);
        const wk = new THREE.Mesh(new THREE.BoxGeometry(0.04, h + 0.5, 0.04), b.material); wk.position.y = h / 2; g.add(wk);
        g.position.set(base.x + Math.cos(a) * 1.5, gy, base.z + Math.sin(a) * 1.5); g.scale.y = 0.01; scene.add(g); bars.push(g); }
      await T(1500, k => { ch.rotation.y = face + ease(k) * Math.PI * 5; ch.position.y = base.y + Math.sin(k * Math.PI) * 0.5; arms(-1.4, -1.4, -1.2, 1.2); bars.forEach((g, n) => g.scale.y = Math.max(0.01, Math.min(1, k * 1.6 - n * 0.08))); });
      ch.rotation.y = face; await T(350, k => arms(0, -3.0 * ease(k), 0, 0.2)); pop('突破！', '#2ec27e', top(2.4)); confetti(top(1.8), 24, ['#2ec27e', '#7ef0a8', '#fff']);
      await T(1100, () => {}); bars.forEach(g => vfxAdd(g, new THREE.Vector3(0, 0, 0), 600, { g: 0, grow: -2.5 }));
    } else if (cid === 3) {   // 小莉：左右小跳揮手，星星螺旋上升
      let last = 0;
      await T(2600, k => { const h = Math.abs(Math.sin(k * Math.PI * 4)); ch.position.y = base.y + h * 0.45; ch.rotation.z = Math.sin(k * Math.PI * 4) * 0.18; arms(-2.6 + Math.sin(k * 30) * 0.4, -2.6 - Math.sin(k * 30) * 0.4, -0.4, 0.4);
        const n = Math.floor(k * 30); while (last < n) { last++; const a = last * 0.9, m = new THREE.Mesh(vGeo.star, vMat(last % 3 ? '#ffd23f' : '#ff7ab6'));
          m.position.copy(base).add(new THREE.Vector3(Math.cos(a) * 1.1, 0.4, Math.sin(a) * 1.1)); vfxAdd(m, new THREE.Vector3(-Math.sin(a) * 1.2, 2.6, Math.cos(a) * 1.2), 1800, { g: 0, spin: 6 }); } });
      ch.rotation.z = 0; emoBurst(top(2), ['🍀', '⭐', '✨'], 10, 1.8, 3.5); pop('好幸運！', '#ff7ab6', top(2.5)); await T(600, k => arms(-3 * ease(k), -3 * ease(k), -0.5, 0.5));
    } else if (cid === 4) {   // 嗶嗶：外星光束把自己吸上去轉圈再降落
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.3, 7, 28, 1, true), new THREE.MeshBasicMaterial({ color: '#7dffb0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.copy(base).setY(gy + 3.5); scene.add(beam); const rings = [];
      await T(400, k => beam.material.opacity = 0.45 * k);
      await T(1800, k => { ch.position.y = base.y + Math.sin(Math.min(1, k * 1.25) * Math.PI / 2) * 1.8 - (k > 0.8 ? (k - 0.8) / 0.2 * 1.8 : 0); ch.rotation.y = face + k * Math.PI * 6; arms(-1.6, -1.6, -1.4, 1.4);
        if (rings.length < Math.floor(k * 9)) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 8, 32), vMat('#b6ffd0')); r.rotation.x = Math.PI / 2; r.position.copy(base).setY(gy + 0.2); rings.push(r); vfxAdd(r, new THREE.Vector3(0, 3, 0), 1300, { g: 0, grow: 0.5 }); } });
      ch.position.y = base.y; ch.rotation.y = face; await T(400, k => beam.material.opacity = 0.45 * (1 - k)); scene.remove(beam); beam.geometry.dispose(); beam.material.dispose();
      emoBurst(top(1.8), ['👽', '🛸', '✨'], 9, 2, 3.5); pop('嗶嗶！', '#2ec27e', top(2.4)); await T(500, k => arms(-3 * ease(k), -3 * ease(k), -0.3, 0.3));
    } else if (cid === 5) {   // 金小姐：優雅轉圈，愛心與鑽石四散
      await T(2000, k => { ch.rotation.y = face + ease(k) * Math.PI * 4; arms(-0.2, -2.9, -1.1, 0.2); ch.position.y = base.y + Math.sin(k * Math.PI) * 0.2;
        if (Math.random() < 0.18) emoBurst(top(vr(1.2, 2)), ['💖', '💎', '✨', '💰'], 1, 2.4, 2.5, -2); });
      ch.rotation.y = face; emoBurst(top(1.8), ['💖', '💎', '💰', '✨'], 14, 2.4, 4); pop('完美～', '#ff5fa2', top(2.4)); await T(700, k => arms(-0.2, -2.9 + 1.4 * ease(k), -1.1, 0.2));
    } else if (cid === 6) {   // 包租公：捧腹大笑彈跳，小房子一間間冒出來
      const hs = []; for (let n = 0; n < 6; n++) { const a = n / 6 * Math.PI * 2 + 0.3, g = new THREE.Group(), col = ['#ffcf6e', '#9fd8ff', '#ffa9a9'][n % 3];
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.42), new THREE.MeshStandardMaterial({ color: col })); b.position.y = 0.18; g.add(b);
        const rf = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.3, 4), new THREE.MeshStandardMaterial({ color: '#d2453b' })); rf.position.y = 0.51; rf.rotation.y = Math.PI / 4; g.add(rf);
        g.position.set(base.x + Math.cos(a) * 1.6, gy, base.z + Math.sin(a) * 1.6); g.scale.setScalar(0.01); scene.add(g); hs.push(g); }
      await T(2600, k => { const b = Math.sin(k * Math.PI * 8); ch.scale.set(ch.scale.x, sy * (1 + b * 0.08), ch.scale.z); ch.position.y = base.y + Math.max(0, b) * 0.25; arms(-0.9 + b * 0.3, -0.9 - b * 0.3, -0.9, 0.9);
        hs.forEach((g, n) => { const q = Math.min(1, Math.max(0, k * 7 - n * 0.9)); g.scale.setScalar(Math.max(0.01, q < 1 ? q * 1.25 - Math.max(0, q - 0.8) * 1.25 : 1)); });
        if (Math.random() < 0.05) pop('哈', '#a0522d', top(vr(2, 2.4))); });
      ch.scale.y = sy; emoBurst(top(1.8), ['🔑', '💵', '🏠'], 9, 2, 3.5); pop('收租囉！', '#a0522d', top(2.5)); await T(900, () => {});
      hs.forEach(g => vfxAdd(g, new THREE.Vector3(0, 0, 0), 600, { g: 0, grow: -2.5 }));
    } else {                  // Robo：機械舞（一格一格的動作）＋數據方塊
      const poses = [[-1.57, 0, 0, 0], [0, -1.57, 0, 0], [-3, -3, 0, 0], [-1.57, -1.57, -1.57, 1.57], [0, 0, -0.8, 0.8], [-3, 0, 0, 0], [0, -3, 0, 0], [-3, -3, -0.3, 0.3]];
      let last = -1;
      await T(2800, k => { const n = Math.min(poses.length - 1, Math.floor(k * poses.length)); if (n !== last) { last = n; const p = poses[n]; arms(p[0], p[1], p[2], p[3]); ch.rotation.y = face + [0, Math.PI / 2, 0, -Math.PI / 2][n % 4]; ch.position.y = base.y + (n % 2) * 0.15; sfx('click');
          for (let q = 0; q < 6; q++) { const m = new THREE.Mesh(vGeo.cube, vMat(q % 2 ? '#22d3ee' : '#a5f3fc')); m.position.copy(top(1.6)); vfxAdd(m, new THREE.Vector3(vr(-2, 2), vr(2, 4), vr(-2, 2)), 1200, { g: -5, spin: 3 }); } } });
      ch.rotation.y = face; ch.position.y = base.y; pop('100%', '#06b6d4', top(2.4)); confetti(top(1.8), 20, ['#22d3ee', '#a5f3fc', '#ffffff']); await T(500, k => arms(-1.57, -1.57 * ease(k), 0, 0));
    }
    await T(900, () => {});
  } finally {
    ch.position.copy(base); ch.rotation.set(0, face, 0); ch.scale.y = sy; A.forEach(a => a.rotation.set(0, 0, 0)); ch.userData.act = false;
    run = false; bn.classList.add('out'); setTimeout(() => bn.remove(), 400); overview = ov; SET.cam = sc; hid.forEach(c => c.visible = true);
  }
}
// 掛在最外層：先播勝利動畫，再顯示結算
{ const _go2 = gameOver; gameOver = async (w, kind) => {
    try { let wi = null, title = '';
      if (typeof CAMP !== 'undefined' && CAMP.lv) { const L = CAMP.lv; const win = kind !== 'bust' && (L.end ? L.val() >= L.target : campDone()); if (win) { wi = 0; title = `🏆 第 ${CAMP.idx + 1} 關 破關！`; } }
      else if (kind !== 'bust') { if (kind === 'last') w = aliveIdx()[0];
        wi = w != null ? w : PL.map((p, i) => ({ i, v: p.out ? -1 : worth(i) })).sort((a, b) => b.v - a.v)[0].i; title = wi === 0 ? '🏆 恭喜獲勝！' : `🏆 ${PL[wi].name} 獲勝！`; }
      if (wi != null) { busy = true; await victoryAnim(wi, title); }
    } catch (e) { console.warn('victory', e); }
    return _go2(w, kind); }; }
setTimeout(() => { if (window.__t) window.__t.victoryAnim = victoryAnim; }, 0);

window.__merge = mergeStatic();
window.__cam = () => [sun.shadow.camera.right, camera.position.x, camera.position.y, camera.position.z, controls.target.x, controls.target.z, SET.cam, overview]; window.__view = (a, b, c, x, y, z) => { SET.cam = false; overview = false; camera.position.set(a, b, c); controls.target.set(x, y, z); controls.update(); };
window.__t = { snapTo: i => { follow = chars[i]; SET.cam = true; overview = false; const g = chars[i].position.clone(); g.y = 0.6; camera.position.add(g.clone().sub(controls.target)); controls.target.copy(g); controls.update(); }, talkNow, talkBubble, placeTalk, talkObstacles, bubble, setNextMg, MG, MG_RANGE, tradePay, updownPay, budgetPay, compoundPay, scamPay, compVal, compPair, campSave, aiMgPay, miniGame, cardOdds, achReset, achGot, achCount, achHTML, ACH, achCheckState, drawCard, cardOdds, pickWeighted, FIN_KEYS, ATK_KEYS, SEAT_BONUS, RICH_BONUS, FATE, NEWS, applyNews, FORK, JOIN, NR, SHORT, finqOutcome, FINQ, FQB, finqBagSnap, tourPay, TOUR_COMPS, applySave, QB, nextQuiz, quizBagSnap, perfState, resetAutoGfx, renderer, sun, coinsArr, coins, buildVal, worth, BT, buildCost, PL, COMP, where, tiles, chairOf, cardsModule: CardsModule, aiModule: AiModule, hud, renderHand, CAMP, CAMP_LV, campMenu, PRD, futOpen, bondBuy, coinBuy, prodVal, openProducts, PH, showChart, recordPrices, openMarket, QUIZ, pickLevel, settleDebt, bankrupt, EVLOG, AIP, CFG, SET, applyGfx, chars, updateChair, BTYPE, landOn, quiz, closeDay: () => closeDay(), ROSTER, setCast, selectChar, makeCharC, setSpd: v => { SPD = v; }, rollLine, rollTest: async (i, v) => { await preRollTalk(i); return rollAnim(i, v); }, rollPrep: i => { const c = chars[i].position; __view(c.x + 3.2, c.y + 3.0, c.z + 5.0, c.x, c.y + 1.2, c.z + 0.6); }, setAuto: v => { autoLeft = v; }, walkerModel, dogModel, WK, scene, walkers, isA, isB, openGuide, startTour, npcs, spawnNPC, removeNPC, npcMeet, setNpcLife: v => npcLife = v, openPlayer, openCodex, CODEX, renderHand, cardBg, PL, useCard, cardOk, sendTo, where, CARD, ATK_KEYS, FIN_KEYS, tiles, COMP, warp };
window.__demo = { start: () => startGame(null), fast: () => { window.__forceSpd = 0.15; SPD = 0.15; }, go: () => $('go').onclick(), auto: () => $('auto').onclick(), save: () => saveMenu(), snap: () => gameSnap(), state: () => ({ cur, day, busy, waiting, modal: !$('modal').hidden, title: $('modal').querySelector('.mhd')?.textContent }) };
