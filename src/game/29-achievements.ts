// @ts-nocheck
/* ===== 成就：狀態型條件（每回合結束檢查）、結算、關卡進度、成就頁面（模組在 src/ui/achievements.ts） ===== */
function achCheckState() {
  if (!started || SIM) return;
  const p = PL[0], mine = COMP.map((_, id) => id).filter(id => chairOf[id] === 0);
  if (mine.length >= 5) achUnlock('chair5');
  if (Object.keys(IND).some(k => mine.filter(id => COMP[id][1] === k).length >= 3)) achUnlock('monopoly');
  if (mine.some(id => BTYPE[id] === 3 && BTYPE0[id] !== 3)) achUnlock('tower');
  if (worth(0) >= 20000) achUnlock('worth20k');
  if (p.cash >= 10000) achUnlock('cash10k');
  if (!p.out && PL.some((q, i) => i && q.out)) achUnlock('bust_rival');
}
function achCheckCamp() {
  const sv = LS.get('fm_camp') || {};
  if (sv[9]) achUnlock('camp10');
  if (CAMP_LV.every((_, k) => sv[k])) achUnlock('camp20');
}
{ const _et4 = endTurn; endTurn = async i => { if (i === 0) achCheckState(); return _et4(i); }; }
{ const _go2 = gameOver; gameOver = async (w, kind) => {
    if (started && !SIM) {
      achCheckState(); achUnlock('first_game');
      if (!CAMP.lv && w === 0 && kind !== 'bust') {
        achUnlock('first_win'); achWinWith(PL[0].cid);
        if (CFG.ai === 'hard') achUnlock('win_hard');
        if (!PL[0].loan) achUnlock('debt_free');
      }
    }
    const r = await _go2(w, kind);
    if (started && !SIM) achCheckCamp();
    return r; }; }

/** 成就頁面 */
function openAch() { ask('🏆 成就', achHTML(), [{ label: '關閉', value: 0, cls: 'pri' }]); }
