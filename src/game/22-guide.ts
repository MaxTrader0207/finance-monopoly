// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ===== 新手指引：主題式教學＋互動介面導覽 ===== */
const step = (n, t, d) => `<div class="gstep"><span>${n}</span><div><b>${t}</b><br>${d}</div></div>`;
const tip = t => `<div class="gtip">💡 ${t}</div>`;
const chip = (t, c) => `<span class="gchip" style="background:${c}">${t}</span>`;
const tile = t => `<span class="gtile" style="background:${TCOL[t]}${t === 'hospital' ? ';color:#e5484d' : ''}">${TNAME[t]}</span>`;
const tourBtn = tag => `<button class="gtour" data-tour="${tag}">👉 帶我看畫面上的位置</button>`;
const GUIDE = [
  { k: 'start', icon: '🚀', name: '快速上手', html: () => `<p class="gl1">第一次玩？照這 5 步就能開始。</p>
    ${step(1, '選一種玩法', '「新遊戲」：自由對戰，自己選獲勝方式、局長、電腦難度和角色。「🏆 關卡挑戰」：10 個循序漸進的關卡，每關有固定角色和目標，最適合第一次玩。')}
    ${step(2, '擲骰前先做準備', '輪到你時，可以先用手牌、到「行情」買賣股票、點中間島上的設施。這些都只能在擲骰前做。')}
    ${step(3, '按右下角的骰子', '按「擲骰子！」，角色會自動往前走。走到岔路會問你要走外環還是木橋。')}
    ${step(4, '處理落地事件', '停在公司格可以九折認購股票；其他格子會觸發抽卡、答題、新聞、命運等事件。')}
    ${step(5, '4 人都走完 = 1 個交易日', '每天收盤會發一則新聞，所有股價一起變動，期權、加密幣、放空、定存利息也在這時結算。')}
    ${tip('不知道該做什麼時，直接按骰子也完全沒問題！想看別人怎麼玩，可以打開左下角「自動」。')}${tourBtn('basic')}` },
  { k: 'ui', icon: '🖥', name: '畫面介紹', html: () => `<p class="gl1">畫面上每一塊在做什麼：</p>
    <div class="gui">${[['📅 左上：交易日', '今天第幾天、總共幾天、大盤指數。'], ['🎯 目標列', '這局的破關條件和你的進度，點它看所有人排名。'], ['🧑 NPC 面板', '目前在場的 NPC 和剩餘時間。'], ['☰ 右上選單', '行情、目標、資產、地圖、卡片、指引、設定、存檔、離開。'],
      ['👥 右側玩家卡片', '4 位玩家的現金、股票、手牌數、狀態圖示。點一下看詳細資產。'], ['🃏 下方手牌', '你的卡片，點一下看說明並使用。'], ['🎲 右下骰子', '按下去開始走。不是你的回合時會變灰。'], ['📊 最下方資訊列', '自動模式、目前音樂、你的現金／定存／股票。']]
      .map(([a, b]) => `<div><b>${a}</b><br>${b}</div>`).join('')}</div>
    ${tip('滑鼠拖曳可以轉動視角、滾輪縮放；手機用兩指縮放。按「地圖」可以切換全圖視角。')}${tourBtn('ui')}` },
  { k: 'chars', icon: '🧑‍🚀', name: '角色能力', html: () => `<p class="gl1">開新局時選一位角色，每位都有專屬能力：</p><div class="gnpc">${ROSTER.map(r => `<div style="--c:${r.col}"><b><img src="${r.img}" alt="" style="width:30px;height:30px;vertical-align:middle;border-radius:50%;background:#fff;margin-right:4px">${r.name}</b>${chip(r.tag, r.col)}<br><small>⭐ ${r.abName}：${r.abDesc}</small></div>`).join('')}</div>${tip('對手的角色也有能力！遇到包租公當董事長的公司要特別小心，嗶嗶則完全不怕警察局。')}` },
  { k: 'stock', icon: '📈', name: '股票與董事長', html: () => `<p class="gl1">股票是這個遊戲的核心，賺錢主要靠它。</p>
    ${step('A', '踩到公司格：九折認購', '可以用現價 9 折買進，一次最多 15 股（有「融資加碼」卡可到 25 股），一次就可能當上董事長。每家公司總共只有 100 股。')}
    ${step('B', '到「行情」自由買賣', '每回合擲骰前最多下 3 次單，每次 5 股。買進收手續費，賣出另收證交稅。')}
    ${step('📈', '看走勢圖再下單', '行情頁每家公司都有迷你走勢線（紅漲綠跌）。點公司名稱可以看每日收盤走勢、你的平均成本線，以及同產業的表現；上方「📈 大盤走勢」可以看指數變化。')}
    ${step('C', '當上董事長', '持股 15 股以上、而且是持股最多的人，就是董事長。董事長可以在自己的公司格蓋建築。')}
    ${step('D', '收服務費', `別人踩到你的公司要付服務費＝股價 × 建築倍率：${BT.map(b => `${b.name} ×${b.rate}`).join('、')}。一半給董事長，一半按持股分給所有股東。`)}
    ${step('E', '產業壟斷加成', '同一個人當上同產業 2 家公司的董事長，服務費 ×1.5；3 家以上 ×2。')}
    ${step('F', '融資與斷頭', '行情頁可勾選「融資買進」：只付 4 成、借 6 成。借款每天收盤付 1.5% 利息；維持率（股票市值 ÷ 借款）低於 130% 會被斷頭，股票全部以 85 折強制賣出。')}
    ${tip('自己持有某公司 5 股以上，踩到那家公司就不用付服務費。分散持股可以省很多錢！')}
    ${tip('台股習慣：<b style="color:#e5484d">紅色是漲</b>、<b style="color:#16a34a">綠色是跌</b>。')}` },
  { k: 'card', icon: '🃏', name: '卡片怎麼用', html: () => `<p class="gl1">卡片分三類，外觀一看就分得出來：</p>
    <div class="gcards">${['dice', 'audit', 'lawyer'].map(k => `<div>${codexCard(k)}</div>`).join('')}</div>
    ${step(1, '什麼時候用', '只能在你的回合、擲骰之前使用。點下方手牌 → 看說明 → 按「使用」。')}
    ${step(2, '特殊卡要選目標', '黑底紅框的特殊卡用在對手身上，按「選擇目標」後挑一位對手。')}
    ${step(3, '被動卡不用按', '律師團、防火牆放在手上就會自動保護你，用掉才會消失。')}
    ${step(4, '手牌最多 6 張', '滿了就拿不到新卡，記得適時用掉。')}
    ${tip('電腦玩家很積極：擲骰前會主動出牌，走過你身邊時會「狹路相逢」當場出特殊卡，你走過他們身邊也可能被「反擊」。留一張防火牆很重要！')}
    ${tip('完整卡片說明在選單「卡片」的圖鑑，依功能分類。')}${tourBtn('card')}` },
  { k: 'map', icon: '🗺', name: '地圖與格子', html: () => `<p class="gl1">${RING.length + SHORT.length} 格地圖：外環 ${RING.length} 格＋中間木橋 ${SHORT.length} 格。</p>
    <div class="gtiles">${[['start', '經過領薪水 $500'], ['quiz', '金融知識題，答對有獎金＋金融卡'], ['fq', '財經快問：答對有機會賺、答錯有機會賠'], ['mg', '交易小遊戲：低買高賣、猜漲跌、分辨需要與想要、複利比一比、識破詐騙'], ['card', '抽一張金融卡'], ['spcard', '抽一張特殊卡'], ['news', '立刻發生突發新聞'], ['fate', '隨機好事或壞事'],
      ['tax', '繳現金的 8%'], ['fsc', '下回合不能交易、用卡'], ['police', '被送進監獄'], ['jail', '關 1 回合，可付 $500 保釋'], ['hospital', '付 $200 健檢，清除負面狀態'], ['park', '休息，沒事發生']].map(([t, d]) => `<div>${tile(t)}<small>${d}</small></div>`).join('')}</div>
    ${step('岔', '岔路選擇', `外環公司多、可以買股，走到下排接回點可領「環城巡禮獎金」$${TOUR_BASE}，沿途每家有持股的公司再加 $${TOUR_PER}；中間木橋答題和抽卡比較多，而且是捷徑。`)}
    ${tip('被監獄、醫院困住時，有「律師團」卡就能擋下來。')}` },
  { k: 'npc', icon: '🧑‍🤝‍🧑', name: 'NPC', html: () => `<p class="gl1">場上同時會有 2 位 NPC 沿外環走，每位停留 2 分鐘就換人。</p>
    <div class="gnpc">${Object.values(NPC_DEF).map(d => `<div style="--c:${d.col}"><b>${d.emoji} ${d.name}</b>${d.good ? chip('好運', '#22b573') : chip('衰運', '#e5484d')}<br><small>${d.desc}</small></div>`).join('')}</div>
    ${step('!', '怎麼碰到', '擲骰後走到或「經過」NPC 所在的格子就會觸發。左上角的 NPC 面板會顯示誰在場上。')}
    ${tip('擲骰前看一下 NPC 在哪：前面 1～6 格有福氣哥、財氣哥、多頭哥就是好機會；用「遙控骰子」還能刻意踩過去！')}${tourBtn('npc')}` },
  { k: 'prod', icon: '🏦', name: '期貨・公債・加密幣', html: () => `<p class="gl1">除了股票，還有三種商品可以交易。在「行情」頁上方按「🏦 期貨／公債／加密幣」打開。</p>
    <div class="gui"><div><b>📊 指數期貨</b><br>押大盤漲跌。只要付 30% 保證金，一口契約價值 = 大盤點數 × $0.05。<br><small>做多：大盤漲就賺；做空：大盤跌就賺。最多 10 口。</small></div>
      <div><b>🏛 公債</b><br>一單位面額 $1,000，每天收盤配息 0.3%。<br><small>價格通常和股市反向，股災時反而上漲，是分散風險的好工具。</small></div>
      <div><b>🫧 泡泡幣</b><br>虛構的加密幣，一天漲跌近一成很常見。<br><small>偶爾會暴漲 40% 或崩跌 35%，買賣收 0.5% 手續費。</small></div>
      <div><b>💳 融資買股</b><br>在行情頁勾選「融資買進」：只付 4 成、借 6 成。<br><small>借款每天付 1.5% 利息，維持率低於 130% 會被斷頭。</small></div></div>
    ${step(1, '期貨每天結算', '每天收盤依大盤漲跌計算盈虧，直接加減在保證金帳戶。保證金跌破維持保證金（原始的 75%）時，會從現金自動補繳；現金不夠就被強制平倉。')}
    ${step(2, '這些商品都算進淨值', '期貨保證金、公債市值、泡泡幣市值都會算進總淨值，可以在「資產」面板查看。')}
    ${tip('槓桿是雙面刃：期貨和融資能放大獲利，也會放大虧損。新手建議先買一點公債，熟悉之後再小量嘗試期貨。')}` },
  { k: 'camp', icon: '🏆', name: '關卡挑戰', html: () => `<p class="gl1">開始畫面按「🏆 關卡挑戰」，從第 1 關開始一步步學會所有玩法。</p>
    ${step(1, '過關才會解鎖下一關', '每關有固定角色、天數、電腦難度和目標，開局時會說明故事和一則教學提示。進度會自動保存。')}
    ${step(2, '星星怎麼拿', '過關得 1 星；越快過關星星越多（用不到 70% 天數 2 星、不到 50% 3 星）。比最後淨值的關卡，則看你領先第二名多少（多 20% 以上 2 星、多 50% 以上 3 星）。')}
    ${step(3, '失敗可以馬上重來', '破產或時間到沒有達標就算失敗，可以按「再挑戰一次」。')}
    <div class="gui">${CAMP_LV.map((L, k) => `<div><b>第 ${k + 1} 關：${L.name}</b> <span style="color:#ffb000">${'★'.repeat(campStars(k))}</span><br><small>${L.goalText}（${L.days} 天）</small></div>`).join('')}</div>` },
  { k: 'park', icon: '🎡', name: '金融樂園', html: () => `<p class="gl1">中間兩座島上的設施，擲骰前點一下就能用：</p>
    <div class="gui">${[['🎰 扭蛋機', '$300 轉一次（每回合限一次），可能抽到金融卡、現金、股票或大獎。'], ['🏦 定存銀行', '存進去每天 1% 複利，現金不夠時會自動拿來抵。'], ['📊 漲跌預測', '押下次收盤大盤漲或跌，猜中拿回 1.8 倍。'],
      ['🎈 熱氣球', '每天第一個去的人拿一份好禮。'], ['🎡 摩天輪', '純觀光，看看全城風景。']].map(([a, b]) => `<div><b>${a}</b><br>${b}</div>`).join('')}</div>
    ${tip('定存是很穩的資產：不會被股價下跌影響，也會算進淨值。')}` },
  { k: 'close', icon: '📰', name: '收盤與新聞', html: () => `<p class="gl1">4 位玩家都走完一輪＝ 1 個交易日，接著收盤。</p>
    ${step(1, '收盤新聞', '每天收盤發一則新聞，影響各產業股價（半導體、金融、能源、網路）。上方跑馬燈也會顯示快訊。')}
    ${step(2, '各種部位結算', '買權／賣權、漲跌預測、放空單、加密幣卡、公債卡到期、定存利息，以及融資利息與維持率檢查、期貨逐日結算、公債配息、泡泡幣價格變動，都在收盤時一起處理。')}
    ${step('!', '收盤可能被斷頭或砍倉', '融資維持率低於 130% 會被斷頭；期貨保證金不足又補不出錢會被強制平倉。現金付不出來時，會先變現商品、再折價賣股票，最後才破產。')}
    ${step(3, '收盤報告', '會跳出今天的新聞、大盤指數變化和你的結算明細。')}
    ${tip('「內線消息」卡可以先偷看下一則收盤新聞，提早布局（現實中這是違法的喔）。')}` },
  { k: 'win', icon: '🏁', name: '怎麼獲勝', html: () => `<p class="gl1">開局時選擇獲勝方式，進度隨時顯示在上方目標列。</p>
    <div class="gui">${Object.values(MODES).map(m => `<div><b>${m.icon} ${m.name}</b><br>${m.desc}${m.goal ? `<br><small>目標（短／標準／長）：${m.goal.map(m.unit).join('／')}</small>` : ''}</div>`).join('')}</div>
    ${step('＝', '淨值怎麼算', '現金＋定存＋股票市值＋遊戲中加蓋的建築＋期貨、公債等商品－融資借款。時間到都沒人達標，就比淨值。')}
    ${step('⚖', '後手補償', `越晚擲骰的玩家，第一圈能搶的公司越少，所以第 3、4 位玩家開局分別多拿 $${SEAT_BONUS[2]}、$${SEAT_BONUS[3]} 現金。`)}
    ${step('💥', '破產出局', '要付錢但現金不夠時，會先動用定存、再強制賣股票；全部賣光還不夠就破產出局。其他人都破產時，最後存活的人直接獲勝。')}
    ${tip(`這一局：${goalText()}`)}${tourBtn('win')}` },
  { k: 'tips', icon: '💡', name: '新手技巧', html: () => `<p class="gl1">掌握這幾點，很快就能贏過電腦：</p>
    ${['<b>先搶董事長：</b>集中買 1～2 家公司到 15 股以上，蓋百貨或摩天大樓，收服務費非常可觀。', '<b>分散持股省過路費：</b>熱門公司各買 5 股，踩到就免付服務費。', '<b>現金不要全花光：</b>留一點錢應付稅、醫藥費和服務費，不夠會被迫賣股票。',
      '<b>擲骰前看 NPC 和地圖：</b>算一下前面 1～6 格會踩到什麼。', '<b>特殊卡打領先者：</b>對淨值最高的對手用查稅、報警，拉近差距。', '<b>留一張防火牆或律師團：</b>被動卡放著就能保命。', '<b>答題是穩定收入：</b>連續答對獎金越來越高，還送卡片。', '<b>同產業集中當董事長：</b>壟斷 2 家服務費 ×1.5、3 家 ×2。', '<b>融資別借太滿：</b>維持率接近 130% 就先還款，免得被斷頭。', '<b>用公債分散風險：</b>股市大跌時公債常會上漲。', '<b>看走勢圖再下單：</b>點公司名稱，看清楚漲跌和自己的成本。', '<b>用「自動」觀察電腦怎麼玩：</b>隨時可以關掉接手。']
      .map((t, n) => `<div class="gstep"><span>${n + 1}</span><div>${t}</div></div>`).join('')}` } ];
function guideBody(k) { const G = GUIDE.find(g => g.k === k) || GUIDE[0];
  return `<div class="gnav">${GUIDE.map(g => `<button data-gd="${g.k}" class="${g.k === G.k ? 'on' : ''}"><i>${g.icon}</i>${g.name}</button>`).join('')}</div><div class="gbody"><h3>${G.icon} ${G.name}</h3>${G.html()}</div>`; }
function openGuide(k = 'start') {
  const pr = ask('新手指引', guideBody(k), [{ label: '🧭 互動介面導覽', value: 'tour' }, { label: '關閉', value: 0, cls: 'pri' }], { hd: 'c' });
  const bind = () => { const bd = $('modal').querySelector('.mbd'); if (!bd) return;
    bd.querySelectorAll('[data-gd]').forEach(b => b.onclick = () => { bd.innerHTML = guideBody(b.dataset.gd); bind(); sfx('click'); bd.scrollTop = 0; $('modal').querySelector('.mbox').scrollTop = 0; });
    bd.querySelectorAll('[data-tour]').forEach(b => b.onclick = () => { const tag = b.dataset.tour; closeModal(); setTimeout(() => startTour(tag), 250); }); };
  bind(); $('modal').querySelector('.mbox').classList.add('wide', 'guide');
  return pr.then(v => { if (v === 'tour') startTour('all'); });
}
function closeModal() { const b = [...$('modal').querySelectorAll('.mbtns button')].find(x => x.textContent === '關閉'); if (b) b.click(); }
// 互動導覽：聚光燈逐步指出畫面元素
const TOUR = [
  { tag: 'basic ui', sel: '#date', t: '交易日', d: '今天是第幾天、總共幾天，下面是大盤指數。4 位玩家都走完一輪就是 1 個交易日。' },
  { tag: 'ui win basic', sel: '#goal', t: '破關目標', d: '這一局的獲勝條件和你的進度。點它可以看所有人的排名。' },
  { tag: 'ui npc', sel: '#npcbar', t: 'NPC 面板', d: '目前在場的 2 位 NPC 和剩餘時間。走到或經過他們所在的格子就會觸發效果。' },
  { tag: 'ui basic', sel: '#menu', t: '功能選單', d: '行情（買賣股票）、目標、資產、地圖（全圖視角）、卡片圖鑑、指引、設定、存檔、離開都在這裡。' },
  { tag: 'ui basic', sel: '#menu [data-m="行情"]', t: '行情：買賣股票', d: '擲骰前到這裡下單，每回合最多 3 次。可以看走勢圖、融資買進，上方還有「🏦 期貨／公債／加密幣」。' },
  { tag: 'ui', sel: '#menu [data-m="資產"]', t: '資產', d: '看自己和每位對手的現金、股票明細、手牌和進行中的部位。' },
  { tag: 'ui', sel: '#players', t: '玩家卡片', d: '4 位玩家的現金、股票市值、手牌數和狀態圖示（🔒坐牢、🏥住院、❄凍結…）。點任一張看詳細資產。' },
  { tag: 'ui card basic', sel: '#hand', t: '你的手牌', d: '點一下卡片看說明並使用。彩色是金融卡、黑底紅框是特殊卡（用在對手）、條紋是被動卡（自動生效）。' },
  { tag: 'ui basic', sel: '#go', t: '擲骰子', d: '準備好就按這裡！角色會自動前進，停下來的格子會觸發事件。' },
  { tag: 'ui', sel: '#me', t: '你的角色', d: '這是你。點頭像也能打開資產面板。' },
  { tag: 'ui basic', sel: '#bar', t: '資訊列', d: '左邊「自動」可以讓電腦幫你玩，♪ 可以換音樂；右邊是你的現金、定存和股票市值。' },
  { tag: 'ui basic card npc win', sel: null, t: '準備好了！', d: '隨時可以從選單的「指引」重新打開新手指引。祝你成為金融大玩家！' } ];
let tourOn = false;
function startTour(tag = 'all') {
  const steps = TOUR.filter(s => tag === 'all' || s.tag.split(' ').includes(tag)); if (!steps.length) return;
  tourOn = true; let n = 0; const ov = $('tour'); ov.hidden = false;
  const show = () => { const s = steps[n], el = s.sel && document.querySelector(s.sel), r = el && el.getBoundingClientRect(), ok = r && r.width > 0 && r.height > 0;
    const hole = ov.querySelector('.hole'), bub = ov.querySelector('.bub');
    if (ok) { const pad = 6; Object.assign(hole.style, { display: 'block', left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' }); }
    else Object.assign(hole.style, { display: 'block', left: innerWidth / 2 + 'px', top: innerHeight / 2 + 'px', width: '0px', height: '0px' });
    bub.innerHTML = `<small>${n + 1} / ${steps.length}</small><b>${s.t}</b><p>${s.d}</p><div><button data-a="skip">略過</button>${n ? '<button data-a="prev">上一步</button>' : ''}<button data-a="next" class="pri">${n === steps.length - 1 ? '完成' : '下一步'}</button></div>`;
    const bw = Math.min(300, innerWidth - 20), bh = bub.offsetHeight || 150; bub.style.width = bw + 'px';
    let x, y; if (ok) { x = r.left + r.width / 2 - bw / 2; y = r.bottom + 14; if (y + bh > innerHeight - 10) y = r.top - bh - 14; if (y < 10) { y = Math.max(10, r.top); x = r.left > innerWidth / 2 ? r.left - bw - 16 : r.right + 16; } }
    else { x = innerWidth / 2 - bw / 2; y = innerHeight / 2 - bh / 2; }
    bub.style.left = Math.max(10, Math.min(innerWidth - bw - 10, x)) + 'px'; bub.style.top = Math.max(10, Math.min(innerHeight - bh - 10, y)) + 'px';
    bub.querySelectorAll('button').forEach(b => b.onclick = () => { sfx('click'); const a = b.dataset.a; if (a === 'next') { if (n < steps.length - 1) { n++; show(); } else end(); } else if (a === 'prev') { n--; show(); } else end(); }); };
  const end = () => { ov.hidden = true; tourOn = false; LS.set('fm_tut', 1); };
  show(); sfx('card');
}
