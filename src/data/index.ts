// 讀入所有 JSON 資料並套上型別；新增內容只要改 JSON，不用動遊戲程式
import type { Industry, IndustryKey, Building, Company, News, Card, QuizItem, FinqItem, FateItem, AchItem, MinigameData, Character, Npc, CampaignLevel } from './types';
import industries from './industries.json';
import buildings from './buildings.json';
import companies from './companies.json';
import news from './news.json';
import cards from './cards.json';
import quiz from './quiz.json';
import finq from './finq.json';
import fate from './fate.json';
import ach from './achievements.json';
import minigames from './minigames.json';
import characters from './characters.json';
import npcs from './npcs.json';
import campaign from './campaign.json';

export const INDUSTRIES = industries satisfies Record<IndustryKey, Industry>;
export const BUILDINGS = buildings as Building[];
export const COMPANIES = companies as Company[];
export const NEWS_DATA = news as News[];
export const CARDS = cards as Record<string, Card>;
export const QUIZ_DATA = quiz as QuizItem[];
export const FINQ_DATA = finq as FinqItem[];
export const FATE_DATA = fate as FateItem[];
export const ACH_DATA = ach as AchItem[];
export const MINIGAME_DATA = minigames as MinigameData;
export const CHARACTERS = characters as Character[];
export const NPCS = npcs as Record<string, Npc>;
export const CAMPAIGN = campaign as CampaignLevel[];
