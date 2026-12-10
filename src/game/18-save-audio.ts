// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 本機儲存 ===== */
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
// v4 以前（80 格地圖）的格子編號 → 現在 90 格地圖的編號（v0.12 擴大地圖、加入財經快問格）
const MAP_V4 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 28, 29, 30, 31, 32, 33, 35, 36, 37, 38, 39, 40, 41, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 54, 55, 56, 57, 58, 59, 60, 61, 62, 64, 65, 66, 67, 68, 69, 71, 72, 73, 74, 75, 76, 77, 79, 80, 81, 82, 83, 84, 86, 87, 88, 89];
function gameSnap() {
  return { v: 5, t: Date.now(), cast: PL.map(p => p.cid), cfg: { ...CFG }, day, where: [...where], idx: [...indexHist], next: NEWS.indexOf(nextNews), qb: quizBagSnap(), fqb: finqBagSnap(),
    comp: COMP.map(c => [c[2], c[3]]), bt: [...BTYPE],
    pl: PL.map(p => ({ cash: p.cash, hold: { ...p.hold }, cost: { ...p.cost }, cards: [...p.cards], opts: [...p.opts], loan: p.loan, guard: p.guard, margin: p.margin, fixed: p.fixed, tour: p.tour, frozen: p.frozen, streak: p.streak || 0, dep: p.dep || 0, bet: p.bet || null, ...JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(PFRESH()).map(k => [k, p[k]])))) })), balloonDay };
}
function applySave(d) {
  setCast(d.cast || [0, 1, 2, 3]);
  setTimeout(() => PL.forEach((p, i) => { chars[i].visible = !p.out; }), 0);
  day = d.day; d.where.forEach((w, i) => { if (!(d.v >= 3)) w = 0; else if (d.v < 5) w = MAP_V4[w] ?? 0; where[i] = w; chars[i].position.copy(spot(i, w)); });
  indexHist.length = 0; indexHist.push(...(d.idx[0] < 5000 ? d.idx.map(v => Math.round(v * INDEX_BASE / 1000)) : d.idx)); nextNews = NEWS[d.next] || pickNews(); quizBagRestore(d.qb); finqBagRestore(d.fqb);   // v3 以前的存檔沒有題目袋，讀檔後重新洗牌
  d.comp.forEach(([a, b], k) => { COMP[k][2] = a; COMP[k][3] = b; });
  d.bt.forEach((t, k) => { if (BTYPE[k] !== t) { BTYPE[k] = t; placeBuilding(k); } });
  d.pl.forEach((sv, i) => Object.assign(PL[i], { dep: 0, bet: null }, PFRESH(), JSON.parse(JSON.stringify(sv))));
  balloonDay = d.balloonDay || 0; marketMood = d.idx.length > 1 && d.idx[d.idx.length - 1] < d.idx[d.idx.length - 2] ? 'bear' : 'bull';
  COMP.forEach((_, id) => { chairOf[id] = undefined; updateChair(id, true); compTex[id].userData.redraw(); });
  drawBoard(); hud(0);
}
const NSLOT = 10, slotKey = n => 'fm_slot_' + n;
{ const old = LS.get('fm_save'); if (old && !LS.get(slotKey(1))) LS.set(slotKey(1), old); LS.del('fm_save'); }   // 舊版單一存檔移到欄位 1
const allSaves = () => [LS.get('fm_auto'), ...Array.from({ length: NSLOT }, (_, k) => LS.get(slotKey(k + 1)))];
const latestSave = () => [...allSaves(), LS.get('fm_timed')].filter(Boolean).sort((a, b) => b.t - a.t)[0] || null;
/* ===== 定時自動存檔：每 5 分鐘（實際遊玩時間），在回合之間的安全時機寫入 ===== */
const AUTO_MS = 300000; let autoLeft = AUTO_MS, autoDue = false, autoLast = performance.now(), autoTime = null;
function timedSave() { const ok = LS.set('fm_timed', gameSnap()); autoDue = false; autoLeft = AUTO_MS; autoTime = new Date();
  toast(ok ? '💾 已自動存檔<small>每 5 分鐘一次，可在「存檔」的「定時存檔」欄位讀取</small>' : '自動存檔失敗<small>瀏覽器不允許儲存</small>', 1800); renderAutoBadge(true); }
function trySave(safe) { if (autoDue && started && (safe || (cur === 0 && waiting && !busy))) timedSave(); }
function renderAutoBadge(flash) { const el = $('autoSv'); if (!el) return; const s = Math.ceil(autoLeft / 1000);
  el.innerHTML = autoDue ? '💾 等待存檔…' : `💾 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; el.title = `每 5 分鐘自動存檔一次${autoTime ? '，上次：' + autoTime.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }) : ''}（點一下立刻存）`;
  if (flash) { el.classList.remove('fl'); void el.offsetWidth; el.classList.add('fl'); } }
setInterval(() => { const now = performance.now(), dt = now - autoLast; autoLast = now; if (!started || document.hidden) return;
  if (!autoDue) { autoLeft -= dt; if (autoLeft <= 0) { autoLeft = 0; autoDue = true; } } trySave(false); renderAutoBadge(); }, 1000);
const saveInfo = d => d ? `第 ${d.day} 日・${new Date(d.t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}・你的淨值 $${fmt(d.pl[0].cash + Object.entries(d.pl[0].hold).reduce((s, [id, q]) => s + q * d.comp[id][0], 0))}` : '沒有存檔';
const canSave = () => started && cur === 0 && waiting && !busy;

/* ===== 設定 ===== */
const SET = Object.assign({ music: true, vol: 55, sfx: true, speed: 'normal', cam: true, shuffle: true, aiFast: false, gfx: 'auto' }, LS.get('fm_set') || {});
const baseSpd = () => window.__forceSpd || (SET.speed === 'turbo' ? 0.3 : SET.speed === 'fast' ? 0.55 : 1);
function applySet() { SPD = baseSpd() * (started && cur !== 0 && SET.aiFast ? 0.4 : 1); applyAudio(); LS.set('fm_set', SET); if (typeof applyGfx === 'function') applyGfx(); $('ffBtn') && $('ffBtn').classList.toggle('on', SET.aiFast); }

/* ===== 音樂與音效（WebAudio 即時合成，不需外部檔案） ===== */
const AU = { ctx: null, step: 0, next: 0, track: 0, loops: 0, on: false };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
/* 背景音樂：6 首輕快曲，每首依和弦進行自動譜出旋律（前四小節動機、後四小節呼應），每首播兩遍後隨機換下一首 */
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const TRACKS = [
  { name: '晨間開盤',   bpm: 128, key: 60, prog: [[0,'M'],[9,'m'],[5,'M'],[7,'M'],[0,'M'],[9,'m'],[2,'m'],[7,'M']], lead: 'square',   bass: 'pump',  arp: false, swing: 0,    seed: 3,  rh: [0,1,0,2] },
  { name: '多頭進行曲', bpm: 140, key: 67, prog: [[0,'M'],[7,'M'],[9,'m'],[5,'M'],[0,'M'],[7,'M'],[5,'M'],[7,'M']], lead: 'square',   bass: 'walk',  arp: true,  swing: 0,    seed: 7,  rh: [2,0,2,1] },
  { name: '小鎮散步',   bpm: 104, key: 65, prog: [[0,'M'],[4,'m'],[5,'M'],[7,'M'],[0,'M'],[9,'m'],[2,'m'],[7,'M']], lead: 'triangle', bass: 'root5', arp: false, swing: 0.22, seed: 11, rh: [1,3,1,0] },
  { name: '金幣跳跳',   bpm: 152, key: 62, prog: [[0,'M'],[9,'m'],[5,'M'],[7,'M'],[0,'M'],[9,'m'],[5,'M'],[7,'M']], lead: 'square',   bass: 'pump',  arp: true,  swing: 0,    seed: 21, rh: [3,2,3,0] },
  { name: '午後交易所', bpm: 116, key: 58, prog: [[0,'M'],[4,'m'],[5,'M'],[7,'M'],[0,'M'],[4,'m'],[2,'m'],[7,'M']], lead: 'sine',     bass: 'walk',  arp: true,  swing: 0.12, seed: 33, rh: [0,1,2,1] },
  { name: '牛市派對',   bpm: 134, key: 64, prog: [[0,'M'],[5,'M'],[7,'M'],[5,'M'],[0,'M'],[9,'m'],[5,'M'],[7,'M']], lead: 'sawtooth', bass: 'pump',  arp: false, swing: 0,    seed: 45, rh: [2,3,0,2] } ];
const RHY = [[1,0,1,1,0,1,1,0], [1,0,1,0,1,0,1,1], [1,1,0,1,1,0,1,0], [1,0,0,1,0,1,1,0]];
function buildTrack(T) {
  let sd = T.seed * 7919 + 13; const r = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const chordTones = ([iv, q]) => [0, q === 'M' ? 4 : 3, 7].map(x => T.key + iv + x);
  const lo = T.key + 9, hi = T.key + 26, mel = new Array(64).fill(null), motif = [];
  let prev = T.key + 16;
  for (let bar = 0; bar < 8; bar++) {
    const rh = RHY[T.rh[bar % 4]], ct = chordTones(T.prog[bar]);
    for (let b = 0; b < 8; b++) {
      if (!rh[b] || (bar === 7 && b >= 5)) continue;
      const delta = bar < 4 ? [-5, -3, -2, -1, 1, 2, 3, 5][Math.floor(r() * 8)] : (motif[(bar - 4) * 8 + b] ?? 0);
      if (bar < 4) motif[bar * 8 + b] = delta;
      const target = Math.max(lo, Math.min(hi, prev + delta)), cands = [];
      for (let o = -12; o <= 24; o += 12) ct.forEach(n => cands.push(n + o));
      if (b % 2) for (let o = 0; o <= 24; o += 12) SCALE.forEach(x => cands.push(T.key + x + o));
      let best = null; cands.filter(n => n >= lo && n <= hi && n !== prev).forEach(n => { if (best === null || Math.abs(n - target) < Math.abs(best - target)) best = n; });   // 不重複前一音，讓旋律有起伏
      mel[bar * 8 + b] = prev = best;
    }
  }
  mel[60] = T.key + 12;   // 結尾回到主音
  return mel;
}
TRACKS.forEach(T => T.mel = buildTrack(T));
function pickTrack(n) { AU.track = n; AU.step = 0; AU.loops = 0; if (AU.ctx) AU.next = AU.ctx.currentTime + 0.08; const el = $('nowPlaying'); if (el) el.textContent = '♪ ' + TRACKS[n].name; }
function nextTrack() { let n = AU.track; if (SET.shuffle) { while (n === AU.track) n = Math.floor(Math.random() * TRACKS.length); } else n = (AU.track + 1) % TRACKS.length; pickTrack(n); }
function audioInit() {
  if (!AU.ctx) {
    try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = AU.ctx; AU.master = c.createGain(); AU.master.connect(c.destination);
    AU.music = c.createGain(); AU.music.connect(AU.master); AU.fx = c.createGain(); AU.fx.connect(AU.master);
    const len = c.sampleRate * 0.2; AU.noise = c.createBuffer(1, len, c.sampleRate); const d = AU.noise.getChannelData(0); for (let k = 0; k < len; k++) d[k] = Math.random() * 2 - 1;
    pickTrack(SET.shuffle ? Math.floor(Math.random() * TRACKS.length) : 0);
    AU.next = c.currentTime + 0.1; setInterval(schedule, 25);
  }
  AU.on = true;
  if (AU.ctx.state === 'suspended') AU.ctx.resume();
  applyAudio();
}
function applyAudio() { if (!AU.ctx) return; AU.music.gain.value = SET.music ? SET.vol / 100 * 0.32 : 0; AU.fx.gain.value = SET.sfx ? 0.55 : 0; }
function tone(f, t, dur, type, vol, dest, f2) {
  const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function noiseHit(t, vol, dest, type, freq, dur) { const c = AU.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.01); }
const hat = (t, vol, dest) => noiseHit(t, vol, dest, 'highpass', 6000, 0.05);
const snare = (t, vol, dest) => { noiseHit(t, vol, dest, 'bandpass', 1800, 0.13); tone(200, t, 0.08, 'triangle', vol * 0.8, dest, 120); };
function schedule() {
  const c = AU.ctx;
  while (AU.next < c.currentTime + 0.12) {
    const T = TRACKS[AU.track], stepDur = 60 / T.bpm / 2, k = AU.step % 64, bar = k >> 3, b = k % 8, t = AU.next + (b % 2 ? T.swing * stepDur : 0);
    if (SET.music && AU.on) {
      const [iv, q] = T.prog[bar], third = q === 'M' ? 4 : 3, root = T.key + iv - 24, n = T.mel[k], M2 = AU.music;
      if (n) { tone(mtof(n), t, stepDur * 1.5, T.lead, { square: 0.075, triangle: 0.17, sine: 0.16, sawtooth: 0.04 }[T.lead], M2); if (T.lead === 'sine') tone(mtof(n + 12), t, stepDur * 0.8, 'triangle', 0.04, M2); }
      if (T.bass === 'pump') { if (b % 2 === 0) tone(mtof(root + (b === 2 || b === 6 ? 12 : 0)), t, stepDur * 1.2, 'triangle', 0.3, M2); }
      else if (T.bass === 'walk') { if (b % 2 === 0) tone(mtof(root + [0, third, 7, 9][b / 2]), t, stepDur * 1.6, 'triangle', 0.3, M2); }
      else { if (b === 0) tone(mtof(root), t, stepDur * 3, 'triangle', 0.32, M2); if (b === 4) tone(mtof(root + 7), t, stepDur * 3, 'triangle', 0.28, M2); }
      if (T.arp) tone(mtof(T.key + iv + [0, third, 7, 12][k % 4]), t, stepDur * 0.7, 'square', 0.022, M2);
      else if (b === 2 || b === 6) [0, third, 7].forEach(x => tone(mtof(T.key + iv + x), t, stepDur * 0.9, 'triangle', 0.05, M2));
      if (b === 0 || b === 4) tone(140, t, 0.16, 'sine', 0.5, M2, 45);
      if (b === 2 || b === 6) snare(t, 0.1, M2);
      if (b % 2 === 1) hat(t, 0.07, M2);
    }
    AU.next += stepDur; AU.step++;
    if (AU.step % 64 === 0 && ++AU.loops >= 2) nextTrack();
  }
}
function sfx(k) {
  if (!AU.ctx || !SET.sfx) return; const t = AU.ctx.currentTime + 0.01, d = AU.fx;
  if (k === 'hop') tone(620, t, 0.08, 'square', 0.12, d, 940);
  else if (k === 'dice') for (let n = 0; n < 7; n++) hat(t + n * 0.08, 0.35, d);
  else if (k === 'coin') { tone(988, t, 0.08, 'square', 0.12, d); tone(1319, t + 0.07, 0.22, 'square', 0.12, d); }
  else if (k === 'pay') { tone(392, t, 0.12, 'square', 0.12, d); tone(262, t + 0.1, 0.2, 'square', 0.12, d); }
  else if (k === 'ok') [523, 659, 784, 1047].forEach((f, n) => tone(f, t + n * 0.07, 0.18, 'triangle', 0.25, d));
  else if (k === 'ng') { tone(233, t, 0.2, 'sawtooth', 0.12, d); tone(175, t + 0.18, 0.32, 'sawtooth', 0.12, d); }
  else if (k === 'card') tone(400, t, 0.25, 'triangle', 0.25, d, 1400);
  else if (k === 'build') { tone(110, t, 0.18, 'sine', 0.5, d, 60); tone(110, t + 0.16, 0.18, 'sine', 0.5, d, 60); [784, 988, 1175].forEach((f, n) => tone(f, t + 0.36 + n * 0.08, 0.3, 'triangle', 0.2, d)); }
  else if (k === 'bell') [1047, 784].forEach((f, n) => tone(f, t + n * 0.18, 0.5, 'sine', 0.25, d));
  else if (k === 'click') tone(880, t, 0.05, 'square', 0.08, d);
}
{ const popOrig = pop; pop = function (text, col, at) { popOrig(text, col, at); if (/^\+\$/.test(text)) sfx('coin'); else if (/^-\$/.test(text)) sfx('pay');
  const gain = /^\+/.test(text) || /好禮|中獎|答對|董事長|發薪|律師團|防火牆|保釋/.test(text), loss = /^-\$/.test(text) || /答錯|破產|好貴|可惡|凍結|入獄|住院|被偷|滑倒|停薪|停發|關禁閉/.test(text);
  if (gain || loss) { let best = -1, bd = 1.3; chars.forEach((c, k) => { const d = Math.hypot(c.position.x - at.x, c.position.z - at.z); if (d < bd) { bd = d; best = k; } });
    if (best >= 0) chars[best].userData.react = { type: gain ? 'happy' : 'sad', t0: performance.now() }; } }; }
