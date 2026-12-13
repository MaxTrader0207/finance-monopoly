// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { INDUSTRIES, BUILDINGS, COMPANIES, NEWS_DATA, CARDS, QUIZ_DATA, CHARACTERS, NPCS, CAMPAIGN } from '/src/data/index.ts';
// <modules>
import '/src/scene/core.ts';
import '/src/board/layout.ts';
import '/src/market/companies.ts';
import '/src/scene/ground.ts';
import '/src/scene/buildings.ts';
import '/src/scene/landmarks.ts';
import '/src/scene/park.ts';
import '/src/scene/pedestrians.ts';
import '/src/characters/model.ts';
import '/src/scene/fx.ts';
import * as SceneModule from '/src/scene/index.ts';
import * as UtilModule from '/src/core/util.ts';
import * as StateModule from '/src/core/state.ts';
import * as UiModule from '/src/ui/index.ts';
import * as CharactersModule from '/src/characters/index.ts';
import * as BoardModule from '/src/board/index.ts';
import * as MarketModule from '/src/market/index.ts';
import * as TurnModule from '/src/turn/index.ts';
import * as CardsModule from '/src/cards/index.ts';
import * as AiModule from '/src/ai/index.ts';
import * as QuizModule from '/src/quiz/index.ts';
import * as NpcModule from '/src/npc/index.ts';
import * as MinigameModule from '/src/minigame/index.ts';
import { bindGame } from '/src/core/game.ts';
// 已搬成獨立模組的程式：取出成共用名稱，其餘片段照舊使用（會被其他片段包裝的函式用 let）
const { flags, spinners, blinkers, windows, building, CAPS, _cv1, _cv2, capSp, capApply, capRestore, sign, STRIPE, stripeTex, MALLTEX, GLASSTEX, signTexCache, textPlate, pad, shopModel, mallModel, towerModel, modelFor, flagOf, bldOf, placeBuilding, TreeStyle, TREE_STYLES, tree, lamp, WINTEX, HC, RC, house, clouds, birds, renderer, scene, camera, controls, sun, fitShadow, followShadow, fill, M, add, BLOBTEX, blob, canvasTex, BRICK, seed, rnd, matKey, mergeLocal, shadeAll, face, die, UP, pops, coinGeo, coinMat, coinsArr, coinN, setCoinN, coins, OFFSET, HX, HZ, road, ripple, water, islet, isA, isB, ISW, ISD, rr, tileTex, tileMeshes, compTex, stone, stoneSide, TOPY, landSpin, LM, LM_NAME, INDEX_BASE, indexHist, boardCv, boardTex, drawBoard, IY, FacilityTag, Facilities, clickables, fac, onIsland, tagSprite, makeClickable, plateTex, stall, bull, bear, pedestal, bench, flowers, civicAnim, civicObjs, facadeTex, winRow, car, siren, policeModel, hospitalModel, jailModel, WalkerModel, DogModel, Walker, walkers, WK, walkerModel, dogModel, walkPos, walkersTick, centerTick, boat, boatParts } = SceneModule;
let pop = SceneModule.pop;
const { fmt, SIM, simYield, tween, wait, READ_EXTRA, toastT, toast } = UtilModule;
const { ROSTER, PL, PFRESH } = StateModule;
const { ACH, achEnable, achUnlock, achAdd, achWinWith, achProgress, achGot, achCount, achReset, achHook, setAchHook, achHTML, say, ask, LogEntry, EVLOG, logEv, renderLog, toggleLog, GFX_LADDER, GfxLevel, GFX_NAME, GFX_SPEC, autoLevel, gfxSpec, applyGfx, SLOW_FPS, perfFrame, decoFrame, resetAutoGfx, perfState, talkObstacles, placeTalk, talkBubble, talkNow } = UiModule;
const { abOf, luckyDraw, SKIN, eye, makeChar, makeCharC, SLOT, buildChar, chars, setCast, where, standY, spot, ring, bindPlayerCards, pStatus, hud, selectChar } = CharactersModule;
const { W, H, S, RING, SHORT, BX, FORK, JOIN, NR, JAIL, HOSP, HXE, HZE, KX, KZ, ringXY, tiles, wp, outward, TCOL, TNAME, next } = BoardModule;
const { IND, COMP, INIT, BT, BTYPE, BTYPE0, CHAIR_MIN, FREE_MIN, FEE, TAX, feeOf, taxOf, floatOf, stockVal, BUILD_KEEP, buildVal, worth, LOAN_RATE, MAINT, LOAN_CAP, mRatio, loanRoom, marginCall, indexNow, chairOf, updateChair, give, sellShares, GameMode, ModeKey, MODES, LENS, CFG, goalOf, goalText, openGoal, setupGame, NEWS, pickNews, effectText, applyNews, marketHTML, openMarket } = MarketModule;
let checkWin = MarketModule.checkWin;
let renderGoal = MarketModule.renderGoal;
let goalBody = MarketModule.goalBody;
const { alive, aliveIdx, settleDebt, bankrupt, FATE, landOn, rollAnim2, quickRoll, fxSkip, TOUR_BASE, TOUR_PER, TOUR_COMPS, tourPay, SALARY_DAY, ALIEN_BONUS, ALIEN_CASH, readyHuman, turn } = TurnModule;
let closeDay = TurnModule.closeDay;
let gameOver = TurnModule.gameOver;
let endTurn = TurnModule.endTurn;
const { CARD, CARD_KEYS, FIN_KEYS, ATK_KEYS, HAND_MAX, RARITY, cardW, pickWeighted, cardOdds, rcls, hasShield, cardSvg, cardBg, cardTag, attack, pickCompany, bumpPrice, warp, sendTo, payMed, renderHand, cardMenu, START_WORTH, SEAT_BONUS, HARD_BONUS, RICH_BONUS, dealStart, drawCard, canAct, others, mostHeld, cardOk } = CardsModule;
let useCard = CardsModule.useCard;
const { AIP, aip, aiPre, TAUNT, taunt, atkScore, aiAttack, tileScore, bestDice, newsBias, aiPeek, aiFinCards } = AiModule;
const { FINQ, FQ_GOOD_P, FQ_BAD_P, FQ_MIN, FQ_MAX, FQB, ROBO_FQ, nextFinq, finqBagSnap, finqBagRestore, finqOutcome, finq, QuizLevel, Question, QUIZ, ROBO_QUIZ, quizBonus, QLV, QB, pickLevel, nextQuiz, QuizBagSave, quizBagSnap, quizBagRestore, quiz } = QuizModule;
const { PL_LINES, plTalkAt, plTalk, NPC_DEF, NPC_LIFE, npcs, spawnNPC, removeNPC, renderNpcBar, npcHop, npcTick, makeNPC, drawNpcLabel, npcPos } = NpcModule;
let npcMeet = NpcModule.npcMeet;
const { MgKey, MG, MG_RANGE, nextMg, setNextMg, tradePath, tradePay, updownPay, budgetPay, compoundPay, scamPay, CompOpt, compVal, compText, compPair, aiMgPay, miniGame } = MinigameModule;
// </modules>

const $ = id => document.getElementById(id);
// <bind>
// 讓獨立模組透過 G 即時存取串接片段裡的共用變數與函式（見 src/core/game.ts）
bindGame({
  get $() { return $; },
  get LS() { return LS; },
  get MAXDAY() { return MAXDAY; },
  get SET() { return SET; },
  get SPD() { return SPD; }, set SPD(v) { SPD = v; },
  get aiProd() { return aiProd; },
  get auto() { return auto; }, set auto(v) { auto = v; },
  get balloonDay() { return balloonDay; },
  get baseSpd() { return baseSpd; },
  get bubble() { return bubble; },
  get buildCost() { return buildCost; },
  get buildMenu() { return buildMenu; },
  get busy() { return busy; }, set busy(v) { busy = v; },
  get checkWin() { return checkWin; },
  get closeDay() { return closeDay; },
  get cur() { return cur; }, set cur(v) { cur = v; },
  get day() { return day; }, set day(v) { day = v; },
  get endTurn() { return endTurn; },
  get facReady() { return facReady; },
  get follow() { return follow; }, set follow(v) { follow = v; },
  get gameOver() { return gameOver; },
  get gameSnap() { return gameSnap; },
  get goalBody() { return goalBody; },
  get marketMood() { return marketMood; }, set marketMood(v) { marketMood = v; },
  get nextNews() { return nextNews; }, set nextNews(v) { nextNews = v; },
  get npcLife() { return npcLife; },
  get npcMeet() { return npcMeet; },
  get openPlayer() { return openPlayer; },
  get openProducts() { return openProducts; },
  get pop() { return pop; },
  get preRollTalk() { return preRollTalk; },
  get prodLiquidate() { return prodLiquidate; },
  get prodVal() { return prodVal; },
  get renderGoal() { return renderGoal; },
  get rollAnim() { return rollAnim; },
  get sfx() { return sfx; },
  get showChart() { return showChart; },
  get showIndexChart() { return showIndexChart; },
  get sparkSVG() { return sparkSVG; },
  get started() { return started; },
  get trySave() { return trySave; },
  get useCard() { return useCard; },
  get useFacility() { return useFacility; },
  get waiting() { return waiting; }, set waiting(v) { waiting = v; },
});
// </bind>
