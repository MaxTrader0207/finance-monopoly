// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { G } from '../core/game';
import { ROSTER } from '../core/state';
import { ask } from '../ui/dialog';

// 角色選擇頁
export function selectChar() { return new Promise(res => {
  let pick = selectChar.last ?? 0;
  const body = () => `<p class="cxnote">選一位角色陪你闖蕩金融小鎮！每位角色都有自己的專屬能力，其餘 3 位會隨機成為你的對手。</p>
    <div class="csgrid">${ROSTER.map((r, k) => `<button data-cs="${k}" class="cs${k === pick ? ' on' : ''}" style="--c:${r.col}"><img src="${r.img}" alt=""><b>${r.name}</b><small>${r.tag}</small></button>`).join('')}</div>
    <div class="csinfo" style="--c:${ROSTER[pick].col}"><img src="${ROSTER[pick].img}" alt=""><div><b>${ROSTER[pick].name}</b><span>${ROSTER[pick].tag}</span><p class="csab">⭐ ${ROSTER[pick].abName}：${ROSTER[pick].abDesc}</p><p class="csq">「${ROSTER[pick].lines[0]}」「${ROSTER[pick].chat[1]}」</p></div></div>`;
  ask('選擇角色', body(), [{ label: '就決定是你了！', value: 1, cls: 'pri' }, { label: '隨機', value: 'rnd' }, { label: '返回', value: 0 }], { hd: 'c' }).then(v => { if (v === 'rnd') pick = Math.floor(Math.random() * ROSTER.length); selectChar.last = pick; res(v ? pick : null); });
  const bind = () => { const bd = G.$('modal').querySelector('.mbd'); bd.querySelectorAll('[data-cs]').forEach(b => { b.onclick = () => { pick = +b.dataset.cs; bd.innerHTML = body(); bind(); G.sfx('click'); }; b.ondblclick = () => { pick = +b.dataset.cs; G.$('modal').querySelector('.mbtns button.pri').click(); }; }); };
  bind(); G.$('modal').querySelector('.mbox').classList.add('wide', 'csbox'); }); }
