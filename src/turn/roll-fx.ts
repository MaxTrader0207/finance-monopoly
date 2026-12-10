// 擲骰動作：後加入角色（嗶嗶、金小姐、包租公、Robo）的專屬擲骰動畫、極速模式的快速擲骰
import { chars } from '../characters/model';
import { UP, die } from '../scene/fx';
import * as THREE from 'three';
import { G } from '../core/game';
import { ROSTER } from '../core/state';
import { tween, wait } from '../core/util';
import type { CharModel } from '../core/game';
import type { PlayerIndex } from '../core/types';

/**
 * 新角色的擲骰動作（由 src/game/14-ai.ts 的 rollAnim 依角色呼叫）
 * ch＝角色、A＝兩隻手臂、base／ry／sy＝原本的位置、轉向、縮放、L＝骰子落點、f＝面向、
 * handPos()＝手上的位置、arc(a, L, k, h)＝把骰子沿拋物線從 a 丟到 L、ease＝緩動函式
 */
export async function rollAnim2(
  i: PlayerIndex,
  style: number,
  ch: CharModel,
  A: THREE.Object3D[],
  base: THREE.Vector3,
  ry: number,
  sy: number,
  L: THREE.Vector3,
  f: THREE.Vector3,
  handPos: () => THREE.Vector3,
  arc: (a: THREE.Vector3, L: THREE.Vector3, k: number, h: number) => void,
  ease: (k: number) => number,
): Promise<void> {
  if (style === 4) {
    // 嗶嗶：天線發光、骰子漂浮旋轉（反重力）→ 咻一聲射出去
    G.pop('嗶嗶～', ROSTER[4].col, base.clone().add(new THREE.Vector3(0, 2.5, 0)));
    const hover = () =>
      base
        .clone()
        .addScaledVector(f, 0.45)
        .add(new THREE.Vector3(0, 1.25 + (ch.position.y - base.y), 0));
    await tween(900, k => {
      const e = ease(Math.min(1, k * 2));
      ch.position.y = base.y + 0.35 * e + Math.sin(k * 14) * 0.04;
      A[0].rotation.x = A[1].rotation.x = -1.4 * e;
      A[0].rotation.z = -0.6 * e;
      A[1].rotation.z = 0.6 * e;
      die.position.copy(hover());
      die.position.y += Math.sin(k * 10) * 0.12;
      die.rotation.set(k * 6, k * 14, k * 4);
      die.scale.setScalar(0.75 + Math.sin(k * 20) * 0.04);
    });
    const a = die.position.clone();
    await tween(520, k => {
      ch.position.y = base.y + 0.35 * (1 - k);
      A[0].rotation.x = A[1].rotation.x = -1.4 + 2.2 * Math.min(1, k * 3);
      die.position.lerpVectors(a, L, ease(k));
      die.position.y += Math.sin(k * Math.PI) * 0.3;
      die.rotation.set(6 + k * 20, 14, 4);
    });
  } else if (style === 5) {
    // 金小姐：優雅轉一圈、撩頭髮，輕輕一拋（閃亮亮）
    await tween(650, k => {
      const e = ease(k);
      ch.rotation.y = ry + e * Math.PI * 2;
      A[0].rotation.x = -2.6 * Math.sin(k * Math.PI);
      A[0].rotation.z = -0.4 * Math.sin(k * Math.PI);
      die.position.copy(handPos());
    });
    G.pop('✨', '#ffcc33', base.clone().add(new THREE.Vector3(0.3, 2.3, 0)));
    ch.rotation.y = ry;
    await tween(260, k => {
      A[1].rotation.x = -0.9 * ease(k);
      A[1].rotation.z = 0.3 * k;
      die.position.copy(handPos());
    });
    const a = die.position.clone();
    await tween(760, k => {
      A[1].rotation.x = -0.9 - 1.0 * Math.min(1, k * 4);
      arc(a, L, k, 1.1);
      die.rotation.set(k * 5, k * 3, k * 6);
      if (k > 0.5 && !rollAnim2.sp) {
        rollAnim2.sp = 1;
        G.pop('✨', '#ffcc33', L.clone().add(new THREE.Vector3(0, 0.7, 0)));
      }
    });
    rollAnim2.sp = 0;
  } else if (style === 6) {
    // 包租公：搧扇子 → 骰子舉高 → 用力往地上一拍「碰！」
    await tween(700, k => {
      A[1].rotation.x = -1.3 + Math.sin(k * 30) * 0.35;
      A[1].rotation.z = 0.4;
      A[0].rotation.x = -2.5 * ease(Math.min(1, k * 1.5));
      ch.updateMatrixWorld(true);
      die.position.copy(A[0].localToWorld(new THREE.Vector3(-0.1, -0.3, 0.1)));
      die.rotation.set(0, k * 3, 0);
    });
    const a = die.position.clone(),
      hi = L.clone();
    hi.y += 2.2;
    await tween(260, k => {
      die.position.lerpVectors(a, hi, ease(k));
      die.rotation.set(k * 4, 3, k * 2);
      ch.position.y = base.y + Math.sin(k * Math.PI) * 0.2;
    });
    await tween(220, k => {
      die.position.lerpVectors(hi, L, k * k);
      die.rotation.set(4 + k * 6, 3, 2);
      A[0].rotation.x = -2.5 + 2.2 * k;
      ch.scale.y = sy * (1 - 0.12 * k);
    });
    G.pop('碰！', '#a16207', L.clone().add(new THREE.Vector3(0, 0.8, 0)));
    G.sfx('ng');
    await tween(260, k => {
      ch.scale.y = sy * (0.88 + 0.12 * k);
      die.scale.set(0.75 * (1 + 0.25 * (1 - k)), 0.75 * (1 - 0.25 * (1 - k)), 0.75 * (1 + 0.25 * (1 - k)));
    });
  } else {
    // Robo：手臂像螺旋槳狂轉 → 骰子水平彈射，嗶一聲
    G.pop('運算中…', ROSTER[7].col, base.clone().add(new THREE.Vector3(0, 2.5, 0)));
    await tween(800, k => {
      A[1].rotation.x = -k * Math.PI * 6 * ease(k);
      A[0].rotation.z = -0.3;
      ch.rotation.y = ry + Math.sin(k * 40) * 0.05;
      die.position.copy(handPos());
      die.rotation.set(k * 20, 0, 0);
    });
    G.pop('嗶—！', ROSTER[7].col, base.clone().add(new THREE.Vector3(0, 2.3, 0)));
    const a = die.position.clone();
    await tween(560, k => {
      A[1].rotation.x = -Math.PI / 2;
      ch.rotation.y = ry;
      die.position.lerpVectors(a, L, k);
      die.position.y += Math.sin(k * Math.PI) * 0.35;
      die.rotation.set(20 + k * 30, 0, k * 4);
    });
  }
}

/** 快速擲骰（極速／快轉時用），回傳點數 v */
export async function quickRoll(i: PlayerIndex, v: number): Promise<number> {
  const ch = chars[i];
  die.visible = true;
  die.scale.setScalar(1);
  G.sfx('dice');
  await tween(450, k => {
    die.position.set(ch.position.x, ch.position.y + 2.3 + Math.sin(k * Math.PI) * 0.6, ch.position.z);
    die.rotation.set(k * 15, k * 12, k * 9);
  });
  die.rotation.set(...UP[v]);
  await wait(300);
  die.visible = false;
  return v;
}

/** 這位玩家的動作要不要快轉（極速模式，或開啟電腦快轉時的電腦回合／自動模式） */
export const fxSkip = (i: PlayerIndex): boolean =>
  G.SET.speed === 'turbo' || (i !== 0 && G.SET.aiFast) || (i === 0 && G.auto && G.SET.aiFast);
/** 嗶嗶的閃光只出現一次的旗標 */
rollAnim2.sp = undefined as number | undefined;
