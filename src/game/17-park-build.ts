// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 金融樂園：設施規則 ===== */
const humanCan = () => canAct();
function facReady(k) {
  if (typeof started === 'undefined' || !started) return false;
  if (k === 'wheel') return true;
  if (!humanCan()) return false;
  const p = PL[0];
  if (k === 'gacha') return !p.gachaUsed && p.cash >= 300;
  if (k === 'bank') return true;
  if (k === 'predict') return !p.bet;
  if (k === 'balloon') return balloonDay !== day;
  return false;
}
const GACHA = [[40, 'card'], [25, 'cash500'], [15, 'shares'], [15, 'none'], [5, 'jackpot']];
async function useFacility(k, i = 0) {
  const p = PL[i], bot = i !== 0 || auto, who = p.name;
  if (k === 'wheel') { setOverview(!overview); toast(overview ? '搭上摩天輪<small>從高處俯瞰整座城市，再點一次回到地面</small>' : '回到地面'); return; }
  if (i === 0 && !bot && !facReady(k)) {
    const why = !humanCan() ? '只能在你的回合、擲骰前使用' : k === 'gacha' ? (p.gachaUsed ? '每回合只能轉一次' : '現金不足 $300') : k === 'predict' ? '今天已經下注，等收盤結算' : k === 'balloon' ? '今天的好禮已經被領走了，明天再來' : '';
    toast(CN[k] + '<small>' + why + '</small>', 1800); return; }
  if (k === 'gacha') {
    if (bot && (p.gachaUsed || p.cash < 300)) return;
    if (!bot) { const ok = await ask('金融扭蛋機', `<p>投入 <b>$300</b> 轉一次，每回合限一次。機率公開：</p>
      <table class="mkt"><tr><th>獎項</th><th>機率</th></tr><tr><td>隨機金融卡一張</td><td>40%</td></tr><tr><td>現金 $500</td><td>25%</td></tr><tr><td>隨機公司 3 股</td><td>15%</td></tr><tr><td>銘謝惠顧</td><td>15%</td></tr><tr><td>大獎 $1,500</td><td>5%</td></tr></table>
      <p style="font-size:12.5px;color:#8a6b4a">小知識：把「獎項價值 × 機率」加總就是期望值，可以拿來判斷這筆錢花得值不值得。</p>`, [{ label: '投幣轉一次', value: 1, cls: 'pri' }, { label: '不玩了', value: 0 }]);
      if (!ok) return; }
    p.cash -= 300; p.gachaUsed = true; sfx('card');
    await tween(700, x => fac.gachaBalls.rotation.y += 0.5);
    let r = Math.random() * 100, res = 'none'; for (const [w, k2] of GACHA) { if (r < w) { res = k2; break; } r -= w; }
    let msg;
    if (res === 'card') { const c = drawCard(i); msg = '抽到金融卡「' + CARD[c].name + '」'; }
    else if (res === 'cash500') { p.cash += 500; msg = '現金 $500'; }
    else if (res === 'jackpot') { p.cash += 1500; msg = '大獎！現金 $1,500'; sfx('ok'); }
    else if (res === 'shares') { const id = Math.floor(Math.random() * COMP.length); if (floatOf(id) >= 3) { give(i, id, 3, COMP[id][2]); msg = COMP[id][0] + ' 3 股'; } else { p.cash += 300; msg = '退回 $300'; } }
    else msg = '銘謝惠顧';
    pop(res === 'cash500' ? '+$500' : res === 'jackpot' ? '+$1,500' : res === 'none' ? '可惜…' : '中獎!', '#e5484d', fac.gacha.root.position.clone().add(new THREE.Vector3(0, 2.2, 0)));
    if (bot) toast(`${who} 轉扭蛋<small>${msg}</small>`); else await ask('扭蛋結果', `<p class="qq">${msg}</p>`, [{ label: '好', value: 1, cls: 'pri' }]);
  }
  else if (k === 'bank') {
    if (bot) { if (p.cash > 6000) { p.cash -= 1000; p.dep += 1000; toast(`${who} 存了 $1,000 定存`); } else if (p.cash < 800 && p.dep > 0) { p.cash += p.dep; toast(`${who} 解約定存 $${fmt(p.dep)}`); p.dep = 0; } }
    else {
      const v = await ask('定存銀行', `<p>定存每個交易日收盤時加計 <b>1% 利息</b>，利息會繼續滾利息（複利）。可以隨時解約，不收違約金。</p>
        <p>目前定存：<b>$${fmt(p.dep)}</b>　現金：<b>$${fmt(p.cash)}</b></p><p style="font-size:12.5px;color:#8a6b4a">現金不夠付款時，系統會先動用定存，不夠再賣股票。</p>`,
        [{ label: '存 $500', value: 500, dis: p.cash < 500 }, { label: '存 $1,000', value: 1000, dis: p.cash < 1000 }, { label: '存 $3,000', value: 3000, dis: p.cash < 3000 }, { label: `全部領出 $${fmt(p.dep)}`, value: -1, cls: 'pri', dis: p.dep <= 0 }, { label: '關閉', value: 0 }]);
      if (v > 0) { p.cash -= v; p.dep += v; sfx('coin'); toast(`存入 $${fmt(v)}<small>目前定存 $${fmt(p.dep)}</small>`); }
      else if (v === -1) { p.cash += p.dep; toast(`領出 $${fmt(p.dep)}`); p.dep = 0; sfx('coin'); }
    }
  }
  else if (k === 'predict') {
    let dir, amt;
    if (bot) { if (p.cash < 1500 || p.bet) return; dir = Math.random() < 0.55 ? 'up' : 'down'; amt = 200; }
    else { const v = await ask('漲跌預測站', `<p>猜下次收盤時，大盤指數會<b class="up">上漲</b>還是<b class="dn">下跌</b>？猜對拿回本金的 <b>1.8 倍</b>，猜錯本金歸零。</p>
        <p style="font-size:12.5px;color:#8a6b4a">小知識：輸贏機率各半、賠率卻只有 1.8 倍，長期玩下來期望值是負的，這就是莊家的優勢。</p>`,
        [{ label: '押漲 $200', value: 'up200', cls: 'ng' }, { label: '押漲 $500', value: 'up500', cls: 'ng', dis: p.cash < 500 }, { label: '押跌 $200', value: 'down200', cls: 'ok' }, { label: '押跌 $500', value: 'down500', cls: 'ok', dis: p.cash < 500 }, { label: '不玩', value: 0 }]);
      if (!v) return; dir = v.startsWith('up') ? 'up' : 'down'; amt = +v.replace(/\D/g, ''); }
    if (p.cash < amt) return;
    p.cash -= amt; p.bet = { dir, amt }; sfx('click'); toast(`${who} 押${dir === 'up' ? '漲' : '跌'} $${amt}<small>收盤時結算</small>`);
  }
  else if (k === 'balloon') {
    if (balloonDay === day) return;
    balloonDay = day; const r = Math.random();
    let msg; if (r < 0.5) { const v = 100 * (2 + Math.floor(Math.random() * 5)); p.cash += v; msg = '現金 $' + v; } else { const c = drawCard(i); msg = '金融卡「' + CARD[c].name + '」'; }
    sfx('ok'); pop('好禮!', '#ff8a1f', fac.balloon.position.clone().add(new THREE.Vector3(0, 0.5, 0)));
    if (bot) toast(`${who} 搶到熱氣球好禮<small>${msg}</small>`); else await ask('熱氣球好禮', `<p class="qq">${msg}</p><p>熱氣球每天只送一份，先搶先贏！</p>`, [{ label: '收下', value: 1, cls: 'pri' }]);
  }
  hud();
}
const CN = { wheel: '摩天輪', gacha: '扭蛋機', bank: '定存銀行', predict: '漲跌預測', balloon: '熱氣球' };
// 點擊 3D 物件
{ const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 500 || !started || !$('modal').hidden) return;
    const r = renderer.domElement.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(v2, camera); const hit = ray.intersectObjects(clickables, true)[0]; if (!hit) return;
    let o = hit.object; while (o && !o.userData.key) o = o.parent; if (o) { sfx('click'); useFacility(o.userData.key, 0); } });
  renderer.domElement.addEventListener('pointermove', e => { if (!started || e.buttons) return; const r = renderer.domElement.getBoundingClientRect();
    v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(v2, camera);
    renderer.domElement.style.cursor = ray.intersectObjects(clickables, true).length ? 'pointer' : ''; }); }

/* ===== 蓋建築 ===== */
const buildCost = (id, t) => Math.max(0, Math.round(COMP[id][2] * (BT[t].mul - BT[BTYPE[id]].mul)));
async function buildMenu(i, id, bot) {
  const p = PL[i], cur0 = BTYPE[id], c = COMP[id], ups = [];
  for (let t = cur0 + 1; t < BT.length; t++) ups.push(t);
  if (!ups.length) { if (!bot) await ask(c[0], `<p>${c[0]} 已經是<b>摩天大樓</b>，租金倍率最高（股價 × ${BT[3].rate}）。</p>`, [{ label: '好', value: 0, cls: 'pri' }]); return false; }
  let t;
  if (bot) { const ok = ups.filter(u => p.cash - buildCost(id, u) > 1500); t = ok.length && Math.random() < 0.75 ? ok[ok.length - 1] : 0; }
  else {
    const rows = BT.map((b, k) => `<tr${k === cur0 ? ' style="background:#fff1d0"' : ''}><td>${b.name}${k === cur0 ? '（目前）' : ''}</td><td>× ${b.rate}</td><td>$${fmt(c[2] * b.rate)}</td><td>${k > cur0 ? '$' + fmt(buildCost(id, k)) : '–'}</td></tr>`).join('');
    t = await ask(`${c[0]}：要擴建嗎？`, `<p>你是 ${c[0]} 的董事長，可以改建成更高級的建築。別人踩到要付的租金 = 股價 × 倍率。</p>
      <table class="mkt"><tr><th>建築</th><th>倍率</th><th>目前租金</th><th>造價</th></tr>${rows}</table><p style="font-size:12.5px;color:#8a6b4a">現金 $${fmt(p.cash)}。股價漲，租金跟著漲。</p>`,
      ups.map(u => ({ label: `蓋${BT[u].name} $${fmt(buildCost(id, u))}`, value: u, cls: 'pri', dis: p.cash < buildCost(id, u) })).concat([{ label: '先不蓋', value: 0 }]));
  }
  if (!t) return false;
  const cost = buildCost(id, t); p.cash -= cost; BTYPE[id] = t; placeBuilding(id, true); sfx('build');
  pop('-$' + fmt(cost), '#e5484d', chars[i].position.clone().add(new THREE.Vector3(0, 2.0, 0)));
  toast(`${p.name} 把 ${c[0]} 改建成${BT[t].name}<small>租金變成 股價 × ${BT[t].rate}</small>`, 2000);
  hud(); return true;
}
