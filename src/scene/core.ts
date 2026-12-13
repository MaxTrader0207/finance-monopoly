// 3D 場景基礎：渲染器、場景（天空漸層、霧）、鏡頭與滑鼠控制、燈光，以及建模用的小工具
// 載入時就會建立渲染器與場景（不支援 WebGL 時顯示錯誤畫面）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export let renderer: THREE.WebGLRenderer;

try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (e) {
  document.getElementById('err')!.style.display = 'flex';
  throw e;
}

renderer.setPixelRatio(Math.min(2, devicePixelRatio));

renderer.setSize(innerWidth, innerHeight);

renderer.shadowMap.enabled = true;

renderer.shadowMap.type = THREE.PCFSoftShadowMap;

renderer.outputColorSpace = THREE.SRGBColorSpace;

document.body.prepend(renderer.domElement);

export const scene = new THREE.Scene();

{
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#3fa4ef');
  g.addColorStop(0.55, '#9fd8ff');
  g.addColorStop(1, '#e6f6ff');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  scene.background = t;
}

scene.fog = new THREE.Fog('#d9f0ff', 40, 115);

export const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 400);

export const controls = new OrbitControls(camera, renderer.domElement);

controls.enableDamping = true;

controls.enablePan = false;

controls.minPolarAngle = 0.5;

controls.maxPolarAngle = 1.05;

controls.minDistance = 5;

controls.maxDistance = 75;

scene.add(new THREE.HemisphereLight('#ffffff', '#7a9a5a', 1.25));

export const sun = new THREE.DirectionalLight('#fff4dc', 2.1);

sun.position.set(-8, 18, 10);

sun.castShadow = true;

sun.shadow.mapSize.set(2048, 2048);

Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 1, far: 80 });

sun.shadow.mapSize.set(3072, 3072);

// 陰影偏移：normalBias 沿著表面法線推開取樣點，避免樹葉這類曲面「自己遮自己」產生條紋；鏡頭移動時條紋會閃爍、看起來像影子在晃
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.03;

scene.add(sun);

/** 讓陰影範圍剛好包住場景（box）：依光線方向算出盒子 8 個角在光源座標的範圍，陰影貼圖不浪費在空地上，角落的房子和樹也有影子 */
export function fitShadow(box: THREE.Box3, pad = 0.6): void {
  const cam = sun.shadow.camera;
  sun.target.position.copy(box.getCenter(new THREE.Vector3()));
  sun.target.updateMatrixWorld();
  sun.position.copy(sun.target.position).add(new THREE.Vector3(-8, 18, 10));
  sun.updateMatrixWorld();
  cam.position.copy(sun.position);
  cam.lookAt(sun.target.position);
  cam.updateMatrixWorld();
  const inv = cam.matrixWorldInverse,
    lo = new THREE.Vector3(Infinity, Infinity, Infinity),
    hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let k = 0; k < 8; k++) {
    const v = new THREE.Vector3(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).applyMatrix4(inv);
    lo.min(v);
    hi.max(v);
  }
  Object.assign(cam, { left: lo.x - pad, right: hi.x + pad, bottom: lo.y - pad, top: hi.y + pad, near: Math.max(0.5, -hi.z - 2), far: -lo.z + 2 });
  cam.updateProjectionMatrix();
}
scene.add(sun.target);

/* 陰影跟著鏡頭走：只在鏡頭看得到的範圍畫陰影，陰影貼圖的每個像素變小（約細 2 倍），鏡頭移動時邊緣不再鋸齒閃動。
   1. 範圍大小依鏡頭距離分成幾個固定級距，不會每幀伸縮（伸縮會讓影子整片抖）
   2. 中心點對齊陰影貼圖的像素格線（texel snapping），平移時影子邊緣不會游動 */
const SUN_DIR = new THREE.Vector3(-8, 18, 10).normalize(),
  _lsRot = new THREE.Matrix4().lookAt(new THREE.Vector3(), SUN_DIR.clone().negate(), new THREE.Vector3(0, 1, 0)),
  _lsInv = _lsRot.clone().invert(),
  _sc = new THREE.Vector3();
let _shHalf = 0;
/** 依鏡頭目標點與距離更新陰影範圍（每幀呼叫；回傳目前半寬，測試用） */
export function followShadow(target: THREE.Vector3, eye: THREE.Vector3): number {
  const dist = eye.distanceTo(target);
  const steps = [12, 16, 22, 30, 36],
    want = Math.max(10, dist * 1.25 + 4),
    half = steps.find(h => h >= want) || steps[steps.length - 1],
    cam = sun.shadow.camera,
    texel = (2 * half) / sun.shadow.mapSize.x;
  if (half !== _shHalf) {
    _shHalf = half;
    Object.assign(cam, { left: -half, right: half, bottom: -half, top: half, near: 1, far: 90 });
    cam.updateProjectionMatrix();
  }
  // 範圍中心稍微往鏡頭前方偏（畫面上方看得比較遠）；先轉到光源座標、對齊格線再轉回來
  const fx = target.x - eye.x,
    fz = target.z - eye.z,
    fl = Math.hypot(fx, fz) || 1;
  _sc.set(target.x + (fx / fl) * half * 0.3, 0, target.z + (fz / fl) * half * 0.3).applyMatrix4(_lsInv);
  _sc.x = Math.round(_sc.x / texel) * texel;
  _sc.y = Math.round(_sc.y / texel) * texel;
  _sc.applyMatrix4(_lsRot);
  sun.target.position.copy(_sc);
  sun.position.copy(_sc).addScaledVector(SUN_DIR, 40);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
  return half;
}

export const fill = new THREE.DirectionalLight('#cfe6ff', 0.55);

fill.position.set(8, 6, -6);

scene.add(fill);

/** 材質小工具：顏色＋其他參數（預設粗糙度 0.7） */
export const M = (c: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7 }, o));

/** 放到 (x, y, z) 並開啟陰影，加進 parent（預設整個場景） */
export const add = <T extends THREE.Object3D>(mesh: T, x: number, y: number, z: number, parent: THREE.Object3D = scene): T => {
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

export const BLOBTEX = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

/** 地上的圓形假陰影（半徑 r） */
export function blob(r: number, y = 0.01, op = 1): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(r * 2, r * 2),
    new THREE.MeshBasicMaterial({ map: BLOBTEX, transparent: true, depthWrite: false, opacity: op }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.renderOrder = 1;
  return m;
}

/** 用畫布畫一張貼圖（draw 在 w×h 畫布上作畫），可設定重複次數 */
export function canvasTex(
  w: number,
  h: number,
  draw: (x: CanvasRenderingContext2D, w: number, h: number) => void,
  rx = 1,
  ry = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

/** 磚牆貼圖 */
export function BRICK(): THREE.CanvasTexture {
  return canvasTex(
    128,
    64,
    (x, w, h) => {
      x.fillStyle = '#e8dcc4';
      x.fillRect(0, 0, w, h);
      for (let r = 0; r < 4; r++)
        for (let c = -1; c < 4; c++) {
          x.fillStyle = ['#c9a77c', '#bf9a6c', '#d1b38a'][(r + c + 9) % 3];
          x.fillRect(c * 36 + (r % 2) * 18 + 2, r * 16 + 2, 32, 12);
        }
    },
    3,
    2,
  );
}

/** 固定種子的亂數（裝飾物擺放用，每次開局都一樣） */
export let seed = 7;

export const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** 材質的比對鍵（相同鍵的零件可以合併） */
export const matKey = (m: any): string =>
  [
    m.type,
    m.color && m.color.getHexString(),
    m.map && m.map.uuid,
    m.emissiveMap && m.emissiveMap.uuid,
    m.roughness,
    m.metalness,
    m.emissive && m.emissive.getHexString(),
    m.emissiveIntensity,
    m.transparent,
    m.opacity,
    m.side,
    m.clearcoat,
  ].join('|');

// 把群組內同材質的零件合併成一個網格（保留 keep 裡會動的零件）
export function mergeLocal<T extends THREE.Object3D>(g: T, keep: Set<THREE.Object3D> = new Set()): T {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(),
    groups = new Map<string, THREE.Mesh[]>(),
    victims: THREE.Mesh[] = [];
  const kept = (o: THREE.Object3D) => {
    for (let q: THREE.Object3D | null = o; q && q !== g; q = q.parent) if (keep.has(q)) return true;
    return false;
  };
  g.traverse(obj => {
    const o = obj as THREE.Mesh;
    if (!o.isMesh || Array.isArray(o.material) || kept(o) || !o.visible) return;
    if (Object.keys(o.geometry.attributes).sort().join() !== 'normal,position,uv') return;
    const k = matKey(o.material) + '|' + o.castShadow + '|' + o.receiveShadow;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(o);
  });
  groups.forEach(list => {
    if (list.length < 2) return;
    const mg = mergeGeometries(
      list.map(o => {
        const ge = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        ge.clearGroups();
        ge.applyMatrix4(inv.clone().multiply(o.matrixWorld));
        return ge;
      }),
      false,
    );
    if (!mg) return;
    const m = new THREE.Mesh(mg, list[0].material);
    m.castShadow = list[0].castShadow;
    m.receiveShadow = list[0].receiveShadow;
    g.add(m);
    victims.push(...list);
  });
  victims.forEach(o => o.parent && o.parent.remove(o));
  return g;
}

/** 讓群組裡所有網格產生與接收陰影 */
export const shadeAll = (g: THREE.Object3D): void =>
  g.traverse(o => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
