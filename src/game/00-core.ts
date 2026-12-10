// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { INDUSTRIES, BUILDINGS, COMPANIES, NEWS_DATA, CARDS, QUIZ_DATA, CHARACTERS, NPCS, CAMPAIGN } from '/src/data/index.ts';
// <modules>
import * as UtilModule from '/src/core/util.ts';
import * as StateModule from '/src/core/state.ts';
import * as UiModule from '/src/ui/index.ts';
import * as CharactersModule from '/src/characters/index.ts';
import * as BoardModule from '/src/board/path.ts';
import * as MarketModule from '/src/market/index.ts';
import * as TurnModule from '/src/turn/index.ts';
import * as CardsModule from '/src/cards/index.ts';
import * as AiModule from '/src/ai/index.ts';
import * as QuizModule from '/src/quiz/index.ts';
import * as NpcModule from '/src/npc/index.ts';
import { bindGame } from '/src/core/game.ts';
// 已搬成獨立模組的程式：取出成共用名稱，其餘片段照舊使用（會被其他片段包裝的函式用 let）
const { fmt, SIM, simYield, tween, wait, READ_EXTRA, toastT, toast } = UtilModule;
const { ROSTER, PL, PFRESH } = StateModule;
const { say, ask, LogEntry, EVLOG, logEv, renderLog, toggleLog, applyGfx } = UiModule;
const { abOf, luckyDraw, selectChar } = CharactersModule;
const { next } = BoardModule;
const { CHAIR_MIN, FREE_MIN, FEE, TAX, feeOf, floatOf, stockVal, worth, LOAN_RATE, MAINT, LOAN_CAP, mRatio, loanRoom, marginCall, indexNow, chairOf, updateChair, give, sellShares, GameMode, ModeKey, MODES, LENS, CFG, goalOf, goalText, openGoal, setupGame, NEWS, pickNews, effectText, applyNews, marketHTML, openMarket } = MarketModule;
let checkWin = MarketModule.checkWin;
let renderGoal = MarketModule.renderGoal;
let goalBody = MarketModule.goalBody;
const { alive, aliveIdx, settleDebt, bankrupt, landOn, rollAnim2, quickRoll, fxSkip, readyHuman, turn } = TurnModule;
let closeDay = TurnModule.closeDay;
let gameOver = TurnModule.gameOver;
let endTurn = TurnModule.endTurn;
const { CARD, CARD_KEYS, FIN_KEYS, ATK_KEYS, HAND_MAX, cardSvg, cardBg, cardTag, attack, pickCompany, bumpPrice, warp, sendTo, payMed, renderHand, cardMenu, START_WORTH, dealStart, drawCard, canAct, others, mostHeld, cardOk } = CardsModule;
let useCard = CardsModule.useCard;
const { AIP, aip, aiPre, TAUNT, taunt, atkScore, aiAttack, tileScore, bestDice, newsBias, aiFinCards } = AiModule;
const { QuizLevel, Question, QUIZ, QLV, QB, pickLevel, nextQuiz, quiz } = QuizModule;
const { PL_LINES, plTalkAt, plTalk, NPC_DEF, NPC_LIFE, npcs, spawnNPC, removeNPC, renderNpcBar, npcHop, npcTick, makeNPC, drawNpcLabel, npcPos } = NpcModule;
let npcMeet = NpcModule.npcMeet;
// </modules>

const $ = id => document.getElementById(id);
// <bind>
// 讓獨立模組透過 G 即時存取串接片段裡的共用變數與函式（見 src/core/game.ts）
bindGame({
  get $() { return $; },
  get BT() { return BT; },
  get BTYPE() { return BTYPE; },
  get COMP() { return COMP; },
  get FORK() { return FORK; },
  get HOSP() { return HOSP; },
  get IND() { return IND; },
  get INDEX_BASE() { return INDEX_BASE; },
  get INIT() { return INIT; },
  get JAIL() { return JAIL; },
  get JOIN() { return JOIN; },
  get LS() { return LS; },
  get M() { return M; },
  get MAXDAY() { return MAXDAY; },
  get NR() { return NR; },
  get SET() { return SET; },
  get SHORT() { return SHORT; },
  get SKIN() { return SKIN; },
  get SPD() { return SPD; }, set SPD(v) { SPD = v; },
  get TNAME() { return TNAME; },
  get TOPY() { return TOPY; },
  get UP() { return UP; },
  get aiProd() { return aiProd; },
  get auto() { return auto; }, set auto(v) { auto = v; },
  get balloonDay() { return balloonDay; },
  get baseSpd() { return baseSpd; },
  get birds() { return birds; },
  get bubble() { return bubble; },
  get buildCost() { return buildCost; },
  get buildMenu() { return buildMenu; },
  get busy() { return busy; }, set busy(v) { busy = v; },
  get capSp() { return capSp; },
  get chars() { return chars; },
  get checkWin() { return checkWin; },
  get closeDay() { return closeDay; },
  get compTex() { return compTex; },
  get cur() { return cur; }, set cur(v) { cur = v; },
  get day() { return day; }, set day(v) { day = v; },
  get die() { return die; },
  get drawBoard() { return drawBoard; },
  get endTurn() { return endTurn; },
  get facadeTex() { return facadeTex; },
  get flagOf() { return flagOf; },
  get follow() { return follow; }, set follow(v) { follow = v; },
  get gameOver() { return gameOver; },
  get gameSnap() { return gameSnap; },
  get goalBody() { return goalBody; },
  get hud() { return hud; },
  get indexHist() { return indexHist; },
  get marketMood() { return marketMood; }, set marketMood(v) { marketMood = v; },
  get nextNews() { return nextNews; }, set nextNews(v) { nextNews = v; },
  get npcLife() { return npcLife; },
  get npcMeet() { return npcMeet; },
  get openProducts() { return openProducts; },
  get placeBuilding() { return placeBuilding; },
  get pop() { return pop; },
  get preRollTalk() { return preRollTalk; },
  get prodLiquidate() { return prodLiquidate; },
  get prodVal() { return prodVal; },
  get renderer() { return renderer; },
  get rollAnim() { return rollAnim; },
  get scene() { return scene; },
  get sfx() { return sfx; },
  get shadeAll() { return shadeAll; },
  get showChart() { return showChart; },
  get showIndexChart() { return showIndexChart; },
  get sparkSVG() { return sparkSVG; },
  get spot() { return spot; },
  get started() { return started; },
  get sun() { return sun; },
  get tileMeshes() { return tileMeshes; },
  get tiles() { return tiles; },
  get trySave() { return trySave; },
  get useCard() { return useCard; },
  get useFacility() { return useFacility; },
  get waiting() { return waiting; }, set waiting(v) { waiting = v; },
  get walkers() { return walkers; },
  get where() { return where; },
  get wp() { return wp; },
});
// </bind>
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { $('err').style.display = 'flex'; throw e; }
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
{ const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#3fa4ef'); g.addColorStop(0.55, '#9fd8ff'); g.addColorStop(1, '#e6f6ff'); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; }
scene.fog = new THREE.Fog('#d9f0ff', 40, 115);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 400);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.enablePan = false;
controls.minPolarAngle = 0.5; controls.maxPolarAngle = 1.05;
controls.minDistance = 5; controls.maxDistance = 75;

scene.add(new THREE.HemisphereLight('#ffffff', '#7a9a5a', 1.25));
const sun = new THREE.DirectionalLight('#fff4dc', 2.1);
sun.position.set(-8, 18, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 1, far: 80 }); sun.shadow.mapSize.set(3072, 3072);
sun.shadow.bias = -0.0005; scene.add(sun);
const fill = new THREE.DirectionalLight('#cfe6ff', 0.55); fill.position.set(8, 6, -6); scene.add(fill);

const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7 }, o));
const add = (mesh, x, y, z, parent = scene) => { mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh; };
const BLOBTEX = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
function blob(r, y = 0.01, op = 1) { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: BLOBTEX, transparent: true, depthWrite: false, opacity: op })); m.rotation.x = -Math.PI/2; m.position.y = y; m.renderOrder = 1; return m; }
function canvasTex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; }
function BRICK() { return canvasTex(128, 64, (x, w, h) => { x.fillStyle = '#e8dcc4'; x.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let c = -1; c < 4; c++) { x.fillStyle = ['#c9a77c', '#bf9a6c', '#d1b38a'][(r + c + 9) % 3]; x.fillRect(c * 36 + (r % 2) * 18 + 2, r * 16 + 2, 32, 12); } }, 3, 2); }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const matKey = m => [m.type, m.color && m.color.getHexString(), m.map && m.map.uuid, m.emissiveMap && m.emissiveMap.uuid, m.roughness, m.metalness, m.emissive && m.emissive.getHexString(), m.emissiveIntensity, m.transparent, m.opacity, m.side, m.clearcoat].join('|');
// 把群組內同材質的零件合併成一個網格（保留 keep 裡會動的零件）
function mergeLocal(g, keep = new Set()) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), groups = new Map(), victims = [];
  const kept = o => { for (let q = o; q && q !== g; q = q.parent) if (keep.has(q)) return true; return false; };
  g.traverse(o => { if (!o.isMesh || Array.isArray(o.material) || kept(o) || !o.visible) return;
    if (Object.keys(o.geometry.attributes).sort().join() !== 'normal,position,uv') return;
    const k = matKey(o.material) + '|' + o.castShadow + '|' + o.receiveShadow; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); });
  groups.forEach(list => { if (list.length < 2) return;
    const mg = mergeGeometries(list.map(o => { const ge = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); ge.clearGroups(); ge.applyMatrix4(inv.clone().multiply(o.matrixWorld)); return ge; }), false);
    if (!mg) return; const m = new THREE.Mesh(mg, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; g.add(m); victims.push(...list); });
  victims.forEach(o => o.parent && o.parent.remove(o)); return g;
}
const shadeAll = g => g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
