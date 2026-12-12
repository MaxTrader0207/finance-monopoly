// 地面：草地、道路、運河與水波、中央小島、80 個格子（格子表面貼圖會隨股價重畫）
import * as THREE from 'three';
import type { Company } from '../core/types';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BX, FORK, H, JOIN, S, TCOL, TNAME, W, tiles, wp } from '../board/layout';
import { BRICK, M, add, canvasTex, rnd, scene, shadeAll } from './core';
import { COMP, IND } from '../market/companies';

export const HX = ((W - 2) / 2) * S,
  HZ = ((H - 2) / 2) * S;

{
  const grass = canvasTex(
    256,
    256,
    (x, w, h) => {
      x.fillStyle = '#86cf6a';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        x.fillStyle = rnd() < 0.5 ? '#7cc45f' : '#93d978';
        x.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 2 + rnd() * 4);
      }
      for (let i = 0; i < 40; i++) {
        x.fillStyle = ['#fff6a8', '#ffffff', '#ffb3c7'][i % 3];
        x.beginPath();
        x.arc(rnd() * w, rnd() * h, 1.8, 0, 7);
        x.fill();
      }
    },
    160,
    160,
  );
  const sh = new THREE.Shape();
  sh.moveTo(-300, -300);
  sh.lineTo(300, -300);
  sh.lineTo(300, 300);
  sh.lineTo(-300, 300);
  sh.lineTo(-300, -300);
  const hole = new THREE.Path();
  hole.moveTo(-HX, -HZ);
  hole.lineTo(-HX, HZ);
  hole.lineTo(HX, HZ);
  hole.lineTo(HX, -HZ);
  hole.lineTo(-HX, -HZ);
  sh.holes.push(hole);
  const gg = new THREE.ShapeGeometry(sh);
  const uv = gg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 600 + 0.5, uv.getY(i) / 600 + 0.5);
  const ground = new THREE.Mesh(gg, M('#ffffff', { map: grass, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

export const road = M('#9aa3ad', { roughness: 0.95 });

{
  const RY = [-1.45, H - 1 + 1.45],
    RX = [-1.45, W - 1 + 1.45];
  RY.forEach(y => add(new THREE.Mesh(new THREE.BoxGeometry(W * S + 12, 0.04, 1.1), road), 0, 0.02, wp(0, y).z));
  RX.forEach(x => add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, H * S + 12), road), wp(x, 0).x, 0.021, 0));
  const curb = M('#eef0f2', { roughness: 0.9 }),
    dash = M('#ffffff');
  RY.forEach(y => {
    const z = wp(0, y).z;
    [-0.68, 0.68].forEach(o => add(new THREE.Mesh(new THREE.BoxGeometry(W * S + 12, 0.08, 0.26), curb), 0, 0.04, z + o));
    for (let k = -Math.floor((W * S) / 2 + 5); k <= (W * S) / 2 + 5; k++)
      add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.07), dash), k * 1.0, 0.03, z);
  });
  RX.forEach(x0 => {
    const x = wp(x0, 0).x;
    [-0.68, 0.68].forEach(o => add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, H * S + 12), curb), x + o, 0.04, 0));
    for (let k = -Math.floor((H * S) / 2 + 5); k <= (H * S) / 2 + 5; k++)
      add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.5), dash), x, 0.03, k * 1.0);
  });
}

// 運河：外環內部（下沉）
add(new THREE.Mesh(new THREE.BoxGeometry(2 * HX, 0.1, 2 * HZ), M('#1f6f8b')), 0, -0.42, 0);

export const ripple = canvasTex(
  256,
  256,
  (x, w, h) => {
    x.fillStyle = '#3fb6e8';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#ffffff';
    x.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      x.globalAlpha = 0.25 + rnd() * 0.35;
      x.lineWidth = 1.5 + rnd() * 2;
      const X = rnd() * w,
        Y = rnd() * h,
        L = 10 + rnd() * 26;
      x.beginPath();
      x.moveTo(X, Y);
      x.quadraticCurveTo(X + L / 2, Y - 4, X + L, Y);
      x.stroke();
    }
  },
  5,
  4,
);

export const water = add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2 * HX, 2 * HZ),
    new THREE.MeshStandardMaterial({ map: ripple, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.9 }),
  ),
  0,
  -0.16,
  0,
);

water.rotation.x = -Math.PI / 2;

water.castShadow = false;

[
  [-8, -1.2],
  [8, 1.6],
  [-3.4, 6.3],
  [3.2, -6.3],
  [8, -3.6],
  [-2.1, -6.3],
  [5.5, 6.3],
].forEach(([x, z], k) => {
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.2 + k * 0.02, 0.2, 0.02, 16, 1, false, 0.4, Math.PI * 1.8), M('#4caf50')), x, -0.14, z);
  if (k % 2) add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M('#ff9ec4')), x + 0.05, -0.1, z);
});

// 內部兩座小島
/** 中央小島（棋盤座標範圍），回傳島面中心 */
export function islet(x0: number, y0: number, x1: number, y1: number): THREE.Vector3 {
  const a = wp(x0, y0),
    b = wp(x1, y1),
    w = b.x - a.x,
    d = b.z - a.z;
  add(new THREE.Mesh(new RoundedBoxGeometry(w, 0.86, d, 3, 0.18), M('#d2bf98', { map: BRICK() })), a.x + w / 2, -0.03, a.z + d / 2);
  add(
    new THREE.Mesh(new RoundedBoxGeometry(w - 0.2, 0.1, d - 0.2, 2, 0.05), M('#8fd46f', { roughness: 1 })),
    a.x + w / 2,
    0.4,
    a.z + d / 2,
  );
  return new THREE.Vector3(a.x + w / 2, 0.45, a.z + d / 2);
}

export const isA = islet(1.05, 1.1, BX - 0.65, H - 2.1),
  isB = islet(BX + 0.65, 1.1, W - 2.05, H - 2.1);

export const ISW = ((BX - 1.7) * S) / 2,
  ISD = ((H - 3.2) * S) / 2;

/** 畫圓角矩形路徑 */
export function rr(x: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, r: number): void {
  x.beginPath();
  x.roundRect(X, Y, w, h, r);
}

/** 格子表面貼圖（公司格會顯示公司名與股價，userData.redraw() 可依最新股價重畫） */
export function tileTex(t: string, comp: Company | null): THREE.CanvasTexture & { userData: { redraw: () => void } } {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  const col = comp ? IND[comp[1]][0] : TCOL[t];
  const paint = () => {
    x.clearRect(0, 0, 256, 256);
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.08, col);
    g.addColorStop(1, col);
    rr(x, 6, 6, 244, 244, 34);
    x.fillStyle = g;
    x.fill();
    x.lineWidth = 8;
    x.strokeStyle = '#ffffffaa';
    x.stroke();
    x.fillStyle = '#ffffff55';
    rr(x, 22, 18, 212, 40, 20);
    x.fill();
    x.lineCap = x.lineJoin = 'round';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const F = (s: number) => `900 ${s}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
    const outline = (txt: string, X: number, Y: number, s: number, fill = '#fff', st = '#00000066') => {
      x.font = F(s);
      x.lineWidth = s * 0.18;
      x.strokeStyle = st;
      x.strokeText(txt, X, Y);
      x.fillStyle = fill;
      x.fillText(txt, X, Y);
    };
    x.fillStyle = '#fff';
    x.strokeStyle = '#fff';
    if (comp) {
      const ind = comp[1];
      if (ind === 'semi') {
        x.fillRect(88, 62, 80, 80);
        x.fillStyle = col;
        x.fillRect(104, 78, 48, 48);
        x.fillStyle = '#fff';
        for (let k = 0; k < 4; k++) {
          x.fillRect(96 + k * 20, 44, 8, 18);
          x.fillRect(96 + k * 20, 142, 8, 18);
        }
      } else if (ind === 'fin') outline('$', 128, 104, 120);
      else if (ind === 'energy') {
        x.beginPath();
        x.moveTo(140, 40);
        x.lineTo(92, 112);
        x.lineTo(126, 112);
        x.lineTo(110, 168);
        x.lineTo(166, 90);
        x.lineTo(130, 90);
        x.closePath();
        x.fill();
        x.lineWidth = 6;
        x.strokeStyle = '#00000044';
        x.stroke();
      } else {
        x.lineWidth = 16;
        for (let k = 1; k <= 3; k++) {
          x.beginPath();
          x.arc(128, 150, k * 30, Math.PI * 1.22, Math.PI * 1.78);
          x.stroke();
        }
        x.beginPath();
        x.arc(128, 150, 10, 0, 7);
        x.fill();
      }
      {
        const txt = comp[0] + ' ' + comp[2].toFixed(1);
        let fs = 40;
        x.font = F(fs);
        while (x.measureText(txt).width > 222 && fs > 24) {
          fs -= 2;
          x.font = F(fs);
        }
        outline(txt, 128, 210, fs);
      }
    } else if (t === 'news') {
      x.fillRect(66, 52, 124, 100);
      x.fillStyle = col;
      x.fillRect(80, 64, 96, 22);
      for (let k = 0; k < 3; k++) x.fillRect(80, 96 + k * 16, k === 2 ? 60 : 96, 8);
      outline('新聞', 128, 200, 50);
    } else if (t === 'fate') {
      outline('?', 128, 104, 130);
      outline('命運', 128, 206, 50);
    } else if (t === 'start') {
      outline('START', 128, 92, 56);
      x.beginPath();
      x.moveTo(70, 140);
      x.lineTo(170, 140);
      x.lineTo(170, 120);
      x.lineTo(200, 150);
      x.lineTo(170, 180);
      x.lineTo(170, 160);
      x.lineTo(70, 160);
      x.closePath();
      x.fill();
      outline('起點 領薪水', 128, 218, 30);
    } else if (t === 'park') {
      x.fillRect(86, 70, 70, 76);
      x.lineWidth = 12;
      x.beginPath();
      x.arc(160, 106, 20, -1.4, 1.4);
      x.stroke();
      x.fillRect(74, 148, 96, 10);
      outline('休市', 128, 206, 50);
    } else if (t === 'quiz') {
      x.beginPath();
      x.arc(128, 92, 46, Math.PI * 0.8, Math.PI * 2.2);
      x.lineTo(150, 148);
      x.lineTo(106, 148);
      x.closePath();
      x.fill();
      x.fillRect(108, 154, 40, 10);
      x.fillRect(112, 168, 32, 8);
      x.fillStyle = col;
      x.font = F(54);
      x.fillText('Q', 128, 100);
      outline('知識挑戰', 128, 214, 40);
    } else if (t === 'card') {
      x.save();
      x.translate(128, 108);
      [-0.32, 0, 0.32].forEach((a, k) => {
        x.save();
        x.rotate(a);
        rr(x, -34, -50, 68, 96, 10);
        x.fillStyle = '#ffffff';
        x.fill();
        x.lineWidth = 5;
        x.strokeStyle = col;
        x.stroke();
        if (k === 1) {
          x.fillStyle = '#ffc52e';
          x.font = F(54);
          x.fillText('$', 0, 2);
        }
        x.restore();
      });
      x.restore();
      outline('金融卡', 128, 214, 44);
    } else if (t === 'mg') {
      // 搖桿＋上漲箭頭
      x.beginPath();
      x.roundRect(62, 70, 132, 70, 30);
      x.fill();
      x.fillStyle = col;
      x.beginPath();
      x.arc(100, 105, 12, 0, Math.PI * 2);
      x.fill();
      x.fillRect(140, 99, 26, 12);
      x.fillRect(147, 92, 12, 26);
      x.strokeStyle = '#ffd23f';
      x.lineWidth = 9;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(72, 62);
      x.lineTo(108, 36);
      x.lineTo(132, 52);
      x.lineTo(176, 22);
      x.stroke();
      outline('小遊戲', 128, 214, 44);
    } else if (t === 'fq') {
      x.beginPath();
      x.arc(128, 100, 56, 0, Math.PI * 2);
      x.fill();
      x.lineWidth = 8;
      x.strokeStyle = '#ffd23f';
      x.stroke();
      x.fillStyle = col;
      x.font = F(70);
      x.fillText('$?', 128, 104);
      outline('財經快問', 128, 214, 40);
    } else if (t === 'spcard') {
      x.save();
      x.translate(128, 106);
      [-0.25, 0.2].forEach((a, k) => {
        x.save();
        x.rotate(a);
        rr(x, -36, -52, 72, 100, 10);
        x.fillStyle = k ? '#ffd23f' : '#ff5f7e';
        x.fill();
        x.lineWidth = 5;
        x.strokeStyle = '#fff';
        x.stroke();
        x.restore();
      });
      x.fillStyle = '#fff';
      x.beginPath();
      x.moveTo(-4, -34);
      x.lineTo(-22, 6);
      x.lineTo(0, 6);
      x.lineTo(-8, 36);
      x.lineTo(22, -6);
      x.lineTo(2, -6);
      x.closePath();
      x.fill();
      x.restore();
      outline('特殊卡', 128, 214, 44);
    } else if (t === 'police') {
      x.beginPath();
      x.moveTo(128, 40);
      x.lineTo(176, 62);
      x.lineTo(168, 130);
      x.lineTo(128, 160);
      x.lineTo(88, 130);
      x.lineTo(80, 62);
      x.closePath();
      x.fill();
      x.fillStyle = '#ffd23f';
      x.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5,
          r = k % 2 ? 13 : 30;
        x.lineTo(128 + Math.cos(a) * r, 98 + Math.sin(a) * r);
      }
      x.closePath();
      x.fill();
      outline('警察局', 128, 210, 46);
    } else if (t === 'hospital') {
      x.fillStyle = '#e5484d';
      x.fillRect(106, 50, 44, 112);
      x.fillRect(72, 84, 112, 44);
      outline('醫院', 128, 210, 50, '#e5484d', '#ffffffcc');
    } else if (t === 'jail') {
      x.fillStyle = '#4b5563';
      rr(x, 64, 46, 128, 116, 12);
      x.fill();
      x.fillStyle = '#ffd9b8';
      x.beginPath();
      x.arc(128, 100, 30, 0, 7);
      x.fill();
      x.fillStyle = '#222';
      x.fillRect(112, 92, 8, 8);
      x.fillRect(136, 92, 8, 8);
      x.fillStyle = '#e5e7eb';
      for (let k = 0; k < 5; k++) x.fillRect(72 + k * 26, 46, 10, 116);
      outline('監獄', 128, 210, 50);
    } else (outline(t === 'tax' ? '稅' : '⚖', 128, 104, t === 'tax' ? 110 : 96), outline(TNAME[t], 128, 206, 44));
  };
  paint();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.redraw = () => {
    paint();
    tex.needsUpdate = true;
  };
  return tex as THREE.CanvasTexture & { userData: { redraw: () => void } };
}

/** tileMeshes：每格的 3D 物件；compTex：每家公司格的貼圖 */
export const tileMeshes: THREE.Group[] = [],
  compTex: ReturnType<typeof tileTex>[] = [];

export const stone = M('#ffffff', {
  map: canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#ead9b8';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#d4bf98';
    x.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      x.beginPath();
      x.moveTo(i * 32, 0);
      x.lineTo(i * 32, h);
      x.moveTo(0, i * 32);
      x.lineTo(w, i * 32);
      x.stroke();
    }
  }),
  roughness: 0.9,
});

export const stoneSide = M('#ffffff', { map: BRICK() });

tiles.forEach((tl, idx) => {
  const p = wp(...tl.xy),
    isC = /^c\d/.test(tl.t),
    comp = isC ? COMP[+tl.t.slice(1)] : null,
    col = isC ? IND[comp![1]][0] : TCOL[tl.t];
  if (tl.bridge) {
    add(new THREE.Mesh(new THREE.BoxGeometry(S, 0.22, S * 0.9), M('#b07a48')), p.x, 0.38, p.z);
    [-0.62, 0.62].forEach(dx => add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.7, 12), M('#e8dcc4')), p.x + dx, -0.05, p.z));
    [-1, 1].forEach(s => {
      for (let k = -1; k <= 1; k++)
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5), M('#f3ead8')), p.x + s * 0.8, 0.7, p.z + k * 0.55);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, S), M('#f3ead8')), p.x + s * 0.8, 0.95, p.z);
    });
  } else {
    add(new THREE.Mesh(new THREE.BoxGeometry(S, 0.82, S), stoneSide), p.x, -0.05, p.z);
    add(new THREE.Mesh(new THREE.BoxGeometry(S - 0.04, 0.04, S - 0.04), stone), p.x, 0.38, p.z);
  }
  const g = new THREE.Group();
  g.position.set(p.x, 0.4, p.z);
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(1.4, 0.34, 1.4, 4, 0.14),
    new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.25 }),
  );
  body.position.y = 0.17;
  g.add(body);
  const ttex = tileTex(tl.t, comp);
  if (isC) compTex[+tl.t.slice(1)] = ttex;
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshPhysicalMaterial({ map: ttex, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.345;
  g.add(top);
  shadeAll(g);
  scene.add(g);
  tileMeshes[idx] = g;
});

/** 格子表面的高度 */
export const TOPY = 0.4 + 0.345;

{
  const rail = M('#ffffff', { roughness: 0.5 }),
    post = new THREE.CylinderGeometry(0.05, 0.06, 0.42, 10),
    bar = new THREE.BoxGeometry(1, 0.06, 0.06);
  tiles.forEach((tl, idx) => {
    if (tl.bridge || idx === FORK || idx === JOIN) return;
    const [x, y] = tl.xy,
      p = wp(x, y),
      sides = [];
    if (y === 0 && x > 0 && x < W - 1) sides.push([0, 1]);
    if (y === H - 1 && x > 0 && x < W - 1) sides.push([0, -1]);
    if (x === 0 && y > 0 && y < H - 1) sides.push([1, 0]);
    if (x === W - 1 && y > 0 && y < H - 1) sides.push([-1, 0]);
    sides.forEach(([dx, dz]) => {
      const e = 0.79;
      [-0.6, 0, 0.6].forEach(o => add(new THREE.Mesh(post, rail), p.x + dx * e + (dz ? o : 0), 0.58, p.z + dz * e + (dx ? o : 0)));
      const b = add(new THREE.Mesh(bar, rail), p.x + dx * e, 0.78, p.z + dz * e);
      b.scale.x = S;
      if (dx) b.rotation.y = Math.PI / 2;
    });
  });
}
