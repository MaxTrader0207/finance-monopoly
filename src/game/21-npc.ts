// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== NPC：福氣哥、財氣哥、倒楣哥、空頭哥、多頭哥（場上同時 2 位，每位停留 2 分鐘） ===== */
const NPC_DEF = structuredClone(NPCS);
const NPC_LIFE = 120000, npcs = [];
let npcLife = NPC_LIFE;
function makeNPC(k) {
  const d = NPC_DEF[k], g = new THREE.Group(), skin = M(SKIN, { roughness: 0.55 }), body = M(d.body), trim = M(d.trim);
  [-1, 1].forEach(s => { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.12, 6, 12), M('#3a2a1a')); leg.position.set(s * 0.1, 0.12, 0); g.add(leg); });
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.16, 8, 18), body); b.position.y = 0.42; b.scale.set(1.08, 1, 0.92); g.add(b);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.03, 8, 24), trim); belt.rotation.x = Math.PI / 2; belt.position.y = 0.36; g.add(belt);
  g.userData.arms = [];
  [-1, 1].forEach(s => { const pv = new THREE.Group(); pv.position.set(s * 0.25, 0.55, 0.02);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.13, 6, 10), body); arm.position.set(s * 0.05, -0.1, 0); arm.rotation.z = s * 0.5; pv.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), skin); hand.position.set(s * 0.11, -0.21, 0.02); pv.add(hand); g.add(pv); g.userData.arms.push(pv); });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), skin); head.position.y = 0.88; g.add(head);
  const eyeM = M('#2a1a10'); [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), eyeM); e.position.set(s * 0.09, 0.92, 0.245); if (k === 'unlucky') e.scale.y = 0.45; g.add(e);
    const ck = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M(k === 'unlucky' ? '#a5b4c8' : '#ff8fa3')); ck.position.set(s * 0.16, 0.84, 0.21); ck.scale.z = 0.4; g.add(ck); });
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 6, 14, Math.PI), M('#7a2a1a')); mouth.position.set(0, 0.82, 0.25); mouth.rotation.z = k === 'unlucky' || k === 'bear' ? 0 : Math.PI; g.add(mouth);
  const prop = new THREE.Group(); g.userData.arms[1].add(prop); prop.position.set(0.12, -0.3, 0.08);
  if (k === 'luck') {   // 紅帽＋福袋
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.14, 20), body); hat.position.y = 1.12; g.add(hat);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), trim); ball.position.y = 1.24; g.add(ball);
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M('#e5484d')); bag.scale.y = 1.15; prop.add(bag);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 12), trim); tie.rotation.x = Math.PI / 2; tie.position.y = 0.13; prop.add(tie);
    const fu = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), new THREE.MeshBasicMaterial({ map: facadeTex('福', '#ffd23f', '#c81e1e', 64, 64) })); fu.position.z = 0.135; fu.rotation.z = Math.PI / 4; prop.add(fu);
  } else if (k === 'rich') {   // 高帽＋金元寶
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 24), M('#1f2937')); brim.position.y = 1.08; g.add(brim);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 24), M('#1f2937')); top.position.y = 1.24; g.add(top);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.06, 24), trim); band.position.y = 1.13; g.add(band);
    const ingot = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.05, 10, 20), M('#ffcc33', { metalness: 0.7, roughness: 0.25, emissive: '#ffb300', emissiveIntensity: 0.25 })); ingot.scale.set(1.2, 0.6, 1); prop.add(ingot);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), M('#ffcc33', { metalness: 0.7, roughness: 0.25 })); dome.position.y = 0.03; prop.add(dome);
  } else if (k === 'unlucky') {   // 頭上烏雲＋雨滴，手拿破傘
    const cloud = new THREE.Group(); [[0, 0, 0.16], [0.15, -0.02, 0.12], [-0.15, -0.02, 0.12], [0.07, 0.07, 0.12]].forEach(([x, y, r]) => { const c = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), M('#566173')); c.position.set(x, y, 0); cloud.add(c); });
    cloud.position.y = 1.45; g.add(cloud); g.userData.cloud = cloud; g.userData.drops = [];
    for (let n = 0; n < 5; n++) { const dr = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 4, 6), M('#7cc4ff')); dr.position.set(-0.15 + n * 0.075, 1.3, (n % 2) * 0.05); g.add(dr); g.userData.drops.push(dr); }
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4), M('#555')); stick.position.y = 0.2; prop.add(stick);
    const um = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.1, 6, 1, true), M('#334155', { side: THREE.DoubleSide })); um.position.y = 0.42; um.rotation.z = 0.5; prop.add(um);
  } else if (k === 'bear') {   // 熊耳帽＋向下箭頭牌
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), trim); cap.position.y = 0.92; g.add(cap);
    [-1, 1].forEach(s => { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), trim); ear.position.set(s * 0.19, 1.15, 0); g.add(ear); });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5), M('#8b5a2b')); pole.position.y = 0.2; prop.add(pole);
    const sg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.03), M('#ffffff', { map: facadeTex('▼', '#16a34a', '#ffffff', 64, 64) })); sg.position.y = 0.5; prop.add(sg);
  } else if (k === 'bull') {   // 牛角頭盔＋向上箭頭牌
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), body); helm.position.y = 0.92; g.add(helm);
    [-1, 1].forEach(s => { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 10), trim); horn.position.set(s * 0.25, 1.12, 0); horn.rotation.z = -s * 0.9; g.add(horn); });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5), M('#8b5a2b')); pole.position.y = 0.2; prop.add(pole);
    const sg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.03), M('#ffffff', { map: facadeTex('▲', '#e5484d', '#ffffff', 64, 64) })); sg.position.y = 0.5; prop.add(sg);
  }
  // 腳下光圈
  const aura = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 32), new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  aura.rotation.x = -Math.PI / 2; aura.position.y = 0.02; g.add(aura); g.userData.aura = aura;
  shadeAll(g); aura.castShadow = false; g.scale.setScalar(1.55);
  // 名牌（含倒數）
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 72; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); sp.scale.set(1.5, 0.42, 1); sp.position.y = 1.75; sp.renderOrder = 9; g.add(sp); capSp(sp, 30);
  g.userData.label = { cv, tex, last: '' };
  return g;
}
function drawNpcLabel(n, sec) {
  const L = n.g.userData.label, txt = `${NPC_DEF[n.k].emoji} ${NPC_DEF[n.k].name} ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; if (L.last === txt) return; L.last = txt;
  const x = L.cv.getContext('2d'); x.clearRect(0, 0, 256, 72); x.fillStyle = NPC_DEF[n.k].col; x.beginPath(); x.roundRect(4, 6, 248, 58, 29); x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke();
  x.fillStyle = '#fff'; x.font = '900 30px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 37); L.tex.needsUpdate = true;
}
const npcPos = t => { const p = wp(...tiles[t].xy); return new THREE.Vector3(p.x, TOPY, p.z); };
function spawnNPC() {
  const on = npcs.map(n => n.k), pool = Object.keys(NPC_DEF).filter(k => !on.includes(k) && k !== spawnNPC.lastGone);
  const k = pool[Math.floor(Math.random() * pool.length)], busyT = new Set([...where, ...npcs.map(n => n.t)]);
  let t; do { t = Math.floor(Math.random() * NR); } while (busyT.has(t) || [0, JAIL, HOSP].includes(t));
  const g = makeNPC(k); g.position.copy(npcPos(t)); g.scale.setScalar(0.01); scene.add(g);
  const n = { k, g, t, born: performance.now(), nextMove: performance.now() + 5000 + Math.random() * 4000, nextTalk: performance.now() + 3000 + Math.random() * 5000, moving: false, gone: false };
  npcs.push(n); tween(500, q => g.scale.setScalar(0.01 + 1.54 * Math.sin(q * Math.PI / 2) * (1 + 0.15 * Math.sin(q * Math.PI)))); sfx('card');
  pop(NPC_DEF[k].name + ' 登場!', NPC_DEF[k].col, g.position.clone().add(new THREE.Vector3(0, 3, 0)));
  if (started) toast(`${NPC_DEF[k].emoji} ${NPC_DEF[k].name} 出現了！<small>${NPC_DEF[k].desc}（停留 2 分鐘）</small>`, 2600);
  renderNpcBar(); return n;
}
function removeNPC(n) {
  if (n.gone) return; n.gone = true; spawnNPC.lastGone = n.k; const g = n.g;
  pop(NPC_DEF[n.k].name + ' 離開了', NPC_DEF[n.k].col, g.position.clone().add(new THREE.Vector3(0, 3, 0)));
  tween(500, q => { g.scale.setScalar(1.55 * (1 - q)); g.rotation.y += 0.3; }).then(() => scene.remove(g));
  npcs.splice(npcs.indexOf(n), 1); renderNpcBar();
}
function renderNpcBar() {
  const now = performance.now();
  $('npcbar').innerHTML = npcs.map(n => { const left = Math.max(0, Math.ceil((n.born + npcLife - now) / 1000)); return `<div class="nb" style="--c:${NPC_DEF[n.k].col}" title="${NPC_DEF[n.k].desc}"><span>${NPC_DEF[n.k].emoji}</span><b>${NPC_DEF[n.k].name}</b><i>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</i><u style="width:${left / (npcLife / 1000) * 100}%"></u></div>`; }).join('');
}
async function npcHop(n) {
  n.moving = true; const steps = 1 + Math.floor(Math.random() * 2);
  for (let s = 0; s < steps && !n.gone; s++) {
    let nt = n.t + 1 >= NR ? 0 : n.t + 1; const a = n.g.position.clone(), b = npcPos(nt);
    n.g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    await tween(420, q => { n.g.position.lerpVectors(a, b, q); n.g.position.y = a.y + Math.sin(q * Math.PI) * 0.6; }); n.t = nt;
  }
  if (!n.gone) n.g.rotation.y = 0.3; n.moving = false;
}
function npcTick(t) {
  if (!npcs.length && !started) return;
  const now = performance.now();
  npcs.slice().forEach(n => {
    const left = n.born + npcLife - now; drawNpcLabel(n, Math.max(0, Math.ceil(left / 1000)));
    const u = n.g.userData; u.aura.rotation.z = t; u.aura.material.opacity = 0.35 + 0.25 * Math.sin(t * 3);
    u.arms[0].rotation.x = Math.sin(t * 4) * 0.4; u.arms[1].rotation.x = -0.6 + Math.sin(t * 4 + 1) * 0.2;
    if (u.cloud) { u.cloud.position.x = Math.sin(t * 1.5) * 0.05; u.drops.forEach((d, k) => { d.position.y = 1.3 - ((t * 1.6 + k * 0.23) % 1) * 0.5; }); }
    if (!n.moving && left > 0) { const bob = Math.abs(Math.sin(t * 3)) * 0.06; n.g.position.y = TOPY + bob; }
    if (left <= 0) { removeNPC(n); return; }
    if (!n.moving && now > n.nextMove && !busy) { n.nextMove = now + 6000 + Math.random() * 5000; npcHop(n); }
    if (now > n.nextTalk) { n.nextTalk = now + 7000 + Math.random() * 7000; const L = NPC_DEF[n.k].lines; pop(L[Math.floor(Math.random() * L.length)], NPC_DEF[n.k].col, n.g.position.clone().add(new THREE.Vector3(0, 3.1, 0))); }
  });
  if (started) { while (npcs.length < 2) spawnNPC(); if (Math.floor(now / 1000) !== npcTick.sec) { npcTick.sec = Math.floor(now / 1000); renderNpcBar(); } }
}
// 玩家碰到 NPC 的效果
async function npcMeet(i, n) {
  const p = PL[i], d = NPC_DEF[n.k], head = chars[i].position.clone().add(new THREE.Vector3(0, 2.0, 0)), human = i === 0 && !auto;
  const L = d.lines; pop(L[Math.floor(Math.random() * L.length)], d.col, n.g.position.clone().add(new THREE.Vector3(0, 3.1, 0)));
  n.g.userData.arms.forEach(a => a.rotation.x = -2.4); sfx(d.good ? 'coin' : 'ng');
  let msg;
  if (n.k === 'luck') { if (Math.random() < 0.5) { const v = 100 * (3 + Math.floor(Math.random() * 6)); p.cash += v; pop('+$' + v, '#22b573', head); msg = `送你紅包 $${v}`; }
    else if (p.cards.length < HAND_MAX) { const k = drawCard(i); pop('好禮 ' + CARD[k].name, '#22b573', head); msg = `送你一張「${CARD[k].name}」`; } else { p.cash += 500; pop('+$500', '#22b573', head); msg = '手牌滿了，改送紅包 $500'; } }
  else if (n.k === 'rich') { const v = Math.round(Math.min(1500, Math.max(300, p.cash * 0.1))); p.cash += v; pop('+$' + v, '#22b573', head); msg = `財神加持，現金 +$${fmt(v)}`; }
  else if (n.k === 'unlucky') { if (Math.random() < 0.5 && p.cards.length) { const j = Math.floor(Math.random() * p.cards.length), k = p.cards.splice(j, 1)[0]; pop('弄丟 ' + CARD[k].name, '#e5484d', head); msg = `弄丟了一張「${CARD[k].name}」`; }
    else { const v = Math.min(Math.max(0, p.cash), 100 * (2 + Math.floor(Math.random() * 5))); p.cash -= v; pop('-$' + v, '#e5484d', head); msg = `倒楣損失 $${v}`; } }
  else if (n.k === 'bear') { const id = mostHeld(i); if (id == null) { pop('沒股票 好險', '#3b82f6', head); msg = '你沒有持股，空頭哥撲了個空'; } else { bumpPrice(id, -0.08); pop(COMP[id][0] + ' ▼8%', '#16a34a', head); msg = `${COMP[id][0]} 股價下跌 8%`; } }
  else if (n.k === 'bull') { const id = mostHeld(i); if (id == null) { const ids = COMP.map((_, k) => k).filter(k => floatOf(k) >= 3), id2 = ids[Math.floor(Math.random() * ids.length)]; if (id2 != null) { give(i, id2, 3, COMP[id2][2]); pop('+3 股', '#e5484d', head); msg = `送你 ${COMP[id2][0]} 3 股`; } else msg = '市場沒股票可送了'; }
    else { bumpPrice(id, 0.08); pop(COMP[id][0] + ' ▲8%', '#e5484d', head); msg = `${COMP[id][0]} 股價上漲 8%`; } }
  const ch = chars[i]; if (ch.userData) ch.userData.react = { type: d.good ? 'happy' : 'sad', t0: performance.now() };
  if (human) await ask(`碰到 ${d.emoji} ${d.name}`, `<p class="qq">「${L[Math.floor(Math.random() * L.length)]}」</p><p>${msg}</p>`, [{ label: d.good ? '太好了！' : '可惡…', value: 1, cls: 'pri' }], { hd: d.good ? 'c' : '', timeout: 4000 });
  else { toast(`${p.name} 碰到 ${d.emoji} ${d.name}<small>${msg}</small>`, 2000); await wait(1000); }
  n.g.userData.arms.forEach(a => a.rotation.x = 0); if (p.cash < 0) p.cash = 0; hud();
}
// 玩家角色偶爾自言自語
const PL_LINES = [
  ['今天要發財！', '我要當董事長', '骰子拜託給力', '這波穩了吧？', '先買再說！', '肚子有點餓…', '那棟摩天大樓好帥', '我要蓋百貨公司！', '手機一直跳通知', '今天大盤好熱鬧', '存點錢比較安心', '等等去轉扭蛋', '誰偷看我的牌？', '想坐摩天輪～', '下一站會是哪？'],
  ['想當年啊…', '價值投資才是王道', '看報紙看報紙', '年輕人別追高', '存股存起來', '本益比太高了…', '股息才是真的', '老花眼又犯了', '這間公司我熟', '別人恐懼我貪婪', '耐心是美德', '定存利息不錯', '我泡杯茶先', '市場先生又情緒化了', '當年 Dot-com…'],
  ['技術線型要突破了', '這根K棒漂亮', '我看空！', '停損是美德', '量價背離…', 'RSI 超買了', 'MACD 翻紅！', '這是頭肩底', '回測勝率 87%', '我的指標說要漲', '盤整中，等突破', '支撐在這裡', '跳空缺口要補', '均線糾結了', '數據不會騙人'],
  ['珍奶好好喝～', '今天要逛百貨', '股票是什麼可以吃嗎', '幸運色是綠色！', '小確幸～', '那隻狗狗好可愛', '想買新包包', '熱氣球好漂亮～', '今天要拍美照', '半糖少冰謝謝', '福氣哥在哪裡？', '我要存錢買房', '哇～好多人', '摩天輪約嗎？', '好想吃冰淇淋'] ];
let plTalkAt = performance.now() + 9000;
function plTalk() { if (!started || performance.now() < plTalkAt) return; plTalkAt = performance.now() + 9000 + Math.random() * 9000;
  const i = Math.floor(Math.random() * 4); if (i === cur && busy) return; if (chars[i].userData.bub) return; const L = ROSTER[PL[i].cid].chat; bubble(i, L[Math.floor(Math.random() * L.length)], 2300); }
