// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 模擬模式（?sim=1）：平衡測試用，不影響正常遊戲 ===== */
if (SIM) {
  const z = () => [0, 0, 0, 0];
  // seat：依座位統計（追查座位差距用）
  const ST = window.__ST = { cards: {}, days: [], toll: 0, npc: {}, quizOk: 0, quizN: 0,
    seat: { tollPaid: z(), tollGot: z(), buyN: z(), buyV: z(), atkIn: z(), atkLoss: z(), atkOut: z(), chairs3: z(), chairs10: z(), chairsEnd: z(), w3: z(), w10: z() } };
  LS.set = () => true; window.trySave = () => {};
  const _uc = useCard;
  useCard = async (i, n, tgt) => { const k = PL[i].cards[n]; if (!k) return; const w0 = worth(i), t0 = tgt != null ? worth(tgt) : 0, had = PL[i].cards.length;
    await _uc(i, n, tgt); if (PL[i].cards.length >= had && PL[i].cards[n] === k) return;   // 沒用成
    if (tgt != null && CARD[k].atk) { ST.seat.atkIn[tgt]++; ST.seat.atkOut[i]++; ST.seat.atkLoss[tgt] += t0 - worth(tgt); }
    const s = ST.cards[k] ||= { n: 0, dSelf: 0, dTgt: 0 }; s.n++; s.dSelf += worth(i) - w0; if (tgt != null) s.dTgt += worth(tgt) - t0; };
  const _cd = closeDay;
  closeDay = async () => { await _cd();
    if (day === 3 || day === 10) PL.forEach((p, i) => { ST.seat['chairs' + day][i] = COMP.filter((_, id) => chairOf[id] === i).length; ST.seat['w' + day][i] = Math.round(worth(i)); });
    ST.days.push({ day, w: PL.map((p, i) => p.out ? null : Math.round(worth(i))), cash: PL.map(p => Math.round(p.cash)), chairs: COMP.filter((_, id) => chairOf[id] != null).length, idx: indexHist[indexHist.length - 1] }); };
  const _nm = npcMeet;
  npcMeet = async (i, n) => { const w0 = worth(i), k = n.k; await _nm(i, n); const s = ST.npc[k] ||= { n: 0, d: 0 }; s.n++; s.d += worth(i) - w0; };
  let simTurns = 0;
  const _et = endTurn;
  endTurn = async i => { simTurns++;
    npcs.slice().forEach(n => { if ((simTurns - (n.bornTurn || 0)) >= 7) removeNPC(n); else n.t = (n.t + 1 + Math.floor(Math.random() * 2)) % NR; });
    while (npcs.length < 2) spawnNPC().bornTurn = simTurns;
    return _et(i); };
  gameOver = async (w, kind) => { busy = true; auto = false;
    PL.forEach((p, i) => { ST.seat.chairsEnd[i] = COMP.filter((_, id) => chairOf[id] === i).length; });
    const res = { cast: PL.map(p => p.cid), worth: PL.map((p, i) => p.out ? 0 : Math.round(worth(i))), out: PL.map(p => !!p.out), winner: w ?? (kind === 'bust' ? null : PL.map((_, i) => i).filter(i => !PL[i].out).sort((a, b) => worth(b) - worth(a))[0]), kind: kind || (w != null ? 'goal' : 'time'), day, turns: simTurns, stats: ST };
    window.__simDone && window.__simDone(res); };
  window.__simRun = (cast, cfg) => new Promise(res => { window.__simDone = res; window.__noBias = !!cfg.noBias; delete cfg.noBias;
    Object.assign(CFG, cfg); MAXDAY = LENS[CFG.len].d; started = true; document.body.classList.remove('intitle'); $('title').hidden = true;
    setCast(cast); dealStart(); PL.forEach((p, i) => { if (abOf(i) === 'rich') p.cash += 500; });
    auto = true; cur = 0; busy = false; turn(); });
}
