// 角色能力：能力代號查詢與「幸運星」多抽一張卡
// 其他能力的效果寫在各自的規則裡（例如薪水在 turn、股利在 closeDay、免手續費在 economy.feeOf）
import * as THREE from 'three';
import { G } from '../core/game';
import { PL, ROSTER } from '../core/state';
import { CARD, HAND_MAX } from '../cards/catalog';
import { drawCard } from '../cards/rules';
import { toast } from '../core/util';
import type { AbilityKey, PlayerIndex } from '../core/types';

/** 玩家 i 的角色能力代號 */
export const abOf = (i: PlayerIndex): AbilityKey => ROSTER[PL[i].cid].ab;

/** 小莉的幸運星：拿到卡片時有 60% 機率再多抽一張（手牌快滿時不觸發） */
export function luckyDraw(i: PlayerIndex, kind: 'fin' | 'atk', head: THREE.Vector3): void {
  if (abOf(i) !== 'lucky' || Math.random() >= 0.6 || PL[i].cards.length >= HAND_MAX - 1) return;
  const k = drawCard(i, kind);
  G.pop('幸運星 +1 張', '#22b573', head.clone().add(new THREE.Vector3(0, 0.6, 0)));
  toast(`${PL[i].name} 的幸運星發動<small>多抽到一張「${CARD[k].name}」</small>`, 1800);
}
