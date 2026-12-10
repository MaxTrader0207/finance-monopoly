// 島上行人（擺手擺腳、五官、髮型、配件、遛狗）、樂園設施的動畫、運河遊船
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { G } from '../core/game';
import { M, blob, canvasTex, scene, shadeAll } from './core';
import { isA, isB } from './ground';
import { IY, fac } from './park';

/** 行人模型：legs、arms 會擺動；extra 放配件狀態（氣球、手舉高、走慢） */
export type WalkerModel = THREE.Group & {
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  extra: { balloon?: THREE.Object3D; holdUp?: boolean; slow?: boolean };
};
export type DogModel = THREE.Group & { legs: THREE.Object3D[]; tail: THREE.Object3D };
/** 行人：繞著小島中心 (cx, 0) 走橢圓，rx／rz 為半徑，sp 速度、ph 起始相位、dir 方向 */
export interface Walker {
  g: WalkerModel;
  cx: number;
  rx: number;
  rz: number;
  sp: number;
  ph: number;
  dir: number;
  dog?: DogModel;
  lead?: THREE.Mesh;
}
export const walkers: Walker[] = [];

/** 行人設定：[上衣, 褲/裙, 髮色, 髮型, 配件, 膚色] */
export const WK: string[][] = [
  // [上衣, 褲/裙, 髮色, 髮型, 配件, 膚色]
  ['#ff4d6d', '#3a4a6a', '#3a2414', 'bun', 'balloon', '#ffd9b8'],
  ['#3b82f6', '#1f2937', '#111', 'cap', 'briefcase', '#f1c7a0'],
  ['#ffd23f', '#22b573', '#8b4513', 'pony', 'icecream', '#ffe0c4'],
  ['#22b573', '#3a4a6a', '#555', 'bald', 'dog', '#e8b98f'],
  ['#b57bff', '#ff7eb6', '#ff9f43', 'twin', 'bag', '#ffd9b8'],
  ['#ff8a1f', '#334155', '#2a1a10', 'spiky', 'phone', '#d9a27a'],
  ['#22d3ee', '#1e3a8a', '#f5d06f', 'hat', 'camera', '#ffe0c4'],
  ['#ff7eb6', '#7c3aed', '#3a2414', 'long', 'dog', '#f1c7a0'],
  ['#f4f4f4', '#2563eb', '#6b4a2b', 'cap', 'backpack', '#ffd9b8'],
  ['#e5484d', '#111827', '#c0c0c0', 'bald', 'cane', '#f1c7a0'],
  ['#10b981', '#f59e0b', '#2a1a10', 'bun', 'bag', '#c98d63'],
  ['#6366f1', '#374151', '#3a2414', 'spiky', 'balloon', '#ffe0c4'],
];

/** 建立行人模型 */
export function walkerModel(cfg: string[]): WalkerModel {
  const [top, bot, hairC, hair, acc, skinC] = cfg,
    g = new THREE.Group(),
    skin = M(skinC, { roughness: 0.6 }),
    hm = M(hairC, { roughness: 0.7 }),
    topM = M(top),
    botM = M(bot);
  const girl = ['bun', 'pony', 'twin', 'long'].includes(hair) && Math.random() < 0.75,
    legs: THREE.Object3D[] = [],
    arms: THREE.Object3D[] = [];
  [-1, 1].forEach(s => {
    const pv = new THREE.Group();
    pv.position.set(s * 0.045, 0.2, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.12, 4, 8), girl ? skin : botM);
    leg.position.y = -0.09;
    pv.add(leg);
    const shoe = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 10, 8),
      M(['#ffffff', '#3a2414', '#e5484d'][Math.floor(Math.random() * 3)]),
    );
    shoe.scale.set(1, 0.6, 1.5);
    shoe.position.set(0, -0.175, 0.015);
    pv.add(shoe);
    g.add(pv);
    legs.push(pv);
  });
  if (girl) {
    const sk = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.14, 16, 1, true), M(bot, { side: THREE.DoubleSide }));
    sk.position.y = 0.23;
    g.add(sk);
  }
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.1, 6, 12), topM);
  body.position.y = 0.32;
  body.scale.z = 0.85;
  g.add(body);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 14), M('#ffffff'));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.41;
  g.add(collar);
  [-1, 1].forEach(s => {
    const pv = new THREE.Group();
    pv.position.set(s * 0.095, 0.39, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.09, 4, 8), topM);
    arm.position.set(s * 0.01, -0.06, 0);
    arm.rotation.z = s * 0.2;
    pv.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), skin);
    hand.position.set(s * 0.02, -0.125, 0);
    pv.add(hand);
    g.add(pv);
    arms.push(pv);
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), skin);
  head.position.y = 0.53;
  g.add(head);
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), M('#1a1a1a'));
    e.position.set(s * 0.035, 0.545, 0.092);
    g.add(e);
    const ck = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), M('#ff9fb0'));
    ck.position.set(s * 0.06, 0.515, 0.08);
    ck.scale.z = 0.4;
    g.add(ck);
  });
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 4, 10, Math.PI), M('#8a2a1a'));
  mouth.position.set(0, 0.508, 0.096);
  mouth.rotation.z = Math.PI;
  g.add(mouth);
  // 髮型
  if (hair !== 'bald') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.106, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hm);
    cap.position.y = 0.535;
    cap.rotation.x = -0.25;
    g.add(cap);
  }
  if (hair === 'bun') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), hm);
    b.position.set(0, 0.66, -0.04);
    g.add(b);
  }
  if (hair === 'pony') {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.1, 4, 8), hm);
    b.position.set(0, 0.52, -0.11);
    b.rotation.x = 0.4;
    g.add(b);
  }
  if (hair === 'twin')
    [-1, 1].forEach(s => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), hm);
      b.position.set(s * 0.1, 0.56, -0.03);
      g.add(b);
    });
  if (hair === 'long') {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.1, 0.16, 14, 1, true, Math.PI * 0.5, Math.PI),
      M(hairC, { side: THREE.DoubleSide }),
    );
    b.position.set(0, 0.48, -0.01);
    g.add(b);
  }
  if (hair === 'spiky')
    for (let n = 0; n < 5; n++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), hm);
      const a = (n / 5) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.05, 0.63, Math.sin(a) * 0.05 - 0.01);
      sp.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      g.add(sp);
    }
  if (hair === 'cap') {
    const c = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      M(['#e5484d', '#1e3a8a', '#22b573'][Math.floor(Math.random() * 3)]),
    );
    c.position.y = 0.56;
    g.add(c);
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.012, 14, 1, false, 0, Math.PI), c.material);
    br.position.set(0, 0.565, 0.07);
    br.rotation.y = -Math.PI / 2;
    g.add(br);
  }
  if (hair === 'hat') {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 20), M('#f3d9a0'));
    br.position.y = 0.6;
    g.add(br);
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.07, 16), M('#f3d9a0'));
    tp.position.y = 0.64;
    g.add(tp);
    const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.097, 0.097, 0.02, 16), M('#e5484d'));
    bd.position.y = 0.615;
    g.add(bd);
  }
  if (hair === 'bald') {
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), M(hairC));
    bd.position.set(0, 0.5, 0.05);
    bd.scale.set(1, 0.8, 0.9);
    g.add(bd);
  }
  // 配件（拿在右手）
  const R = arms[1],
    extra: WalkerModel['extra'] = {};
  if (acc === 'balloon') {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.5), M('#ffffff'));
    str.position.set(0.02, 0.12, 0);
    R.add(str);
    const bl = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 14, 10),
      M(['#ff4d6d', '#ffd23f', '#3b82f6'][Math.floor(Math.random() * 3)], { roughness: 0.2 }),
    );
    bl.scale.y = 1.15;
    bl.position.set(0.02, 0.42, 0);
    R.add(bl);
    extra.balloon = bl;
  }
  if (acc === 'briefcase') {
    const bc = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.09, 0.035, 2, 0.01), M('#6b4423'));
    bc.position.set(0.02, -0.17, 0);
    R.add(bc);
  }
  if (acc === 'bag') {
    const bg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.05), M(['#ffffff', '#ff8a1f', '#e5484d'][Math.floor(Math.random() * 3)]));
    bg.position.set(0.02, -0.18, 0);
    R.add(bg);
    const hd = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 4, 10, Math.PI), M('#333'));
    hd.position.set(0.02, -0.13, 0);
    R.add(hd);
  }
  if (acc === 'icecream') {
    const cn = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 10), M('#e0a96d'));
    cn.rotation.x = Math.PI;
    cn.position.set(0.02, -0.12, 0.04);
    R.add(cn);
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M('#ff9ec4'));
    sc.position.set(0.02, -0.075, 0.04);
    R.add(sc);
    R.rotation.x = -1.1;
    extra.holdUp = true;
  }
  if (acc === 'phone') {
    const ph = new THREE.Mesh(
      new RoundedBoxGeometry(0.035, 0.06, 0.008, 2, 0.004),
      M('#222', { emissive: '#4fc3ff', emissiveIntensity: 0.3 }),
    );
    ph.position.set(0.0, -0.13, 0.03);
    R.add(ph);
    R.rotation.x = -1.2;
    extra.holdUp = true;
  }
  if (acc === 'camera') {
    const cm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.04), M('#222'));
    cm.position.set(0, 0.36, 0.1);
    g.add(cm);
    const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 10), M('#555'));
    ln.rotation.x = Math.PI / 2;
    ln.position.set(0, 0.36, 0.13);
    g.add(ln);
  }
  if (acc === 'backpack') {
    const bp = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.15, 0.07, 2, 0.02), M('#ff8a1f'));
    bp.position.set(0, 0.33, -0.1);
    g.add(bp);
  }
  if (acc === 'cane') {
    const cn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26), M('#8b5a2b'));
    cn.position.set(0.02, -0.24, 0.02);
    R.add(cn);
    extra.slow = true;
  }
  shadeAll(g);
  g.add(blob(0.16, 0.01, 0.5));
  g.scale.setScalar(1.5);
  return Object.assign(g, { legs, arms, extra });
}

/** 小狗 */
export function dogModel(): DogModel {
  const g = new THREE.Group(),
    fur = M(['#c98d4a', '#f4f4f4', '#3a2a1a'][Math.floor(Math.random() * 3)], { roughness: 0.8 }),
    legs: THREE.Object3D[] = [];
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.1, 4, 10), fur);
  b.rotation.x = Math.PI / 2;
  b.position.y = 0.1;
  g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), fur);
  h.position.set(0, 0.15, 0.09);
  g.add(h);
  const sn = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), M('#111'));
  sn.position.set(0, 0.15, 0.14);
  g.add(sn);
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M('#5a3a1a'));
    e.scale.set(0.6, 1.2, 0.4);
    e.position.set(s * 0.04, 0.16, 0.08);
    e.rotation.z = s * 0.4;
    g.add(e);
  });
  [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ].forEach(([x, z]) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07), fur);
    l.position.set(x * 0.03, 0.035, z * 0.05);
    g.add(l);
    legs.push(l);
  });
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.05, 4, 6), fur);
  tail.position.set(0, 0.14, -0.09);
  tail.rotation.x = -0.7;
  g.add(tail);
  shadeAll(g);
  g.scale.setScalar(1.5);
  return Object.assign(g, { legs, tail });
}

WK.forEach((cfg, k) => {
  const g = walkerModel(cfg);
  scene.add(g);
  const onA = k % 2 === 0,
    cx = onA ? isA.x : isB.x,
    ring = Math.floor(k / 2) % 3,
    rx = [2.3, 3.6, 4.7][ring] * (onA ? 0.95 : 1),
    rz = [4.6, 6.6, 8.6][ring];
  const w: Walker = {
    g,
    cx,
    rx,
    rz,
    sp: ((0.05 + Math.random() * 0.03) * (g.extra.slow ? 0.6 : 1) * 5) / rz,
    ph: Math.random() * 6.3,
    dir: k % 3 ? 1 : -1,
  };
  if (cfg[4] === 'dog') {
    w.dog = dogModel();
    scene.add(w.dog);
    const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), M('#e5484d'));
    scene.add(lead);
    w.lead = lead;
  }
  walkers.push(w);
});

/** 行人在橢圓上相位 q 的位置 */
export function walkPos(p: Walker, q: number): THREE.Vector3 {
  return new THREE.Vector3(p.cx + Math.cos(q) * p.rx, IY, Math.sin(q) * p.rz);
}

/** 每格畫面：行人與小狗走路、擺手擺腳、牽繩 */
export function walkersTick(t: number): void {
  walkers.forEach(p => {
    const q = p.ph + t * p.sp * p.dir,
      pos = walkPos(p, q),
      ahead = walkPos(p, q + 0.05 * p.dir),
      g = p.g,
      f = t * (p.g.extra.slow ? 5 : 8) + p.ph;
    g.position.copy(pos);
    g.position.y += Math.abs(Math.sin(f)) * 0.025;
    g.rotation.y = Math.atan2(ahead.x - pos.x, ahead.z - pos.z);
    g.legs[0].rotation.x = Math.sin(f) * 0.55;
    g.legs[1].rotation.x = -Math.sin(f) * 0.55;
    g.arms[0].rotation.x = -Math.sin(f) * 0.5;
    if (!g.extra.holdUp) g.arms[1].rotation.x = Math.sin(f) * (g.extra.balloon ? 0.1 : 0.5);
    if (g.extra.balloon) {
      g.extra.balloon.position.x = 0.02 + Math.sin(t * 1.3 + p.ph) * 0.04;
    }
    if (p.dog) {
      const dq = q + (0.16 * p.dir * 5) / p.rz,
        dp = walkPos(p, dq),
        da = walkPos(p, dq + 0.05 * p.dir),
        d = p.dog,
        df = t * 14 + p.ph;
      dp.x += Math.cos(dq) * 0.25;
      dp.z += Math.sin(dq) * 0.25;
      d.position.copy(dp);
      d.position.y += Math.abs(Math.sin(df)) * 0.02;
      d.rotation.y = Math.atan2(da.x - dp.x, da.z - dp.z);
      d.legs.forEach((l: THREE.Object3D, k: number) => (l.rotation.x = Math.sin(df + (k % 2 ? Math.PI : 0)) * 0.6));
      d.tail.rotation.z = Math.sin(t * 18) * 0.6;
      const hand = new THREE.Vector3();
      g.arms[1].getWorldPosition(hand);
      hand.y -= 0.15;
      const neck = d.position.clone();
      neck.y += 0.2;
      neck.addScaledVector(new THREE.Vector3(Math.sin(d.rotation.y), 0, Math.cos(d.rotation.y)), 0.12);
      const mid = hand.clone().add(neck).multiplyScalar(0.5),
        len = hand.distanceTo(neck);
      const lead = p.lead!;
      lead.position.copy(mid);
      lead.scale.y = len;
      lead.lookAt(neck);
      lead.rotateX(Math.PI / 2);
    }
  });
}

/** 每格畫面：行人、摩天輪、扭蛋機、銀行金幣、牛熊雕像、預測箭頭、熱氣球、設施名牌 */
export function centerTick(t: number): void {
  const w = fac.wheelObj;
  w.wheel.rotation.z = t * 0.25;
  w.cabs.forEach((c: THREE.Object3D) => (c.rotation.z = -t * 0.25));
  fac.gachaBalls.rotation.y = t * 0.6;
  fac.bankCoin.rotation.z = t * 1.5;
  const up = G.marketMood === 'bull';
  fac.bull.position.y = 0.5 + (up ? Math.abs(Math.sin(t * 4)) * 0.18 : 0);
  fac.bear.position.y = 0.5 + (!up ? Math.abs(Math.sin(t * 4)) * 0.18 : 0);
  fac.bull.rotation.z = up ? Math.sin(t * 8) * 0.06 : 0;
  fac.bear.rotation.z = !up ? Math.sin(t * 8) * 0.06 : 0;
  fac.arrows[0].position.y = 1.65 + Math.sin(t * 3) * 0.08;
  fac.arrows[1].position.y = 1.65 - Math.sin(t * 3) * 0.08;
  const bl = fac.balloon,
    a = t * 0.12;
  bl.position.set(Math.cos(a) * 3.2, 6.2 + Math.sin(t * 0.8) * 0.3, Math.sin(a) * 3.2);
  bl.rotation.y = -a;
  fac.balloonTag.position.set(bl.position.x, bl.position.y + 3.0, bl.position.z);
  walkersTick(t);
  // 標籤：可用時跳動、不可用時變淡
  ['wheel', 'gacha', 'bank', 'predict'].forEach((k, n) => {
    const f = fac[k];
    f.lb.position.y = f.baseY + Math.sin(t * 2.5 + n) * 0.12;
    f.lb.material.opacity = G.facReady(k) ? 1 : 0.45;
  });
  fac.balloonTag.material.opacity = G.facReady('balloon') ? 1 : 0.45;
  ((fac.balloon.children[0] as THREE.Mesh).material as THREE.Material).opacity = 1;
}

// 運河上的觀光遊船（船頭朝 +x）
/** 運河遊船與會動的零件（旗子、水波） */
export const boat = new THREE.Group(),
  boatParts = {} as { flag: THREE.Object3D; wake: THREE.Mesh };

{
  const outline = (k: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.7 * k, -0.26 * k);
    sh.lineTo(0.3 * k, -0.28 * k);
    sh.quadraticCurveTo(0.66 * k, -0.22 * k, 0.8 * k, 0);
    sh.quadraticCurveTo(0.66 * k, 0.22 * k, 0.3 * k, 0.28 * k);
    sh.lineTo(-0.7 * k, 0.26 * k);
    sh.quadraticCurveTo(-0.77 * k, 0, -0.7 * k, -0.26 * k);
    return sh;
  };
  const ext = (k: number, h: number, bev: boolean) => {
    const g = new THREE.ExtrudeGeometry(outline(k), {
      depth: h,
      bevelEnabled: bev,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 3,
      curveSegments: 16,
    });
    g.rotateX(-Math.PI / 2);
    return g;
  };
  const hull = new THREE.Mesh(ext(1, 0.13, true), M('#1d4ed8', { roughness: 0.35 }));
  hull.position.y = 0.0;
  boat.add(hull);
  const stripe = new THREE.Mesh(ext(1.015, 0.03, false), M('#e5484d'));
  stripe.position.y = 0.15;
  boat.add(stripe);
  const rim = new THREE.Mesh(ext(1.0, 0.07, true), M('#ffffff', { roughness: 0.3 }));
  rim.position.y = 0.18;
  boat.add(rim);
  const deck = new THREE.Mesh(
    new THREE.ShapeGeometry(outline(0.92)),
    M('#c8945a', {
      map: canvasTex(
        64,
        64,
        (x, w, h) => {
          x.fillStyle = '#c8945a';
          x.fillRect(0, 0, w, h);
          x.fillStyle = '#a8743f';
          for (let k = 0; k < 8; k++) x.fillRect(0, k * 8, w, 1.5);
        },
        4,
        2,
      ),
      roughness: 0.7,
    }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.276;
  boat.add(deck);
  // 船艙與窗戶
  const winTex = canvasTex(128, 32, (x, w, h) => {
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, w, h);
    for (let k = 0; k < 5; k++) {
      x.fillStyle = '#6cc4f0';
      x.beginPath();
      x.roundRect(6 + k * 24, 7, 18, 18, 5);
      x.fill();
      x.fillStyle = '#ffffffaa';
      x.fillRect(9 + k * 24, 10, 6, 5);
    }
  });
  winTex.wrapS = winTex.wrapT = THREE.ClampToEdgeWrapping;
  winTex.repeat.set(1, 1);
  const wall = M('#ffffff', { map: winTex, roughness: 0.4 }),
    plain = M('#ffffff', { roughness: 0.4 });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.2, 0.36), [plain, plain, plain, plain, wall, wall]);
  cabin.position.set(-0.12, 0.38, 0);
  boat.add(cabin);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.05, 0.44, 2, 0.02), M('#ff8a1f', { roughness: 0.45 }));
  roof.position.set(-0.12, 0.5, 0);
  boat.add(roof);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.3), M('#9fd8ff', { roughness: 0.05, metalness: 0.2 }));
  wind.position.set(0.22, 0.37, 0);
  wind.rotation.z = -0.35;
  boat.add(wind);
  // 頂層觀景台：欄杆、駕駛艙、桅桿與旗子
  const rail = M('#ffffff');
  [
    [-0.46, -0.2],
    [-0.46, 0.2],
    [0.2, -0.2],
    [0.2, 0.2],
    [-0.13, -0.2],
    [-0.13, 0.2],
  ].forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09), rail);
    p.position.set(x, 0.57, z);
    boat.add(p);
  });
  [-0.2, 0.2].forEach(z => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.66), rail);
    b.rotation.z = Math.PI / 2;
    b.position.set(-0.13, 0.61, z);
    boat.add(b);
  });
  const bridge = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.14, 0.24, 2, 0.03), M('#ffffff'));
  bridge.position.set(0.08, 0.6, 0);
  boat.add(bridge);
  const bwin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.2), M('#2b4a6b', { roughness: 0.05, metalness: 0.4 }));
  bwin.position.set(0.18, 0.62, 0);
  boat.add(bwin);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.42), M('#e2e8f0', { metalness: 0.5 }));
  mast.position.set(-0.4, 0.73, 0);
  boat.add(mast);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1, 4, 1), M('#ffc52e', { side: THREE.DoubleSide }));
  flag.position.set(-0.48, 0.88, 0);
  boat.add(flag);
  boatParts.flag = flag;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), M('#ff4d4d', { emissive: '#ff2d2d', emissiveIntensity: 1.5 }));
  lamp.position.set(-0.4, 0.95, 0);
  boat.add(lamp);
  // 救生圈、船頭欄杆與燈、乘客
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.016, 8, 16), M('#e5484d'));
  ring2.position.set(-0.3, 0.37, 0.185);
  boat.add(ring2);
  [
    [0.42, -0.16],
    [0.58, -0.09],
    [0.66, 0],
    [0.58, 0.09],
    [0.42, 0.16],
  ].forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.08), rail);
    p.position.set(x, 0.32, z);
    boat.add(p);
  });
  const bowLight = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M('#fff6c2', { emissive: '#ffe58a', emissiveIntensity: 1 }));
  bowLight.position.set(0.74, 0.3, 0);
  boat.add(bowLight);
  (
    [
      ['#3b82f6', -0.35, -0.08],
      ['#e5484d', -0.25, 0.08],
      ['#22b573', 0.0, -0.05],
    ] as [string, number, number][]
  ).forEach(([c, x, z]) => {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.04, 4, 8), M(c));
    b.position.set(x, 0.6, z);
    boat.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M('#ffd9b8'));
    h.position.set(x, 0.66, z);
    boat.add(h);
  });
  shadeAll(boat);
  // 船尾浪花
  const foam = canvasTex(128, 64, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,0.85)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(w, h * 0.3);
    x.lineTo(0, 0);
    x.lineTo(0, h);
    x.lineTo(w, h * 0.7);
    x.closePath();
    x.fill();
  });
  foam.wrapS = foam.wrapT = THREE.ClampToEdgeWrapping;
  foam.repeat.set(1, 1);
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.5),
    new THREE.MeshBasicMaterial({ map: foam, transparent: true, depthWrite: false }),
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(-1.25, 0.01, 0);
  wake.renderOrder = 2;
  boat.add(wake);
  boatParts.wake = wake;
  boat.scale.setScalar(1.25);
  scene.add(boat);
}
