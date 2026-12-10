// 由 src/game/ 搬出的獨立模組；仍在串接片段裡的名稱透過 G（src/core/game.ts）存取
import { CFG } from '../market/goal';

// AI 難度
export const AIP = { easy: { name: '溫和', build: 0.25, lev: 0.2, atk: 0.35, max: 1, enc: 0.25, rea: 0.15, bias: 0, fin: 1, quiz: 0.5, note: '電腦較少出特殊卡，也不會特別針對你。適合新手。' },
  normal: { name: '普通', build: 0.5, lev: 0.5, atk: 0.7, max: 1, enc: 0.5, rea: 0.3, bias: 5, fin: 2, quiz: 0.6, note: '電腦會出牌也會反擊，但不會窮追猛打。' },
  hard: { name: '積極', build: 0.75, lev: 0.8, atk: 1, max: 2, enc: 0.85, rea: 0.6, bias: 15, fin: 2, quiz: 0.65, note: '電腦有卡就出、碰到就打，而且特別愛找你麻煩。' } };

export const aip = () => AIP[CFG.ai] || AIP.normal;
