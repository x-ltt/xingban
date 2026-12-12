import { describe, it, expect } from 'vitest';
import { analyzeNote, draftNote } from '../src/family/quickNote';

describe('把帮助方式和步骤结果作为独立证据', () => {
  it.each([
    '是谁给的提示我不清楚',
    '不记得有没有示范',
    '谁提示的未知',
    '没人记下谁提醒的',
    '没听清是谁提醒',
    '哪位大人帮的忘了',
    '有没有手势提示说不准',
    '给没给提示我没注意',
    '有没有人帮忙没看见',
  ])('未知帮助保留空白 %s', (tail) => {
    const facts = draftNote('她把拼板放好了，' + tail + '。', ['放拼板']);
    expect(facts.map((f) => f.value)).toEqual(['happened', 'completed']);
  });
  it('尝试次数不等于明确完成', () => {
    expect(draftNote('他把链条装了两次。', ['装链条']).map((f) => f.value)).toEqual(['happened']);
  });
  it.each(['她折了三次', '她试着折', '她试过'])('同一物件的尝试和结果分开 %s', (t) => {
    const s = '折纸鹤，' + t + '，仍没折好。';
    expect(draftNote(s, ['折纸鹤']).map((f) => f.value)).toEqual(['happened', 'not-completed']);
  });
});

describe('同一动作的计划、引语、观察和共同完成', () => {
  for (const thing of ['布袋', '桌布', '画纸', '方巾']) {
    const step = '折' + thing;
    it('语气和说话者决定可保存的事实 ' + thing, () => {
      for (const note of [
        '下回她可以试试' + step + '，目前只是想法。',
        '等孩子说“可以”我再把' + thing + '折好。',
        '要是他把' + thing + '折好了，我就把它放进去。',
        '我正要把' + thing + '折好，孩子还没动手。',
        '我不确定他有没有试过' + step + '。',
        '明天再一起试着' + step + '吧。',
      ]) {
        for (const withClassifier of [true, false]) {
          expect(analyzeNote(note, [step], withClassifier), note).toEqual([]);
        }
      }
      const own = '她自己把' + thing + '折好了。';
      expect(draftNote(own, [step]).map((f) => f.value)).toEqual(['happened', 'completed', 'none']);
      expect(draftNote('我俩一起把' + thing + '折好了。', [step]).map((f) => f.value)).toEqual([
        'happened',
        'completed',
        'joint',
      ]);
      const quote = '我已经把' + thing + '折好了。';
      for (const t of [
        '女儿说“' + quote + '”',
        '“' + quote + '”她这么说的。',
        '“' + quote + '”，这是孩子自己说的。',
      ]) {
        const facts = draftNote(t, [step]);
        expect(facts.map((f) => f.value)).toEqual([quote]);
        expect(facts[0].source).toBe('孩子原话');
        expect(facts[0].evidence).toContain('说');
        expect(t).toContain(facts[0].evidence);
      }
    });
  }
  it.each([
    '“想要休息”，这是妈妈说的。',
    '“想要休息”，这不是她说的。',
    '“想要休息”他真的说过吗？',
    '“想要休息”，这是她模仿别人说的。',
    '我跟女儿说“好呀”。',
    '老师问她“现在走吗”。',
    '要是孩子问“好了吗”，我会告诉他。',
  ])('来源不明确不当作孩子原话 %s', (t) => {
    expect(draftNote(t).filter((f) => f.source === '孩子原话')).toEqual([]);
  });
  it('条件范围在新句子结束，真实动作不被抹去', () => {
    const s = '等她说“要”我再去拿。我把桌上的东西移开了。';
    expect(draftNote(s).map((f) => f.value)).toEqual(['我把桌上的东西移开了']);
  });
  it('同一物件的不同动作不能互相匹配', () => {
    const fs = draftNote('他自己把茶杯洗好了。', ['洗茶杯', '摆茶杯', '取茶杯']);
    expect(fs.map((f) => f.subject)).toEqual(['洗茶杯', '洗茶杯', '洗茶杯']);
  });
});
