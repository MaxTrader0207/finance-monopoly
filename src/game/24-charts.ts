// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 獨立模組 4-2：股價走勢圖 =====
   每天收盤記錄 30 家公司的收盤價；行情頁顯示迷你走勢線，點公司名稱看詳細走勢圖 */
const PH = COMP.map(c => [c[2]]);   // PH[公司][第 n 天] = 收盤價（第 0 筆為開局價）
function recordPrices() { COMP.forEach((c, id) => PH[id].push(c[2])); }
{ const _cd = closeDay; closeDay = async () => { await _cd(); recordPrices(); }; }
{ const _gs = gameSnap; gameSnap = () => Object.assign(_gs(), { ph: PH.map(a => [...a]) }); }
{ const _as = applySave; applySave = d => { _as(d); if (d.ph) d.ph.forEach((a, id) => { if (PH[id]) PH[id] = [...a]; }); else COMP.forEach((c, id) => PH[id] = [c[3], c[2]]); }; }
const seriesOf = id => [...PH[id], COMP[id][2]].filter((v, k, a) => k < a.length - 1 || v !== a[k - 1] || a.length < 3);
function sparkSVG(id, w = 64, h = 20) {
  const d = [...PH[id]]; if (d[d.length - 1] !== COMP[id][2]) d.push(COMP[id][2]); if (d.length < 2) d.unshift(d[0]);
  const mn = Math.min(...d), mx = Math.max(...d), rg = mx - mn || 1, up = d[d.length - 1] >= d[0], col = up ? '#e5484d' : '#16a34a';
  const pts = d.map((v, k) => `${(k / (d.length - 1) * (w - 2) + 1).toFixed(1)},${(h - 2 - (v - mn) / rg * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}
function chartSVG(data, { w = 540, h = 210, cost = null, label = '$' } = {}) {
  const d = data.length < 2 ? [data[0], data[0]] : data, mn0 = Math.min(...d, cost ?? Infinity), mx0 = Math.max(...d, cost ?? -Infinity), pad = (mx0 - mn0) * 0.12 || mx0 * 0.05 || 1;
  const mn = mn0 - pad, mx = mx0 + pad, L = 46, R = 10, T = 12, B = 24, X = k => L + k / (d.length - 1) * (w - L - R), Y = v => T + (1 - (v - mn) / (mx - mn)) * (h - T - B);
  const up = d[d.length - 1] >= d[0], col = up ? '#e5484d' : '#16a34a', pts = d.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  let g = ''; for (let k = 0; k <= 4; k++) { const v = mn + (mx - mn) * k / 4, y = Y(v); g += `<line x1="${L}" x2="${w - R}" y1="${y}" y2="${y}" stroke="#0001"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#8a6b4a">${label}${v >= 1000 ? fmt(v) : v.toFixed(1)}</text>`; }
  const step = Math.max(1, Math.ceil((d.length - 1) / 8)); for (let k = 0; k < d.length; k += step) g += `<text x="${X(k)}" y="${h - 6}" text-anchor="middle" font-size="10.5" fill="#8a6b4a">${k === 0 ? '開局' : 'D' + k}</text>`;
  const cl = cost != null ? `<line x1="${L}" x2="${w - R}" y1="${Y(cost)}" y2="${Y(cost)}" stroke="#3b82f6" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${w - R - 2}" y="${Y(cost) - 4}" text-anchor="end" font-size="10.5" fill="#3b82f6" font-weight="900">你的成本 ${cost.toFixed(1)}</text>` : '';
  return `<svg class="bigchart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${g}<polygon points="${X(0)},${h - B} ${pts} ${X(d.length - 1)},${h - B}" fill="${col}" opacity=".12"/>${cl}<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>${d.map((v, k) => `<circle cx="${X(k)}" cy="${Y(v)}" r="${k === d.length - 1 ? 4 : 2.2}" fill="${col}"><title>${k === 0 ? '開局' : '第 ' + k + ' 天'}：${v.toFixed(1)}</title></circle>`).join('')}</svg>`;
}
async function showChart(id) {
  const c = COMP[id], d = [...PH[id]]; if (d[d.length - 1] !== c[2]) d.push(c[2]);
  const chg = (c[2] / d[0] - 1) * 100, me = PL[0], h = me.hold[id] || 0, avg = h ? (me.cost[id] || 0) / h : null, ch = chairOf[id];
  const peers = COMP.map((cc, k) => k).filter(k => COMP[k][1] === c[1]).map(k => `<span class="pchip">${COMP[k][0]} <b class="${COMP[k][2] >= PH[k][0] ? 'up' : 'dn'}">${((COMP[k][2] / PH[k][0] - 1) * 100).toFixed(1)}%</b></span>`).join('');
  await ask(`${c[0]} 股價走勢`, `<p style="margin-top:0"><i class="dot" style="background:${IND[c[1]][0]}"></i> ${IND[c[1]][1]}　現價 <b style="font-size:18px">$${c[2].toFixed(1)}</b>　開局以來 <b class="${chg >= 0 ? 'up' : 'dn'}">${chg >= 0 ? '+' : ''}${chg.toFixed(1)}%</b></p>${chartSVG(d, { cost: avg })}
    <div class="pxgrid" style="margin-top:6px"><div class="pxb"><small>最高</small><b>$${Math.max(...d).toFixed(1)}</b></div><div class="pxb"><small>最低</small><b>$${Math.min(...d).toFixed(1)}</b></div><div class="pxb"><small>建築／服務費</small><b>${BT[BTYPE[id]].name}／$${fmt(c[2] * BT[BTYPE[id]].rate)}</b></div><div class="pxb"><small>董事長</small><b>${ch != null ? PL[ch].name : '懸缺'}</b></div></div>
    <p>你持有 <b>${h}</b> 股${h ? `，平均成本 $${avg.toFixed(1)}，未實現損益 <b class="${c[2] >= avg ? 'up' : 'dn'}">${c[2] >= avg ? '+' : '-'}$${fmt(Math.abs((c[2] - avg) * h))}</b>` : ''}。市場剩 ${floatOf(id)} 股。</p>
    <h4>同產業表現（開局以來）</h4><div class="pchips">${peers}</div>`, [{ label: '返回行情', value: 0, cls: 'pri' }], { hd: 'c' });
}
async function showIndexChart() { await ask('大盤指數走勢', `<p style="margin-top:0">目前 <b style="font-size:18px">${fmt(indexHist[indexHist.length - 1])}</b> 點</p>${chartSVG(indexHist.slice(1), { label: '' })}<p class="cxnote">大盤指數是 30 家公司股價的綜合表現，每天收盤後更新。</p>`, [{ label: '返回行情', value: 0, cls: 'pri' }], { hd: 'c' }); }
