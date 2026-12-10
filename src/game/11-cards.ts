// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 金融卡 ===== */
const CARD = structuredClone(CARDS);
const CARD_KEYS = Object.keys(CARD), FIN_KEYS = CARD_KEYS.filter(k => !CARD[k].atk), ATK_KEYS = CARD_KEYS.filter(k => CARD[k].atk), HAND_MAX = 6;
// 每張卡獨立配色：圖示裡原本的卡色改成 currentColor，跟著新顏色走

// 卡牌顏色已直接寫在 data/cards.json
const cardSvg = k => `<svg viewBox="0 0 40 40" style="color:${CARD[k].col}">${CARD[k].svg}</svg>`;
// 三種類別三種外觀：金融卡＝彩色底、特殊卡＝黑底紅框、被動卡＝斜條紋底
const cardBg = k => { const c = CARD[k].col;
  if (CARD[k].atk) return `background:radial-gradient(circle at 50% 38%,${c} 0 23%,transparent 24%),linear-gradient(160deg,#2b303b,#0e1116);--ic:${c}`;
  if (CARD[k].passive) return `background:repeating-linear-gradient(135deg,#ffffff26 0 6px,transparent 6px 12px),linear-gradient(160deg,${c},${c}cc)`;
  return `background:linear-gradient(160deg,${c},${c}cc)`; };
PL[0].cards = ['dice', 'insider', 'call', 'banana']; PL[1].cards = ['guard', 'audit']; PL[2].cards = ['call', 'margin', 'steal']; PL[3].cards = ['put', 'shield'];
// 公平開局：每人起始淨值相同（$9,000）＝ 一家當董事長的公司 20 股＋另一家 8 股＋現金，手牌 2 張金融卡＋1 張特殊卡
const START_WORTH = 9000;
function dealStart() {
  PL.forEach(p => { p.hold = {}; p.cost = {}; });
  const ids = COMP.map((_, id) => id).sort(() => Math.random() - 0.5), mid = ids.filter(id => COMP[id][2] >= 40 && COMP[id][2] <= 90).slice(0, 4), rest = ids.filter(id => !mid.includes(id)).slice(0, 4);
  PL.forEach((p, i) => { [[mid[i], 20], [rest[i], 8]].forEach(([id, q]) => { p.hold[id] = q; p.cost[id] = q * COMP[id][2]; });
    p.cash = Math.round(START_WORTH - stockVal(i));
    const fin = FIN_KEYS.filter(k => !CARD[k].passive); p.cards = [0, 1].map(() => fin[Math.floor(Math.random() * fin.length)]).concat(ATK_KEYS[Math.floor(Math.random() * ATK_KEYS.length)]); });
  COMP.forEach((_, id) => updateChair(id, true));
}
function drawCard(i, kind = 'fin') { const pool = kind === 'atk' ? ATK_KEYS : FIN_KEYS, k = pool[Math.floor(Math.random() * pool.length)]; if (PL[i].cards.length < HAND_MAX) PL[i].cards.push(k); return k; }
const canAct = () => cur === 0 && waiting && !busy && !auto && !PL[0].frozen;
const others = i => PL.map((_, k) => k).filter(k => k !== i && !PL[k].out);
const mostHeld = t => { let best = null, bv = 0; Object.entries(PL[t].hold).forEach(([id, q]) => { const v = q * COMP[id][2]; if (v > bv) { bv = v; best = +id; } }); return best; };
// 卡片現在能不能用（t：目標，沒給就只檢查自己這邊）
function cardOk(i, k, t) {
  const p = PL[i], c = CARD[k];
  if (c.passive) return '被動卡放在手上就會自動生效，不需要主動使用。';
  if ((k === 'call' || k === 'put' || k === 'crypto') && p.cash < 300) return '現金不足 $300。';
  if (k === 'bond' && p.cash < 500) return '現金不足 $500。';
  if (k === 'buyback' && !Object.keys(p.hold).length) return '你還沒有持股。';
  if (t == null) return '';
  const q = PL[t];
  if (k === 'steal' && !q.cards.length) return q.name + ' 手上沒有卡片。';
  if (k === 'rumor' && mostHeld(t) == null) return q.name + ' 沒有持股。';
  if (k === 'takeover') { const ids = Object.keys(q.hold).filter(id => q.hold[id] >= 3); if (!ids.length) return q.name + ' 沒有任何一家持股達 3 股。'; if (!ids.some(id => p.cash >= COMP[id][2] * 3)) return '你的現金付不起收購股款。'; }
  if ((k === 'police') && q.jail) return q.name + ' 已經在監獄裡了。';
  if ((k === 'robin' || k === 'treat' || k === 'deptax') && abOf(t) === 'rich') return q.name + ' 有家族信託保護，這張卡對她無效。';
  if (k === 'robin' && q.cash <= p.cash) return q.name + ' 的現金沒有比你多。';
  if (k === 'deptax' && !(q.dep > 0)) return q.name + ' 沒有定存。';
  if ((k === 'discard' || k === 'copy') && !q.cards.length) return q.name + ' 手上沒有卡片。';
  if (k === 'copy' && p.cards.length >= HAND_MAX) return '你的手牌已滿。';
  if ((k === 'dumpstock' || k === 'crashind') && mostHeld(t) == null) return q.name + ' 沒有持股。';
  if (k === 'demolish' && !COMP.some((_, id) => chairOf[id] === t && BTYPE[id] > 0)) return q.name + ' 沒有可以拆的建築（要當董事長且不是店面）。';
  if (k === 'voidpos' && !(q.opts.length || q.shorts.length || q.crypto || q.bet)) return q.name + ' 沒有進行中的部位。';
  if (k === 'magnet' && where[t] === where[i]) return '你們已經在同一格了。';
  if ((k === 'virus') && q.hosp) return q.name + ' 已經在住院了。';
  return '';
}
function renderHand() {
  const h = PL[0].cards;
  $('hand').innerHTML = h.length ? h.map((k, n) => `<div class="cd${CARD[k].atk ? ' atk' : ''}${CARD[k].passive ? ' pas' : ''}" style="--r:${(n - (h.length - 1) / 2) * 6}deg;${cardBg(k)}" data-n="${n}">${cardSvg(k)}<span class="ct">${CARD[k].name}</span></div>`).join('')
    : '<div class="cd empty" style="--r:0deg">沒有卡片</div>';
  $('hand').querySelectorAll('.cd[data-n]').forEach(el => el.onclick = () => cardMenu(+el.dataset.n));
}
const cardTag = k => CARD[k].atk ? '<p class="ctag atk">⚔ 特殊卡：用在對手身上</p>' : CARD[k].passive ? '<p class="ctag pas">🛡 被動卡：放在手上自動生效</p>' : '<p class="ctag">💰 金融卡：用在自己身上</p>';
async function cardMenu(n) {
  const k = PL[0].cards[n], c = CARD[k], why = PL[0].nocard ? '你被下了禁卡令，這回合不能用卡。' : cardOk(0, k), ok = canAct() && !why;
  const v = await ask(c.atk ? '特殊卡' : '金融卡', `<div class="bigcard${c.atk ? ' atk' : ''}" style="${cardBg(k)}">${cardSvg(k)}${c.name}</div>${cardTag(k)}<p>${c.desc}</p>${!canAct() ? '<p style="color:#e5484d">只能在你的回合、擲骰前使用。</p>' : why ? `<p style="color:#e5484d">${why}</p>` : ''}`,
    ok ? [{ label: c.atk ? '選擇目標' : '使用', value: 1, cls: 'pri' }, { label: '先留著', value: 0 }] : [{ label: '關閉', value: 0 }], { hd: 'c' });
  if (v) await useCard(0, n);
}
// 選一家公司（人類用：先選產業再選公司）
async function pickCompany(title, ids) {
  if (!ids.length) return null;
  if (ids.length > 8) { const inds = Object.keys(IND).filter(k => ids.some(id => COMP[id][1] === k)); const ind = await ask(title, '<p>先選產業：</p>', inds.map(k => ({ label: IND[k][1], value: k })).concat([{ label: '取消', value: null }])); if (!ind) return null; ids = ids.filter(id => COMP[id][1] === ind); }
  return ask(title, '<p>選擇公司：</p>', ids.map(id => ({ label: `${COMP[id][0]} $${COMP[id][2].toFixed(1)}`, value: id })).concat([{ label: '取消', value: null }]));
}
function bumpPrice(id, r) { const c = COMP[id]; c[2] = Math.max(1, +(c[2] * (1 + r)).toFixed(1)); compTex[id].userData.redraw(); drawBoard(); }
// 角色瞬間移動到某格（跳一下）
async function warp(i, t) { const ch = chars[i], a = ch.position.clone(), b = spot(i, t); where[i] = t;
  await tween(700, k => { ch.position.lerpVectors(a, b, k); ch.position.y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * 4; ch.rotation.y = k * Math.PI * 4; }); ch.rotation.y = 0.3; sfx('hop'); }
// 送進監獄 / 醫院（律師團可擋）
async function sendTo(i, place, why) {
  const p = PL[i], head = () => chars[i].position.clone().add(new THREE.Vector3(0, 2.0, 0)), L = p.cards.indexOf('lawyer');
  if (L >= 0) { p.cards.splice(L, 1); pop('律師團救援!', '#7c3aed', head()); toast(`${p.name} 的律師團出面<small>免去${place === 'jail' ? '牢獄之災' : '住院'}（律師團卡已用掉）</small>`, 2000); hud(); await wait(900); return false; }
  pop(place === 'jail' ? '入獄!' : '住院!', '#e5484d', head()); toast(`${p.name} ${why}<small>${place === 'jail' ? '移送監獄，下一回合不能擲骰（可付 $500 保釋）' : '送醫院住院，休息 1 回合'}</small>`, 2200);
  await warp(i, place === 'jail' ? JAIL : HOSP);
  if (place === 'jail') p.jail = 1; else p.hosp = 1;
  hud(); return true;
}
function payMed(i, v) { const p = PL[i]; if (p.taxfree) { p.taxfree = false; return 0; } p.cash -= v; return v; }
async function useCard(i, n, tgt) {
  const p = PL[i], k = p.cards[n], c = CARD[k], human = i === 0 && !auto, head = () => chars[i].position.clone().add(new THREE.Vector3(0, 2.0, 0));
  if (c.atk) {
    if (tgt == null) { if (!human) return; const opts = others(0).map(t => { const why = cardOk(0, k, t); return { label: `${PL[t].name}（$${fmt(PL[t].cash)}）`, value: why ? -1 - t : t }; });
      tgt = await ask('「' + c.name + '」要用在誰身上？', `<p>${c.desc}</p>`, opts.concat([{ label: '取消', value: null }]));
      if (tgt == null) return; if (tgt < 0) { const t2 = -1 - tgt; await ask('無法使用', `<p>${cardOk(0, k, t2)}</p>`, [{ label: '知道了', value: 0 }]); return; } }
    if (cardOk(i, k, tgt)) return;
    p.cards.splice(n, 1); sfx('card'); window.__atkN = (window.__atkN || 0) + 1;
    say(i, c.name + '！'); toast(`${p.name} 對 ${PL[tgt].name} 使用特殊卡<small>「${c.name}」</small>`, 1600); await wait(700);
    const q = PL[tgt], th = () => chars[tgt].position.clone().add(new THREE.Vector3(0, 2.0, 0)), S2 = q.cards.indexOf('shield');
    if (S2 >= 0) { q.cards.splice(S2, 1); pop('防火牆擋下!', '#0f766e', th()); toast(`${q.name} 的防火牆擋下了「${c.name}」<small>防火牆卡已用掉</small>`, 1900); hud(); await wait(900); return; }
    await attack(i, tgt, k, th); hud(); return;
  }
  p.cards.splice(n, 1);
  if (k === 'dice') { p.fixed = human ? await ask('遙控骰子', '<p>要擲出幾點？</p>', [1, 2, 3, 4, 5, 6].map(v => ({ label: v + ' 點', value: v }))) : 4 + Math.floor(Math.random() * 3); }
  else if (k === 'insider') { if (human) await ask('內線消息', `<p>下次收盤的新聞會是：</p><p class="qq">「${nextNews.t}」</p><p>${effectText(nextNews.e)}</p><p style="font-size:12.5px;color:#8a6b4a">現實中利用內線消息交易是違法的，遊戲裡才能這樣玩。</p>`, [{ label: '知道了', value: 1, cls: 'pri' }], { hd: 'c' }); }
  else if (k === 'call' || k === 'put') { p.cash -= 300; p.opts.push(k); }
  else if (k === 'guard') p.guard = true;
  else if (k === 'margin') p.margin = true;
  else if (k === 'double') p.double = true;
  else if (k === 'dividend') { const v = Math.round(stockVal(i) * 0.03); p.cash += v; pop('+$' + v, '#16a34a', head()); if (human) toast(`除息日<small>領到現金股利 $${fmt(v)}</small>`); }
  else if (k === 'buyback') { const ids = Object.keys(p.hold).map(Number); const id = human ? await pickCompany('庫藏股：要拉抬哪一家？', ids) : ids.sort((a, b) => p.hold[b] * COMP[b][2] - p.hold[a] * COMP[a][2])[0];
    if (id == null) { p.cards.splice(n, 0, k); return; } bumpPrice(id, 0.08); pop(COMP[id][0] + ' ▲8%', '#e5484d', head()); toast(`${COMP[id][0]} 宣布庫藏股<small>股價上漲 8%，現在 $${COMP[id][2].toFixed(1)}</small>`); }
  else if (k === 'etf') { const got = []; Object.keys(IND).forEach(ind => { const ids = COMP.map((_, id) => id).filter(id => COMP[id][1] === ind && floatOf(id) >= 2); if (ids.length) { const id = ids[Math.floor(Math.random() * ids.length)]; give(i, id, 2, COMP[id][2]); got.push(COMP[id][0]); } });
    pop('+' + got.length * 2 + ' 股', '#6366f1', head()); if (human) toast(`ETF 一籃子<small>獲得 ${got.join('、')} 各 2 股</small>`, 2200); }
  else if (k === 'bond') { p.cash -= 500; p.bonds.push({ due: day + 3 }); pop('-$500', '#64748b', head()); }
  else if (k === 'crypto') { p.cash -= 300; p.crypto += 300; }
  else if (k === 'nofee') p.nofee = true;
  else if (k === 'salary') { p.cash += 500; pop('+$500 加薪', '#22c55e', head()); }
  else if (k === 'taxfree') p.taxfree = true;
  else if (k === 'ipo') { const ids = COMP.map((_, id) => id).filter(id => floatOf(id) >= 10), id = ids[Math.floor(Math.random() * ids.length)];
    if (id != null) { const u = COMP[id][2] * 0.7, q = Math.min(10, Math.floor(p.cash / u)); if (q > 0) { p.cash -= u * q; give(i, id, q, u); pop('+' + q + ' 股', '#d946ef', head()); toast(`${p.name} 抽中新股<small>${COMP[id][0]} 以 7 折認購 ${q} 股</small>`, 2000); } else toast('現金不足，放棄認購'); } }
  else if (k === 'quizx2') p.quizx2 = true;
  else if (k === 'short') { const all = COMP.map((_, id) => id); const id = human ? await pickCompany('放空單：要放空哪一家？', all) : all.sort((a, b) => (COMP[b][2] / COMP[b][3]) - (COMP[a][2] / COMP[a][3]))[0];
    if (id == null) { p.cards.splice(n, 0, k); return; } p.shorts.push({ id, p0: COMP[id][2], q: 30 }); toast(`${p.name} 放空 ${COMP[id][0]} 30 股<small>放空價 $${COMP[id][2].toFixed(1)}，下次收盤結算</small>`, 2000); }
  say(i, '使用 ' + c.name + '！'); hud();
}
async function attack(i, t, k, th) {
  const p = PL[i], q = PL[t];
  if (k === 'audit') { const v = Math.max(200, Math.round(q.cash * 0.1)); q.cash -= v; pop('-$' + v, '#e5484d', th()); toast(`國稅局查 ${q.name} 的稅<small>補繳 $${fmt(v)}</small>`); }
  else if (k === 'freeze') { q.frozen = Math.max(q.frozen, 1); pop('凍結!', '#e5484d', th()); toast(`${q.name} 被銀管會調查<small>下一回合不能交易、不能用卡</small>`); }
  else if (k === 'police') await sendTo(t, 'jail', '被檢舉炒作股價');
  else if (k === 'virus') { const ok = await sendTo(t, 'hosp', '得了流感'); if (ok) { const v = payMed(t, 300); if (v) pop('-$' + v, '#e5484d', th()); } }
  else if (k === 'steal') { const j = Math.floor(Math.random() * q.cards.length), kk = q.cards.splice(j, 1)[0]; if (p.cards.length < HAND_MAX) p.cards.push(kk); pop('被偷!', '#e5484d', th()); toast(`${p.name} 偷走了 ${q.name} 的卡<small>「${CARD[kk].name}」</small>`); }
  else if (k === 'rumor') { const id = mostHeld(t); bumpPrice(id, -0.1); pop(COMP[id][0] + ' ▼10%', '#16a34a', th()); toast(`市場謠言：${COMP[id][0]} 出包？<small>股價下跌 10%，現在 $${COMP[id][2].toFixed(1)}</small>`); }
  else if (k === 'swap') { const a = where[i], b = where[t]; await Promise.all([warp(i, b), warp(t, a)]); toast(`${p.name} 和 ${q.name} 交換位置`); }
  else if (k === 'collect') { const v = Math.min(300, Math.max(0, q.cash)); q.cash -= v; p.cash += v; pop('-$' + v, '#e5484d', th()); toast(`${q.name} 被催收<small>付給 ${p.name} $${v}</small>`); }
  else if (k === 'banana') { q.slow = 1; pop('滑倒!', '#e5484d', th()); toast(`${q.name} 踩到香蕉皮<small>下一次擲骰點數減半</small>`); }
  else if (k === 'takeover') { const ids = Object.keys(q.hold).filter(id => q.hold[id] >= 3 && p.cash >= COMP[id][2] * 3).map(Number);
    let id; if (i === 0 && !auto) { id = await pickCompany(`惡意收購：要買下 ${q.name} 哪一家的 3 股？`, ids); if (id == null) id = ids[0]; } else id = ids.sort((a, b) => COMP[b][2] - COMP[a][2])[0];
    const pr = COMP[id][2], have = q.hold[id]; q.cost[id] = (q.cost[id] || 0) * (have - 3) / have; q.hold[id] = have - 3; if (!q.hold[id]) { delete q.hold[id]; delete q.cost[id]; }
    q.cash += pr * 3; p.cash -= pr * 3; give(i, id, 3, pr); pop('-3 股', '#e5484d', th()); toast(`${p.name} 惡意收購 ${q.name}<small>以 $${pr.toFixed(1)} 強制買下 ${COMP[id][0]} 3 股${chairOf[id] === i ? '，成為董事長！' : ''}</small>`, 2200); }
  else if (k === 'scam') { const v = Math.min(400, Math.max(0, q.cash)); q.cash -= v; pop('-$' + v, '#e5484d', th()); toast(`${q.name} 點了詐騙簡訊<small>損失 $${v}。真實生活中要小心可疑連結！</small>`, 2000); }
  else if (k === 'nosalary') { q.nosalary = true; pop('停薪!', '#e5484d', th()); toast(`${q.name} 的公司周轉不靈<small>下一次經過起點領不到薪水</small>`); }
  else if (k === 'margincall') { if (q.loan > 0) { const v = Math.round(q.loan * 1.02); q.cash -= v; q.loan = 0; q.margin = false; pop('-$' + v, '#e5484d', th()); toast(`${q.name} 被追繳<small>融資借款連利息 $${fmt(v)} 立刻還清</small>`); } else { q.cash -= 350; pop('-$350', '#e5484d', th()); toast(`${q.name} 收到追繳令<small>沒有借款，罰 $350</small>`); } }
  else if (k === 'robin') { const v = Math.round((q.cash - p.cash) * 0.2); q.cash -= v; p.cash += v; pop('-$' + v, '#e5484d', th()); toast(`劫富濟貧<small>${q.name} 的 $${fmt(v)} 轉給 ${p.name}</small>`); }
  else if (k === 'treat') { let tot = 0; PL.forEach((o, j) => { if (j === t) return; const v = Math.min(150, Math.max(0, q.cash)); q.cash -= v; o.cash += v; tot += v; }); pop('-$' + tot, '#e5484d', th()); toast(`${q.name} 請全場吃飯<small>每人 $150，共花 $${tot}</small>`); }
  else if (k === 'deptax') { const v = Math.round(q.dep * 0.15); q.dep -= v; pop('定存 -$' + v, '#e5484d', th()); toast(`${q.name} 被課存款稅<small>定存少了 $${fmt(v)}</small>`); }
  else if (k === 'traffic') { q.one = true; pop('塞車!', '#e5484d', th()); toast(`${q.name} 遇上大塞車<small>下一次只能走 1 步</small>`); }
  else if (k === 'nocard') { q.nocard = 1; pop('禁卡!', '#e5484d', th()); toast(`${q.name} 被下禁卡令<small>下一回合不能用卡</small>`); }
  else if (k === 'nobuy') { q.nobuy = true; pop('禁止認購', '#e5484d', th()); toast(`${q.name} 被禁止認購<small>下一次踩到公司格不能買股票</small>`); }
  else if (k === 'sendstart') { toast(`${q.name} 被遣返起點<small>不會領到薪水</small>`); await warp(t, 0); }
  else if (k === 'magnet') { toast(`${p.name} 用磁鐵把 ${q.name} 吸過來`); await warp(t, where[i]); }
  else if (k === 'discard') { const gone = []; for (let n = 0; n < 2 && q.cards.length; n++) gone.push(q.cards.splice(Math.floor(Math.random() * q.cards.length), 1)[0]); pop('撕卡!', '#e5484d', th()); toast(`${q.name} 的卡被撕了<small>${gone.map(k2 => '「' + CARD[k2].name + '」').join('、')}</small>`); }
  else if (k === 'copy') { const kk = q.cards[Math.floor(Math.random() * q.cards.length)]; p.cards.push(kk); toast(`${p.name} 複製了 ${q.name} 的卡<small>「${CARD[kk].name}」</small>`); }
  else if (k === 'dumpstock') { const id = mostHeld(t), n2 = Math.min(8, q.hold[id]), loss = Math.round(COMP[id][2] * n2 * 0.2); sellShares(t, id, n2); q.cash -= loss; pop('-' + n2 + ' 股', '#e5484d', th()); toast(`${q.name} 恐慌拋售<small>${COMP[id][0]} ${n2} 股被 8 折賣出</small>`); }
  else if (k === 'demolish') { const ids = COMP.map((_, id) => id).filter(id => chairOf[id] === t && BTYPE[id] > 0).sort((a, b) => BTYPE[b] - BTYPE[a]), id = ids[0], from = BT[BTYPE[id]].name; BTYPE[id]--; placeBuilding(id, true); compTex[id].userData.redraw();
    pop('拆除!', '#e5484d', th()); toast(`${COMP[id][0]} 收到拆除令<small>${from} 降為 ${BT[BTYPE[id]].name}</small>`, 2000); }
  else if (k === 'voidpos') { const n2 = q.opts.length + q.shorts.length + (q.crypto ? 1 : 0) + (q.bet ? 1 : 0); q.opts = []; q.shorts = []; q.crypto = 0; q.bet = null; pop('部位作廢!', '#e5484d', th()); toast(`${q.name} 交割違約<small>${n2} 個進行中的部位全部作廢</small>`); }
  else if (k === 'crashind') { const ind = COMP[mostHeld(t)][1]; COMP.forEach((c, id) => { if (c[1] === ind) bumpPrice(id, -0.05); }); pop(IND[ind][1] + ' ▼5%', '#16a34a', th()); toast(`產業利空：${IND[ind][1]}<small>整個產業的股價下跌 5%</small>`); }
  else if (k === 'tollx2') { q.tollx2 = true; pop('過路費×2', '#e5484d', th()); toast(`${q.name} 被詛咒<small>下一次付服務費要付雙倍</small>`); }
  else if (k === 'jinx') { if (Math.random() < 0.5 && q.cards.length) { const kk = q.cards.splice(Math.floor(Math.random() * q.cards.length), 1)[0]; pop('弄丟 ' + CARD[kk].name, '#e5484d', th()); toast(`${q.name} 中了霉運符<small>弄丟「${CARD[kk].name}」</small>`); }
    else { const v = Math.min(Math.max(0, q.cash), 100 * (2 + Math.floor(Math.random() * 5))); q.cash -= v; pop('-$' + v, '#e5484d', th()); toast(`${q.name} 中了霉運符<small>損失 $${v}</small>`); } }
  else if (k === 'tired') { q.quizfail = true; pop('熬夜…', '#e5484d', th()); toast(`${q.name} 熬夜頭昏<small>下一次知識挑戰直接答錯</small>`); }
  if (q.cash < 0) q.cash = 0;
  await wait(700);
}
