// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 獨立模組 4-3：可交易新商品（指數期貨、公債、加密幣） =====
   每位玩家欄位：fut（期貨口數，正＝做多、負＝做空）、futM（期貨保證金帳戶）、bondU（公債單位）、coin（加密幣顆數） */
const FUT = { mult: 0.05, im: 0.3, mm: 0.75, max: 10 };          // 每點 $0.05、原始保證金 30%、維持保證金為原始的 75%、最多 10 口
const BOND = { face: 1000, coupon: 0.003, beta: -0.25 };          // 每單位面額 $1,000、每天配息 0.3%、與大盤反向
const COIN = { name: '泡泡幣', sym: 'BUBL', fee: 0.005 };          // 虛構加密幣
const PRD = { bond: 100, coin: 500, bh: [100], cht: [500], lastIdx: null, tab: 'fut' };
const idxNow = () => indexHist[indexHist.length - 1];
const futVal = () => idxNow() * FUT.mult;                            // 一口契約價值
const futIM = () => Math.round(futVal() * FUT.im);                   // 一口原始保證金
const bondPx = () => PRD.bond / 100 * BOND.face;
function prodVal(i) { const p = PL[i]; if (!(p.futM || p.bondU || p.coin)) return 0; return (p.futM || 0) + (p.bondU || 0) * bondPx() + (p.coin || 0) * PRD.coin; }   // 開局前模組尚未載入時直接回傳 0
function prodLines(p) { const L = []; if (!(p.fut || p.bondU || p.coin)) return L;
  if (p.fut) L.push(`指數期貨 ${p.fut > 0 ? '做多' : '做空'} ${Math.abs(p.fut)} 口（保證金 $${fmt(p.futM)}）`);
  if (p.bondU) L.push(`公債 ${p.bondU} 單位（市值 $${fmt(p.bondU * bondPx())}）`);
  if (p.coin) L.push(`${COIN.name} ${p.coin} 顆（市值 $${fmt(p.coin * PRD.coin)}）`); return L; }
// 交易動作（人類與電腦共用）
function futOpen(i, dir) { const p = PL[i], im = futIM(); if (Math.sign(p.fut || 0) === -dir) return futClose(i);
  if (Math.abs(p.fut || 0) >= FUT.max || p.cash < im) return false; p.cash -= im; p.futM = (p.futM || 0) + im; p.fut = (p.fut || 0) + dir; return true; }
function futClose(i) { const p = PL[i]; if (!p.fut) return false; p.cash += p.futM; const back = p.futM; p.fut = 0; p.futM = 0; return back; }
function bondBuy(i, n = 1) { const p = PL[i], c = bondPx() * n; if (p.cash < c) return false; p.cash -= c; p.bondU = (p.bondU || 0) + n; return true; }
function bondSell(i, n = 1) { const p = PL[i]; n = Math.min(n, p.bondU || 0); if (!n) return false; p.cash += bondPx() * n; p.bondU -= n; return true; }
function coinBuy(i, n = 1) { const p = PL[i], c = PRD.coin * n * (1 + COIN.fee); if (p.cash < c) return false; p.cash -= c; p.coin = (p.coin || 0) + n; return true; }
function coinSell(i, n = 1) { const p = PL[i]; n = Math.min(n, p.coin || 0); if (!n) return false; p.cash += PRD.coin * n * (1 - COIN.fee); p.coin -= n; return true; }
// 破產前先變現所有商品
function prodLiquidate(i) { const p = PL[i]; if (p.fut) futClose(i); if (p.bondU) bondSell(i, p.bondU); if (p.coin) coinSell(i, p.coin); }
// 收盤結算：期貨逐日結算、公債配息與價格變動、加密幣價格變動
{ const _cd = closeDay; closeDay = async () => { const before = idxNow(); await _cd(); const after = idxNow(), r = after / before - 1;
    PRD.bond = Math.max(70, +(PRD.bond * (1 + BOND.beta * r + (Math.random() - 0.5) * 0.006)).toFixed(2)); PRD.bh.push(PRD.bond);
    const ev = Math.random(), jump = ev < 0.06 ? -0.35 : ev > 0.94 ? 0.4 : 0;
    PRD.coin = Math.max(20, Math.round(PRD.coin * (1 + 0.005 + (Math.random() + Math.random() + Math.random() - 1.5) * 0.18 + jump))); PRD.cht.push(PRD.coin);
    if (jump) toast(`${COIN.name}${jump < 0 ? '崩跌' : '暴漲'}！<small>今天${jump < 0 ? '下跌' : '上漲'}超過 ${Math.abs(jump * 100)}%，現在 $${fmt(PRD.coin)}</small>`, 2200);
    for (let i = 0; i < 4; i++) { const p = PL[i]; if (p.out) continue;
      if (p.bondU) { const cp = Math.round(p.bondU * BOND.face * BOND.coupon); p.cash += cp; if (i === 0) logEv(`公債配息 $${fmt(cp)}`); }
      if (p.fut) { const pnl = Math.round((after - before) * FUT.mult * p.fut); p.futM += pnl; p.futPnl = (p.futPnl || 0) + pnl; logEv(`${p.name} 期貨結算 ${pnl >= 0 ? '+' : '-'}$${fmt(Math.abs(pnl))}（${p.fut > 0 ? '多' : '空'} ${Math.abs(p.fut)} 口）`, pnl >= 0 ? '#e5484d' : '#16a34a');
        const need = futIM() * Math.abs(p.fut);
        if (p.futM < need * FUT.mm) { const top = need - p.futM;
          if (p.cash >= top) { p.cash -= top; p.futM += top; toast(`${p.name} 期貨保證金追繳<small>從現金補繳 $${fmt(top)}</small>`, 2000); }
          else { const back = futClose(i); toast(`💥 ${p.name} 期貨被砍倉<small>保證金不足又補不出錢，強制平倉，退回 $${fmt(back)}</small>`, 2400); } } }
      if (p.cash < 0) await settleDebt(i, '期貨保證金追繳'); } } }
{ const _gs = gameSnap; gameSnap = () => Object.assign(_gs(), { prd: { bond: PRD.bond, coin: PRD.coin, bh: [...PRD.bh], cht: [...PRD.cht] } }); }
{ const _as = applySave; applySave = d => { _as(d); if (d.prd) Object.assign(PRD, d.prd); }; }
// 電腦的商品操作
function aiProd(i) { const p = PL[i], a = aip(i);
  if (p.fut && Math.random() < 0.45) futClose(i);
  else if (!p.fut && p.cash > 2500 && Math.random() < a.lev * 0.4) { const dir = marketMood === 'bear' ? -1 : marketMood === 'bull' ? 1 : (Math.random() < 0.5 ? 1 : -1); for (let n = 0; n < 1 + Math.floor(Math.random() * 3); n++) futOpen(i, dir); if (p.fut) toast(`${p.name} ${dir > 0 ? '做多' : '做空'}指數期貨 ${Math.abs(p.fut)} 口`, 1500); }
  if (p.cash > 4000 && Math.random() < 0.3) bondBuy(i, 2); else if (p.bondU && p.cash < 800) bondSell(i, p.bondU);
  if (p.cash > 3500 && Math.random() < 0.15) coinBuy(i, 1 + Math.floor(Math.random() * 2)); else if (p.coin && Math.random() < 0.3) coinSell(i, p.coin);
}
// 介面：期貨／公債／加密幣分頁
function prodBody() {
  const me = PL[0], ok = canAct(), t = PRD.tab, tabs = `<div class="cxtabs">${[['fut', '📊 指數期貨'], ['bond', '🏛 公債'], ['coin', '🫧 ' + COIN.name]].map(([k, n]) => `<button data-pt="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const warn = ok ? '' : '<p style="color:#e5484d">只能在你的回合、擲骰前交易。</p>';
  if (t === 'fut') { const pnlNote = me.fut ? `<p>你目前 <b>${me.fut > 0 ? '做多' : '做空'} ${Math.abs(me.fut)} 口</b>，保證金帳戶 <b>$${fmt(me.futM)}</b>（維持保證金 $${fmt(futIM() * Math.abs(me.fut) * FUT.mm)}）。</p>` : '<p>你目前沒有期貨部位。</p>';
    return tabs + `<p class="qq" style="margin-top:0">大盤 ${fmt(idxNow())} 點　一口契約價值 $${fmt(futVal())}　原始保證金 $${fmt(futIM())}</p>${chartSVG(indexHist.slice(1), { label: '', h: 150 })}${pnlNote}${warn}
      <div class="pbtns"><button data-pa="long" class="b" ${ok && me.cash >= futIM() && me.fut >= 0 && me.fut < FUT.max ? '' : 'disabled'}>做多 1 口</button><button data-pa="short" class="s" ${ok && me.cash >= futIM() && me.fut <= 0 && me.fut > -FUT.max ? '' : 'disabled'}>做空 1 口</button><button data-pa="fclose" class="k" ${ok && me.fut ? '' : 'disabled'}>全部平倉</button></div>
      <div class="exp">期貨只要付 30% 保證金就能交易，槓桿約 3 倍多。每天收盤依大盤漲跌結算盈虧（每點 $${FUT.mult}／口）：做多大盤漲就賺、做空大盤跌就賺。保證金跌破維持保證金會從現金追繳，現金不夠就被強制砍倉。</div>`; }
  if (t === 'bond') return tabs + `<p class="qq" style="margin-top:0">公債價格 ${PRD.bond.toFixed(2)}　一單位 $${fmt(bondPx())}　每天配息 ${(BOND.coupon * 100).toFixed(1)}%（$${BOND.face * BOND.coupon}／單位）</p>${chartSVG(PRD.bh, { label: '', h: 150 })}
      <p>你持有 <b>${me.bondU || 0}</b> 單位，市值 $${fmt((me.bondU || 0) * bondPx())}。</p>${warn}
      <div class="pbtns"><button data-pa="bb1" class="b" ${ok && me.cash >= bondPx() ? '' : 'disabled'}>買 1 單位</button><button data-pa="bb5" class="b" ${ok && me.cash >= bondPx() * 5 ? '' : 'disabled'}>買 5 單位</button><button data-pa="bs1" class="s" ${ok && me.bondU ? '' : 'disabled'}>賣 1 單位</button><button data-pa="bsa" class="s" ${ok && me.bondU ? '' : 'disabled'}>全部賣出</button></div>
      <div class="exp">公債是穩健的資產：每天收盤固定配息。價格通常和股市反向——股市大跌時資金逃往公債，公債價格反而上漲，所以適合用來分散風險。</div>`;
  return tabs + `<p class="qq" style="margin-top:0">${COIN.name}（${COIN.sym}）$${fmt(PRD.coin)}　手續費 ${(COIN.fee * 100).toFixed(1)}%</p>${chartSVG(PRD.cht, { h: 150 })}
    <p>你持有 <b>${me.coin || 0}</b> 顆，市值 $${fmt((me.coin || 0) * PRD.coin)}。</p>${warn}
    <div class="pbtns"><button data-pa="cb1" class="b" ${ok && me.cash >= PRD.coin * 1.005 ? '' : 'disabled'}>買 1 顆</button><button data-pa="cb3" class="b" ${ok && me.cash >= PRD.coin * 3 * 1.005 ? '' : 'disabled'}>買 3 顆</button><button data-pa="cs1" class="s" ${ok && me.coin ? '' : 'disabled'}>賣 1 顆</button><button data-pa="csa" class="s" ${ok && me.coin ? '' : 'disabled'}>全部賣出</button></div>
    <div class="exp">${COIN.name} 是虛構的加密幣，波動非常大：每天常常漲跌一成以上，偶爾還會暴漲 40% 或崩跌 35%。高報酬就伴隨高風險，別押上所有身家！</div>`;
}
function openProducts() {
  const pr = ask('其他商品', prodBody(), [{ label: '關閉', value: 0, cls: 'pri' }], { hd: 'c' });
  const bind = () => { const bd = $('modal').querySelector('.mbd'); if (!bd) return;
    bd.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { PRD.tab = b.dataset.pt; bd.innerHTML = prodBody(); bind(); sfx('click'); });
    bd.querySelectorAll('[data-pa]').forEach(b => b.onclick = () => { const a = b.dataset.pa; let ok = false, msg = '';
      if (a === 'long' || a === 'short') { ok = futOpen(0, a === 'long' ? 1 : -1); msg = `${a === 'long' ? '做多' : '做空'} 1 口指數期貨<small>繳交保證金 $${fmt(futIM())}</small>`; }
      else if (a === 'fclose') { const back = futClose(0); ok = back !== false; msg = `期貨全部平倉<small>保證金帳戶退回 $${fmt(back)}</small>`; }
      else if (a[0] === 'b') { const n = a === 'bb5' ? 5 : a === 'bsa' ? PL[0].bondU : 1; ok = a[1] === 'b' ? bondBuy(0, n) : bondSell(0, n); msg = `${a[1] === 'b' ? '買進' : '賣出'}公債 ${n} 單位`; }
      else { const n = a === 'cb3' ? 3 : a === 'csa' ? PL[0].coin : 1; ok = a[1] === 'b' ? coinBuy(0, n) : coinSell(0, n); msg = `${a[1] === 'b' ? '買進' : '賣出'} ${COIN.name} ${n} 顆`; }
      if (ok !== false) { sfx('coin'); toast(msg); } hud(); bd.innerHTML = prodBody(); bind(); }); };
  bind(); $('modal').querySelector('.mbox').classList.add('wide'); return pr;
}
