// NPC 相遇效果：福氣哥（紅包或金融卡）、財氣哥（現金 +10%）、倒楣哥（損失現金或手牌）、空頭哥（持股跌 8%）、多頭哥（持股漲 8%）
// 模擬模式會包裝 npcMeet 做統計，所以其他模組經由 G.npcMeet 呼叫
import { COMP } from '../market/companies';
import { chars, hud } from '../characters/model';
import * as THREE from 'three';
import { G } from '../core/game';
import { PL } from '../core/state';
import { NPC_DEF } from './lifecycle';
import { CARD, HAND_MAX } from '../cards/catalog';
import { drawCard, mostHeld } from '../cards/rules';
import { fmt, toast, wait } from '../core/util';
import { bumpPrice } from '../cards/effects';
import { floatOf, give } from '../market/economy';
import { ask } from '../ui/dialog';
import type { NpcOnBoard, PlayerIndex } from '../core/types';

/** 玩家 i 走到或經過 NPC n 所在的格子 */
export async function npcMeet(i: PlayerIndex, n: NpcOnBoard): Promise<void> {
  const p = PL[i],
    d = NPC_DEF[n.k],
    head = chars[i].position.clone().add(new THREE.Vector3(0, 2.0, 0)),
    human = i === 0 && !G.auto;
  const L = d.lines;
  G.pop(L[Math.floor(Math.random() * L.length)], d.col, n.g.position.clone().add(new THREE.Vector3(0, 3.1, 0)));
  n.g.userData.arms.forEach((a: THREE.Object3D) => (a.rotation.x = -2.4));
  G.sfx(d.good ? 'coin' : 'ng');
  let msg!: string; // 五位 NPC 各自的分支一定會指定訊息
  if (n.k === 'luck') {
    if (Math.random() < 0.5) {
      const v = 100 * (3 + Math.floor(Math.random() * 6));
      p.cash += v;
      G.pop('+$' + v, '#22b573', head);
      msg = `送你紅包 $${v}`;
    } else if (p.cards.length < HAND_MAX) {
      const k = drawCard(i);
      G.pop('好禮 ' + CARD[k].name, '#22b573', head);
      msg = `送你一張「${CARD[k].name}」`;
    } else {
      p.cash += 500;
      G.pop('+$500', '#22b573', head);
      msg = '手牌滿了，改送紅包 $500';
    }
  } else if (n.k === 'rich') {
    const v = Math.round(Math.min(1500, Math.max(300, p.cash * 0.1)));
    p.cash += v;
    G.pop('+$' + v, '#22b573', head);
    msg = `財神加持，現金 +$${fmt(v)}`;
  } else if (n.k === 'unlucky') {
    if (Math.random() < 0.5 && p.cards.length) {
      const j = Math.floor(Math.random() * p.cards.length),
        k = p.cards.splice(j, 1)[0];
      G.pop('弄丟 ' + CARD[k].name, '#e5484d', head);
      msg = `弄丟了一張「${CARD[k].name}」`;
    } else {
      const v = Math.min(Math.max(0, p.cash), 100 * (2 + Math.floor(Math.random() * 5)));
      p.cash -= v;
      G.pop('-$' + v, '#e5484d', head);
      msg = `倒楣損失 $${v}`;
    }
  } else if (n.k === 'bear') {
    const id = mostHeld(i);
    if (id == null) {
      G.pop('沒股票 好險', '#3b82f6', head);
      msg = '你沒有持股，空頭哥撲了個空';
    } else {
      bumpPrice(id, -0.08);
      G.pop(COMP[id][0] + ' ▼8%', '#16a34a', head);
      msg = `${COMP[id][0]} 股價下跌 8%`;
    }
  } else if (n.k === 'bull') {
    const id = mostHeld(i);
    if (id == null) {
      const ids = COMP.map((_, k) => k).filter(k => floatOf(k) >= 3),
        id2 = ids[Math.floor(Math.random() * ids.length)];
      if (id2 != null) {
        give(i, id2, 3, COMP[id2][2]);
        G.pop('+3 股', '#e5484d', head);
        msg = `送你 ${COMP[id2][0]} 3 股`;
      } else msg = '市場沒股票可送了';
    } else {
      bumpPrice(id, 0.08);
      G.pop(COMP[id][0] + ' ▲8%', '#e5484d', head);
      msg = `${COMP[id][0]} 股價上漲 8%`;
    }
  }
  const ch = chars[i];
  if (ch.userData) ch.userData.react = { type: d.good ? 'happy' : 'sad', t0: performance.now() };
  if (human)
    await ask(
      `碰到 ${d.emoji} ${d.name}`,
      `<p class="qq">「${L[Math.floor(Math.random() * L.length)]}」</p><p>${msg}</p>`,
      [{ label: d.good ? '太好了！' : '可惡…', value: 1, cls: 'pri' }],
      { hd: d.good ? 'c' : '', timeout: 4000 },
    );
  else {
    toast(`${p.name} 碰到 ${d.emoji} ${d.name}<small>${msg}</small>`, 2000);
    await wait(1000);
  }
  n.g.userData.arms.forEach((a: THREE.Object3D) => (a.rotation.x = 0));
  if (p.cash < 0) p.cash = 0;
  hud();
}
