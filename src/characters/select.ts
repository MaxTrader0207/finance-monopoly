// 角色選擇畫面：8 位角色的頭像、能力與台詞，可雙擊直接決定
import { G } from '../core/game';
import { ROSTER } from '../core/state';
import { ask } from '../ui/dialog';

/** 角色選擇頁：回傳選到的角色編號，按「返回」回傳 null；上次的選擇記在 selectChar.last */
export function selectChar(): Promise<number | null> {
  return new Promise<number | null>(res => {
    let pick = selectChar.last ?? 0;
    const body = () => `<p class="cxnote">選一位角色陪你闖蕩金融小鎮！每位角色都有自己的專屬能力，其餘 3 位會隨機成為你的對手。</p>
    <div class="csgrid">${ROSTER.map((r, k) => `<button data-cs="${k}" class="cs${k === pick ? ' on' : ''}" style="--c:${r.col}"><img src="${r.img}" alt=""><b>${r.name}</b><small>${r.tag}</small></button>`).join('')}</div>
    <div class="csinfo" style="--c:${ROSTER[pick].col}"><img src="${ROSTER[pick].img}" alt=""><div><b>${ROSTER[pick].name}</b><span>${ROSTER[pick].tag}</span><p class="csab">⭐ ${ROSTER[pick].abName}：${ROSTER[pick].abDesc}</p><p class="csq">「${ROSTER[pick].lines[0]}」「${ROSTER[pick].chat[1]}」</p></div></div>`;
    ask(
      '選擇角色',
      body(),
      [
        { label: '就決定是你了！', value: 1, cls: 'pri' },
        { label: '隨機', value: 'rnd' as number | string },
        { label: '返回', value: 0 },
      ],
      { hd: 'c' },
    ).then(v => {
      if (v === 'rnd') pick = Math.floor(Math.random() * ROSTER.length);
      selectChar.last = pick;
      res(v ? pick : null);
    });
    const bind = () => {
      const bd = G.$('modal').querySelector<HTMLElement>('.mbd')!;
      bd.querySelectorAll<HTMLElement>('[data-cs]').forEach(b => {
        b.onclick = () => {
          pick = +b.dataset.cs!;
          bd.innerHTML = body();
          bind();
          G.sfx('click');
        };
        b.ondblclick = () => {
          pick = +b.dataset.cs!;
          G.$('modal').querySelector<HTMLElement>('.mbtns button.pri')!.click();
        };
      });
    };
    bind();
    G.$('modal').querySelector('.mbox')!.classList.add('wide', 'csbox');
  });
}
selectChar.last = undefined as number | undefined;
