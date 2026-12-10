// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 對話泡泡（簡易） ===== */
function say(i, t) { const at = chars[i].position.clone().add(new THREE.Vector3(0, 2.4, 0)); pop(t.length > 9 ? t.slice(0, 9) + '…' : t, PL[i].col, at); }

/* ===== 彈窗 ===== */
function ask(title, body, buttons, opts = {}) {
  if (SIM) { const b = buttons.find(x => x.cls === 'pri') || buttons[0]; return simYield().then(() => opts.timeoutValue !== undefined ? opts.timeoutValue : b ? b.value : 0); }
  return new Promise(res => {
    const m = $('modal'); let done = false, timer;
    m.innerHTML = `<div class="mbox"><div class="mhd ${opts.hd || ''}">${title}</div><div class="mbd">${body}</div><div class="mbtns ${opts.col ? 'col' : ''}">${buttons.map((b, k) => `<button data-k="${k}" class="${b.cls || ''}" ${b.dis ? 'disabled' : ''}>${b.label}</button>`).join('')}</div></div>`;
    m.hidden = false;
    const fin = v => { if (done) return; done = true; clearTimeout(timer); m.hidden = true; res(v); };
    m.querySelectorAll('.mbtns button').forEach(b => b.onclick = () => fin(buttons[+b.dataset.k].value));
    if (opts.timeout && opts.timeout < 10000) opts.timeout += READ_EXTRA;
    if (opts.timeout) { const bar = m.querySelector('.timer i'); if (bar) { bar.style.transition = `transform ${opts.timeout}ms linear`; requestAnimationFrame(() => requestAnimationFrame(() => bar.style.transform = 'scaleX(0)')); } timer = setTimeout(() => fin(opts.timeoutValue), opts.timeout); }
    if (opts.onOpen) opts.onOpen(m, fin);
  });
}

/* ===== 行情面板（擲骰前可下單，每回合 3 筆） ===== */
function marketHTML() {
  const me = PL[0], act = canAct() && me.orders > 0;
  return `<p style="margin-top:0">${canAct() ? `本回合還能下單 <b style="color:#ff8a1f">${me.orders}</b> 筆。` : '只能在你的回合、擲骰前下單。'}買進手續費 0.1425%，賣出另收證交稅 0.3%。</p>
  <div class="mgbar"><label><input type="checkbox" id="mgOn" ${marketHTML.mg ? 'checked' : ''}> 融資買進（自備 4 成，借 6 成）</label><span>借款 <b>$${fmt(me.loan)}</b>・維持率 <b class="${me.loan && mRatio(0) < 1.6 ? 'dn' : ''}">${me.loan ? Math.round(mRatio(0) * 100) + '%' : '—'}</b>・還能借 $${fmt(loanRoom(0))}</span>${me.loan ? `<button class="s" id="mgPay" ${canAct() && me.cash > 0 ? '' : 'disabled'}>還款</button>` : ''}</div>
  <p class="cxnote" style="margin:2px 0 6px">融資每天收盤付 1.5% 利息；維持率（股票市值 ÷ 借款）低於 130% 會被斷頭，股票全部以 85 折強制賣出。</p>
  <p style="margin:0 0 6px"><button class="b idxb" data-idx="1">📈 大盤走勢</button> <button class="k idxb" data-prod="1">🏦 期貨／公債／加密幣</button> <span class="cxnote">點公司名稱可以看詳細走勢圖。</span></p><table class="mkt"><tr><th>公司</th><th>股價</th><th>走勢</th><th>漲跌</th><th>建築</th><th>董</th><th>持股</th><th></th></tr>${COMP.map((c, id) => { const ch = (c[2] / c[3] - 1) * 100, h = me.hold[id] || 0, f = floatOf(id), cost5 = c[2] * 5 * (1 + feeOf(me));
    return `<tr><td><button class="nmb" data-ch="${id}"><i class="dot" style="background:${IND[c[1]][0]}"></i> ${c[0]}</button></td><td>${c[2].toFixed(1)}</td><td>${sparkSVG(id)}</td><td class="${ch > 0 ? 'up' : ch < 0 ? 'dn' : ''}">${ch > 0 ? '+' : ''}${ch.toFixed(1)}%</td><td style="font-size:11.5px">${BT[BTYPE[id]].name}</td><td>${chairOf[id] != null ? `<i class="dot" style="background:${PL[chairOf[id]].col}"></i>` : '–'}</td><td>${h}</td>
    <td style="white-space:nowrap"><button class="b" data-b="${id}" ${act && f >= 5 && (marketHTML.mg ? me.cash >= cost5 * 0.4 && loanRoom(0) + c[2] * 5 * 0.6 * LOAN_CAP >= c[2] * 5 * 0.6 : me.cash >= cost5) ? '' : 'disabled'}>買5</button> <button class="s" data-s="${id}" ${act && h >= 5 ? '' : 'disabled'}>賣5</button>${chairOf[id] === 0 && BTYPE[id] < 3 ? ` <button class="k" data-k="${id}" ${act ? '' : 'disabled'}>蓋</button>` : ''}</td></tr>`; }).join('')}</table>`;
}
function openMarket() {
  return ask('行情', marketHTML(), [{ label: '關閉', value: 0 }], { onOpen: (m, fin) => {
    const bind = () => { const mg = m.querySelector('#mgOn'); if (mg) mg.onchange = e => { marketHTML.mg = e.target.checked; m.querySelector('.mbd').innerHTML = marketHTML(); bind(); };
      const pay = m.querySelector('#mgPay'); if (pay) pay.onclick = () => { const me = PL[0], v = Math.min(me.cash, me.loan); me.cash -= v; me.loan -= v; toast(`償還融資 $${fmt(v)}<small>剩餘借款 $${fmt(me.loan)}</small>`); hud(); m.querySelector('.mbd').innerHTML = marketHTML(); bind(); };
      bindRows(); };
    const bindRows = () => { const ib = m.querySelector('[data-idx]'); if (ib) ib.onclick = async () => { fin(0); await showIndexChart(); openMarket(); };
      const pb = m.querySelector('[data-prod]'); if (pb) pb.onclick = async () => { fin(0); await openProducts(); openMarket(); };
      m.querySelectorAll('.mkt button').forEach(b => b.onclick = async () => {
      if (b.dataset.ch != null) { fin(0); await showChart(+b.dataset.ch); openMarket(); return; }
      const me = PL[0];
      if (b.dataset.k != null) { fin(0); if (await buildMenu(0, +b.dataset.k, false)) me.orders--; hud(); openMarket(); return; }
      if (b.dataset.b != null) { const id = +b.dataset.b, cost = COMP[id][2] * 5 * (1 + feeOf(me)); if (marketHTML.mg) { const lo = Math.round(COMP[id][2] * 5 * 0.6); me.loan += lo; me.cash -= cost - lo; give(0, id, 5, COMP[id][2]); toast(`融資買進 ${COMP[id][0]} 5 股<small>自備 $${fmt(cost - lo)}，借款 $${fmt(lo)}</small>`); } else { me.cash -= cost; give(0, id, 5, COMP[id][2]); toast(`買進 ${COMP[id][0]} 5 股<small>花費 $${fmt(cost)}</small>`); } }
      else { const id = +b.dataset.s, got = sellShares(0, id, 5); toast(`賣出 ${COMP[id][0]} 5 股<small>入帳 $${fmt(got)}</small>`); }
      me.orders--; hud(); m.querySelector('.mbd').innerHTML = marketHTML(); bind(); }); };
    bind(); } });
}

/* ===== 落點處理 ===== */
async function landOn(i, head) {
  const p = PL[i], tl = tiles[where[i]], t = tl.t, bot = i !== 0 || auto;
  if (abOf(i) === 'alien' && (t === 'police' || t === 'tax' || t === 'fsc')) { pop('外星豁免!', '#8b5cf6', head); toast(`${p.name} 踩到${TNAME[t]}<small>外星人不受地球法律管轄，什麼事都沒發生～嗶嗶！</small>`, 2000); await wait(900); return; }
  if (/^c\d/.test(t)) {
    const id = +t.slice(1), c = COMP[id], ch = chairOf[id];
    if (ch === i) { await buildMenu(i, id, bot); hud(i); return; }
    if (ch != null && ch !== i && (p.hold[id] || 0) < FREE_MIN) {
      const mono = COMP.filter((cc, k2) => chairOf[k2] === ch && cc[1] === c[1]).length, mm = mono >= 3 ? 2 : mono === 2 ? 1.5 : 1;
      const x2 = p.tollx2, fee = Math.round(c[2] * BT[BTYPE[id]].rate * mm * (x2 ? 2 : 1)), half = fee / 2, held = 100 - floatOf(id); p.tollx2 = false;
      const lord = abOf(ch) === 'landlord' ? Math.round(fee * 0.3) : 0; if (SIM) window.__ST.toll += fee + lord;
      p.cash -= fee + lord; PL.forEach((q, k) => { const share = held ? half * (q.hold[id] || 0) / held : 0; q.cash += share + (k === ch ? half + lord : 0); });
      pop('-$' + (fee + lord), '#e5484d', head); toast(`${p.name} 踩到 ${c[0]}<small>付服務費 $${fmt(fee + lord)}${mm > 1 ? `（${PL[ch].name} 壟斷${IND[c[1]][1]} ${mono} 家，×${mm}）` : ''}${x2 ? '（過路費加倍！）' : ''}${lord ? `（含包租公加收 $${lord}）` : ''}：一半給董事長 ${PL[ch].name}，一半按持股分給股東</small>`, 2000); await wait(900);
    }
    const f = floatOf(id), cap = p.margin ? 25 : 15, unit = c[2] * (abOf(i) === 'trade' ? 0.8 : 0.9), pay = p.margin ? 0.6 : 1;
    const nob = p.nobuy; if (nob) { p.nobuy = false; pop('禁止認購', '#e5484d', head); toast(`${p.name} 被禁止認購<small>這次不能買 ${c[0]}</small>`); }
    const maxQ = nob ? 0 : Math.min(cap, f, Math.floor(p.cash / (unit * pay)));
    if (maxQ >= 1) {
      let q;
      if (bot) q = p.cash > 1800 && Math.random() < 0.75 ? Math.min(maxQ, (ch == null || ch === i || (PL[ch].hold[id] || 0) - (p.hold[id] || 0) < 12) ? maxQ : 5) : 0;
      else { const opts = [{ label: '不買', value: 0 }]; if (maxQ >= 5) opts.push({ label: '認購 5 股', value: 5 }); opts.push({ label: `認購 ${maxQ} 股`, value: maxQ, cls: 'pri' });
        q = await ask(c[0] + '（' + IND[c[1]][1] + '）', `<p>現價 <b>$${c[2].toFixed(1)}</b>，現場可用 <b>九折 $${unit.toFixed(1)}</b> 認購，最多 ${cap} 股${p.margin ? '（融資加碼中，先付 6 成）' : ''}。</p>
          <p>董事長：${ch != null ? PL[ch].name + `（${PL[ch].hold[id]} 股）` : '懸缺'}　你目前持有 ${p.hold[id] || 0} 股，市場剩 ${f} 股。</p><p style="font-size:12.5px;color:#8a6b4a">持股達 15 股且最多就能當董事長；持股 5 股以上踩到免付服務費。</p>`, opts); }
      if (q > 0) { const cost = unit * q; p.cash -= cost * pay; if (p.margin) { p.loan += cost * (1 - pay); p.margin = false; } give(i, id, q, unit); pop('+' + q + ' 股', '#3b82f6', head); if (bot) toast(`${p.name} 九折認購 ${c[0]} ${q} 股`); }
    }
  } else if (t === 'quiz') await quiz(i, head);
  else if (t === 'spcard') { luckyDraw(i, 'atk', head); const k = drawCard(i, 'atk'); pop('特殊卡!', '#3a3f58', head); sfx('card');
    if (!bot) await ask('抽到特殊卡', `<div class="bigcard${CARD[k].atk ? ' atk' : ''}" style="${cardBg(k)}">${cardSvg(k)}${CARD[k].name}</div>${cardTag(k)}<p>${CARD[k].desc}</p>${PL[0].cards.length >= HAND_MAX ? '<p style="color:#e5484d">手牌已滿 6 張，這張沒拿到。</p>' : '<p>在你的回合、擲骰前點手牌就能對對手使用。</p>'}`, [{ label: '收下', value: 1, cls: 'pri' }], { hd: 'c' });
    else toast(`${p.name} 抽到特殊卡<small>${CARD[k].name}</small>`); }
  else if (t === 'police') { pop('臨檢!', '#2f6fe4', head); await wait(500); await sendTo(i, 'jail', '在警察局被查到內線交易'); }
  else if (t === 'hospital') { const v = payMed(i, 200); pop(v ? '-$' + v : '健檢免費', v ? '#e5484d' : '#22b573', head);
    const cured = p.frozen || p.slow || p.nosalary || p.one || p.nocard || p.nobuy || p.quizfail || p.tollx2; p.frozen = 0; p.slow = 0; p.nosalary = false; p.one = false; p.nocard = 0; p.nobuy = false; p.quizfail = false; p.tollx2 = false;
    toast(`醫院健康檢查<small>${v ? '付健檢費 $' + v : '退稅單抵掉健檢費'}${cured ? '，順便把身上的負面狀態都治好了' : ''}</small>`, 1900); }
  else if (t === 'jail') { pop('探監', '#7c8796', head); toast('監獄探監<small>只是路過，沒事～</small>'); }
  else if (t === 'card') { luckyDraw(i, 'fin', head); const k = drawCard(i); pop('抽卡!', '#5b7cfa', head); sfx('card');
    if (!bot) await ask('抽到金融卡', `<div class="bigcard${CARD[k].atk ? ' atk' : ''}" style="${cardBg(k)}">${cardSvg(k)}${CARD[k].name}</div><p>${CARD[k].desc}</p>${cardTag(k)}${PL[0].cards.length >= HAND_MAX ? '<p style="color:#e5484d">手牌最多 6 張。</p>' : ''}`, [{ label: '收下', value: 1, cls: 'pri' }], { hd: 'c' });
    else toast(`${p.name} 抽到金融卡<small>${CARD[k].name}</small>`); }
  else if (t === 'news') { const n = pickNews(); applyNews(n); pop('新聞!', '#ff8a1f', head); toast(`突發新聞<small>${n.t}<br>${effectText(n.e)}</small>`, 2200); await wait(800); }
  else if (t === 'fate') {
    const F = [[200, '股東會紀念品轉賣'], [500, '領到年終獎金'], [300, '定期定額滾出複利'], [-400, '誤信假投顧群組被騙，記得先查證'], [-300, '手機摔壞，維修費'], [0, '獲贈員工認股']];
    const FF = abOf(i) === 'lucky' ? F.filter(f => f[0] >= 0) : F, [v, txt] = FF[Math.floor(Math.random() * FF.length)];
    if (v) { p.cash += v; pop((v > 0 ? '+$' : '-$') + Math.abs(v), v > 0 ? '#22b573' : '#e5484d', head); toast(`命運：${txt}<small>${v > 0 ? '+' : '-'}$${Math.abs(v)}</small>`, 1800); }
    else { const id = Math.floor(Math.random() * COMP.length); if (floatOf(id) >= 3) give(i, id, 3, COMP[id][2]); pop('+3 股', '#3b82f6', head); toast(`命運：${txt}<small>${COMP[id][0]} 3 股</small>`); }
  }
  else if (t === 'tax') { if (p.taxfree) { p.taxfree = false; pop('退稅單!', '#22b573', head); toast('稅務局查帳<small>退稅單抵掉了這次的稅</small>'); } else { const v = Math.max(200, Math.round(p.cash * 0.08)); p.cash -= v; pop('-$' + v, '#e5484d', head); toast(`稅務局查帳<small>繳稅 $${v}</small>`); } }
  else if (t === 'fsc') { p.frozen = 1; pop('凍結!', '#e5484d', head); toast('銀管會調查<small>下回合不能交易、不能用卡</small>'); }
  else if (t === 'park') { pop('休市', '#3b82f6', head); }
  // 現金不足：定存 → 賣股 → 仍不足就破產出局
  await settleDebt(i, TNAME[t] || (COMP[+t.slice(1)] ? COMP[+t.slice(1)][0] + ' 的服務費' : '欠款'));
  hud(i);
}
