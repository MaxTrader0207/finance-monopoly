// 建築：公司格旁的店面／辦公大樓／百貨公司／摩天大樓、董事長旗子、樹、路燈、外圍住宅、雲、飛鳥
// 以及 3D 文字標籤的螢幕尺寸上限（鏡頭拉近時標籤不會變得超大）
import * as THREE from 'three';
import type { CompanyId } from '../core/types';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, add, blob, canvasTex, mergeLocal, rnd, scene, shadeAll } from './core';
import { BT, BTYPE, COMP, IND } from '../market/companies';
import { tween } from '../core/util';
import { H, HXE, HZE, W, outward, tiles, wp } from '../board/layout';
import { HX, HZ } from './ground';

/** flags：董事長旗子（會飄動）；spinners：會轉的零件；blinkers：會閃的燈（不合併網格） */
export const flags: THREE.Mesh[] = [],
  spinners: THREE.Object3D[] = [],
  blinkers: THREE.Object3D[] = [];

/** 在建築四面貼一排排窗戶 */
export function windows(g: THREE.Object3D, w: number, h: number, d: number, y0: number, floors: number, col = '#cfeeff'): void {
  const m = M(col, { emissive: '#ffffff', emissiveIntensity: 0.15, roughness: 0.2, metalness: 0.2 });
  for (let f = 0; f < floors; f++)
    for (let k = 0; k < 3; k++) {
      const yy = y0 + (f + 0.6) * (h / floors);
      const a = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, (h / floors) * 0.45, 0.02), m);
      a.position.set((k - 1) * w * 0.3, yy, d / 2 + 0.01);
      g.add(a);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, (h / floors) * 0.45, d * 0.2), m);
      b.position.set(w / 2 + 0.01, yy, (k - 1) * d * 0.3);
      g.add(b);
      const c2 = b.clone();
      c2.position.x = -w / 2 - 0.01;
      g.add(c2);
    }
}

/** 通用大樓（依產業配色與裝飾，lv＝樓高等級） */
export function building(ind: string, lv: number): THREE.Group {
  const g = new THREE.Group(),
    [col] = IND[ind];
  {
    const pad = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.16, 1.5, 2, 0.05), M('#e9e2d4'));
    pad.position.y = 0.08;
    g.add(pad);
  }
  if (ind === 'semi') {
    const h = 1.1 + lv * 0.65;
    const b = new THREE.Mesh(new RoundedBoxGeometry(1.0, h, 1.0, 3, 0.08), M(col, { roughness: 0.25, metalness: 0.3 }));
    b.position.y = 0.16 + h / 2;
    g.add(b);
    windows(g, 1.0, h - 0.2, 1.0, 0.2, Math.round(h / 0.35), '#e8fbff');
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7), M('#dfe6ee'));
    ant.position.y = 0.16 + h + 0.35;
    g.add(ant);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), M('#ff4d4d', { emissive: '#ff2d2d', emissiveIntensity: 1.5 }));
    l.position.y = 0.16 + h + 0.72;
    g.add(l);
    blinkers.push(l);
  } else if (ind === 'fin') {
    const h = 0.8 + lv * 0.35;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.15, h, 1.0), M('#fff6e2'));
    b.position.y = 0.16 + h / 2;
    g.add(b);
    for (let k = 0; k < 4; k++) {
      const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, h * 0.85, 12), M('#ffffff'));
      cl.position.set(-0.42 + k * 0.28, 0.16 + h * 0.45, 0.58);
      g.add(cl);
    }
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.75, 0.4, 4, 1), M(col));
    ped.rotation.y = Math.PI / 4;
    ped.scale.z = 0.8;
    ped.position.y = 0.16 + h + 0.2;
    g.add(ped);
    if (lv >= 2) {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        M('#ffd23f', { metalness: 0.6, roughness: 0.25 }),
      );
      dome.position.y = 0.16 + h + 0.32;
      g.add(dome);
    }
    windows(g, 1.15, h - 0.25, 1.0, 0.2, Math.max(1, lv), '#7ec8ff');
  } else if (ind === 'energy') {
    const h = 0.7 + lv * 0.3;
    const b = new THREE.Mesh(new RoundedBoxGeometry(1.2, h, 0.95, 2, 0.05), M('#f2f2ea'));
    b.position.y = 0.16 + h / 2;
    g.add(b);
    for (let k = 0; k < 2; k++) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.3, 0.95), M(col));
      r.position.set(-0.3 + k * 0.6, 0.16 + h + 0.1, 0);
      r.rotation.z = 0.35;
      g.add(r);
    }
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.8 + lv * 0.2, 12), M('#d9534f'));
    ch.position.set(0.42, 0.16 + h + 0.4, -0.25);
    g.add(ch);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.6), M('#ffffff'));
    mast.position.set(-0.55, 0.96, 0.55);
    g.add(mast);
    const rot = new THREE.Group();
    rot.position.set(-0.55, 1.78, 0.62);
    for (let k = 0; k < 3; k++) {
      const arm = new THREE.Group();
      arm.rotation.z = (k * Math.PI * 2) / 3;
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.02), M('#ffffff'));
      bl.position.y = 0.3;
      arm.add(bl);
      rot.add(arm);
    }
    g.add(rot);
    spinners.push(rot);
    windows(g, 1.2, h - 0.2, 0.95, 0.2, 1, '#bfe9ff');
  } else {
    const h = 0.9 + lv * 0.5;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, h, 28), M(col, { roughness: 0.4 }));
    b.position.y = 0.16 + h / 2;
    g.add(b);
    for (let f = 0; f < Math.round(h / 0.32); f++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.035, 8, 32),
        M('#d8f3ff', { emissive: '#ffffff', emissiveIntensity: 0.2 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.35 + f * 0.32;
      g.add(ring);
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M('#ffffff', { roughness: 0.2 }));
    dome.position.y = 0.16 + h;
    g.add(dome);
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 20, 10, 0, Math.PI * 2, 0, Math.PI / 3),
      M('#e8eef5', { side: THREE.DoubleSide }),
    );
    dish.rotation.x = -2.2;
    dish.position.set(0.15, 0.16 + h + 0.55, 0.1);
    g.add(dish);
    spinners.push(dish);
  }
  shadeAll(g);
  return g;
}

// 3D 文字標籤的螢幕尺寸上限：鏡頭拉近時不會變得超大（px＝標籤在畫面上的最大高度）
interface CapEntry {
  sp: THREE.Sprite;
  /** 畫面上的最大高度（px） */
  px: number;
  keep: THREE.Vector3;
  on?: boolean;
}
export const CAPS: CapEntry[] = [],
  _cv1 = new THREE.Vector3(),
  _cv2 = new THREE.Vector3();

/** 登記一個 3D 文字標籤：在畫面上最高 px 像素 */
export const capSp = <T extends THREE.Sprite>(sp: T, px: number): T => {
  if (CAPS.length > 400) for (let j = CAPS.length - 1; j >= 0; j--) if (!CAPS[j].sp.parent) CAPS.splice(j, 1);
  CAPS.push({ sp, px, keep: new THREE.Vector3() });
  return sp;
};

/** 每格畫面渲染前：把太大的標籤縮小（renderer.render 之後要呼叫 capRestore 還原） */
export function capApply(cam: THREE.PerspectiveCamera): void {
  const k = innerHeight / (2 * Math.tan((cam.fov * Math.PI) / 360)),
    sm = Math.min(1, Math.max(0.6, innerHeight / 820));
  for (let j = CAPS.length - 1; j >= 0; j--) {
    const c = CAPS[j],
      sp = c.sp;
    if (!sp.parent) {
      CAPS.splice(j, 1);
      continue;
    }
    c.keep.copy(sp.scale);
    c.on = false;
    if (!sp.visible) continue;
    sp.getWorldPosition(_cv1);
    const d = Math.max(0.1, _cv1.distanceTo(cam.position));
    sp.parent!.getWorldScale(_cv2);
    const px = (sp.scale.y * _cv2.y * k) / d,
      mx = c.px * sm;
    if (px > mx) {
      sp.scale.multiplyScalar(mx / px);
      c.on = true;
    }
  }
}

export function capRestore(): void {
  for (const c of CAPS) if (c.on) c.sp.scale.copy(c.keep);
}

/** 建築頂上的名牌（公司名・建築種類） */
export function sign(text: string, col: string): THREE.Sprite {
  const c = document.createElement('canvas');
  const x = c.getContext('2d')!;
  const F = '900 46px "Noto Sans TC","PingFang TC",sans-serif';
  x.font = F;
  const w = Math.ceil(x.measureText(text).width) + 44;
  c.width = w;
  c.height = 72;
  x.font = F;
  x.fillStyle = '#fff';
  x.beginPath();
  x.roundRect(3, 3, w - 6, 66, 33);
  x.fill();
  x.lineWidth = 6;
  x.strokeStyle = col;
  x.stroke();
  x.fillStyle = '#3a2412';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, w / 2, 38);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  sp.scale.set((w / 72) * 0.38, 0.38, 1);
  return capSp(sp, 24);
}

export const STRIPE: Record<string, THREE.CanvasTexture> = {};

/** 條紋遮陽棚貼圖（同色共用） */
export const stripeTex = (col: string): THREE.CanvasTexture =>
  STRIPE[col] ||
  (STRIPE[col] = canvasTex(64, 16, (x, w, h) => {
    for (let i = 0; i < 8; i++) {
      x.fillStyle = i % 2 ? '#ffffff' : col;
      x.fillRect(i * 8, 0, 8, h);
    }
  }));

export const MALLTEX = canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#9fd3f5';
  x.fillRect(0, 12, w, 34);
  x.fillStyle = '#ffffff';
  for (let k = 0; k < 4; k++) x.fillRect(k * 16, 12, 2, 34);
  x.fillStyle = '#e8e0d0';
  x.fillRect(0, 50, w, 6);
});

export const GLASSTEX = canvasTex(32, 64, (x, w, h) => {
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#d8ecff';
  x.fillRect(2, 2, 28, 26);
  x.fillRect(2, 34, 28, 26);
  x.fillStyle = '#ffffffcc';
  x.fillRect(4, 4, 8, 6);
  x.fillRect(4, 36, 8, 6);
});

export const signTexCache: Record<string, THREE.CanvasTexture> = {};

/** 文字招牌貼圖（同文字同底色共用） */
export function textPlate(text: string, bg: string, fg = '#ffffff'): THREE.CanvasTexture {
  const key = text + bg;
  if (signTexCache[key]) return signTexCache[key];
  const t = canvasTex(256, 80, (x, w, h) => {
    x.fillStyle = bg;
    x.beginPath();
    x.roundRect(2, 2, w - 4, h - 4, 18);
    x.fill();
    x.lineWidth = 6;
    x.strokeStyle = '#ffffff';
    x.stroke();
    x.fillStyle = fg;
    x.font = '900 46px "Noto Sans TC","PingFang TC",sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, w / 2, h / 2 + 2);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1, 1);
  return (signTexCache[key] = t);
}

/** 建築底座 */
export function pad(g: THREE.Object3D): void {
  const m = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.16, 1.5, 2, 0.05), M('#e9e2d4'));
  m.position.y = 0.08;
  g.add(m);
}

/** 店面 */
export function shopModel(ind: string): THREE.Group {
  const g = new THREE.Group(),
    [col] = IND[ind];
  pad(g);
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.75, 0.95, 2, 0.05), M('#fff7ea'));
  body.position.y = 0.16 + 0.375;
  g.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 1.05), M(col));
  roof.position.y = 0.96;
  g.add(roof);
  const aw = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.42), M('#ffffff', { map: stripeTex(col) }));
  aw.position.set(0, 0.68, 0.62);
  aw.rotation.x = 0.38;
  g.add(aw);
  const win = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.36, 0.02),
    M('#bfe6ff', { roughness: 0.1, emissive: '#ffffff', emissiveIntensity: 0.15 }),
  );
  win.position.set(-0.12, 0.4, 0.485);
  g.add(win);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.02), M('#8b5a2b'));
  door.position.set(0.38, 0.37, 0.485);
  g.add(door);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28), M('#ffffff', { map: textPlate('商店', col) }));
  sg.position.set(0, 1.12, 0.47);
  g.add(sg);
  [
    [-0.45, 0.62],
    [0.45, 0.62],
  ].forEach(([x, z]) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.14, 10), M('#c2703d'));
    pot.position.set(x, 0.23, z + 0.12);
    g.add(pot);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), M('#3fb66a'));
    bush.position.set(x, 0.36, z + 0.12);
    g.add(bush);
  });
  return g;
}

/** 百貨公司 */
export function mallModel(ind: string): THREE.Group {
  const g = new THREE.Group(),
    [col] = IND[ind];
  pad(g);
  const t1 = MALLTEX.clone();
  t1.needsUpdate = true;
  t1.repeat.set(4, 3);
  const wall = M('#ffffff', { map: t1, roughness: 0.5 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.35, 1.25), [wall, wall, M('#f1ece3'), M('#f1ece3'), wall, wall]);
  b1.position.y = 0.16 + 0.675;
  g.add(b1);
  [0.55, 1.0, 1.45].forEach(y => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.07, 1.29), M(col));
    band.position.y = y;
    g.add(band);
  });
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 0.9), M(col, { roughness: 0.4 }));
  b2.position.y = 1.51 + 0.225;
  g.add(b2);
  const sg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.38),
    M('#ffffff', {
      map: textPlate('百貨公司', '#e5484d'),
      emissive: '#ffffff',
      emissiveIntensity: 0.15,
      emissiveMap: textPlate('百貨公司', '#e5484d'),
    }),
  );
  sg.position.set(0, 1.25, 0.64);
  g.add(sg);
  const can = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.4), M('#ffffff', { map: stripeTex('#e5484d') }));
  can.position.set(0, 0.52, 0.8);
  g.add(can);
  [-0.35, 0.35].forEach(x => {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36), M('#ffffff'));
    pl.position.set(x, 0.34, 0.98);
    g.add(pl);
  });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.02), M('#7fd0ff', { roughness: 0.1 }));
  door.position.set(0, 0.34, 0.63);
  g.add(door);
  [-0.55, 0.55].forEach(x => {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6), M('#ffffff'));
    pl.position.set(x, 2.25, 0.3);
    g.add(pl);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.16), M(x < 0 ? '#ffc52e' : col, { side: THREE.DoubleSide }));
    fl.position.set(x + 0.13, 2.45, 0.3);
    g.add(fl);
  });
  return g;
}

/** 摩天大樓 */
export function towerModel(ind: string): THREE.Group {
  const g = new THREE.Group(),
    [col] = IND[ind];
  pad(g);
  const h = 3.4,
    t1 = GLASSTEX.clone();
  t1.needsUpdate = true;
  t1.repeat.set(3, 10);
  const glass = M(col, { map: t1, roughness: 0.15, metalness: 0.35 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.05, h, 1.05), [glass, glass, M('#e2e8f0'), M('#e2e8f0'), glass, glass]);
  b1.position.y = 0.16 + h / 2;
  g.add(b1);
  [0.16 + 0.05, 0.16 + h * 0.5, 0.16 + h].forEach(y => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 1.12), M('#f8fafc'));
    r.position.y = y;
    g.add(r);
  });
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), glass);
  b2.position.y = 0.16 + h + 0.35;
  g.add(b2);
  const b3 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.35, 8), M('#f8fafc'));
  b3.position.y = 0.16 + h + 0.87;
  g.add(b3);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 0.9, 8), M('#e2e8f0', { metalness: 0.6, roughness: 0.3 }));
  sp.position.y = 0.16 + h + 1.5;
  g.add(sp);
  const bc = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), M('#ff4d4d', { emissive: '#ff2d2d', emissiveIntensity: 1.5 }));
  bc.position.y = 0.16 + h + 1.98;
  g.add(bc);
  blinkers.push(bc);
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.04), M('#ffe9a8', { emissive: '#ffd36a', emissiveIntensity: 0.4 }));
  lobby.position.set(0, 0.36, 0.53);
  g.add(lobby);
  return g;
}

/** 依公司目前的建築等級建立模型 */
export function modelFor(id: CompanyId): THREE.Group {
  const ind = COMP[id][1],
    k = BT[BTYPE[id]].k;
  return k === 'shop' ? shopModel(ind) : k === 'mall' ? mallModel(ind) : k === 'tower' ? towerModel(ind) : building(ind, 2);
}

/** flagOf：每家公司的董事長旗子；bldOf：每家公司的建築位置、朝向與目前的模型 */
export const flagOf: { pole: THREE.Mesh; f: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> }[] = [],
  bldOf: { p: THREE.Vector3; rot: number; g?: THREE.Group; sp?: THREE.Sprite }[] = [];

/** 放上（或換掉）公司 id 的建築與名牌；fx＝播放長高動畫 */
export function placeBuilding(id: CompanyId, fx?: boolean): void {
  const o = bldOf[id];
  if (o.g) {
    scene.remove(o.g);
    scene.remove(o.sp!);
  }
  const g = modelFor(id);
  shadeAll(g);
  mergeLocal(g, new Set(blinkers));
  g.position.copy(o.p);
  g.rotation.y = o.rot;
  scene.add(g);
  const top = new THREE.Box3().setFromObject(g).max.y;
  const sp = sign(COMP[id][0] + ' · ' + BT[BTYPE[id]].name, IND[COMP[id][1]][0]);
  sp.position.set(o.p.x, top + 0.35, o.p.z);
  scene.add(sp);
  o.g = g;
  o.sp = sp;
  if (fx) {
    g.scale.set(1, 0.01, 1);
    tween(600, k => (g.scale.y = 0.01 + 0.99 * (1 - Math.pow(1 - k, 3))));
  }
}

tiles.forEach(tl => {
  if (!/^c\d/.test(tl.t)) return;
  const id = +tl.t.slice(1),
    [ox, oy] = outward(tl.xy);
  const p = wp(tl.xy[0] + ox * 1.05, tl.xy[1] + oy * 1.05);
  const rot = Math.atan2(-ox, -oy); // 正面朝向棋盤
  bldOf[id] = { p, rot };
  const sb = blob(1.15, 0.02, 0.8);
  sb.position.set(p.x, 0.02, p.z);
  scene.add(sb);
  const fp = p.clone().add(new THREE.Vector3(oy ? 0.62 : -0.62 * ox, 0, ox ? 0.62 : -0.62 * oy));
  const pole = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1), M('#ffffff')), fp.x, 0.55, fp.z);
  const f = add(
    new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.28, 6, 1), M('#ffffff', { side: THREE.DoubleSide })),
    fp.x + 0.22,
    0.95,
    fp.z,
  );
  flags.push(f);
  flagOf[id] = { pole, f };
  pole.visible = f.visible = false;
});

/** 樹 */
export function tree(x: number, z: number, s = 1, p: THREE.Object3D = scene): THREE.Group {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 0.5 * s), M('#9a6233'));
  t.position.y = 0.25 * s;
  g.add(t);
  [
    [0, 0.65, 0.36],
    [0.2, 0.85, 0.26],
    [-0.18, 0.82, 0.25],
    [0, 1.05, 0.22],
  ].forEach(([dx, dy, r], k) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r * s, 18, 14), M(k % 2 ? '#4cc35f' : '#36a853', { roughness: 0.85 }));
    b.position.set(dx * s, dy * s, (k - 1.5) * 0.05 * s);
    g.add(b);
  });
  shadeAll(g);
  g.add(blob(0.5 * s, 0.02, 0.7));
  const inHole = Math.abs(x) < HX && Math.abs(z) < HZ;
  g.position.set(x, inHole ? 0.43 : 0, z);
  p.add(g);
  return g;
}

/** 路燈 */
export function lamp(x: number, z: number): void {
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.6), M('#4a5a6a')), x, 0.8, z);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M('#fff6c2', { emissive: '#ffe58a', emissiveIntensity: 0.8 })), x, 1.65, z);
}

for (let i = -1; i <= W; i += 1.5) {
  tree(wp(i, -2.3).x, wp(i, -2.3).z, 1.1);
  tree(wp(i + 0.7, H - 1 + 2.3).x, wp(i, H - 1 + 2.3).z, 1.1);
}

for (let j = -1; j <= H; j += 1.6) {
  tree(wp(-2.3, j).x, wp(-2.3, j).z, 1.1);
  tree(wp(W - 1 + 2.3, j + 0.6).x, wp(W - 1 + 2.3, j).z, 1.1);
}

[
  [0.5, -0.9],
  [W - 1.5, -0.9],
  [W - 0.1, 3.5],
  [0.5, H - 0.1],
  [W - 1.5, H - 0.1],
  [-0.9, 3.5],
].forEach(([a, b]) => {
  const p = wp(a, b);
  lamp(p.x, p.z);
});

export const WINTEX = canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#7fb8e6';
  x.fillRect(14, 14, 36, 30);
  x.fillStyle = '#ffffffaa';
  x.fillRect(16, 16, 12, 10);
  x.fillStyle = '#e8e0d0';
  x.fillRect(10, 46, 44, 5);
});

export const HC = ['#ffd6a5', '#fff3b0', '#caffbf', '#bde7ff', '#c8d6ff', '#e2d4ff', '#ffd1ec', '#ffc2c2', '#f4f4f4'],
  RC = ['#e5484d', '#3b82f6', '#f59e0b', '#8b5cf6', '#10b981', '#ef7d57'];

/** 外圍住宅 */
export function house(x: number, z: number): void {
  const g = new THREE.Group(),
    w = 1.1 + rnd() * 0.7,
    d = 1.0 + rnd() * 0.5,
    tall = rnd() < 0.35,
    h = tall ? 1.6 + rnd() * 1.8 : 0.8 + rnd() * 0.5;
  const tex = WINTEX.clone();
  tex.needsUpdate = true;
  tex.repeat.set(Math.max(1, Math.round(w / 0.45)), Math.max(1, Math.round(h / 0.5)));
  const wall = M(HC[Math.floor(rnd() * HC.length)], { map: tex, roughness: 0.8 }),
    roofM = M(RC[Math.floor(rnd() * RC.length)], { roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [wall, wall, roofM, roofM, wall, wall]);
  body.position.y = h / 2;
  g.add(body);
  if (!tall) {
    const sh = new THREE.Shape();
    sh.moveTo(-d / 2 - 0.08, 0);
    sh.lineTo(d / 2 + 0.08, 0);
    sh.lineTo(0, 0.45);
    sh.lineTo(-d / 2 - 0.08, 0);
    const rg = new THREE.ExtrudeGeometry(sh, { depth: w + 0.12, bevelEnabled: false });
    rg.translate(0, 0, -(w + 0.12) / 2);
    const roof = new THREE.Mesh(rg, roofM);
    roof.rotation.y = Math.PI / 2;
    roof.position.y = h;
    g.add(roof);
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.14), M('#a0522d'));
    chim.position.set(w * 0.25, h + 0.3, -d * 0.15);
    g.add(chim);
  } else {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06), roofM);
    rim.position.y = h + 0.04;
    g.add(rim);
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.25), M('#d7dde3'));
    ac.position.set(-w * 0.2, h + 0.18, 0);
    g.add(ac);
    if (rnd() < 0.5) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 12), M('#9c6b3c'));
      tank.position.set(w * 0.22, h + 0.25, d * 0.1);
      g.add(tank);
    }
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.38, 0.03), M('#8b5a2b'));
  door.position.set(0, 0.19, d / 2 + 0.01);
  g.add(door);
  const aw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.22), roofM);
  aw.position.set(0, 0.46, d / 2 + 0.1);
  aw.rotation.x = 0.3;
  g.add(aw);
  shadeAll(g);
  g.add(blob(Math.max(w, d) * 0.8, 0.02, 0.6));
  g.position.set(x, 0, z);
  g.lookAt(0, 0, 0);
  scene.add(g);
}

for (let x = -(HXE + 8.15); x <= HXE + 8.15; x += 1.9) {
  house(x + rnd() * 0.3, -(HZE + 5.75) - rnd() * 0.4);
  house(x + rnd() * 0.3, HZE + 5.75 + rnd() * 0.4);
}

for (let z = -(HZE + 3.75); z <= HZE + 3.75; z += 1.9) {
  house(-(HXE + 6.05) - rnd() * 0.4, z + rnd() * 0.3);
  house(HXE + 6.05 + rnd() * 0.4, z + rnd() * 0.3);
}

export const clouds = new THREE.Group();

scene.add(clouds);

for (let k = 0; k < 9; k++) {
  const c = new THREE.Group(),
    a = (k / 9) * Math.PI * 2,
    r = 30 + rnd() * 10;
  for (let j = 0; j < 5; j++) {
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.9 + rnd() * 0.8, 16, 12),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.35, fog: false }),
    );
    b.position.set((j - 2) * 1.0, rnd() * 0.5, rnd() * 0.8);
    b.scale.y = 0.65;
    c.add(b);
  }
  c.position.set(Math.cos(a) * r, 9 + rnd() * 4, Math.sin(a) * r);
  clouds.add(c);
}

{
  const cols = ['#9fc9d9', '#a9d0de', '#b3d7e3', '#a3cfc6'];
  for (let k = 0; k < 30; k++) {
    const a = (k / 30) * Math.PI * 2 + rnd() * 0.12,
      r = 128 + rnd() * 20,
      h = 10 + rnd() * 16,
      br = 12 + rnd() * 9;
    const cg = new THREE.ConeGeometry(br, h, 5 + Math.floor(rnd() * 3)),
      pa = cg.attributes.position,
      colArr = [],
      base = new THREE.Color(cols[k % 4]),
      haze = new THREE.Color('#d9f0ff');
    for (let v = 0; v < pa.count; v++) {
      const u = Math.min(1, Math.max(0, (pa.getY(v) + h / 2) / (h * 0.55)));
      const c2 = haze.clone().lerp(base, u);
      colArr.push(c2.r, c2.g, c2.b);
    } // 山腳漸層融入霧氣
    cg.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
    const m = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true }));
    m.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r);
    m.rotation.y = rnd() * 3;
    scene.add(m);
    if (h > 20) {
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(br * 0.27, h * 0.27, 5),
        new THREE.MeshLambertMaterial({ color: '#ffffff', fog: false, flatShading: true }),
      );
      cap.position.set(m.position.x, h - 2 - h * 0.135 + 0.05, m.position.z);
      cap.rotation.y = m.rotation.y;
      scene.add(cap);
    }
  }
  const glow = canvasTex(128, 128, x => {
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,250,220,1)');
    g.addColorStop(0.18, 'rgba(255,240,180,0.9)');
    g.addColorStop(0.45, 'rgba(255,230,160,0.25)');
    g.addColorStop(1, 'rgba(255,230,160,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  });
  glow.wrapS = glow.wrapT = THREE.ClampToEdgeWrapping;
  glow.repeat.set(1, 1);
  const sunSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, fog: false, depthWrite: false, transparent: true }));
  sunSp.position.set(-8, 18, 10).normalize().multiplyScalar(150);
  sunSp.scale.set(45, 45, 1);
  scene.add(sunSp);
}

export const birds: THREE.Group[] = [];

for (let f = 0; f < 3; f++) {
  const flock = new THREE.Group(),
    mat = new THREE.MeshBasicMaterial({ color: '#34495e', side: THREE.DoubleSide });
  for (let k = 0; k < 5; k++) {
    const b = new THREE.Group();
    [-1, 1].forEach(s => {
      const pv = new THREE.Group(),
        w = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.5), mat);
      w.rotation.x = -Math.PI / 2;
      w.position.z = s * 0.25;
      pv.add(w);
      b.add(pv);
    });
    b.position.set(-Math.abs(k - 2) * 0.9, 0, (k - 2) * 0.8);
    flock.add(b);
  }
  flock.userData = { r: 20 + f * 7, h: 11 + f * 2.5, sp: 0.05 + f * 0.018, ph: f * 2.1 };
  scene.add(flock);
  birds.push(flock);
}
