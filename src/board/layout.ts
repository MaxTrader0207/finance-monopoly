// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import * as THREE from 'three';

export const W = 19, H = 16, S = 1.7;

export const RING = [
  'start','c0','c1','quiz','c2','card','c20','c3','fate','news','c4','c21','spcard','c22','quiz','tax','c5','c6','jail',
  'c7','news','c8','quiz','c23','card','fsc','c9','fate','c24','quiz','spcard','c10','park',
  'hospital','c11','c25','quiz','c12','card','c13','fate','c26','news','c14','spcard','c15','quiz','c27','card','c16','news','police',
  'c17','fate','c28','quiz','news','c18','spcard','card','c29','news','fate','c19','card','spcard'];

export const SHORT = ['quiz','fate','card','news','quiz','spcard','card','fate','quiz','news','card','spcard','fate','quiz'];

export const BX = Math.floor((W - 1) / 2), FORK = BX, JOIN = W + H - 2 + (W - 1 - BX), NR = RING.length;

export const JAIL = RING.indexOf('jail'), HOSP = RING.indexOf('hospital');

export const HXE = (W - 1) / 2 * S, HZE = (H - 1) / 2 * S, KX = (HXE + 12.65) / 22, KZ = (HZE + 11.35) / 19;

export const ringXY = i => i <= W-1 ? [i,0] : i <= W+H-2 ? [W-1, i-(W-1)] : i <= 2*W+H-3 ? [W-1-(i-(W+H-2)), H-1] : [0, H-1-(i-(2*W+H-3))];

export const tiles = RING.map((t,i) => ({ t, xy: ringXY(i) })).concat(SHORT.map((t,i) => ({ t, xy: [BX,i+1], bridge: true })));

export const wp = (x, y) => new THREE.Vector3((x - (W-1)/2) * S, 0, (y - (H-1)/2) * S);

export const outward = ([x,y]) => [x === 0 ? -1 : x === W-1 ? 1 : 0, y === 0 ? -1 : y === H-1 ? 1 : 0];

export const TCOL = { start:'#3ddc84', news:'#ffd23f', fate:'#b57bff', tax:'#ff6b6b', fsc:'#ff8f5a', park:'#7fd6ff', quiz:'#19c3a6', card:'#5b7cfa', spcard:'#3a3f58', police:'#2f6fe4', hospital:'#f0f4f8', jail:'#7c8796' };

export const TNAME = { start:'起點', news:'新聞', fate:'命運', tax:'稅務局', fsc:'銀管會', park:'休市', quiz:'知識挑戰', card:'金融卡', spcard:'特殊卡', police:'警察局', hospital:'醫院', jail:'監獄' };
