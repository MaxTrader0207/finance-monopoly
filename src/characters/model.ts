// 角色模型：8 位 Q 版角色、4 位玩家在盤面上的位置、目前玩家的光圈、頭像（另開小畫布渲染成圖片）、
// 畫面上的玩家資訊列（hud）
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { G } from '../core/game';
import { M, blob, canvasTex, mergeLocal, scene, shadeAll } from '../scene/core';
import { PL, ROSTER } from '../core/state';
import { tiles, wp } from '../board/layout';
import { TOPY } from '../scene/ground';
import { fmt } from '../core/util';
import { stockVal } from '../market/economy';
import { indexHist } from '../scene/landmarks';
import { renderHand } from '../cards/hand-ui';
import type { CharModel } from '../core/game';
import type { Player, PlayerIndex } from '../core/types';
import { hasShield } from '../cards/catalog';

/** 皮膚色 */
export const SKIN = '#ffd9b8';

/** 一隻眼睛（眼白、瞳孔、反光；記在 g.userData.eyes 供眨眼動畫） */
export function eye(g: THREE.Object3D, x: number, y: number, z: number, r: number): void {
  const w = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M('#ffffff', { roughness: 0.3 }));
  w.scale.set(1, 1.2, 0.5);
  w.position.set(x, y, z);
  g.add(w);
  const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.68, 16, 12), M('#2a1a10', { roughness: 0.2 }));
  p.scale.set(1, 1.15, 0.5);
  p.position.set(x, y - r * 0.08, z + r * 0.25);
  g.add(p);
  const h = new THREE.Mesh(new THREE.SphereGeometry(r * 0.24, 10, 8), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }));
  h.position.set(x + r * 0.25, y + r * 0.28, z + r * 0.48);
  g.add(h);
  [w, p, h].forEach(e => {
    e.userData.by = e.scale.y;
    (g.userData.eyes ||= []).push(e);
  });
}

/** 玩家 i 目前角色的模型 */
export function makeChar(i: PlayerIndex): CharModel {
  return makeCharC(PL[i].cid);
}

/** 角色 cid 的模型（userData：arms、eyes、動作狀態等） */
export function makeCharC(cid: number): CharModel {
  const g = new THREE.Group(),
    RS = ROSTER[cid],
    L = RS.look,
    metal = L === 'robot',
    skin = M(RS.skin || SKIN, metal ? { roughness: 0.3, metalness: 0.6 } : { roughness: 0.55 });
  const outfit = M(RS.outfit, metal ? { roughness: 0.3, metalness: 0.65 } : {});
  g.userData.eyes = [];
  // 腳、身體、手
  [-1, 1].forEach(s => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.12, 6, 12), M(RS.legs, metal ? { metalness: 0.6, roughness: 0.3 } : {}));
    leg.position.set(s * 0.09, 0.12, 0);
    g.add(leg);
    const shoe = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 14, 10),
      M(L === 'landlord' ? '#2563eb' : L === 'lady' ? '#ffd23f' : metal ? '#475569' : '#ffffff'),
    );
    shoe.scale.set(1, 0.6, 1.4);
    shoe.position.set(s * 0.09, 0.04, 0.03);
    g.add(shoe);
  });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.14, 8, 18), outfit);
  body.position.y = 0.38;
  body.scale.z = 0.85;
  g.add(body);
  if (L === 'landlord') {
    body.scale.set(1.3, 1.02, 1.2);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), outfit);
    belly.position.set(0, 0.33, 0.1);
    g.add(belly);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 6, 24), M('#ffcc33', { metalness: 0.8, roughness: 0.25 }));
    chain.rotation.x = Math.PI / 2 - 0.3;
    chain.position.set(0, 0.52, 0.04);
    g.add(chain);
  }
  if (L === 'lady') {
    const sk = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.26, 24, 1, true), M(RS.outfit, { side: THREE.DoubleSide }));
    sk.position.y = 0.26;
    g.add(sk);
    const pearl = new THREE.Group();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2,
        pp = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), M('#fffaf0', { roughness: 0.2 }));
      pp.position.set(Math.cos(a) * 0.13, 0, Math.sin(a) * 0.12);
      pearl.add(pp);
    }
    pearl.position.y = 0.55;
    g.add(pearl);
  }
  if (L === 'alien') {
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 8, 24), M('#8b5cf6', { emissive: '#8b5cf6', emissiveIntensity: 0.5 }));
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.33;
    g.add(belt);
  }
  if (metal) {
    const panel = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.15, 0.03, 2, 0.01), M('#1e293b'));
    panel.position.set(0, 0.4, 0.17);
    g.add(panel);
    (
      [
        ['#ef4444', -0.05],
        ['#22c55e', 0],
        ['#eab308', 0.05],
      ] as [string, number][]
    ).forEach(([c, x]) => {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), M(c, { emissive: c, emissiveIntensity: 1 }));
      l.position.set(x, 0.43, 0.19);
      g.add(l);
    });
  }
  g.userData.arms = [];
  [-1, 1].forEach(s => {
    const pv = new THREE.Group();
    pv.position.set(s * 0.2, 0.5, 0.02);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 6, 10), outfit);
    arm.position.set(s * 0.045, -0.09, 0);
    arm.rotation.z = s * 0.5;
    pv.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), skin);
    hand.position.set(s * 0.1, -0.2, 0.02);
    pv.add(hand);
    g.add(pv);
    g.userData.arms.push(pv);
  });
  // 衣服細節：領口與口袋
  if (!metal) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 20), M('#ffffff'));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.56;
    g.add(collar);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.02), M('#ffffff', { transparent: true, opacity: 0.55 }));
    pocket.position.set(-0.08, 0.34, 0.18);
    if (L !== 'lady' && L !== 'landlord') g.add(pocket);
  }
  // 隨身道具（拿在右手）
  {
    const R = g.userData.arms[1],
      prop = new THREE.Group();
    prop.position.set(0.1, -0.2, 0.06);
    if (RS.prop === 'phone') {
      const ph = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.14, 0.02, 2, 0.01), M('#1f2937'));
      prop.add(ph);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.11), M('#22d3ee', { emissive: '#22d3ee', emissiveIntensity: 0.8 }));
      sc.position.z = 0.011;
      prop.add(sc);
      prop.rotation.x = -0.6;
      prop.position.z = 0.1;
    } else if (RS.prop === 'paper') {
      const np = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.26, 0.012),
        M('#ffffff', {
          map: canvasTex(64, 80, (x, w, h) => {
            x.fillStyle = '#f7f3e8';
            x.fillRect(0, 0, w, h);
            x.fillStyle = '#333';
            x.fillRect(6, 6, 52, 10);
            x.fillStyle = '#999';
            for (let k = 0; k < 8; k++) x.fillRect(6, 22 + k * 7, k % 3 === 2 ? 30 : 52, 3);
            x.fillStyle = '#e5484d';
            x.fillRect(38, 24, 20, 16);
          }),
        }),
      );
      np.rotation.y = -0.5;
      prop.add(np);
      prop.position.set(0.02, -0.12, 0.14);
    } else if (RS.prop === 'tablet') {
      const tb = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.17, 0.015, 2, 0.01), M('#111827'));
      prop.add(tb);
      const sc = new THREE.Mesh(
        new THREE.PlaneGeometry(0.21, 0.14),
        M('#ffffff', {
          map: canvasTex(64, 44, (x, w, h) => {
            x.fillStyle = '#0b1326';
            x.fillRect(0, 0, w, h);
            x.strokeStyle = '#3ddc84';
            x.lineWidth = 3;
            x.beginPath();
            x.moveTo(4, 38);
            x.lineTo(18, 28);
            x.lineTo(28, 32);
            x.lineTo(42, 16);
            x.lineTo(60, 6);
            x.stroke();
          }),
          emissive: '#ffffff',
          emissiveIntensity: 0.3,
        }),
      );
      sc.position.z = 0.009;
      prop.add(sc);
      prop.rotation.x = -0.9;
      prop.position.set(-0.02, -0.12, 0.16);
    } else if (RS.prop === 'ufo') {
      const sc = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 12), M('#cbd5e1', { metalness: 0.7, roughness: 0.25 }));
      sc.scale.y = 0.3;
      prop.add(sc);
      const dm = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        M('#7dd3fc', { transparent: true, opacity: 0.8, emissive: '#38bdf8', emissiveIntensity: 0.4 }),
      );
      dm.position.y = 0.02;
      prop.add(dm);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2,
          lt = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), M('#facc15', { emissive: '#facc15', emissiveIntensity: 1 }));
        lt.position.set(Math.cos(a) * 0.1, -0.005, Math.sin(a) * 0.1);
        prop.add(lt);
      }
      prop.position.set(0.08, -0.14, 0.12);
    } else if (RS.prop === 'handbag') {
      const bg = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.12, 0.06, 2, 0.02), M('#ff5fa2'));
      prop.add(bg);
      const hd = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 14, Math.PI), M('#ffcc33', { metalness: 0.8, roughness: 0.25 }));
      hd.position.y = 0.06;
      prop.add(hd);
      const cl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.01), M('#ffcc33', { metalness: 0.8, roughness: 0.25 }));
      cl.position.set(0, 0.02, 0.032);
      prop.add(cl);
      prop.position.set(0.04, -0.2, 0.06);
    } else if (RS.prop === 'fan') {
      const fan = new THREE.Mesh(
        new THREE.CircleGeometry(0.16, 20, Math.PI * 0.25, Math.PI * 0.5),
        M('#fef3c7', {
          side: THREE.DoubleSide,
          map: canvasTex(
            64,
            64,
            (x, w, h) => {
              x.fillStyle = '#fef3c7';
              x.fillRect(0, 0, w, h);
              x.strokeStyle = '#d97706';
              x.lineWidth = 2;
              for (let k = 0; k < 9; k++) {
                x.beginPath();
                x.moveTo(32, 64);
                x.lineTo(k * 8, 0);
                x.stroke();
              }
              x.fillStyle = '#e5484d';
              x.font = '900 22px sans-serif';
              x.textAlign = 'center';
              x.fillText('租', 32, 30);
            },
            1,
            1,
          ),
        }),
      );
      fan.position.y = -0.04;
      prop.add(fan);
      const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.08), M('#8b5a2b'));
      hd.position.y = -0.06;
      prop.add(hd);
      prop.position.set(0.04, -0.12, 0.12);
      prop.rotation.x = -0.3;
    } else if (RS.prop === 'claw') {
      [-1, 1].forEach(s2 => {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.08, 0.03), M('#475569', { metalness: 0.7, roughness: 0.3 }));
        f.position.set(s2 * 0.035, -0.05, 0);
        f.rotation.z = s2 * 0.35;
        prop.add(f);
      });
      prop.position.set(0.1, -0.22, 0.02);
    } else {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.15, 16), M('#f2dcc0', { transparent: true, opacity: 0.85 }));
      prop.add(cup);
      for (let k = 0; k < 5; k++) {
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), M('#2a1a10'));
        pearl.position.set(Math.cos(k * 1.3) * 0.025, -0.05, Math.sin(k * 1.3) * 0.025);
        prop.add(pearl);
      }
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.01, 16), M('#ffffff'));
      lid.position.y = 0.078;
      prop.add(lid);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16), M('#ff5c8a'));
      straw.position.set(0.015, 0.14, 0);
      straw.rotation.z = -0.2;
      prop.add(straw);
      prop.position.set(0.1, -0.13, 0.05);
    }
    R.add(prop);
  }
  // 頭
  const HY = 0.86,
    HR = 0.36;
  if (L !== 'alien' && L !== 'robot') {
    const head = new THREE.Mesh(new THREE.SphereGeometry(HR, 36, 28), skin);
    head.position.y = HY;
    head.scale.set(1.05, 0.98, 1);
    g.add(head);
    [-1, 1].forEach(s => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), skin);
      ear.scale.set(0.6, 1, 0.8);
      ear.position.set(s * HR * 1.02, HY - 0.03, 0);
      g.add(ear);
    });
    eye(g, -0.13, HY - 0.02, HR - 0.04, 0.075);
    eye(g, 0.13, HY - 0.02, HR - 0.04, 0.075);
    [-1, 1].forEach(s => {
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), M('#ff9fa8', { transparent: true, opacity: 0.7 }));
      bl.scale.set(1.3, 0.7, 0.4);
      bl.position.set(s * 0.22, HY - 0.12, HR - 0.07);
      g.add(bl);
    });
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 16, Math.PI), M('#9a3a2a'));
    mouth.rotation.z = Math.PI;
    mouth.position.set(0, HY - 0.16, HR - 0.02);
    g.add(mouth);
  }
  if (L === 'cap') {
    // 阿發：棒球帽少年
    const hair = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.03, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.42), M('#4a2a14'));
    hair.position.y = HY;
    g.add(hair);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(HR * 1.07, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.38),
      M('#ff8a1f', { roughness: 0.5 }),
    );
    cap.position.y = HY + 0.04;
    g.add(cap);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 24, 1, false, 0, Math.PI), M('#ff8a1f'));
    brim.rotation.y = -Math.PI / 2;
    brim.position.set(0, HY + 0.16, 0.24);
    brim.rotation.x = -0.25;
    g.add(brim);
    const logo = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20), M('#ffffff'));
    logo.position.set(0, HY + 0.28, 0.27);
    logo.rotation.x = -0.75;
    g.add(logo);
  } else if (L === 'oldman') {
    // 老謝：白髮眼鏡老伯
    [-1, 1].forEach(s => {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), M('#f1f1f1'));
      tuft.position.set(s * 0.33, HY + 0.02, -0.03);
      g.add(tuft);
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 8, 24), M('#5a3a1a'));
      lens.position.set(s * 0.13, HY - 0.02, HR - 0.01);
      g.add(lens);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.016, 0.016), M('#5a3a1a'));
    bridge.position.set(0, HY - 0.01, HR);
    g.add(bridge);
    const must = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), M('#f1f1f1'));
    must.scale.set(1.6, 0.5, 0.6);
    must.position.set(0, HY - 0.12, HR - 0.01);
    g.add(must);
    const tie = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), M('#e5484d'));
    tie.rotation.x = Math.PI;
    tie.position.set(0, 0.42, 0.18);
    g.add(tie);
  } else if (L === 'spiky') {
    // 阿凱：刺蝟頭墨鏡
    for (let k = 0; k < 9; k++) {
      const a = (k / 8 - 0.5) * 2.4,
        sp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 10), M('#2a2f3a'));
      sp.position.set(Math.sin(a) * 0.3, HY + 0.24 + Math.cos(a) * 0.06, -0.05 - Math.abs(Math.sin(a)) * 0.05);
      sp.rotation.z = -a * 0.6;
      sp.rotation.x = -0.3;
      g.add(sp);
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.02, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.35), M('#2a2f3a'));
    top.position.y = HY;
    g.add(top);
    const sh = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.13, 0.06, 2, 0.03), M('#111827', { roughness: 0.1, metalness: 0.6 }));
    sh.position.set(0, HY, HR - 0.02);
    g.add(sh);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.01), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.5 }));
    gl.position.set(-0.12, HY + 0.03, HR + 0.02);
    g.add(gl);
  } else if (L === 'buns') {
    // 小莉：雙包包頭
    const hair = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.04, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.48), M('#7a3b12'));
    hair.position.y = HY;
    hair.rotation.x = -0.15;
    g.add(hair);
    [-1, 1].forEach(s => {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), M('#7a3b12'));
      bun.position.set(s * 0.27, HY + 0.27, -0.02);
      g.add(bun);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 18), M('#ff5c8a'));
      rib.position.set(s * 0.27, HY + 0.17, 0.02);
      rib.rotation.x = 1.2;
      g.add(rib);
    });
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), M('#7a3b12'));
    bang.scale.set(1.8, 0.6, 0.8);
    bang.position.set(0, HY + 0.2, 0.25);
    g.add(bang);
  } else if (L === 'lady') {
    // 金小姐：金色大波浪＋皇冠
    const hm = M('#f5c542', { roughness: 0.45 });
    const hair = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.05, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), hm);
    hair.position.y = HY;
    hair.rotation.x = -0.2;
    g.add(hair);
    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.38, 0.5, 20, 1, true, Math.PI * 0.5, Math.PI),
      M('#f5c542', { side: THREE.DoubleSide, roughness: 0.45 }),
    );
    back.position.set(0, HY - 0.18, -0.03);
    g.add(back);
    [-1, 1].forEach(s => {
      for (let k = 0; k < 3; k++) {
        const cu = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), hm);
        cu.position.set(s * 0.34, HY - 0.08 - k * 0.14, 0.02 - k * 0.03);
        g.add(cu);
      }
    });
    const tia = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 24, Math.PI), M('#ffcc33', { metalness: 0.85, roughness: 0.2 }));
    tia.position.set(0, HY + 0.3, 0.1);
    tia.rotation.x = -0.4;
    g.add(tia);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.045),
      M('#ff5fa2', { metalness: 0.3, roughness: 0.1, emissive: '#ff5fa2', emissiveIntensity: 0.4 }),
    );
    gem.position.set(0, HY + 0.47, 0.06);
    g.add(gem);
    [-1, 1].forEach(s => {
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.014, 0.01), M('#2a1a10'));
      lash.position.set(s * 0.13, HY + 0.08, HR - 0.01);
      lash.rotation.z = s * -0.25;
      g.add(lash);
    });
  } else if (L === 'landlord') {
    // 包租公：地中海＋粗眉＋八字鬍
    const hm = M('#2a1a10');
    [-1, 1].forEach(s => {
      const side = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), hm);
      side.scale.set(0.6, 1, 1);
      side.position.set(s * 0.31, HY + 0.05, -0.08);
      g.add(side);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.03), hm);
      brow.position.set(s * 0.13, HY + 0.1, HR - 0.02);
      brow.rotation.z = s * 0.15;
      g.add(brow);
    });
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M('#ffffff', { transparent: true, opacity: 0.5 }));
    shine.position.set(-0.1, HY + 0.3, 0.15);
    g.add(shine);
    const must = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), hm);
    must.scale.set(1.8, 0.45, 0.6);
    must.position.set(0, HY - 0.1, HR - 0.005);
    g.add(must);
  } else if (L === 'alien') {
    // 嗶嗶：Q 版外星人
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.42, 36, 28), skin);
    hd.position.y = HY + 0.04;
    hd.scale.set(1.1, 1, 0.95);
    g.add(hd);
    [-1, 1].forEach(s => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), M('#0b0b1a', { roughness: 0.05, metalness: 0.2 }));
      e.scale.set(0.9, 1.25, 0.45);
      e.rotation.z = s * 0.45;
      e.position.set(s * 0.16, HY + 0.02, 0.36);
      g.add(e);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.8 }));
      hl.position.set(s * 0.16 + 0.03, HY + 0.08, 0.41);
      g.add(hl);
      [e, hl].forEach(x => {
        x.userData.by = x.scale.y;
        g.userData.eyes.push(x);
      });
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3), skin);
      ant.position.set(s * 0.14, HY + 0.52, 0);
      ant.rotation.z = -s * 0.35;
      g.add(ant);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), M('#facc15', { emissive: '#facc15', emissiveIntensity: 0.9 }));
      ball.position.set(s * 0.2, HY + 0.67, 0);
      g.add(ball);
    });
    const mouth2 = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 14, Math.PI), M('#1f5f1a'));
    mouth2.rotation.z = Math.PI;
    mouth2.position.set(0, HY - 0.17, 0.38);
    g.add(mouth2);
    [-1, 1].forEach(s => {
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M('#c084fc', { transparent: true, opacity: 0.6 }));
      bl.scale.set(1.3, 0.7, 0.4);
      bl.position.set(s * 0.27, HY - 0.12, 0.33);
      g.add(bl);
    });
  } else if (L === 'robot') {
    // Robo：方頭機器人
    const hd = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.56, 0.56, 3, 0.1), M('#cbd5e1', { metalness: 0.65, roughness: 0.28 }));
    hd.position.y = HY;
    g.add(hd);
    const vis = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.24, 0.04, 2, 0.05), M('#0f172a', { roughness: 0.1 }));
    vis.position.set(0, HY + 0.02, 0.27);
    g.add(vis);
    [-1, 1].forEach(s => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), M('#22d3ee', { emissive: '#22d3ee', emissiveIntensity: 1.4 }));
      e.scale.z = 0.4;
      e.position.set(s * 0.12, HY + 0.03, 0.295);
      g.add(e);
      e.userData.by = e.scale.y;
      g.userData.eyes.push(e);
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 14), M('#64748b', { metalness: 0.7, roughness: 0.3 }));
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(s * 0.35, HY, 0);
      g.add(bolt);
    });
    const grill = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.01), M('#22d3ee', { emissive: '#22d3ee', emissiveIntensity: 0.8 }));
    grill.position.set(0, HY - 0.15, 0.285);
    g.add(grill);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22), M('#64748b', { metalness: 0.7 }));
    ant.position.set(0, HY + 0.38, 0);
    g.add(ant);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), M('#ef4444', { emissive: '#ef4444', emissiveIntensity: 1.2 }));
    bulb.position.set(0, HY + 0.5, 0);
    g.add(bulb);
  }

  g.scale.setScalar(1.35);
  shadeAll(g);
  g.add(blob(0.36, 0.006, 0.9));
  return g;
}

/** 同一格 4 位玩家各自的站位偏移 */
export const SLOT: [number, number][] = [
  [-0.34, -0.3],
  [0.34, -0.3],
  [-0.34, 0.32],
  [0.34, 0.32],
];

/** 建立玩家 i 的角色並放進場景（合併靜態零件以加速） */
export const buildChar = (i: PlayerIndex): CharModel => {
  const c = makeChar(i);
  mergeLocal(c, new Set([...c.userData.eyes, ...c.userData.arms]));
  scene.add(c);
  return c;
};

/** 4 位玩家的角色模型 */
export const chars: CharModel[] = PL.map((_, i) => buildChar(i));

/** 換角：依選好的角色重建 4 位玩家 */
export function setCast(cids: number[]): void {
  cids.forEach((cid, i) => {
    const p = PL[i];
    p.cid = cid;
    p.name = ROSTER[cid].name;
    p.col = ROSTER[cid].col;
    p.img = ROSTER[cid].img;
    const old = chars[i],
      nc = buildChar(i);
    nc.position.copy(old.position);
    nc.rotation.y = old.rotation.y;
    scene.remove(old);
    chars[i] = nc;
  });
  G.follow = chars[0];
  hud(0);
}

/** 每位玩家所在的格子 */
export const where: number[] = [0, 0, 0, 0];

/** 站在格子 t 上的高度 */
export const standY = (t: number): number => (tiles[t].bridge ? 0.4 + 0.345 : TOPY);

/** 玩家 i 站在格子 t 的位置 */
export function spot(i: PlayerIndex, t: number): THREE.Vector3 {
  const p = wp(...tiles[t].xy);
  return new THREE.Vector3(p.x + SLOT[i][0], standY(t), p.z + SLOT[i][1]);
}

chars.forEach((c, i) => {
  c.position.copy(spot(i, where[i]));
  c.rotation.y = 0.3;
});

export const ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.38, 0.04, 10, 40),
  M('#ffd23f', { emissive: '#ffb000', emissiveIntensity: 0.9 }),
);

ring.rotation.x = Math.PI / 2;

scene.add(ring);

{
  const ar = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  ar.setSize(160, 160);
  ar.outputColorSpace = THREE.SRGBColorSpace;
  const as = new THREE.Scene();
  as.add(new THREE.HemisphereLight('#ffffff', '#ffd9a0', 1.6));
  const dl = new THREE.DirectionalLight('#ffffff', 1.6);
  dl.position.set(1, 2, 3);
  as.add(dl);
  const ac = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
  ac.position.set(0.2, 1.22, 2.3);
  ac.lookAt(0, 1.02, 0);
  ROSTER.forEach((r, k) => {
    const c = makeCharC(k);
    as.add(c);
    ar.render(as, ac);
    r.img = ar.domElement.toDataURL();
    as.remove(c);
  });
  PL.forEach(pl => (pl.img = ROSTER[pl.cid].img));
  ar.dispose();
}

/** 點玩家資訊卡可查看資產 */
export function bindPlayerCards(): void {
  document.querySelectorAll<HTMLElement>('#players .pc').forEach((el, k) => {
    el.onclick = () => {
      if (G.$('modal').hidden) G.openPlayer(k);
    };
    el.title = '點擊查看資產';
  });
}

/** 玩家狀態圖示（監獄、住院、凍結…） */
export const pStatus = (p: Player): string =>
  [
    p.jail && '🔒',
    p.hosp && '🏥',
    p.frozen && '❄',
    p.slow && '🍌',
    p.nosalary && '💸',
    p.one && '🚗',
    p.nocard && '🚫',
    p.nobuy && '⛔',
    p.quizfail && '😪',
    p.tollx2 && '✖2',
    hasShield(p.cards) >= 0 && '🛡',
  ]
    .filter(Boolean)
    .map(e => ' ' + e)
    .join('');

/** 重畫畫面上的玩家資訊列、自己的頭像與資產、日期與指數、手牌（c＝目前輪到誰） */
export function hud(c: PlayerIndex = G.cur): void {
  G.renderGoal();
  G.$('players').innerHTML = PL.map(
    (p, i) =>
      `<div class="pc${i === c ? ' cur' : ''}${p.out ? ' out' : ''}" style="background:linear-gradient(135deg,#fffdf6 55%,${p.col}33);${i === c ? `box-shadow:0 0 0 3px ${p.col},0 0 18px ${p.col}aa,0 4px 0 #c9b08a` : ''}"><span class="no" style="background:${p.col}">${i + 1}</span><img src="${p.img}" alt="" style="background:radial-gradient(#fff 40%,${p.col}66);border-color:${i === c ? p.col : '#fff'}"><div><div class="nm">${p.name}${p.out ? '<em class="outtag">破產</em>' : ''}${i === 0 ? '<em class="youtag">你</em>' : ''}${p.frozen ? ' <small style="color:#e5484d">凍結</small>' : ''}</div><div class="v"><i class="ic">$</i>${fmt(p.cash)}</div><div class="v"><i class="is">股</i>${fmt(stockVal(i))} <span style="color:#8a6b4a">· 卡${p.cards.length}${pStatus(p)}</span></div></div></div>`,
  ).join('');
  bindPlayerCards();
  (G.$('meImg') as HTMLImageElement).src = PL[c].img!;
  G.$('meName').textContent = PL[c].name;
  G.$('meName').style.background = PL[c].col;
  G.$('me').style.boxShadow = `0 0 0 4px ${PL[c].col},0 0 20px ${PL[c].col}99,0 6px 16px #0005`;
  G.$('me').style.background = `radial-gradient(#fff 35%,${PL[c].col}77)`;
  G.$('cash').textContent = fmt(PL[0].cash);
  G.$('dep').textContent = fmt(PL[0].dep);
  G.$('stock').textContent = fmt(stockVal(0));
  G.$('dayN').textContent = String(Math.min(G.day, G.MAXDAY));
  G.$('dayS').textContent = '/' + G.MAXDAY + ' · 指數 ' + indexHist[indexHist.length - 1].toLocaleString();
  renderHand();
}
