'use strict';
/* 所有文案和手感数值都在这里，直接改这个文件、刷新页面就生效。 */
const CFG = {
  title: '新宿大战',
  roundsToWin: 2,      // 先赢几回合算赢
  roundTime: 99,       // 每回合秒数
  awakenSeconds: 0,    // 变身持续秒数；0 = 一直到本回合结束
  awakenCost: 2,       // 变身消耗几格能量（需要满 3 格才能变身）
  blackFlash: { hits: 3, chance: .35, power: 2.5 }, // 黑闪：普攻连中几下才有机会 / 几率（0 到 1）/ 伤害是这一招的几倍
  cut: { ult: 3, domain: 3.4, awaken: 4.4 }, // 动态漫画时长（秒）：大招 / 领域展开 / 变身
  fighters: {
    1: {
      name: '五条悟', epithet: '现代最强', color: '#2f9bff', light: '#d9ecff', dark: '#0d2a78',
      awaken: ['六', '眼'], // 变身时砸在画面左右两侧的字
      // bubbles 填进原图的空白对话框，按从左到右的顺序；narr 是旁白
      win:  { line: '会赢的，因为我是最强的', bubbles: ['会赢的'] },
      lose: { line: '没能让宿傩大人尽兴，我很抱歉' }
    },
    2: {
      name: '宿傩', epithet: '史上最强', color: '#ee2f2a', light: '#ffe2d2', dark: '#6b0f16',
      awaken: ['两面', '宿傩'],
      win:  { line: '我大概永远都不会忘了你吧', bubbles: ['永远都不会 忘了你吧', '我大概'] },
      lose: { narr: ['由此而生的强者，', '教会你爱为何物的是……'] }
    }
  }
};
