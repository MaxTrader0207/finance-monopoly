// NPC 模型：Q 版身體、手臂、配件（紅包、元寶、烏雲、熊／牛頭飾…）、頭上名牌
import { TOPY } from '../scene/ground';
import { tiles, wp } from '../board/layout';
import { capSp } from '../scene/buildings';
import { facadeTex } from '../scene/park';
import { SKIN } from '../characters/model';
import { M, shadeAll } from '../scene/core';
import * as THREE from 'three';
import { NPC_DEF } from './lifecycle';
import type { NpcOnBoard } from '../core/types';

/** 建立 NPC k 的 3D 模型（userData：arms、aura、label，倒楣哥另有 cloud、drops） */
export function makeNPC(k: string): THREE.Group {
  const d = NPC_DEF[k],
    g = new THREE.Group(),
    skin = M(SKIN, { roughness: 0.55 }),
    body = M(d.body),
    trim = M(d.trim);
  [-1, 1].forEach(s => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.12, 6, 12), M('#3a2a1a'));
    leg.position.set(s * 0.1, 0.12, 0);
    g.add(leg);
  });
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.16, 8, 18), body);
  b.position.y = 0.42;
  b.scale.set(1.08, 1, 0.92);
  g.add(b);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.03, 8, 24), trim);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.36;
  g.add(belt);
  g.userData.arms = [];
  [-1, 1].forEach(s => {
    const pv = new THREE.Group();
    pv.position.set(s * 0.25, 0.55, 0.02);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.13, 6, 10), body);
    arm.position.set(s * 0.05, -0.1, 0);
    arm.rotation.z = s * 0.5;
    pv.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), skin);
    hand.position.set(s * 0.11, -0.21, 0.02);
    pv.add(hand);
    g.add(pv);
    g.userData.arms.push(pv);
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), skin);
  head.position.y = 0.88;
  g.add(head);
  const eyeM = M('#2a1a10');
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), eyeM);
    e.position.set(s * 0.09, 0.92, 0.245);
    if (k === 'unlucky') e.scale.y = 0.45;
    g.add(e);
    const ck = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M(k === 'unlucky' ? '#a5b4c8' : '#ff8fa3'));
    ck.position.set(s * 0.16, 0.84, 0.21);
    ck.scale.z = 0.4;
    g.add(ck);
  });
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 6, 14, Math.PI), M('#7a2a1a'));
  mouth.position.set(0, 0.82, 0.25);
  mouth.rotation.z = k === 'unlucky' || k === 'bear' ? 0 : Math.PI;
  g.add(mouth);
  const prop = new THREE.Group();
  g.userData.arms[1].add(prop);
  prop.position.set(0.12, -0.3, 0.08);
  if (k === 'luck') {
    // 紅帽＋福袋
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.14, 20), body);
    hat.position.y = 1.12;
    g.add(hat);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), trim);
    ball.position.y = 1.24;
    g.add(ball);
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M('#e5484d'));
    bag.scale.y = 1.15;
    prop.add(bag);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 12), trim);
    tie.rotation.x = Math.PI / 2;
    tie.position.y = 0.13;
    prop.add(tie);
    const fu = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.14),
      new THREE.MeshBasicMaterial({ map: facadeTex('福', '#ffd23f', '#c81e1e', 64, 64) }),
    );
    fu.position.z = 0.135;
    fu.rotation.z = Math.PI / 4;
    prop.add(fu);
  } else if (k === 'rich') {
    // 高帽＋金元寶
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 24), M('#1f2937'));
    brim.position.y = 1.08;
    g.add(brim);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 24), M('#1f2937'));
    top.position.y = 1.24;
    g.add(top);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.06, 24), trim);
    band.position.y = 1.13;
    g.add(band);
    const ingot = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.05, 10, 20),
      M('#ffcc33', { metalness: 0.7, roughness: 0.25, emissive: '#ffb300', emissiveIntensity: 0.25 }),
    );
    ingot.scale.set(1.2, 0.6, 1);
    prop.add(ingot);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), M('#ffcc33', { metalness: 0.7, roughness: 0.25 }));
    dome.position.y = 0.03;
    prop.add(dome);
  } else if (k === 'unlucky') {
    // 頭上烏雲＋雨滴，手拿破傘
    const cloud = new THREE.Group();
    [
      [0, 0, 0.16],
      [0.15, -0.02, 0.12],
      [-0.15, -0.02, 0.12],
      [0.07, 0.07, 0.12],
    ].forEach(([x, y, r]) => {
      const c = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), M('#566173'));
      c.position.set(x, y, 0);
      cloud.add(c);
    });
    cloud.position.y = 1.45;
    g.add(cloud);
    g.userData.cloud = cloud;
    g.userData.drops = [];
    for (let n = 0; n < 5; n++) {
      const dr = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 4, 6), M('#7cc4ff'));
      dr.position.set(-0.15 + n * 0.075, 1.3, (n % 2) * 0.05);
      g.add(dr);
      g.userData.drops.push(dr);
    }
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4), M('#555'));
    stick.position.y = 0.2;
    prop.add(stick);
    const um = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.1, 6, 1, true), M('#334155', { side: THREE.DoubleSide }));
    um.position.y = 0.42;
    um.rotation.z = 0.5;
    prop.add(um);
  } else if (k === 'bear') {
    // 熊耳帽＋向下箭頭牌
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), trim);
    cap.position.y = 0.92;
    g.add(cap);
    [-1, 1].forEach(s => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), trim);
      ear.position.set(s * 0.19, 1.15, 0);
      g.add(ear);
    });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5), M('#8b5a2b'));
    pole.position.y = 0.2;
    prop.add(pole);
    const sg = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.24, 0.03),
      M('#ffffff', { map: facadeTex('▼', '#16a34a', '#ffffff', 64, 64) }),
    );
    sg.position.y = 0.5;
    prop.add(sg);
  } else if (k === 'bull') {
    // 牛角頭盔＋向上箭頭牌
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), body);
    helm.position.y = 0.92;
    g.add(helm);
    [-1, 1].forEach(s => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 10), trim);
      horn.position.set(s * 0.25, 1.12, 0);
      horn.rotation.z = -s * 0.9;
      g.add(horn);
    });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5), M('#8b5a2b'));
    pole.position.y = 0.2;
    prop.add(pole);
    const sg = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.24, 0.03),
      M('#ffffff', { map: facadeTex('▲', '#e5484d', '#ffffff', 64, 64) }),
    );
    sg.position.y = 0.5;
    prop.add(sg);
  }
  // 腳下光圈
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 32),
    new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.02;
  g.add(aura);
  g.userData.aura = aura;
  shadeAll(g);
  aura.castShadow = false;
  g.scale.setScalar(1.55);
  // 名牌（含倒數）
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 72;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(1.5, 0.42, 1);
  sp.position.y = 1.75;
  sp.renderOrder = 9;
  g.add(sp);
  capSp(sp, 30);
  g.userData.label = { cv, tex, last: '' };
  return g;
}

/** 重畫頭上名牌（名字＋剩餘時間）；文字沒變就不重畫 */
export function drawNpcLabel(n: NpcOnBoard, sec: number): void {
  const L = n.g.userData.label,
    txt = `${NPC_DEF[n.k].emoji} ${NPC_DEF[n.k].name} ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  if (L.last === txt) return;
  L.last = txt;
  const x: CanvasRenderingContext2D = L.cv.getContext('2d');
  x.clearRect(0, 0, 256, 72);
  x.fillStyle = NPC_DEF[n.k].col;
  x.beginPath();
  x.roundRect(4, 6, 248, 58, 29);
  x.fill();
  x.lineWidth = 5;
  x.strokeStyle = '#fff';
  x.stroke();
  x.fillStyle = '#fff';
  x.font = '900 30px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(txt, 128, 37);
  L.tex.needsUpdate = true;
}

/** NPC 站在格子 t 的位置 */
export const npcPos = (t: number): THREE.Vector3 => {
  const p = wp(...tiles[t].xy);
  return new THREE.Vector3(p.x, TOPY, p.z);
};
