// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { chars } from '../characters/model';
import { G } from '../core/game';
import { M, camera, controls, scene } from './core';
import { capSp } from './buildings';

export function face(n) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
  const P = {1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,-1],[-1,1],[1,1]],5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],6:[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]}[n];
  x.fillStyle = n === 1 ? '#e5484d' : '#2a1a10'; P.forEach(([a,b]) => { x.beginPath(); x.arc(64 + a*32, 64 + b*32, n === 1 ? 20 : 12, 0, 7); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 });
}

export const die = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.55, 0.55, 4, 0.09), [1,6,2,5,3,4].map(face));

die.castShadow = true;

die.visible = false;

scene.add(die);

export const UP = { 1:[0,0,Math.PI/2], 2:[-Math.PI/2,0,0], 3:[0,0,0], 4:[Math.PI,0,0], 5:[Math.PI/2,0,0], 6:[0,0,-Math.PI/2] };

export const pops = [];

export function pop(text, col, at) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 96; const x = c.getContext('2d');
  x.font = '900 64px "Noto Sans TC",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.strokeStyle = '#fff'; x.strokeText(text, 160, 50); x.fillStyle = col; x.fillText(text, 160, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); sp.scale.set(1.6, 0.48, 1); sp.position.copy(at); sp.renderOrder = 20; scene.add(sp); capSp(sp, 44);
  pops.push({ sp, t0: performance.now(), y0: at.y });
  if (/^[+-]\$/.test(text)) coins(at.clone().add(new THREE.Vector3(0, -1.2, 0)), text[0] === '+');
}

export const coinGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.04, 20), coinMat = M('#ffcf33', { metalness: 0.75, roughness: 0.25, emissive: '#b37a00', emissiveIntensity: 0.25 });

export const coinsArr = [];

export function coins(at, gain) { for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(coinGeo, coinMat); c.castShadow = true; c.position.copy(at); c.rotation.x = Math.PI / 2;
  const a = k / 9 * Math.PI * 2; c.userData = { v: new THREE.Vector3(Math.cos(a) * 1.6, gain ? 4 + Math.random() * 1.5 : 2.5, Math.sin(a) * 1.6), t0: performance.now(), gain };
  if (!gain) c.material = coinMat.clone(); scene.add(c); coinsArr.push(c); } }

export const OFFSET = new THREE.Vector3(-3.0, 7.4, 7.6);

// 開局鏡頭對準第 1 位玩家（此時 follow 就是 chars[0]；follow 變數本身留在串接片段，因為很多地方會改它）
controls.target.copy(chars[0].position);

camera.position.copy(chars[0].position).add(OFFSET.clone().multiplyScalar(innerWidth < innerHeight ? 1.6 : 1));

controls.update();
