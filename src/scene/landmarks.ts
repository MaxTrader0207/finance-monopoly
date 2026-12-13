// 世界地標（每次開局隨機挑選、隨機擺位，影射但不等同真實地標）、大盤指數與中央看板
import * as THREE from 'three';
import { M, add, blob, canvasTex, scene, shadeAll } from './core';
import { blinkers, sign, spinners, tree } from './buildings';
import { KX, KZ } from '../board/layout';
import { isA, isB } from './ground';

/** 會轉動的地標零件：[物件, 轉速] */
export const landSpin: [THREE.Object3D, number][] = [];

/** 地標模型：代號 → 建立函式 */
export const LM: Record<string, () => THREE.Group> = {
  eiffel() {
    // 法國風：三腳鋼構瞭望塔，圓形觀景台與球形頂
    const g = new THREE.Group(),
      m = M('#7d8fa3', { roughness: 0.5, metalness: 0.4 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2,
        leg = new THREE.Group();
      leg.rotation.y = -a;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.2, 0.26), m);
      b.position.set(1.05, 2.0, 0);
      b.rotation.z = 0.26;
      leg.add(b);
      for (let r = 0; r < 4; r++) {
        const x = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), m);
        x.position.set(0.95 - r * 0.24, 0.6 + r * 0.95, 0);
        x.rotation.z = r % 2 ? 0.8 : -0.8;
        leg.add(x);
      }
      g.add(leg);
    }
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.85, 0.3, 24), M('#e8edf2'));
    deck.position.y = 4.1;
    g.add(deck);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.04, 6, 28), m);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 4.4;
    g.add(rail);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 2.8, 8), m);
    mast.position.y = 5.6;
    g.add(mast);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), M('#ffd23f', { metalness: 0.6, roughness: 0.3 }));
    ball.position.y = 7.2;
    g.add(ball);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.8), M('#e2e8f0'));
    tip.position.y = 7.9;
    g.add(tip);
    return g;
  },
  pyramids() {
    // 埃及風：階梯式金字塔加神廟柱列
    const g = new THREE.Group(),
      sand = M('#e3c07a', { roughness: 0.95 }),
      dark = M('#cfa862');
    for (let k = 0; k < 6; k++) {
      const s = 5.2 - k * 0.82,
        st = new THREE.Mesh(new THREE.BoxGeometry(s, 0.6, s), k % 2 ? dark : sand);
      st.position.y = 0.3 + k * 0.6;
      g.add(st);
    }
    const shrine = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), M('#f0dca8'));
    shrine.position.y = 3.95;
    g.add(shrine);
    const stair = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 3.6), M('#f0dca8'));
    stair.position.set(0, 1.8, 1.5);
    stair.rotation.x = -0.82;
    g.add(stair);
    [-2.2, -1.4, 1.4, 2.2].forEach(x => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.8, 12), M('#f3e3b8'));
      c.position.set(x, 0.9, 3.3);
      g.add(c);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.45), M('#3fa7c9'));
      cap.position.set(x, 1.85, 3.3);
      g.add(cap);
    });
    return g;
  },
  bigben() {
    // 英國風：雙塔鐘樓，綠色圓頂
    const g = new THREE.Group(),
      brick = M('#b5654a'),
      stone = M('#efe3c8'),
      roof = M('#3f8f6b', { roughness: 0.5 });
    const face = canvasTex(128, 128, x => {
      x.fillStyle = '#fffbe8';
      x.beginPath();
      x.arc(64, 64, 60, 0, 7);
      x.fill();
      x.lineWidth = 8;
      x.strokeStyle = '#2b3a55';
      x.stroke();
      x.fillStyle = '#2b3a55';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        x.beginPath();
        x.arc(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46, 6, 0, 7);
        x.fill();
      }
      x.lineWidth = 6;
      x.beginPath();
      x.moveTo(64, 64);
      x.lineTo(64, 26);
      x.moveTo(64, 64);
      x.lineTo(90, 76);
      x.stroke();
    });
    face.wrapS = face.wrapT = THREE.ClampToEdgeWrapping;
    face.repeat.set(1, 1);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 1.4), brick);
    hall.position.y = 0.8;
    g.add(hall);
    [-1.3, 1.3].forEach((x, n) => {
      const h = n ? 4.2 : 5.4;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, h, 16), brick);
      t.position.set(x, h / 2, 0);
      g.add(t);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.14, 16), stone);
      band.position.set(x, h - 0.9, 0);
      g.add(band);
      const f = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), M('#ffffff', { map: face }));
      f.position.set(x, h - 0.45, 0.68);
      g.add(f);
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), roof);
      d.position.set(x, h, 0);
      g.add(d);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 8), M('#d4af37', { metalness: 0.7 }));
      fin.position.set(x, h + 0.95, 0);
      g.add(fin);
    });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.0), M('#6b3d2a'));
    door.position.set(0, 0.5, 0.71);
    g.add(door);
    return g;
  },
  pisa() {
    // 義大利風：八角形斜塔，紅瓦尖頂
    const g = new THREE.Group(),
      t = new THREE.Group(),
      w = M('#f3ead6', { roughness: 0.6 });
    for (let k = 0; k < 5; k++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.9 - k * 0.05, 0.95 - k * 0.05, 0.95, 8), w);
      c.position.y = 0.48 + k * 0.98;
      t.add(c);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(1.0 - k * 0.05, 1.0 - k * 0.05, 0.08, 8), M('#d9c7a0'));
      r.position.y = 0.98 + k * 0.98;
      t.add(r);
      for (let a = 0; a < 8; a++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.4, 0.04), M('#7a5a3a'));
        const ang = (a / 8) * Math.PI * 2 + Math.PI / 8,
          rr = 0.9 - k * 0.05;
        win.position.set(Math.sin(ang) * rr, 0.5 + k * 0.98, Math.cos(ang) * rr);
        win.rotation.y = ang;
        t.add(win);
      }
    }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.1, 8), M('#c2553a'));
    cap.position.y = 5.45;
    t.add(cap);
    t.rotation.z = 0.12;
    g.add(t);
    return g;
  },
  colosseum() {
    // 義大利風：完整雙層圓形劇場，頂端旗幟
    const g = new THREE.Group();
    const arches = canvasTex(64, 64, (x, w, h) => {
      x.fillStyle = '#e6cfa3';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#8a6a48';
      x.beginPath();
      x.moveTo(18, 60);
      x.lineTo(18, 30);
      x.arc(32, 30, 14, Math.PI, 0);
      x.lineTo(46, 60);
      x.fill();
    });
    arches.repeat.set(20, 2);
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(2.9, 3.0, 1.8, 48, 1, true),
      M('#ffffff', { map: arches, side: THREE.DoubleSide, roughness: 0.9 }),
    );
    wall.position.y = 0.9;
    wall.scale.z = 0.75;
    g.add(wall);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.12, 8, 48), M('#cdb084'));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.85;
    rim.scale.y = 0.75;
    g.add(rim);
    const field = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.1, 40), M('#7ccf6a'));
    field.scale.z = 0.7;
    field.position.y = 0.06;
    g.add(field);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2,
        x = Math.cos(a) * 2.9,
        z = Math.sin(a) * 2.2;
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9), M('#ffffff'));
      pl.position.set(x, 2.3, z);
      g.add(pl);
      const fl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.4, 0.24),
        M(['#e5484d', '#ffffff', '#22b573'][k % 3], { side: THREE.DoubleSide }),
      );
      fl.position.set(x + 0.2, 2.6, z);
      g.add(fl);
    }
    return g;
  },
  liberty() {
    // 美國風：金色女神像高舉星星，圓形底座
    const g = new THREE.Group(),
      gold = M('#d9a441', { metalness: 0.5, roughness: 0.35 }),
      st = M('#d7dde6');
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 2.0, 24), st);
    ped.position.y = 1.0;
    g.add(ped);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.2, 24), M('#3b82f6'));
    band.position.y = 1.7;
    g.add(band);
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.4, 16), gold);
    robe.position.y = 3.2;
    g.add(robe);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.8, 14), gold);
    body.position.y = 4.4;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), gold);
    head.position.y = 5.05;
    g.add(head);
    const hair = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 16), gold);
    hair.position.set(0, 5.2, -0.12);
    hair.rotation.x = 1.2;
    g.add(hair);
    [-1, 1].forEach(sx => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 10), gold);
      arm.position.set(sx * 0.42, 5.1, 0);
      arm.rotation.z = -sx * 0.45;
      g.add(arm);
    });
    const star = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 0.16 : 0.38,
        a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      k ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const sm = new THREE.Mesh(
      new THREE.ExtrudeGeometry(star, { depth: 0.1, bevelEnabled: false }),
      M('#fff3a0', { emissive: '#ffcc00', emissiveIntensity: 1.0 }),
    );
    sm.position.set(0, 6.0, -0.05);
    g.add(sm);
    return g;
  },
  taj() {
    // 印度風：白色洋蔥頂宮殿，雙尖塔與紅砂岩拱門
    const g = new THREE.Group(),
      wh = M('#fbf8f2', { roughness: 0.4 }),
      red = M('#c4674b');
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.4, 3.6), M('#efe6d6'));
    base.position.y = 0.2;
    g.add(base);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1.8, 8), wh);
    body.position.y = 1.3;
    g.add(body);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.3), red);
    arch.position.set(0, 1.2, 1.25);
    g.add(arch);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.1), M('#3a2a1a'));
    door.position.set(0, 1.0, 1.41);
    g.add(door);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.5, 16), wh);
    neck.position.y = 2.45;
    g.add(neck);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 20), wh);
    dome.scale.set(1, 1.4, 1);
    dome.position.y = 3.3;
    g.add(dome);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.1, 12), M('#d4af37', { metalness: 0.7 }));
    tip.position.y = 5.0;
    g.add(tip);
    [-2.1, 2.1].forEach(x => {
      const mn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.6, 12), red);
      mn.position.set(x, 2.2, -0.6);
      g.add(mn);
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), wh);
      c.scale.y = 1.3;
      c.position.set(x, 4.2, -0.6);
      g.add(c);
    });
    return g;
  },
  pagoda() {
    // 日本風：三重塔與鳥居、石燈籠
    const g = new THREE.Group(),
      red = M('#d0493a'),
      roofM = M('#2f3a4a'),
      wood = M('#f6ead2');
    const plat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 2.2), M('#cfc6b4'));
    plat.position.y = 0.15;
    g.add(plat);
    for (let k = 0; k < 3; k++) {
      const s = 1.5 - k * 0.25,
        y = 0.75 + k * 1.3;
      const b = new THREE.Mesh(new THREE.BoxGeometry(s, 0.9, s), k === 1 ? wood : red);
      b.position.y = y;
      g.add(b);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.35, s * 1.2, 0.4, 4), roofM);
      r.rotation.y = Math.PI / 4;
      r.position.y = y + 0.62;
      g.add(r);
    }
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.2), M('#d4af37', { metalness: 0.7 }));
    sp.position.y = 4.9;
    g.add(sp);
    const torii = new THREE.Group();
    [-0.8, 0.8].forEach(x => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.9), red);
      p.position.set(x, 0.95, 0);
      torii.add(p);
    });
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 0.2), M('#1f1f24'));
    t1.position.y = 2.0;
    torii.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.16), red);
    t2.position.y = 1.6;
    torii.add(t2);
    torii.position.set(0, 0, 2.7);
    g.add(torii);
    [-1.6, 1.6].forEach(x => {
      const l = new THREE.Group();
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.6, 8), M('#b8b0a0'));
      p.position.y = 0.3;
      l.add(p);
      const lb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.34), M('#fff2c2', { emissive: '#ffcc66', emissiveIntensity: 0.6 }));
      lb.position.y = 0.74;
      l.add(lb);
      const lr = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.2, 4), M('#b8b0a0'));
      lr.rotation.y = Math.PI / 4;
      lr.position.y = 0.98;
      l.add(lr);
      l.position.set(x, 0, 1.6);
      g.add(l);
    });
    return g;
  },
  windmill() {
    // 荷蘭風：風車小屋與花田
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.05, 3.2, 8), M('#9b5a3c'));
    body.position.y = 1.6;
    g.add(body);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.0, 8), M('#3d4a5c'));
    cap.position.y = 3.7;
    g.add(cap);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.7), M('#2f6f4f'));
    door.position.set(0, 0.4, 1.0);
    g.add(door);
    const sails = new THREE.Group();
    sails.position.set(0, 3.3, 0.95);
    for (let k = 0; k < 4; k++) {
      const arm = new THREE.Group();
      arm.rotation.z = (k * Math.PI) / 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 0.06), M('#5a3b22'));
      bar.position.y = 1.0;
      arm.add(bar);
      const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.6), M('#fff7e6', { side: THREE.DoubleSide }));
      sl.position.set(0.3, 1.1, 0);
      arm.add(sl);
      sails.add(arm);
    }
    g.add(sails);
    landSpin.push([sails, 0.9]);
    ['#ff4d6d', '#ffd23f', '#ff8a1f', '#b57bff'].forEach((c, k) => {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 3.0), M(c));
      bed.position.set(-2.4 + k * 0.9 + (k > 1 ? 3.2 : 0), 0.06, 0.6);
      g.add(bed);
    });
    return g;
  },
  opera() {
    // 澳洲風：貝殼放射狀排列的音樂廳
    const g = new THREE.Group(),
      wh = M('#f4f7fb', { roughness: 0.25 }),
      tile = M('#bfe0f5', { roughness: 0.3 });
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.6, 32), M('#d9b08a'));
    pod.position.y = 0.3;
    g.add(pod);
    const hall = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 1.0, 24), M('#ffd9a8'));
    hall.position.y = 1.1;
    g.add(hall);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2,
        sh = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 12, 0, Math.PI, 0, Math.PI / 2), k % 2 ? wh : tile);
      sh.scale.set(0.5, 1.5, 0.9);
      sh.position.set(Math.cos(a) * 0.9, 1.1, Math.sin(a) * 0.9);
      sh.rotation.y = -a + Math.PI / 2;
      sh.rotation.z = 0.35;
      g.add(sh);
    }
    const water = new THREE.Mesh(new THREE.BoxGeometry(6, 0.04, 1.2), M('#3fb6e8', { roughness: 0.1 }));
    water.position.set(0, 0.02, 3.2);
    g.add(water);
    return g;
  },
  basil() {
    // 俄羅斯風：一列三座彩色洋蔥頂與鐘塔
    const g = new THREE.Group(),
      base = M('#f2e6d0'),
      red = M('#c4513f');
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.4, 1.6), base);
    body.position.y = 0.7;
    g.add(body);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.16, 1.7), red);
    trim.position.y = 1.45;
    g.add(trim);
    (
      [
        [-1.2, 2.0, '#3b82f6', '#ffffff'],
        [0, 3.0, '#ffd23f', '#e5484d'],
        [1.2, 2.0, '#22b573', '#ffffff'],
      ] as [number, number, string, string][]
    ).forEach(([x, h, c1, c2]) => {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, h, 12), red);
      tw.position.set(x, 1.4 + h / 2, 0);
      g.add(tw);
      const st = canvasTex(64, 64, cx2 => {
        for (let k = 0; k < 4; k++) {
          cx2.fillStyle = k % 2 ? c1 : c2;
          cx2.fillRect(0, k * 16, 64, 16);
        }
      });
      st.repeat.set(1, 1);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 16), M('#ffffff', { map: st }));
      dome.scale.y = 1.2;
      dome.position.set(x, 1.4 + h + 0.45, 0);
      g.add(dome);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 12), M(c1));
      tip.position.set(x, 1.4 + h + 1.25, 0);
      g.add(tip);
    });
    return g;
  },
  greatwall() {
    // 中國風：古城牆、城門樓
    const g = new THREE.Group(),
      st = M('#a99a88', { roughness: 0.95 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.6, 0.9), st);
    wall.position.y = 0.8;
    g.add(wall);
    for (let b = 0; b < 18; b++)
      [-0.38, 0.38].forEach(o => {
        const bt = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.12), st);
        bt.position.set(-3.4 + b * 0.4, 1.71, o);
        g.add(bt);
      });
    const gate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.0, 1.4), M('#9a8a78'));
    gate.position.y = 1.0;
    g.add(gate);
    const arch = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.0), M('#3a2a1a'));
    arch.position.set(0, 0.5, 0.71);
    g.add(arch);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 1.1), M('#c8352b'));
    hall.position.y = 2.35;
    g.add(hall);
    [2.85, 3.35].forEach((y, k) => {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(k ? 0.5 : 0.75, k ? 1.0 : 1.3, 0.32, 4), M('#2f5e4e'));
      r.rotation.y = Math.PI / 4;
      r.scale.z = 0.8;
      r.position.y = y;
      g.add(r);
    });
    return g;
  },
  taipei101() {
    // 台灣風：圓柱竹節摩天樓、球形頂
    const g = new THREE.Group(),
      glass = M('#3fa6b0', { roughness: 0.15, metalness: 0.35 }),
      trim = M('#e6f7f8');
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.4, 20), glass);
    base.position.y = 0.7;
    g.add(base);
    for (let k = 0; k < 5; k++) {
      const y = 1.4 + k * 1.05,
        seg = new THREE.Mesh(new THREE.CylinderGeometry(0.9 - k * 0.06, 0.62 - k * 0.04, 1.05, 20), glass);
      seg.position.y = y + 0.52;
      g.add(seg);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.88 - k * 0.06, 0.05, 6, 24), trim);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = y + 1.05;
      g.add(rim);
    }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 16), trim);
    ball.position.y = 7.2;
    g.add(ball);
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 1.3, 8), M('#e2e8f0', { metalness: 0.6 }));
    sp.position.y = 8.2;
    g.add(sp);
    const bc = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), M('#ff4d4d', { emissive: '#ff2d2d', emissiveIntensity: 1.5 }));
    bc.position.y = 8.9;
    g.add(bc);
    blinkers.push(bc);
    return g;
  },
};

/** 地標顯示名稱 */
export const LM_NAME: Record<string, string> = {
  eiffel: '鋼構瞭望塔 · 法國風',
  pyramids: '階梯金字塔 · 埃及風',
  bigben: '雙塔鐘樓 · 英國風',
  pisa: '八角斜塔 · 義大利風',
  colosseum: '古代圓形劇場 · 義大利風',
  liberty: '星光女神像 · 美國風',
  taj: '白色圓頂宮 · 印度風',
  pagoda: '三重塔 · 日本風',
  windmill: '風車小屋 · 荷蘭風',
  opera: '貝殼音樂廳 · 澳洲風',
  basil: '彩色圓頂教堂 · 俄羅斯風',
  greatwall: '古城牆 · 中國風',
  taipei101: '竹節摩天樓 · 台灣風',
};

{
  const SLOTS = [
    [-14, -19],
    [-5, -19.5],
    [5, -19.5],
    [14, -19],
    [-14, 19],
    [-5, 19.5],
    [5, 19.5],
    [14, 19],
    [-22, -8],
    [-22.5, 0],
    [-22, 8],
    [22, -8],
    [22.5, 0],
    [22, 8],
    [-21, -17],
    [21, -17],
    [-21, 17],
    [21, 17],
  ].map(([x, z]) => [x * KX, z * KZ]);
  const keys = Object.keys(LM).sort(() => Math.random() - 0.5),
    slots = SLOTS.slice().sort(() => Math.random() - 0.5);
  keys.forEach((k, n) => {
    const [x, z] = slots[n],
      g = new THREE.Group();
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.12, 40), M('#e9e2d4', { roughness: 0.9 }));
    plaza.position.y = 0.06;
    g.add(plaza);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.7, 0.08, 6, 48), M('#c9b28a'));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.12;
    g.add(ring);
    const lm = LM[k]();
    lm.position.y = 0.12;
    g.add(lm);
    shadeAll(g);
    g.add(blob(3.4, 0.13, 0.5));
    g.position.set(x, 0, z);
    g.lookAt(0, 0, 0);
    scene.add(g);
    const top = new THREE.Box3().setFromObject(lm).max.y;
    const sp = sign(LM_NAME[k], '#ff8a1f');
    sp.scale.multiplyScalar(2.2);
    sp.position.set(x, top + 0.8, z);
    scene.add(sp);
    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2 + 0.6;
      tree(x + Math.cos(a) * 4.6, z + Math.sin(a) * 4.6, 1.2, undefined, t % 2 ? 'cypress' : 'pine');
    }
  });
}

{
  // 噴水池
  const p = isA.clone().add(new THREE.Vector3(-0.2, 0, 0.8));
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.25, 32), M('#f2ead8')), p.x, 0.55, p.z);
  const fb = blob(0.9, 0.44, 0.6);
  fb.position.set(p.x, 0.44, p.z);
  scene.add(fb);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.05, 32), M('#57c8f2', { roughness: 0.1 })), p.x, 0.66, p.z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.55, 12), M('#f2ead8')), p.x, 0.85, p.z);
  const jet = add(
    new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), M('#bdeeff', { transparent: true, opacity: 0.8, roughness: 0.1 })),
    p.x,
    1.2,
    p.z,
  );
  spinners.push(Object.assign(jet, { isJet: true }));
}

export const INDEX_BASE = 41000;

export const indexHist = [Math.round(INDEX_BASE / 1.03), INDEX_BASE];

export const boardCv = document.createElement('canvas');

boardCv.width = 512;

boardCv.height = 256;

export const boardTex = new THREE.CanvasTexture(boardCv);

boardTex.colorSpace = THREE.SRGBColorSpace;

export function drawBoard() {
  const x = boardCv.getContext('2d')!,
    g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1b2b5a');
  g.addColorStop(1, '#0d1633');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 256);
  const v = indexHist[indexHist.length - 1],
    pv = indexHist[Math.max(0, indexHist.length - 2)],
    ch = (v / pv - 1) * 100;
  x.textAlign = 'center';
  x.fillStyle = '#ffd23f';
  x.font = '900 46px "Noto Sans TC",sans-serif';
  x.fillText('大盤指數 ' + v.toLocaleString(), 256, 62);
  x.fillStyle = ch >= 0 ? '#ff5a5a' : '#3ddc84';
  x.font = '900 36px "Noto Sans TC",sans-serif';
  x.fillText((ch >= 0 ? '▲ +' : '▼ ') + ch.toFixed(2) + '%', 256, 110);
  const mn = Math.min(...indexHist),
    mx = Math.max(...indexHist),
    rg = mx - mn || 1;
  x.strokeStyle = '#4fc3ff';
  x.lineWidth = 7;
  x.lineJoin = 'round';
  x.beginPath();
  indexHist.forEach((h, i) => {
    const px = 40 + i * (432 / Math.max(1, Math.max(indexHist.length - 1, 8))),
      py = 238 - ((h - mn) / rg) * 90;
    i ? x.lineTo(px, py) : x.moveTo(px, py);
  });
  x.stroke();
  boardTex.needsUpdate = true;
}

drawBoard();

{
  // 島上大看板
  const tex = boardTex;
  const bd = new THREE.Group();
  bd.position.copy(isB).add(new THREE.Vector3(0, 0, -3.9));
  const scr = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.14), [
    M('#ffffff'),
    M('#ffffff'),
    M('#ffffff'),
    M('#ffffff'),
    new THREE.MeshBasicMaterial({ map: tex }),
    M('#ffffff'),
  ]);
  scr.position.y = 1.55;
  bd.add(scr);
  [-0.9, 0.9].forEach(dx => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0), M('#ff8a1f'));
    leg.position.set(dx, 0.5, 0);
    bd.add(leg);
  });
  shadeAll(bd);
  scene.add(bd);
}
