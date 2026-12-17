import { expect, it } from 'vitest';
import { changesFromText, newCard } from '../src/family/cards';
import { collectNoteFacts } from '../src/family/language/noteFacts';

it('新卡片不会沿用其他家庭上一次更正或假设的范围', () => {
  const first = newCard('change');
  const second = newCard('change');
  changesFromText(first, '如果明天下雨，更正');
  const snapshot = structuredClone(first);
  changesFromText(second, '原来去公园，改去图书馆');
  expect(second.fields.after).toMatchObject({ value: '去图书馆', evidence: '改去图书馆' });
  expect(first).toEqual(snapshot);
});

it('纠正最近一句时保留先前引语，证据包含被纠正的原句', () => {
  const facts = collectNoteFacts('慢一点，去小店，不对，去车站');
  facts.clause({ start: 0, end: 3 }).add('孩子', 'expression', '慢一点', '孩子原话');
  const previous = facts.clause({ start: 4, end: 7 });
  previous.add('孩子', 'expression', '去小店', '孩子原话');
  previous.observed('去小店', 'support', 'none');
  facts.correct();
  facts.clause({ start: 11, end: 14 }).add('孩子', 'expression', '去车站', '孩子原话');
  expect(facts.values().map((f) => [f.value, f.evidence])).toEqual([
    ['慢一点', '慢一点'],
    ['去车站', '去小店，不对，去车站'],
  ]);
});

it('未完成时仅移除未经确认的独立标记，不清除已记录的协助', () => {
  const facts = collectNoteFacts('收好书，合上书包');
  const clause = facts.clause({ start: 0, end: 8 });
  clause.observed('书', 'support', 'none');
  clause.observed('书包', 'support', 'joint');
  facts.clearIndependence('书');
  facts.clearIndependence('书包');
  expect(facts.get('书', 'support')).toBeUndefined();
  expect(facts.get('书包', 'support')?.value).toBe('joint');
});
