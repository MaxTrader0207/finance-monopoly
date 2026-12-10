// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import * as THREE from 'three';
import { G } from '../core/game';
import { PL, ROSTER } from '../core/state';
import { CARD, HAND_MAX } from '../cards/catalog';
import { drawCard } from '../cards/rules';
import { toast } from '../core/util';

export const abOf = i => ROSTER[PL[i].cid].ab;

export function luckyDraw(i, kind, head) { if (abOf(i) !== 'lucky' || Math.random() >= 0.5 || PL[i].cards.length >= HAND_MAX - 1) return;
  const k = drawCard(i, kind); G.pop('幸運星 +1 張', '#22b573', head.clone().add(new THREE.Vector3(0, 0.6, 0))); toast(`${PL[i].name} 的幸運星發動<small>多抽到一張「${CARD[k].name}」</small>`, 1800); }
