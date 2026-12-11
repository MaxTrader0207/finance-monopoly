// 成就：條件達成就解鎖，存在 localStorage（fm_ach）。id 固定不改，之後可以一對一對應 Steam 成就。
// 只記錄真人玩家（1 號位），模擬模式與標題畫面的展示局不記錄。
import { ACH_DATA } from '../data';
import { toast } from '../core/util';
import type { AchItem } from '../data/types';

export const ACH: readonly AchItem[] = ACH_DATA;

interface AchStore {
  /** 已解鎖：id → 解鎖時間 */
  got: Record<string, number>;
  /** 累計計數（傳說卡、答對題數……） */
  n: Record<string, number>;
  /** 各角色贏過的局（角色編號） */
  wins: number[];
}
const KEY = 'fm_ach';

function load(): AchStore {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && d.got) return { got: d.got, n: d.n || {}, wins: d.wins || [] };
  } catch {
    /* 讀不到就從頭開始 */
  }
  return { got: {}, n: {}, wins: [] };
}
let S = load();
const save = (): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch {
    /* 無痕模式存不了就算了 */
  }
};

/** 是否要記錄成就（模擬與標題展示局不記） */
let on = false;
export const achEnable = (v: boolean): void => {
  on = v;
};

/** 解鎖一個成就（已解鎖就不重複提示） */
export function achUnlock(id: string): void {
  if (!on || S.got[id]) return;
  const a = ACH.find(x => x.id === id);
  if (!a) return;
  S.got[id] = Date.now();
  save();
  toast(`${a.icon} 解鎖成就「${a.name}」<small>${a.desc}</small>`, 2600);
  achHook?.(id);
}

/** 累計型成就：加上次數，達到 need 就解鎖 */
export function achAdd(key: string, by = 1): void {
  if (!on) return;
  S.n[key] = (S.n[key] || 0) + by;
  save();
  ACH.filter(a => a.need && a.id.replace(/\d+$/, '') === key && S.n[key] >= a.need).forEach(a => achUnlock(a.id));
}

/** 記錄某角色贏了一局 */
export function achWinWith(cid: number): void {
  if (!on) return;
  if (!S.wins.includes(cid)) S.wins.push(cid);
  save();
  if (S.wins.length >= 8) achUnlock('all_chars');
}

/** 某成就的進度（累計型才有） */
export function achProgress(a: AchItem): string {
  if (!a.need || S.got[a.id]) return '';
  const v = a.id === 'all_chars' ? S.wins.length : S.n[a.id.replace(/\d+$/, '')] || 0;
  return `${Math.min(v, a.need)} / ${a.need}`;
}

export const achGot = (id: string): boolean => !!S.got[id];
export const achCount = (): number => Object.keys(S.got).length;

/** 測試用：清空成就 */
export function achReset(): void {
  S = { got: {}, n: {}, wins: [] };
  save();
}

/** 解鎖時的額外動作（例如之後接 Steam API） */
export let achHook: ((id: string) => void) | null = null;
export const setAchHook = (f: ((id: string) => void) | null): void => {
  achHook = f;
};

/** 成就列表的 HTML */
export function achHTML(): string {
  return `<p style="font-size:13px;color:#8a6b4a">已解鎖 <b>${achCount()}</b> / ${ACH.length}</p><div class="achgrid">${ACH.map(a => {
    const g = S.got[a.id];
    return `<div class="ach${g ? ' got' : ''}"><span class="aico">${g ? a.icon : '🔒'}</span><div><b>${a.name}</b><small>${a.desc}${achProgress(a) ? `<br>進度 ${achProgress(a)}` : ''}${g ? `<br>${new Date(g).toLocaleDateString('zh-TW')} 解鎖` : ''}</small></div></div>`;
  }).join('')}</div>`;
}
