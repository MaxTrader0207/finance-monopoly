// 電腦難度：溫和／普通／積極三種參數
// build＝擴建機率、lev＝融資機率、atk＝出特殊卡機率、max＝每回合最多特殊卡、enc＝狹路相逢出手率、
// rea＝被攻擊後反擊率、bias＝針對真人玩家的加分、fin＝每回合最多金融卡、quiz＝知識挑戰答對率
import { CFG } from '../market/goal';
import type { AiProfile } from '../core/types';

export const AIP: Record<'easy' | 'normal' | 'hard', AiProfile & { note: string }> = {
  easy: {
    name: '溫和',
    build: 0.25,
    lev: 0.2,
    atk: 0.35,
    max: 1,
    enc: 0.25,
    rea: 0.15,
    bias: 0,
    fin: 1,
    quiz: 0.5,
    note: '電腦較少出特殊卡，也不會特別針對你。適合新手。',
  },
  normal: {
    name: '普通',
    build: 0.5,
    lev: 0.5,
    atk: 0.7,
    max: 1,
    enc: 0.5,
    rea: 0.3,
    bias: 5,
    fin: 2,
    quiz: 0.6,
    note: '電腦會出牌也會反擊，但不會窮追猛打。',
  },
  hard: {
    name: '積極',
    build: 0.75,
    lev: 0.8,
    atk: 1,
    max: 2,
    enc: 0.85,
    rea: 0.6,
    bias: 15,
    fin: 2,
    quiz: 0.65,
    note: '電腦有卡就出、碰到就打，而且特別愛找你麻煩。',
  },
};

/** 這一局的電腦難度參數 */
export const aip = (): AiProfile & { note: string } => AIP[CFG.ai as keyof typeof AIP] || AIP.normal;
