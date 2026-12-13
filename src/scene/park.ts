// 中央金融樂園：可點擊的設施（摩天輪、扭蛋機、定存銀行、漲跌預測、熱氣球）與裝飾，
// 以及島角落的警察局、醫院、監獄
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, canvasTex, scene, shadeAll } from './core';
import { sign, stripeTex, textPlate, tree } from './buildings';
import { ISD, ISW, isA, isB } from './ground';

/** 島面高度 */
export const IY = 0.45;

/** 可點擊設施的 3D 物件與名牌 */
export interface FacilityTag {
  root: THREE.Object3D;
  lb: THREE.Sprite;
  baseY: number;
}
/** 樂園設施：會動的零件與各設施的名牌（wheel、gacha、bank、predict 等鍵為 FacilityTag） */
export interface Facilities {
  wheelObj: { wheel: THREE.Object3D; cabs: THREE.Object3D[] };
  gachaBalls: THREE.Object3D;
  bankCoin: THREE.Object3D;
  bull: THREE.Object3D;
  bear: THREE.Object3D;
  arrows: THREE.Object3D[];
  balloon: THREE.Group;
  balloonTag: THREE.Sprite;
  [key: string]: any;
}
/** clickables：滑鼠可點的物件；fac：設施零件與名牌 */
export const clickables: THREE.Object3D[] = [],
  fac = {} as Facilities;

/** 放到中央島上 (x, z) */
export function onIsland<T extends THREE.Object3D>(g: T, x: number, z: number, ry = 0): T {
  g.position.set(x, IY, z);
  g.rotation.y = ry;
  shadeAll(g);
  scene.add(g);
  return g;
}

/** 設施名牌 */
export function tagSprite(text: string, col: string): THREE.Sprite {
  const sp = sign(text, col);
  sp.scale.multiplyScalar(1.05);
  sp.renderOrder = 5;
  scene.add(sp);
  return sp;
}

/** 讓設施可點擊並加上名牌（key 對應 17-park-build 的設施規則） */
export function makeClickable(key: string, root: THREE.Object3D, labelText: string, col: string, labelY: number): void {
  const lb = tagSprite(labelText, col);
  lb.position.set(root.position.x, root.position.y + labelY, root.position.z);
  root.userData.key = key;
  lb.userData.key = key;
  clickables.push(root, lb);
  fac[key] = { root, lb, baseY: lb.position.y };
}

export function plateTex(text: string, bg: string): THREE.CanvasTexture {
  return textPlate(text, bg);
}

{
  const g = new THREE.Group(),
    steel = M('#f8fafc', { metalness: 0.3, roughness: 0.4 });
  [-0.55, 0.55].forEach(z =>
    [-1, 1].forEach(sx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.1), steel);
      leg.position.set(sx * 0.75, 1.45, z);
      leg.rotation.z = -sx * 0.27;
      g.add(leg);
    }),
  );
  const wheel = new THREE.Group();
  wheel.position.y = 2.9;
  [-0.4, 0.4].forEach(z => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 8, 40), M('#ff6fae'));
    rim.position.z = z;
    wheel.add(rim);
    for (let k = 0; k < 8; k++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.5), steel);
      sp.rotation.z = (k * Math.PI) / 8;
      sp.position.z = z;
      wheel.add(sp);
    }
  });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 16), M('#ffd23f', { metalness: 0.5 }));
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  const cabs = [],
    cols = ['#ff4d6d', '#ffd23f', '#3ddc84', '#4fc3ff', '#b57bff', '#ff8a1f', '#22d3ee', '#ff7eb6'];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2,
      cab = new THREE.Group();
    cab.position.set(Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0);
    const box = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.38, 0.5, 2, 0.08), M(cols[k]));
    box.position.y = -0.3;
    cab.add(box);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2), steel);
    rod.position.y = -0.08;
    cab.add(rod);
    wheel.add(cab);
    cabs.push(cab);
  }
  g.add(wheel);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 1.5), M('#e9e2d4'));
  base.position.y = 0.07;
  g.add(base);
  onIsland(g, isA.x, -3.5);
  fac.wheelObj = { wheel, cabs };
  makeClickable('wheel', g, '摩天輪 · 看全城', '#ff6fae', 5.3);
}

{
  const g = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.9, 0.8, 3, 0.1), M('#e5484d'));
  base.position.y = 0.45;
  g.add(base);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.24), M('#ffffff', { map: plateTex('扭蛋', '#ff8a1f') }));
  plate.position.set(0, 0.62, 0.41);
  g.add(plate);
  const slot = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 20), M('#ffd23f', { metalness: 0.6 }));
  slot.position.set(0, 0.3, 0.42);
  g.add(slot);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 24, 18),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, roughness: 0.05, clearcoat: 1 }),
  );
  dome.position.y = 1.32;
  g.add(dome);
  const balls = new THREE.Group();
  balls.position.y = 1.2;
  for (let k = 0; k < 14; k++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), M(['#ff4d6d', '#ffd23f', '#3ddc84', '#4fc3ff', '#b57bff'][k % 5]));
    b.position.set((Math.random() - 0.5) * 0.55, (Math.random() - 0.3) * 0.4, (Math.random() - 0.5) * 0.55);
    balls.add(b);
  }
  g.add(balls);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.16, 16), M('#e5484d'));
  cap.position.y = 1.82;
  g.add(cap);
  onIsland(g, isA.x - 1.2, 3.4, 0.3);
  fac.gachaBalls = balls;
  makeClickable('gacha', g, '扭蛋機 · $300', '#e5484d', 2.5);
}

{
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 1.2), M('#fff6e2'));
  body.position.y = 0.65;
  g.add(body);
  for (let k = 0; k < 4; k++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 12), M('#ffffff'));
    c.position.set(-0.6 + k * 0.4, 0.6, 0.66);
    g.add(c);
  }
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.1, 0.45, 4, 1), M('#ffb84d'));
  ped.rotation.y = Math.PI / 4;
  ped.scale.z = 0.7;
  ped.position.y = 1.52;
  g.add(ped);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), M('#ffffff', { map: plateTex('定存銀行', '#22b573') }));
  sg.position.set(0, 1.08, 0.62);
  g.add(sg);
  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 0.08, 24),
    M('#ffcf33', { metalness: 0.7, roughness: 0.25, emissive: '#b37a00', emissiveIntensity: 0.3 }),
  );
  coin.rotation.x = Math.PI / 2;
  coin.position.y = 2.15;
  g.add(coin);
  fac.bankCoin = coin;
  onIsland(g, isA.x + 1.3, 3.5, -0.3);
  makeClickable('bank', g, '定存銀行 · 日息 1%', '#22b573', 3.0);
}

/** 攤位 */
export function stall(x: number, z: number, text: string, col: string, ry: number): THREE.Group {
  const g = new THREE.Group();
  const ct = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.6), M('#fff7ea'));
  ct.position.y = 0.3;
  g.add(ct);
  [-0.5, 0.5].forEach(px => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1), M('#ffffff'));
    p.position.set(px, 0.85, 0.25);
    g.add(p);
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.9), M('#ffffff', { map: stripeTex(col) }));
  roof.position.set(0, 1.4, 0.1);
  roof.rotation.x = 0.2;
  g.add(roof);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.25), M('#ffffff', { map: plateTex(text, col) }));
  sg.position.set(0, 0.42, 0.31);
  g.add(sg);
  return onIsland(g, x, z, ry);
}

stall(isA.x - 2.0, -0.6, '雞排', '#ff8a1f', Math.PI / 2);

stall(isA.x - 2.0, 1.2, '珍奶', '#a0522d', Math.PI / 2);

stall(isB.x - 2.6, 4.1, '咖啡', '#6b4f33', 0);

stall(isB.x + 2.6, 4.1, '冰淇淋', '#ff7eb6', 0);

export function bull() {
  const g = new THREE.Group(),
    gold = M('#e8b33a', { metalness: 0.6, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.8, 8, 16), gold);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.9;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), gold);
  head.position.set(0.75, 1.0, 0);
  g.add(head);
  [-1, 1].forEach(s => {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.4, 10), M('#fff7e0'));
    h.position.set(0.82, 1.32, s * 0.22);
    h.rotation.z = -0.4;
    h.rotation.x = s * 0.5;
    g.add(h);
  });
  [
    [-0.45, -0.2],
    [-0.45, 0.2],
    [0.4, -0.2],
    [0.4, 0.2],
  ].forEach(([x, z]) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.55), gold);
    l.position.set(x, 0.38, z);
    g.add(l);
  });
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.5), gold);
  tail.position.set(-0.85, 1.1, 0);
  tail.rotation.z = 0.9;
  g.add(tail);
  return g;
}

export function bear() {
  const g = new THREE.Group(),
    fur = M('#6b4a35', { roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 14), fur);
  body.scale.set(1.3, 1, 1);
  body.position.y = 0.75;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), fur);
  head.position.set(0.65, 0.95, 0);
  g.add(head);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), M('#c9a27a'));
  snout.position.set(0.95, 0.9, 0);
  g.add(snout);
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), fur);
    e.position.set(0.6, 1.25, s * 0.22);
    g.add(e);
  });
  [
    [-0.4, -0.25],
    [-0.4, 0.25],
    [0.35, -0.25],
    [0.35, 0.25],
  ].forEach(([x, z]) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.4), fur);
    l.position.set(x, 0.22, z);
    g.add(l);
  });
  return g;
}

/** 雕像底座 */
export function pedestal(text: string, col: string): THREE.Group {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.5, 20), M('#f1ece3'));
  p.position.y = 0.25;
  g.add(p);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.22), M('#ffffff', { map: plateTex(text, col) }));
  pl.position.set(0, 0.28, 0.81);
  g.add(pl);
  return g;
}

{
  const gb = pedestal('多頭', '#e5484d'),
    b = bull();
  b.position.y = 0.5;
  b.rotation.y = -0.4;
  gb.add(b);
  onIsland(gb, isB.x - 2.1, -1.2, 0.35);
  const gr = pedestal('空頭', '#16a34a'),
    r = bear();
  r.position.y = 0.5;
  r.rotation.y = Math.PI + 0.4;
  gr.add(r);
  onIsland(gr, isB.x + 2.1, -1.2, -0.35);
  fac.bull = b;
  fac.bear = r;
}

{
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.3, 1.0, 0.9, 2, 0.08), M('#ffffff'));
  body.position.y = 0.5;
  g.add(body);
  const up = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 1.1), M('#e5484d'));
  up.position.set(-0.37, 1.25, 0.1);
  up.rotation.x = 0.2;
  g.add(up);
  const dn = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 1.1), M('#22b573'));
  dn.position.set(0.37, 1.25, 0.1);
  dn.rotation.x = 0.2;
  g.add(dn);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.3), M('#ffffff', { map: plateTex('漲跌預測', '#3b82f6') }));
  sg.position.set(0, 0.65, 0.46);
  g.add(sg);
  const arrowU = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 3), M('#e5484d', { emissive: '#e5484d', emissiveIntensity: 0.5 }));
  arrowU.position.set(-0.3, 1.65, 0);
  g.add(arrowU);
  const arrowD = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 3), M('#22b573', { emissive: '#22b573', emissiveIntensity: 0.5 }));
  arrowD.rotation.z = Math.PI;
  arrowD.position.set(0.3, 1.65, 0);
  g.add(arrowD);
  fac.arrows = [arrowU, arrowD];
  onIsland(g, isB.x, -0.9);
  makeClickable('predict', g, '漲跌預測', '#3b82f6', 2.15);
}

{
  const g = new THREE.Group();
  const st = canvasTex(256, 64, (x, w, h) => {
    const c = ['#ff4d6d', '#ffd23f', '#3ddc84', '#4fc3ff', '#b57bff', '#ff8a1f'];
    for (let k = 0; k < 12; k++) {
      x.fillStyle = c[k % 6];
      x.fillRect((k * w) / 12, 0, w / 12, h);
    }
  });
  st.repeat.set(1, 1);
  const env = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 18), M('#ffffff', { map: st }));
  env.scale.set(1, 1.2, 1);
  env.position.y = 1.5;
  g.add(env);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.4, 16), M('#ffd23f'));
  neck.position.y = 0.5;
  g.add(neck);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.45), M('#a0522d'));
  basket.position.y = -0.15;
  g.add(basket);
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].forEach(([a, b]) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6), M('#5a3b22'));
    r.position.set(a * 0.2, 0.15, b * 0.2);
    g.add(r);
  });
  const gift = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), M('#e5484d'));
  gift.position.y = 0.1;
  g.add(gift);
  shadeAll(g);
  scene.add(g);
  fac.balloon = g;
  const lb = tagSprite('熱氣球好禮', '#ff8a1f');
  g.userData.key = 'balloon';
  lb.userData.key = 'balloon';
  clickables.push(g, lb);
  fac.balloonTag = lb;
}

/** 長椅 */
export function bench(x: number, z: number, ry: number): void {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.3), M('#a0522d'));
  s.position.y = 0.32;
  g.add(s);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.05), M('#a0522d'));
  b.position.set(0, 0.5, -0.14);
  g.add(b);
  [-0.38, 0.38].forEach(px => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.28), M('#4a5a6a'));
    l.position.set(px, 0.15, 0);
    g.add(l);
  });
  onIsland(g, x, z, ry);
}

bench(isB.x - 1.0, 2.2, 0);

bench(isB.x + 1.0, 2.2, 0);

bench(isA.x + 0.9, 0.3, -Math.PI / 2);

/** 花圃 */
export function flowers(x: number, z: number, w: number, d: number): void {
  const g = new THREE.Group();
  const soil = new THREE.Mesh(new RoundedBoxGeometry(w, 0.16, d, 2, 0.05), M('#8b5a2b'));
  soil.position.y = 0.08;
  g.add(soil);
  for (let k = 0; k < w * d * 14; k++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M(['#ff4d6d', '#ffd23f', '#ffffff', '#b57bff', '#ff8a1f'][k % 5]));
    f.position.set((Math.random() - 0.5) * (w - 0.15), 0.2, (Math.random() - 0.5) * (d - 0.15));
    g.add(f);
  }
  onIsland(g, x, z);
}

flowers(isB.x, 1.1, 1.6, 0.5);

flowers(isA.x - 0.2, -1.3, 1.2, 0.45);

flowers(isA.x + 1.9, -0.6, 0.5, 1.4);

[
  [isA.x - 2.2, -4.6],
  [isA.x + 2.2, -4.6],
  [isA.x + 2.2, 4.9],
  [isB.x - 3.2, -4.8],
  [isB.x + 3.2, -4.8],
  [isB.x - 3.3, 1.8],
  [isB.x + 3.3, 1.8],
  [isB.x, 4.9],
].forEach(([x, z]) => tree(x, z, 0.8, undefined, 'park'));

/** civicAnim：每格畫面要執行的動畫（警燈等）；civicObjs：島上的公共建築 */
export const civicAnim: ((t: number) => void)[] = [],
  civicObjs: THREE.Object3D[] = [];

/** 畫文字的招牌貼圖 */
export function facadeTex(txt: string, bg: string, fg: string, w = 256, h = 64): THREE.CanvasTexture {
  return canvasTex(
    w,
    h,
    x => {
      x.fillStyle = bg;
      x.fillRect(0, 0, w, h);
      x.fillStyle = fg;
      x.font = `900 ${h * 0.56}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(txt, w / 2, h / 2 + 2);
    },
    1,
    1,
  );
}

/** 一排窗戶 */
export function winRow(g: THREE.Object3D, w: number, y: number, z: number, n: number, col = '#9fd8ff'): void {
  const m = M(col, { roughness: 0.1, metalness: 0.3, emissive: '#bfe6ff', emissiveIntensity: 0.12 });
  for (let k = 0; k < n; k++) {
    const a = new THREE.Mesh(new THREE.BoxGeometry((w / n) * 0.55, 0.32, 0.03), m);
    a.position.set(-w / 2 + ((k + 0.5) * w) / n, y, z);
    g.add(a);
  }
}

/** 警車／救護車 */
export function car(body: string, stripe: string): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.32, 0.55, 2, 0.08), M(body));
  b.position.y = 0.26;
  g.add(b);
  const c = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.26, 0.5, 2, 0.08), M(body));
  c.position.set(-0.05, 0.5, 0);
  g.add(c);
  const gl = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.52), M('#2b4a6b', { roughness: 0.05, metalness: 0.4 }));
  gl.position.set(-0.05, 0.52, 0);
  g.add(gl);
  const st = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.57), M(stripe));
  st.position.y = 0.28;
  g.add(st);
  [
    [-0.32, 0.27],
    [0.32, 0.27],
    [-0.32, -0.27],
    [0.32, -0.27],
  ].forEach(([x, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14), M('#222'));
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.12, z);
    g.add(w);
  });
  return g;
}

/** 會閃的警示燈 */
export function siren(g: THREE.Object3D, x: number, y: number, z: number): void {
  const r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.12), M('#ff2d2d', { emissive: '#ff2d2d', emissiveIntensity: 1 })),
    b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.12), M('#2d6bff', { emissive: '#2d6bff', emissiveIntensity: 1 }));
  r.position.set(x, y, z - 0.07);
  b.position.set(x, y, z + 0.07);
  g.add(r, b);
  civicAnim.push(t => {
    const on = Math.sin(t * 9) > 0;
    r.material.emissiveIntensity = on ? 2 : 0.1;
    b.material.emissiveIntensity = on ? 0.1 : 2;
  });
}

export function policeModel() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.16, 3.2, 2, 0.05), M('#d9dde3'));
  base.position.y = 0.08;
  g.add(base);
  const body = new THREE.Mesh(new RoundedBoxGeometry(3.2, 1.9, 1.8, 3, 0.08), M('#f4f6f9', { roughness: 0.6 }));
  body.position.set(0, 1.1, -0.4);
  g.add(body);
  const band = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.22, 1.84), M('#2f6fe4'));
  band.position.set(0, 1.12, -0.4);
  g.add(band);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 2.0), M('#1e3a8a'));
  roof.position.set(0, 2.1, -0.4);
  g.add(roof);
  winRow(g, 2.8, 1.6, 0.51, 5);
  winRow(g, 2.8, 0.7, 0.51, 5);
  const sg = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.42, 0.06),
    M('#ffffff', { map: facadeTex('警察局 POLICE', '#1e3a8a', '#ffffff') }),
  );
  sg.position.set(0, 2.42, 0.4);
  g.add(sg);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.05), M('#1e3a8a'));
  door.position.set(0, 0.5, 0.52);
  g.add(door);
  const lampP = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), M('#2f6fe4', { emissive: '#4f8cff', emissiveIntensity: 0.8 }));
  lampP.position.set(0.55, 1.0, 0.56);
  g.add(lampP);
  siren(g, 0, 2.22, -0.4);
  const flag = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6), M('#ffffff'));
  flag.position.set(-1.8, 0.9, 0.9);
  g.add(flag);
  const c1 = car('#ffffff', '#2f6fe4');
  c1.position.set(1.0, 0.16, 1.05);
  g.add(c1);
  siren(c1, -0.05, 0.69, 0);
  const c2 = car('#ffffff', '#2f6fe4');
  c2.position.set(-0.6, 0.16, 1.05);
  c2.rotation.y = 0.15;
  g.add(c2);
  return g;
}

export function hospitalModel() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(4.6, 0.16, 3.4, 2, 0.05), M('#d9dde3'));
  base.position.y = 0.08;
  g.add(base);
  const mid = new THREE.Mesh(new RoundedBoxGeometry(1.8, 3.2, 1.7, 3, 0.08), M('#ffffff', { roughness: 0.5 }));
  mid.position.set(0, 1.76, -0.4);
  g.add(mid);
  [-1.6, 1.6].forEach(x => {
    const w = new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.9, 1.5, 3, 0.08), M('#eef6ff', { roughness: 0.5 }));
    w.position.set(x, 1.1, -0.35);
    g.add(w);
    const ww = new THREE.Group();
    winRow(ww, 1.2, 1.5, 0.41, 3, '#a7e3ff');
    winRow(ww, 1.2, 0.8, 0.41, 3, '#a7e3ff');
    ww.position.x = x;
    g.add(ww);
  });
  winRow(g, 1.5, 2.9, 0.47, 3, '#a7e3ff');
  winRow(g, 1.5, 2.2, 0.47, 3, '#a7e3ff');
  winRow(g, 1.5, 1.5, 0.47, 3, '#a7e3ff');
  const cr = new THREE.Group();
  [
    [0.62, 0.2],
    [0.2, 0.62],
  ].forEach(([a, b]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, 0.08), M('#e5484d', { emissive: '#ff3344', emissiveIntensity: 0.4 }));
    cr.add(m);
  });
  cr.position.set(0, 3.85, 0.1);
  g.add(cr);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 28), M('#4b5563'));
  pad.position.set(0, 3.39, -0.4);
  g.add(pad);
  const H1 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    M('#ffffff', { map: facadeTex('H', '#4b5563', '#ffffff', 64, 64), transparent: false }),
  );
  H1.rotation.x = -Math.PI / 2;
  H1.position.set(0, 3.43, -0.4);
  g.add(H1);
  const sg = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.38, 0.06),
    M('#ffffff', { map: facadeTex('醫院 HOSPITAL', '#ffffff', '#e5484d') }),
  );
  sg.position.set(0, 0.95, 0.48);
  g.add(sg);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.05), M('#8fd3ff', { roughness: 0.05 }));
  door.position.set(0, 0.42, 0.47);
  g.add(door);
  const amb = car('#ffffff', '#e5484d');
  amb.scale.set(1.15, 1.25, 1.1);
  amb.position.set(1.4, 0.16, 1.15);
  g.add(amb);
  siren(amb, -0.05, 0.69, 0);
  return g;
}

export function jailModel() {
  const g = new THREE.Group(),
    wallM = M('#a3abb5', { roughness: 0.9 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.16, 3.6, 2, 0.05), M('#8f9aa5'));
  base.position.y = 0.08;
  g.add(base);
  [
    [0, -1.65, 4.2, 0.2],
    [0, 1.65, 4.2, 0.2],
    [-2.0, 0, 0.2, 3.3],
    [2.0, 0, 0.2, 3.3],
  ].forEach(([x, z, w, d], k) => {
    if (k === 1) {
      [-1.35, 1.35].forEach(xx => {
        const s2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.2), wallM);
        s2.position.set(xx, 0.66, z);
        g.add(s2);
      });
      return;
    }
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, d), wallM);
    m.position.set(x, 0.66, z);
    g.add(m);
  });
  const gate = new THREE.Group();
  for (let k = 0; k < 7; k++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95), M('#374151', { metalness: 0.6 }));
    b.position.set(-0.6 + k * 0.2, 0.64, 1.65);
    gate.add(b);
  }
  g.add(gate);
  const wire = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 4, 8), M('#6b7280'));
  for (let k = 0; k < 20; k++) {
    const w2 = wire.clone();
    w2.position.set(-2 + k * 0.21, 1.22, -1.65);
    g.add(w2);
  }
  const cell = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.5, 1.3, 2, 0.05), M('#d1d5db'));
  cell.position.set(0, 0.9, -0.5);
  g.add(cell);
  const rf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.5), M('#4b5563'));
  rf.position.set(0, 1.7, -0.5);
  g.add(rf);
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < 4; k++) {
      const w3 = new THREE.Group(),
        x0 = -0.75 + k * 0.5,
        y0 = 0.6 + r * 0.55;
      const bg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.02), M('#1f2937'));
      bg.position.set(x0, y0, 0.16);
      w3.add(bg);
      for (let b = 0; b < 3; b++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.3, 0.03), M('#9ca3af', { metalness: 0.6 }));
        bar.position.set(x0 - 0.08 + b * 0.08, y0, 0.18);
        w3.add(bar);
      }
      g.add(w3);
    }
  const sg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.05), M('#ffffff', { map: facadeTex('監獄 JAIL', '#374151', '#ffd23f') }));
  sg.position.set(0, 1.42, 0.17);
  g.add(sg);
  [
    [-2, -1.65],
    [2, -1.65],
    [-2, 1.65],
    [2, 1.65],
  ].forEach(([x, z], k) => {
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 2.0, 10), wallM);
    tw.position.set(x, 1.1, z);
    g.add(tw);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.4, 10), M('#6b7280'));
    top.position.set(x, 2.3, z);
    g.add(top);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.4, 10), M('#374151'));
    cap.position.set(x, 2.7, z);
    g.add(cap);
    if (k === 3) {
      const sp = new THREE.Group();
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 3.2, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: '#fff6b0', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
      );
      beam.rotation.z = Math.PI / 2 + 0.45;
      beam.position.set(1.5, -0.7, 0);
      sp.add(beam);
      sp.position.set(x, 2.35, z);
      g.add(sp);
      civicAnim.push((t: number) => (sp.rotation.y = t * 0.8));
    }
  });
  return g;
}

{
  const AX = ISW - 3.0,
    AZ = ISD - 2.8;
  const put = (g: THREE.Object3D, is: THREE.Vector3, sx: number, sz: number, ry: number) => {
    const o = onIsland(g, is.x + sx * AX, sz * AZ, ry);
    civicObjs.push(o);
    return o;
  };
  put(jailModel(), isB, 1, -1, Math.PI / 2 + 0.6); // 右上：監獄（轉角格 jail）
  put(hospitalModel(), isB, 1, 1, Math.PI / 2 - 0.6); // 右下：醫院
  put(policeModel(), isA, -1, 1, -Math.PI / 2 + 0.6); // 左下：警察局
  // 島上其餘空地：花圃與樹叢
  (
    [
      [isA, -1, -1],
      [isA, 1, -1],
      [isA, 1, 1],
      [isB, -1, -1],
      [isB, -1, 1],
    ] as [THREE.Vector3, number, number][]
  ).forEach(([is, sx, sz]) => {
    const cx = is.x + sx * (ISW - 2.3),
      cz = sz * (ISD - 2.4);
    flowers(cx, cz, 1.6, 0.6);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 6.28,
        r = 1.5 + (k % 2) * 0.6;
      tree(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.7 + (k % 3) * 0.1, undefined, 'park');
    }
  });
  for (let k = 0; k < 26; k++) {
    const is = k % 2 ? isA : isB,
      x = is.x + (Math.random() * 2 - 1) * (ISW - 0.8),
      z = (Math.random() < 0.5 ? -1 : 1) * (5.6 + Math.random() * (ISD - 6.4));
    if (civicObjs.some(o => Math.hypot(o.position.x - x, o.position.z - z) < 2.8)) continue;
    tree(x, z, 0.65 + Math.random() * 0.3, undefined, 'park');
  }
}
