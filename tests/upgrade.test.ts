import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  newCard,
  changesFromText,
  confirmCard,
  projectChild,
  projectAdult,
  projectHandoff,
} from '../src/family/cards';
import { extractNote } from '../src/family/quickNote';
import type { CardField } from '../src/family/model';

const cases: {
  cards: [string, string[], Record<string, string | string[] | null>][];
  notes: [string, string, string, string | null][];
} = JSON.parse(readFileSync('docs/benchmark-20261212/cases.json', 'utf8'));
it.each(cases.cards)('变更 %s', (_, messages, expected) => {
  const card = newCard('change');
  messages.forEach((message) => changesFromText(card, message));
  for (const [field, answer] of Object.entries(expected)) {
    if (field === 'options') expect(card.options.map((item) => item.label)).toEqual(answer);
    else if (field === 'forbiddenAfter') expect(card.fields.after.value).not.toContain(answer);
    else expect(card.fields[field as CardField].value || null).toEqual(answer);
  }
});
it.each(cases.notes)('现场快记 %s', (_, input, field, answer) => {
  expect(
    extractNote(input, ['水壶'])
      .filter((f) => f.field === field)
      .map((f) => f.value),
  ).toEqual(answer === null ? [] : [answer]);
});
it.each([
  '爸爸说孩子自己装好了水壶',
  '他没说“水壶装好了”',
  '如果水壶装好了，我们就出门',
  '我只装了水壶',
  '水壶不是他自己装好的',
])('拒绝无依据的完成或独立判断 %s', (input) => {
  const facts = extractNote(input, ['装水壶']);
  expect(facts.filter((f) => f.field === 'outcome' || f.value === 'none' || f.source === '孩子原话')).toEqual(
    [],
  );
});
it('多轮闭园通知、修订和重复整理保持一致', () => {
  const draft = newCard('change');
  changesFromText(draft, '原定去公园，爸爸陪');
  expect(projectChild(confirmCard(draft)).speech).not.toContain('今天不去');
  changesFromText(draft, '公园闭园，改去书店，爸爸仍陪，可以买书');
  const last = '书店也不去，下一步待通知';
  changesFromText(draft, last);
  const snapshot = JSON.stringify(draft);
  changesFromText(draft, last);
  expect(JSON.stringify(draft)).toEqual(snapshot);
  const projected = projectChild(confirmCard(draft));
  expect(projected.lines).toEqual(['公园今天不开。', '下一步还没定。', '爸爸陪你。']);
  expect(projected.speech).not.toMatch(/书店|买书/);
});
it('同一个人从陪同改为接送，明日的安排不补进今天', () => {
  const card = newCard('change');
  changesFromText(card, '爸爸陪我');
  changesFromText(card, '爸爸来接，明天图书馆闭馆，改去书店，奶奶陪我');
  const child = projectChild(confirmCard(card));
  expect(child.speech).toContain('爸爸来接你');
  expect(child.speech).not.toMatch(/书店|奶奶|图书馆/);
});
it('撤回地点后，所有出示途径都不再带有旧地点和关联活动', () => {
  const card = newCard('change');
  changesFromText(card, '原定去公园，改去书店，爸爸还陪我，可以买书、看书');
  card.methodTip = '书店见';
  changesFromText(card, '书店也不去，下一步待通知');
  const current = confirmCard(card);
  const all = JSON.stringify([
    projectChild(current),
    projectAdult(current),
    projectHandoff(current, ['message', 'choices', 'response']),
  ]);
  expect(all).not.toMatch(/书店|买书|看书/);
  expect(all).toContain('爸爸');
  expect(all).toContain('下一步还没定');
});
