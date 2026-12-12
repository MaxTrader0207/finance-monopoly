// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 卡片圖鑑：分頁＋依功能分組 ===== */
const CODEX = [
  { k: 'fin', name: '💰 金融卡', note: '用在自己身上。從金融卡格、知識挑戰答對、扭蛋機、熱氣球取得。卡片分普通、稀有（藍框）、傳說（金框）三級，越稀有越難抽到。', groups: [
    ['🎲 移動', '控制擲骰，決定要走到哪裡', ['dice', 'double']],
    ['📈 投資交易', '買股、放空、拉抬股價', ['margin', 'ipo', 'etf', 'buyback', 'short', 'nofee']],
    ['🛡 避險與衍生品', '押大盤漲跌、保護持股', ['call', 'put', 'guard', 'crypto']],
    ['💵 現金收入', '直接拿錢或省錢', ['dividend', 'salary', 'bond', 'taxfree']],
    ['🔍 情報學習', '先知道消息、答題加倍', ['insider', 'quizx2']],
    ['🧷 被動防禦', '放在手上自動生效，不用主動使用', ['lawyer', 'shield']] ] },
  { k: 'atk', name: '⚔ 特殊卡', note: '用在對手身上。從特殊卡格取得，在你的回合、擲骰前使用。', groups: [
    ['💸 扣錢', '讓對手少一筆現金', ['audit', 'collect', 'scam', 'nosalary', 'margincall', 'robin', 'treat', 'deptax']],
    ['⛔ 行動限制', '讓對手動不了、走不遠、做不了事', ['freeze', 'police', 'virus', 'banana', 'traffic', 'nocard', 'nobuy', 'sendstart', 'magnet']],
    ['🃏 搶奪干擾', '搶卡、撕卡、搶股、拆建築、換位置', ['steal', 'discard', 'copy', 'takeover', 'dumpstock', 'demolish', 'voidpos', 'swap']],
    ['🌀 詛咒與市場', '打壓股價、下詛咒，讓對手之後倒楣', ['rumor', 'crashind', 'tollx2', 'jinx', 'tired']] ] },
  { k: 'npc', name: '🧑‍🤝‍🧑 NPC' },
  { k: 'place', name: '🏙 地點規則' } ];
const PLACES = [
  ['police', '警察局', '踩到會被移送監獄。手上有律師團可以擋下。'],
  ['jail', '監獄', '關 1 回合。輪到你時可以付 $500 保釋，馬上擲骰。只是路過不會被關。'],
  ['hospital', '醫院', '付 $200 健康檢查，順便清掉凍結、香蕉皮、停薪這些狀態。被流感病毒打中的人會住院 1 回合。'],
  ['card', '金融卡格', '抽一張金融卡（手牌上限 6 張）。'],
  ['spcard', '特殊卡格', '抽一張特殊卡，可以用在對手身上。'],
  ['quiz', '知識挑戰', '答對拿 $300（初級）／$400（中級）／$550（高級），連續答對每次再多 $100，還送一張金融卡；越後期越常出現高級題。'],
  ['fq', '財經快問', `回答一題生活理財題。答對有 ${FQ_GOOD_P * 100}% 機會賺 $${FQ_MIN}～$${FQ_MAX}，答錯有 ${FQ_BAD_P * 100}% 機會賠 $${FQ_MIN}～$${FQ_MAX}；沒有金融卡獎勵。`],
  ['fate', '命運', `${FATE.length} 種隨機事件：領獎金、被收費、送股票、抽金融卡都有可能。小莉只會遇到好事。`],
  ['news', '新聞', `立刻發生一則突發新聞（共 ${NEWS.length} 則），依產業影響股價。每天收盤也會有一則。`],
  ['mg', '小遊戲', `玩一款交易小遊戲（${Object.values(MG).map(g => g.icon + g.name).join('、')}），依表現拿獎金，表現差可能小賠。`],
  ['fsc', '銀管會', '下一回合不能交易、不能用卡。'],
  ['tax', '稅務局', '繳現金的 8%（至少 $200），退稅單可以抵掉。'] ];
const codexCard = k => `<div class="cx"><div class="cxc${CARD[k].atk ? ' atk' : ''}${CARD[k].passive ? ' pas' : ''}${rcls(k)}" style="${cardBg(k)}">${cardSvg(k)}<span>${CARD[k].name}</span></div><div class="cxd"><b style="color:${CARD[k].col}">${CARD[k].name}</b><em style="background:${RARITY[CARD[k].rarity || 'C'].col};color:#fff">${RARITY[CARD[k].rarity || 'C'].name} ${(cardOdds(k) * 100).toFixed(1)}%</em>${CARD[k].passive ? '<em>被動</em>' : ''}${PL[0].cards.includes(k) ? '<em class="own">手上有</em>' : ''}<br>${CARD[k].desc}</div></div>`;
function codexBody(tab, g) {
  const T = CODEX.find(t => t.k === tab);
  const tabs = `<div class="cxtabs">${CODEX.map(t => `<button data-tab="${t.k}" class="${t.k === tab ? 'on' : ''}">${t.name}${t.groups ? `<small>${t.groups.reduce((n, x) => n + x[2].length, 0)}</small>` : ''}</button>`).join('')}</div>`;
  if (tab === 'npc') return tabs + `<p class="cxnote">場上同時會有 2 位 NPC 沿著外環走，每位停留 2 分鐘就會離開，再換另一位登場。走到或經過 NPC 所在的格子就會觸發效果。</p><div class="cxlist">${Object.values(NPC_DEF).map(d => `<div class="cx"><div class="cxt" style="background:${d.col};font-size:26px">${d.emoji}</div><div class="cxd"><b style="color:${d.col}">${d.name}</b><em class="${d.good ? '' : 'own'}">${d.good ? '好運' : '衰運'}</em><br>${d.desc}<br><small style="color:#a0764a">口頭禪：「${d.lines[0]}」</small></div></div>`).join('')}</div>`;
  if (!T.groups) return tabs + `<div class="cxlist">${PLACES.map(([t, n, d]) => `<div class="cx"><div class="cxt" style="background:${TCOL[t]}${t === 'hospital' ? ';color:#e5484d' : ''}">${n}</div><div class="cxd"><b>${n}</b><br>${d}</div></div>`).join('')}</div>`;
  const grp = T.groups[g] ? g : 0, [gn, gd, ks] = T.groups[grp];
  return tabs + `<p class="cxnote">${T.note}</p><div class="cxgrp">${T.groups.map((x, n) => `<button data-g="${n}" class="${n === grp ? 'on' : ''}">${x[0]}<small>${x[2].length}</small></button>`).join('')}</div>`
    + `<p class="cxgd">${gd}</p><div class="cxlist">${ks.map(codexCard).join('')}</div>`;
}
function openCodex() {
  let tab = 'fin', g = 0;
  const pr = ask('卡片圖鑑', codexBody(tab, g), [{ label: '關閉', value: 0 }], { hd: 'c' });
  const bind = () => { const bd = $('modal').querySelector('.mbd'); if (!bd) return;
    bd.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; g = 0; bd.innerHTML = codexBody(tab, g); bind(); sfx('card'); });
    bd.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { g = +b.dataset.g; bd.innerHTML = codexBody(tab, g); bind(); }); };
  bind(); $('modal').querySelector('.mbox').classList.add('wide'); return pr;
}

/* ===== 玩家資產面板：自己與對手的資產、持股、手牌、進行中部位 ===== */
function playerBody(i) {
  const p = PL[i], sv = stockVal(i), nw = worth(i), rank = PL.map((_, k) => worth(k)).filter(v => v > nw).length + 1;
  const tabs = `<div class="cxtabs pxtabs">${PL.map((q, k) => `<button data-p="${k}" class="${k === i ? 'on' : ''}" style="${k === i ? `background:${q.col};box-shadow:0 3px 0 #0003` : ''}"><img src="${q.img}" alt="">${q.name}</button>`).join('')}</div>`;
  const st = [p.jail && '🔒 坐牢中', p.hosp && '🏥 住院中', p.frozen && '❄ 帳戶凍結', p.slow && '🍌 踩到香蕉皮', p.nosalary && '💸 停發薪水', p.one && '🚗 大塞車', p.nocard && '🚫 禁卡令', p.nobuy && '⛔ 禁止認購', p.quizfail && '😪 熬夜', p.tollx2 && '✖2 過路費加倍'].filter(Boolean);
  const box = (lb, v, cls = '') => `<div class="pxb ${cls}"><small>${lb}</small><b>${v}</b></div>`;
  const ids = Object.keys(p.hold).map(Number).sort((a, b) => p.hold[b] * COMP[b][2] - p.hold[a] * COMP[a][2]);
  const rows = ids.map(id => { const c = COMP[id], q = p.hold[id], val = q * c[2], cost = p.cost[id] || 0, pl = val - cost, ch = (c[2] / c[3] - 1) * 100;
    return `<tr><td><i class="dot" style="background:${IND[c[1]][0]}"></i>${c[0]}${chairOf[id] === i ? ' <span class="chair">董</span>' : ''}</td><td>${q}</td><td>${c[2].toFixed(1)}<small class="${ch > 0 ? 'up' : ch < 0 ? 'dn' : ''}"> ${ch > 0 ? '+' : ''}${ch.toFixed(1)}%</small></td><td>$${fmt(val)}</td><td class="${pl > 0 ? 'up' : pl < 0 ? 'dn' : ''}">${pl >= 0 ? '+' : '-'}$${fmt(Math.abs(pl))}</td></tr>`; }).join('');
  const pos = [...p.opts.map(k => `${CARD[k].name}（收盤看大盤${k === 'call' ? '漲' : '跌'}）`),
    p.bet && `漲跌預測：押${p.bet.dir === 'up' ? '漲' : '跌'} $${fmt(p.bet.amt)}`,
    ...p.shorts.map(o => `放空 ${COMP[o.id][0]} ${o.q} 股 @ $${o.p0.toFixed(1)}（現 $${COMP[o.id][2].toFixed(1)}）`),
    ...p.bonds.map(b => `公債 $500，第 ${b.due} 日到期領 $600`),
    p.crypto && `加密幣 $${p.crypto}（收盤開獎）`, p.guard && '護盤卡生效中', p.margin && '融資加碼待用', p.double && '雙倍骰子待用', p.fixed && `遙控骰子：下次擲 ${p.fixed} 點`,
    p.nofee && '今日免手續費', p.taxfree && '退稅單待用', p.quizx2 && '學霸光環待用', ...prodLines(p)].filter(Boolean);
  const cards = p.cards.length ? `<div class="pxcards">${p.cards.map(k => `<div class="pxc" title="${CARD[k].desc}"><div class="cxc${CARD[k].atk ? ' atk' : ''}${CARD[k].passive ? ' pas' : ''}${rcls(k)}" style="${cardBg(k)}">${cardSvg(k)}<span>${CARD[k].name}</span></div><small>${CARD[k].atk ? '特殊卡' : CARD[k].passive ? '被動卡' : '金融卡'}</small></div>`).join('')}</div>` : '<p class="cxnote">手上沒有卡片。</p>';
  return tabs + `<div class="pxhd" style="--pc:${p.col}"><img src="${p.img}" alt=""><div><b>${p.name}</b><span class="rk">第 ${rank} 名</span><br>${st.length ? st.map(x => `<span class="pxst">${x}</span>`).join('') : '<span class="pxst ok">狀態正常</span>'}</div></div>`
    + `<div class="pxgrid">${box('總淨值', '$' + fmt(nw), 'big')}${box('現金', '$' + fmt(p.cash))}${box('股票市值', '$' + fmt(sv))}${box('定存', '$' + fmt(p.dep || 0))}${box('建築價值', '$' + fmt(buildVal(i)))}${box('融資借款', p.loan ? `-$${fmt(p.loan)}<small style="display:inline;font-size:11px">（維持率 ${Math.round(mRatio(i) * 100)}%）</small>` : '$0', p.loan ? 'neg' : '')}${box('持股公司', ids.length + ' 家')}${box('董事長', COMP.filter((_, id) => chairOf[id] === i).length + ' 席')}</div>`
    + `<h4>📊 持股明細</h4>` + (rows ? `<table class="mkt pxt"><tr><th>公司</th><th>股數</th><th>現價</th><th>市值</th><th>損益</th></tr>${rows}</table>` : '<p class="cxnote">目前沒有持股。</p>')
    + `<h4>🃏 手牌（${p.cards.length}/${HAND_MAX}）</h4>` + cards
    + `<h4>⏳ 進行中的部位與效果</h4>` + (pos.length ? `<div class="pxpos">${pos.map(x => `<span>${x}</span>`).join('')}</div>` : '<p class="cxnote">沒有進行中的部位。</p>');
}
function openPlayer(i = 0) {
  const pr = ask('玩家資產', playerBody(i), [{ label: '關閉', value: 0 }], { hd: 'c' });
  const bind = () => { const bd = $('modal').querySelector('.mbd'); if (!bd) return; bd.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { bd.innerHTML = playerBody(+b.dataset.p); bind(); sfx('click'); }); };
  bind(); $('modal').querySelector('.mbox').classList.add('wide'); return pr;
}
$('me').onclick = () => openPlayer(0); $('me').style.cursor = 'pointer';
