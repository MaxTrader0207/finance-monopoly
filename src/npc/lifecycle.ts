// NPC 登場與離場：場上同時 2 位，每位停留 G.npcLife 毫秒（預設 2 分鐘），會沿外環慢慢移動、不時說話
import { TOPY } from '../scene/ground';
import { scene } from '../scene/core';
import { HOSP, JAIL, NR } from '../board/layout';
import { where } from '../characters/model';
import * as THREE from 'three';
import { NPCS } from '../data';
import { G } from '../core/game';
import { drawNpcLabel, makeNPC, npcPos } from './model';
import { toast, tween } from '../core/util';
import type { Npc, NpcOnBoard } from '../core/types';

/** 五位 NPC 的設定（由 data/npcs.json 複製） */
export const NPC_DEF: Record<string, Npc> = structuredClone(NPCS);

/** NPC_LIFE：預設停留時間（毫秒）；npcs：目前場上的 NPC */
export const NPC_LIFE = 120000,
  npcs: NpcOnBoard[] = [];

/** 隨機叫出一位不在場上、也不是剛離開的 NPC，放在沒人的外環格 */
export function spawnNPC(): NpcOnBoard {
  const on = npcs.map(n => n.k),
    pool = Object.keys(NPC_DEF).filter(k => !on.includes(k) && k !== spawnNPC.lastGone);
  const k = pool[Math.floor(Math.random() * pool.length)],
    busyT = new Set([...where, ...npcs.map(n => n.t)]);
  let t: number;
  do {
    t = Math.floor(Math.random() * NR);
  } while (busyT.has(t) || [0, JAIL, HOSP].includes(t));
  const g = makeNPC(k);
  g.position.copy(npcPos(t));
  g.scale.setScalar(0.01);
  scene.add(g);
  const n: NpcOnBoard = {
    k,
    g,
    t,
    born: performance.now(),
    nextMove: performance.now() + 5000 + Math.random() * 4000,
    nextTalk: performance.now() + 3000 + Math.random() * 5000,
    moving: false,
    gone: false,
  };
  npcs.push(n);
  tween(500, q => g.scale.setScalar(0.01 + 1.54 * Math.sin((q * Math.PI) / 2) * (1 + 0.15 * Math.sin(q * Math.PI))));
  G.sfx('card');
  G.pop(NPC_DEF[k].name + ' 登場!', NPC_DEF[k].col, g.position.clone().add(new THREE.Vector3(0, 3, 0)));
  if (G.started) toast(`${NPC_DEF[k].emoji} ${NPC_DEF[k].name} 出現了！<small>${NPC_DEF[k].desc}（停留 2 分鐘）</small>`, 2600);
  renderNpcBar();
  return n;
}

/** NPC 離場 */
export function removeNPC(n: NpcOnBoard): void {
  if (n.gone) return;
  n.gone = true;
  spawnNPC.lastGone = n.k;
  const g = n.g;
  G.pop(NPC_DEF[n.k].name + ' 離開了', NPC_DEF[n.k].col, g.position.clone().add(new THREE.Vector3(0, 3, 0)));
  tween(500, q => {
    g.scale.setScalar(1.55 * (1 - q));
    g.rotation.y += 0.3;
  }).then(() => scene.remove(g));
  npcs.splice(npcs.indexOf(n), 1);
  renderNpcBar();
}

/** 畫面上的 NPC 列（剩餘時間） */
export function renderNpcBar(): void {
  const now = performance.now();
  G.$('npcbar').innerHTML = npcs
    .map(n => {
      const left = Math.max(0, Math.ceil((n.born + G.npcLife - now) / 1000));
      return `<div class="nb" style="--c:${NPC_DEF[n.k].col}" title="${NPC_DEF[n.k].desc}"><span>${NPC_DEF[n.k].emoji}</span><b>${NPC_DEF[n.k].name}</b><i>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</i><u style="width:${(left / (G.npcLife / 1000)) * 100}%"></u></div>`;
    })
    .join('');
}

/** NPC 往前走 1～2 格 */
export async function npcHop(n: NpcOnBoard): Promise<void> {
  n.moving = true;
  const steps = 1 + Math.floor(Math.random() * 2);
  for (let s = 0; s < steps && !n.gone; s++) {
    let nt = n.t + 1 >= NR ? 0 : n.t + 1;
    const a = n.g.position.clone(),
      b = npcPos(nt);
    n.g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    await tween(420, q => {
      n.g.position.lerpVectors(a, b, q);
      n.g.position.y = a.y + Math.sin(q * Math.PI) * 0.6;
    });
    n.t = nt;
  }
  if (!n.gone) n.g.rotation.y = 0.3;
  n.moving = false;
}

/** 每格畫面更新：NPC 動作、說話、移動、時間到離場、補滿 2 位（t＝經過秒數） */
export function npcTick(t: number): void {
  if (!npcs.length && !G.started) return;
  const now = performance.now();
  npcs.slice().forEach(n => {
    const left = n.born + G.npcLife - now;
    drawNpcLabel(n, Math.max(0, Math.ceil(left / 1000)));
    const u = n.g.userData;
    u.aura.rotation.z = t;
    u.aura.material.opacity = 0.35 + 0.25 * Math.sin(t * 3);
    u.arms[0].rotation.x = Math.sin(t * 4) * 0.4;
    u.arms[1].rotation.x = -0.6 + Math.sin(t * 4 + 1) * 0.2;
    if (u.cloud) {
      u.cloud.position.x = Math.sin(t * 1.5) * 0.05;
      u.drops.forEach((d: THREE.Object3D, k: number) => {
        d.position.y = 1.3 - ((t * 1.6 + k * 0.23) % 1) * 0.5;
      });
    }
    if (!n.moving && left > 0) {
      const bob = Math.abs(Math.sin(t * 3)) * 0.06;
      n.g.position.y = TOPY + bob;
    }
    if (left <= 0) {
      removeNPC(n);
      return;
    }
    if (!n.moving && now > n.nextMove && !G.busy) {
      n.nextMove = now + 6000 + Math.random() * 5000;
      npcHop(n);
    }
    if (now > n.nextTalk) {
      n.nextTalk = now + 7000 + Math.random() * 7000;
      const L = NPC_DEF[n.k].lines;
      G.pop(L[Math.floor(Math.random() * L.length)], NPC_DEF[n.k].col, n.g.position.clone().add(new THREE.Vector3(0, 3.1, 0)));
    }
  });
  if (G.started) {
    while (npcs.length < 2) spawnNPC();
    if (Math.floor(now / 1000) !== npcTick.sec) {
      npcTick.sec = Math.floor(now / 1000);
      renderNpcBar();
    }
  }
}
/** 上一位離場的 NPC（下一位不會馬上是他） */
spawnNPC.lastGone = undefined as string | undefined;
/** 上次更新 NPC 列的秒數 */
npcTick.sec = undefined as number | undefined;
