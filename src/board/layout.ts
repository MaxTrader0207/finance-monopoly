// 地圖格局：21×18 棋盤，外環 74 格（33 個公司格、8 個財經快問、2 個小遊戲）＋中間木橋捷徑 16 格（含 1 個小遊戲）＝90 格
import * as THREE from 'three';
import type { Tile } from '../core/types';

/** 棋盤寬、高（格）與每格大小 */
export const W = 21,
  H = 18,
  S = 1.7;

/** 外環 74 格（從起點順時針）；cN＝第 N 家公司（companies.json 的第 N 筆，每家公司正好一格） */
// prettier-ignore
export const RING: string[] = [
  'start','c0','c5','quiz','c2','c30','c20','c3','fate','fq','news','c4','c21','fq','spcard','c22','quiz','tax','c1','c6','jail',
  'c7','news','c8','quiz','c23','card','fq','fsc','c9','fate','c24','quiz','spcard','fq','c10','park','hospital',
  'c11','c16','card','c12','fq','card','c13','fate','c26','news','c14','c32','c15','quiz','c27','fq','c31','c25','mg','police',
  'c17','fate','c28','quiz','news','fq','c18','spcard','card','c29','mg','fate','fq','c19','card','spcard'];

/** 中間木橋捷徑 16 格（長度必須是 H − 2） */
export const SHORT: string[] = [
  'quiz',
  'fate',
  'card',
  'news',
  'fq',
  'quiz',
  'spcard',
  'card',
  'fate',
  'quiz',
  'mg',
  'fq',
  'card',
  'spcard',
  'fate',
  'quiz',
];

/** BX：木橋所在的欄；FORK：分岔格；JOIN：捷徑接回外環的格；NR：外環格數 */
export const BX = Math.floor((W - 1) / 2),
  FORK = BX,
  JOIN = W + H - 2 + (W - 1 - BX),
  NR = RING.length;

export const JAIL = RING.indexOf('jail'),
  HOSP = RING.indexOf('hospital');

/** 外圍裝飾的縮放基準 */
export const HXE = ((W - 1) / 2) * S,
  HZE = ((H - 1) / 2) * S,
  KX = (HXE + 12.65) / 22,
  KZ = (HZE + 11.35) / 19;

/** 外環第 i 格的棋盤座標 */
export const ringXY = (i: number): [number, number] =>
  i <= W - 1
    ? [i, 0]
    : i <= W + H - 2
      ? [W - 1, i - (W - 1)]
      : i <= 2 * W + H - 3
        ? [W - 1 - (i - (W + H - 2)), H - 1]
        : [0, H - 1 - (i - (2 * W + H - 3))];

/** 全部 80 格：外環在前、木橋在後 */
export const tiles: Tile[] = RING.map((t, i): Tile => ({ t, xy: ringXY(i) })).concat(
  SHORT.map((t, i): Tile => ({ t, xy: [BX, i + 1], bridge: true })),
);

/** 棋盤座標 → 世界座標 */
export const wp = (x: number, y: number): THREE.Vector3 => new THREE.Vector3((x - (W - 1) / 2) * S, 0, (y - (H - 1) / 2) * S);

/** 外環格子朝外的方向 */
export const outward = ([x, y]: [number, number]): [number, number] => [
  x === 0 ? -1 : x === W - 1 ? 1 : 0,
  y === 0 ? -1 : y === H - 1 ? 1 : 0,
];

/** 格子種類的顏色與名稱 */
export const TCOL: Record<string, string> = {
  start: '#3ddc84',
  news: '#ffd23f',
  fate: '#b57bff',
  tax: '#ff6b6b',
  fsc: '#ff8f5a',
  park: '#7fd6ff',
  quiz: '#19c3a6',
  fq: '#e03e6b',
  mg: '#7c3aed',
  card: '#5b7cfa',
  spcard: '#3a3f58',
  police: '#2f6fe4',
  hospital: '#f0f4f8',
  jail: '#7c8796',
};

export const TNAME: Record<string, string> = {
  start: '起點',
  news: '新聞',
  fate: '命運',
  tax: '稅務局',
  fsc: '銀管會',
  park: '休市',
  quiz: '知識挑戰',
  fq: '財經快問',
  mg: '小遊戲',
  card: '金融卡',
  spcard: '特殊卡',
  police: '警察局',
  hospital: '醫院',
  jail: '監獄',
};
