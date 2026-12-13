// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 選單：行情、地圖、卡片、設定、存檔、離開 ===== */
let overview = false, started = false;
function setOverview(on) { if (overview === on) return; overview = on; const off = camera.position.clone().sub(controls.target).multiplyScalar(on ? 2.1 : 1 / 2.1); camera.position.copy(controls.target).add(off); }
function settingsMenu() {
  return ask('設定', `<div class="srow"><span>背景音樂</span><input type="checkbox" id="sMusic" ${SET.music ? 'checked' : ''}></div>
    <div class="srow"><span>音樂音量</span><input type="range" id="sVol" min="0" max="100" value="${SET.vol}"></div>
    <div class="srow"><span>曲目</span><select id="sTrack">${TRACKS.map((T, n) => `<option value="${n}" ${n === AU.track ? 'selected' : ''}>${T.name}</option>`).join('')}</select></div>
    <div class="srow"><span>隨機輪播（每首播兩遍換歌）</span><input type="checkbox" id="sShuf" ${SET.shuffle ? 'checked' : ''}></div>
    <div class="srow"><span>音效</span><input type="checkbox" id="sSfx" ${SET.sfx ? 'checked' : ''}></div>
    <div class="srow"><span>遊戲速度</span><select id="sSpd"><option value="normal">正常</option><option value="fast" ${SET.speed === 'fast' ? 'selected' : ''}>快速</option><option value="turbo" ${SET.speed === 'turbo' ? 'selected' : ''}>極速（跳過台詞與擲骰動作）</option></select></div>
    <div class="srow"><span>電腦回合快轉</span><input type="checkbox" id="sFF" ${SET.aiFast ? 'checked' : ''}></div>
    <div class="srow"><span>畫質</span><select id="sGfx">${[['auto', '自動（太卡會自動降）'], ['high', '高'], ['medium', '中'], ['low', '低（關陰影、減少路人）'], ['saver', '省電（限 30 FPS，最省資源）']].map(([v, l]) => `<option value="${v}" ${SET.gfx === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="srow"><span>鏡頭跟隨角色</span><input type="checkbox" id="sCam" ${SET.cam ? 'checked' : ''}></div>
    <p style="font-size:12.5px;color:#8a6b4a">設定只存在這台裝置的瀏覽器。手機若沒聲音，請確認不是靜音模式。</p>`, [{ label: '完成', value: 0, cls: 'pri' }], { onOpen: m => {
      const q = id => m.querySelector(id);
      q('#sMusic').onchange = e => { SET.music = e.target.checked; audioInit(); applySet(); };
      q('#sVol').oninput = e => { SET.vol = +e.target.value; audioInit(); applySet(); };
      q('#sSfx').onchange = e => { SET.sfx = e.target.checked; audioInit(); applySet(); sfx('click'); };
      q('#sTrack').onchange = e => { audioInit(); pickTrack(+e.target.value); };
      q('#sShuf').onchange = e => { SET.shuffle = e.target.checked; applySet(); };
      q('#sSpd').onchange = e => { SET.speed = e.target.value; applySet(); };
      q('#sCam').onchange = e => { SET.cam = e.target.checked; applySet(); };
      q('#sFF').onchange = e => { SET.aiFast = e.target.checked; applySet(); };
      q('#sGfx').onchange = e => { SET.gfx = e.target.value; if (SET.gfx === 'auto') resetAutoGfx(); applySet(); }; } });
}
function slotsHTML(mode) {
  const ok = canSave(), list = allSaves();
  const row = (d, n) => { const auto = n === 0;
    return `<tr><td style="white-space:nowrap"><b>${auto ? '自動' : '欄位 ' + n}</b></td><td style="text-align:left;font-size:12px;color:${d ? '#4a3420' : '#b5a080'}">${d ? saveInfo(d) : '空'}</td>
    <td style="white-space:nowrap">${!auto && mode !== 'load' ? `<button class="k" data-sv="${n}" ${ok ? '' : 'disabled'}>${d ? '覆蓋' : '存檔'}</button> ` : ''}${mode !== 'save' ? `<button class="s" data-ld="${n}" ${d && (ok || !started) ? '' : 'disabled'}>讀取</button> ` : ''}${!auto && d && mode === 'all' ? `<button class="b" data-dl="${n}">刪除</button>` : ''}</td></tr>`; };
  return `${mode === 'all' && !ok ? '<p style="color:#e5484d;margin-top:0">請在你的回合、擲骰前存檔或讀檔。</p>' : ''}
    <table class="mkt">${row(list[0], 0)}${(() => { const d = LS.get('fm_timed'); return `<tr><td style="white-space:nowrap"><b>定時存檔</b></td><td style="text-align:left;font-size:12px;color:${d ? '#4a3420' : '#b5a080'}">${d ? saveInfo(d) : '空（每 5 分鐘自動寫入）'}</td><td>${mode !== 'save' ? `<button class="s" data-ld="t" ${d && (ok || !started) ? '' : 'disabled'}>讀取</button>` : ''}</td></tr>`; })()}${list.slice(1).map((d, n) => row(d, n + 1)).join('')}</table>
    <p style="font-size:12px;color:#8a6b4a">共 ${NSLOT} 個存檔欄位，另有每次輪到你時更新的「自動」存檔，以及每 5 分鐘寫入一次的「定時存檔」。存檔只存在這台裝置的瀏覽器。</p>`;
}
function saveMenu(mode = 'all') {
  let handled = false;
  return new Promise(res => ask(mode === 'load' ? '讀取存檔' : '存檔', slotsHTML(mode), [{ label: '關閉', value: 0 }], { onOpen: (m, fin) => {
    const bind = () => m.querySelectorAll('.mkt button').forEach(b => b.onclick = async () => {
      sfx('click');
      if (b.dataset.sv) { const n = +b.dataset.sv, had = LS.get(slotKey(n));
        if (had) { handled = true; fin(0); const yes = await ask('覆蓋存檔？', `<p>欄位 ${n} 已有存檔：<br>${saveInfo(had)}</p>`, [{ label: '覆蓋', value: 1, cls: 'pri' }, { label: '取消', value: 0 }]); if (!yes) return res(saveMenu(mode)); }
        const okk = LS.set(slotKey(n), gameSnap()); toast(okk ? `已存到欄位 ${n}` : '存檔失敗<small>瀏覽器不允許儲存</small>', 1800);
        if (mode === 'save') { handled = true; fin(0); return res(okk); }
        if (had) return res(saveMenu(mode)); }
      else if (b.dataset.ld) { const n = +b.dataset.ld, d = b.dataset.ld === 't' ? LS.get('fm_timed') : n ? LS.get(slotKey(n)) : LS.get('fm_auto'); handled = true; fin(0);
        if (!started) { startGame(d); return res(true); }
        applySave(d); readyHuman(); toast('已讀取存檔<small>' + saveInfo(d) + '</small>', 2000); return res(true); }
      else if (b.dataset.dl) { const n = +b.dataset.dl; handled = true; fin(0);
        if (await ask('刪除存檔？', `<p>確定刪除欄位 ${n}？</p><p>${saveInfo(LS.get(slotKey(n)))}</p>`, [{ label: '刪除', value: 1, cls: 'ng' }, { label: '取消', value: 0 }])) { LS.del(slotKey(n)); toast(`已刪除欄位 ${n}`); }
        return res(saveMenu(mode)); }
      m.querySelector('.mbd').innerHTML = slotsHTML(mode); bind(); });
    bind(); } }).then(() => { if (!handled) res(false); }));
}
async function exitMenu() {
  const v = await ask('離開遊戲', `<p>要回到標題畫面嗎？</p>${canSave() ? '' : '<p style="font-size:12.5px;color:#8a6b4a">現在不是你的回合，無法手動存檔；會保留輪到你時的自動存檔。</p>'}`,
    [{ label: '選欄位存檔後離開', value: 'save', cls: 'pri', dis: !canSave() }, { label: '直接離開', value: 'quit' }, { label: '取消', value: 0 }]);
  if (v === 'save') { if (await saveMenu('save')) location.reload(); }
  else if (v) location.reload();
}
const MENU = {
  '行情': () => openMarket(),
  '指引': () => openGuide(),
  '目標': () => openGoal(),
  '資產': () => openPlayer(0),
  '卡片': () => openCodex(),
  '地圖': () => { setOverview(!overview); toast(overview ? '全圖視角<small>再按一次「地圖」回到跟隨鏡頭</small>' : '回到跟隨鏡頭'); },
  '設定': () => settingsMenu(), '存檔': () => saveMenu(), '離開': () => exitMenu() };
document.querySelectorAll('#menu button').forEach(b => { b.title = b.dataset.m; b.onclick = () => { sfx('click'); MENU[b.dataset.m](); }; });

/* ===== 標題畫面與開局 ===== */
async function startGame(load) {
  if (load) { CFG.mode = (load.cfg && load.cfg.mode) || 'wealth'; CFG.len = load.cfg ? load.cfg.len : 1; CFG.ai = (load.cfg && load.cfg.ai) || 'normal'; }
  else if (CAMP.lv) await campSetup();
  else { for (;;) { if (!(await setupGame())) return; const cid = await selectChar(); if (cid == null) continue;
      const rest = ROSTER.map((_, k) => k).filter(k => k !== cid).sort(() => Math.random() - 0.5).slice(0, 3); setCast([cid, ...rest]);
      dealStart(); PL.forEach((p, i) => { if (abOf(i) === 'trade' && i === 0) p.orders = 4; }); break; } }
  MAXDAY = CAMP.lv ? CAMP.lv.days : LENS[CFG.len].d;
  started = true; document.body.classList.remove('intitle'); $('title').hidden = true;
  achEnable(true); achCheckCamp();
  audioInit(); applySet();
  controls.autoRotate = false; setOverview(false);
  if (load) applySave(load);
  follow = chars[0]; hud(0); readyHuman();
  if (!load && !LS.get('fm_tut')) { const v = await ask('歡迎來到金融大玩家！', '<p>第一次玩嗎？可以先看 1 分鐘的介面導覽，或打開完整的新手指引。</p><p class="cxnote">之後隨時可以從右上選單的「指引」重新打開。</p>', [{ label: '🧭 開始介面導覽', value: 'tour', cls: 'pri' }, { label: '🔰 看新手指引', value: 'guide' }, { label: '我會玩，跳過', value: 0 }], { hd: 'c' });
    LS.set('fm_tut', 1); if (v === 'guide') await openGuide(); if (v === 'tour') startGame.tourNext = true; }
  if (!load) await ask('本局破關條件', goalBody() + '<p class="cxnote">畫面上方的目標列會一直顯示進度，點它可以看所有人的進度。</p>', [{ label: '開始！', value: 1, cls: 'pri' }], { hd: 'c' });
  if (LS.get('fm_tut') === 1 && startGame.tourNext) { startGame.tourNext = false; setTimeout(() => startTour('all'), 400); }
  toast(load ? '已讀取存檔<small>' + saveInfo(load) + '</small>' : '輪到你了<small>可先用金融卡、到「行情」下單，或點中間島上的設施，再按 GO</small>', 2600);
}
COMP.forEach((_, id) => compTex[id].userData.redraw());
hud(0); applySet(); applyGfx(); addEventListener('resize', () => applyGfx());
document.body.classList.add('intitle'); setOverview(true); controls.autoRotate = true; controls.autoRotateSpeed = 0.5;
{ const sv = latestSave(); $('tCont').disabled = !sv; $('tContInfo').textContent = saveInfo(sv);
  $('tNew').onclick = () => startGame(null); $('tCamp').onclick = () => { audioInit(); campMenu(); };
  setTimeout(() => { const nx = LS.get('fm_campnext'); if (nx != null) { LS.del('fm_campnext'); CAMP.idx = nx; CAMP.lv = CAMP_LV[nx]; startGame(null); } else if (LS.get('fm_campmenu')) { LS.del('fm_campmenu'); campMenu(); } }, 300);   // 模組全部載入後再執行
  $('tGuide').onclick = () => { audioInit(); openGuide(); }; $('tAch').onclick = () => { audioInit(); openAch(); }; $('tCont').onclick = () => startGame(latestSave()); $('tLoad').disabled = !sv; $('tLoad').onclick = () => saveMenu('load'); $('tSet').onclick = () => { audioInit(); settingsMenu(); }; }
$('go').addEventListener('click', () => audioInit());
$('title').addEventListener('pointerdown', () => audioInit());
$('nowPlaying').onclick = () => { audioInit(); nextTrack(); sfx('click'); };
$('ffBtn').onclick = () => { SET.aiFast = !SET.aiFast; applySet(); sfx('click'); toast(SET.aiFast ? '⏩ 電腦回合快轉：開<small>電腦的回合會加速，並跳過台詞與擲骰動作</small>' : '⏩ 電腦回合快轉：關'); };
$('logBtn').onclick = () => { sfx('click'); toggleLog(); }; $('logX').onclick = () => toggleLog(false);
$('autoSv').onclick = () => { sfx('click'); if (canSave()) { autoDue = true; trySave(false); } else toast('現在不能存檔<small>請在你的回合、擲骰前再按一次；時間到時也會在回合交接時自動存</small>', 2000); };

/* ===== 效能：把不會動的物件依材質合併，大幅減少繪製次數 ===== */
function mergeStatic() {
  // 陰影範圍貼合整個城市（含外圍的房子與樹）
  fitShadow(new THREE.Box3(new THREE.Vector3(-25, -0.5, -22), new THREE.Vector3(25, 9, 22)));
  const skip = new Set([...chars, ...birds, ...civicObjs, die, ring, boat, clouds, ...tileMeshes, ...bldOf.map(o => o.g), ...flagOf.flatMap(o => [o.pole, o.f]), ...flags, ...spinners, ...blinkers,
    ...landSpin.map(a => a[0]), ...clickables, fac.bull, fac.bear, ...fac.arrows, fac.bankCoin, fac.gachaBalls, fac.balloon, ...walkers.flatMap(w => [w.g, w.dog, w.lead].filter(Boolean)), water]);
  const isSkipped = o => { for (let q = o; q; q = q.parent) if (skip.has(q)) return true; return false; };
  const key = matKey;
  scene.updateMatrixWorld(true);
  const groups = new Map(), victims = [];
  scene.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || isSkipped(o) || !o.visible) return;
    const names = Object.keys(o.geometry.attributes).sort().join(); if (names !== 'normal,position,uv') return;
    const k = key(o.material) + '|' + o.castShadow + '|' + o.receiveShadow + '|' + o.renderOrder;
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o);
  });
  let before = 0, after = 0;
  groups.forEach(list => {
    if (list.length < 2) return;
    const geos = list.map(o => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.clearGroups(); g.applyMatrix4(o.matrixWorld); return g; });
    const merged = mergeGeometries(geos, false); if (!merged) return;
    const m = new THREE.Mesh(merged, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.renderOrder = list[0].renderOrder;
    scene.add(m); list.forEach(o => victims.push(o)); before += list.length; after++;
  });
  victims.forEach(o => o.parent && o.parent.remove(o));
  return { before, after };
}
