// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import * as THREE from 'three';
import { NPCS } from '../data';
import { G } from '../core/game';
import { drawNpcLabel, makeNPC, npcPos } from './model';
import { toast, tween } from '../core/util';

export const NPC_DEF = structuredClone(NPCS);

export const NPC_LIFE = 120000, npcs = [];

export function spawnNPC() {
  const on = npcs.map(n => n.k), pool = Object.keys(NPC_DEF).filter(k => !on.includes(k) && k !== spawnNPC.lastGone);
  const k = pool[Math.floor(Math.random() * pool.length)], busyT = new Set([...G.where, ...npcs.map(n => n.t)]);
  let t; do { t = Math.floor(Math.random() * G.NR); } while (busyT.has(t) || [0, G.JAIL, G.HOSP].includes(t));
  const g = makeNPC(k); g.position.copy(npcPos(t)); g.scale.setScalar(0.01); G.scene.add(g);
  const n = { k, g, t, born: performance.now(), nextMove: performance.now() + 5000 + Math.random() * 4000, nextTalk: performance.now() + 3000 + Math.random() * 5000, moving: false, gone: false };
  npcs.push(n); tween(500, q => g.scale.setScalar(0.01 + 1.54 * Math.sin(q * Math.PI / 2) * (1 + 0.15 * Math.sin(q * Math.PI)))); G.sfx('card');
  G.pop(NPC_DEF[k].name + ' 登場!', NPC_DEF[k].col, g.position.clone().add(new THREE.Vector3(0, 3, 0)));
  if (G.started) toast(`${NPC_DEF[k].emoji} ${NPC_DEF[k].name} 出現了！<small>${NPC_DEF[k].desc}（停留 2 分鐘）</small>`, 2600);
  renderNpcBar(); return n;
}

export function removeNPC(n) {
  if (n.gone) return; n.gone = true; spawnNPC.lastGone = n.k; const g = n.g;
  G.pop(NPC_DEF[n.k].name + ' 離開了', NPC_DEF[n.k].col, g.position.clone().add(new THREE.Vector3(0, 3, 0)));
  tween(500, q => { g.scale.setScalar(1.55 * (1 - q)); g.rotation.y += 0.3; }).then(() => G.scene.remove(g));
  npcs.splice(npcs.indexOf(n), 1); renderNpcBar();
}

export function renderNpcBar() {
  const now = performance.now();
  G.$('npcbar').innerHTML = npcs.map(n => { const left = Math.max(0, Math.ceil((n.born + G.npcLife - now) / 1000)); return `<div class="nb" style="--c:${NPC_DEF[n.k].col}" title="${NPC_DEF[n.k].desc}"><span>${NPC_DEF[n.k].emoji}</span><b>${NPC_DEF[n.k].name}</b><i>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</i><u style="width:${left / (G.npcLife / 1000) * 100}%"></u></div>`; }).join('');
}

export async function npcHop(n) {
  n.moving = true; const steps = 1 + Math.floor(Math.random() * 2);
  for (let s = 0; s < steps && !n.gone; s++) {
    let nt = n.t + 1 >= G.NR ? 0 : n.t + 1; const a = n.g.position.clone(), b = npcPos(nt);
    n.g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    await tween(420, q => { n.g.position.lerpVectors(a, b, q); n.g.position.y = a.y + Math.sin(q * Math.PI) * 0.6; }); n.t = nt;
  }
  if (!n.gone) n.g.rotation.y = 0.3; n.moving = false;
}

export function npcTick(t) {
  if (!npcs.length && !G.started) return;
  const now = performance.now();
  npcs.slice().forEach(n => {
    const left = n.born + G.npcLife - now; drawNpcLabel(n, Math.max(0, Math.ceil(left / 1000)));
    const u = n.g.userData; u.aura.rotation.z = t; u.aura.material.opacity = 0.35 + 0.25 * Math.sin(t * 3);
    u.arms[0].rotation.x = Math.sin(t * 4) * 0.4; u.arms[1].rotation.x = -0.6 + Math.sin(t * 4 + 1) * 0.2;
    if (u.cloud) { u.cloud.position.x = Math.sin(t * 1.5) * 0.05; u.drops.forEach((d, k) => { d.position.y = 1.3 - ((t * 1.6 + k * 0.23) % 1) * 0.5; }); }
    if (!n.moving && left > 0) { const bob = Math.abs(Math.sin(t * 3)) * 0.06; n.g.position.y = G.TOPY + bob; }
    if (left <= 0) { removeNPC(n); return; }
    if (!n.moving && now > n.nextMove && !G.busy) { n.nextMove = now + 6000 + Math.random() * 5000; npcHop(n); }
    if (now > n.nextTalk) { n.nextTalk = now + 7000 + Math.random() * 7000; const L = NPC_DEF[n.k].lines; G.pop(L[Math.floor(Math.random() * L.length)], NPC_DEF[n.k].col, n.g.position.clone().add(new THREE.Vector3(0, 3.1, 0))); }
  });
  if (G.started) { while (npcs.length < 2) spawnNPC(); if (Math.floor(now / 1000) !== npcTick.sec) { npcTick.sec = Math.floor(now / 1000); renderNpcBar(); } }
}
