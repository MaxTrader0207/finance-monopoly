// 玩家閒聊：每 9～18 秒隨機一位角色冒出一句台詞（台詞在 data/characters.json 的 chat）
import { talkNow } from '../ui/talk';
import { chars } from '../characters/model';
import { G } from '../core/game';
import { PL, ROSTER } from '../core/state';

/** 舊版閒聊台詞（目前改用 characters.json 的 chat，保留相容） */
export const PL_LINES: string[][] = [
  [
    '今天要發財！',
    '我要當董事長',
    '骰子拜託給力',
    '這波穩了吧？',
    '先買再說！',
    '肚子有點餓…',
    '那棟摩天大樓好帥',
    '我要蓋百貨公司！',
    '手機一直跳通知',
    '今天大盤好熱鬧',
    '存點錢比較安心',
    '等等去轉扭蛋',
    '誰偷看我的牌？',
    '想坐摩天輪～',
    '下一站會是哪？',
  ],
  [
    '想當年啊…',
    '價值投資才是王道',
    '看報紙看報紙',
    '年輕人別追高',
    '存股存起來',
    '本益比太高了…',
    '股息才是真的',
    '老花眼又犯了',
    '這間公司我熟',
    '別人恐懼我貪婪',
    '耐心是美德',
    '定存利息不錯',
    '我泡杯茶先',
    '市場先生又情緒化了',
    '當年 Dot-com…',
  ],
  [
    '技術線型要突破了',
    '這根K棒漂亮',
    '我看空！',
    '停損是美德',
    '量價背離…',
    'RSI 超買了',
    'MACD 翻紅！',
    '這是頭肩底',
    '回測勝率 87%',
    '我的指標說要漲',
    '盤整中，等突破',
    '支撐在這裡',
    '跳空缺口要補',
    '均線糾結了',
    '數據不會騙人',
  ],
  [
    '珍奶好好喝～',
    '今天要逛百貨',
    '股票是什麼可以吃嗎',
    '幸運色是綠色！',
    '小確幸～',
    '那隻狗狗好可愛',
    '想買新包包',
    '熱氣球好漂亮～',
    '今天要拍美照',
    '半糖少冰謝謝',
    '福氣哥在哪裡？',
    '我要存錢買房',
    '哇～好多人',
    '摩天輪約嗎？',
    '好想吃冰淇淋',
  ],
];

/** 下次閒聊的時間（performance.now() 毫秒） */
export let plTalkAt = performance.now() + 9000;

/** 每格畫面呼叫：時間到就讓一位沒在講話的角色說一句 */
export function plTalk(): void {
  if (!G.started || performance.now() < plTalkAt) return;
  plTalkAt = performance.now() + 9000 + Math.random() * 9000;
  const i = Math.floor(Math.random() * 4);
  if (i === G.cur && G.busy) return;
  if (talkNow().some(t => t.i === i)) return;
  const L = ROSTER[PL[i].cid].chat;
  G.bubble(i, L[Math.floor(Math.random() * L.length)], 2300);
}
