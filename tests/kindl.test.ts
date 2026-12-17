import { describe, expect, it } from 'vitest';
import { kindlFormForAge, scoreKindl, type KindlForm } from '../src/data/kindl';

const kiddy = kindlFormForAge(6)!;
const kid = kindlFormForAge(8)!;

function answersAt(form: KindlForm, value: number): Record<string, number> {
  return Object.fromEntries(form.items.map((item) => [item.id, value]));
}

describe('KINDL® parent core', () => {
  it('selects the age-aligned original form and preserves the 24-item order and response options', () => {
    expect(kindlFormForAge(5)).toBeUndefined();
    expect(kindlFormForAge(6.5)).toBe(kiddy);
    expect(kindlFormForAge(7)).toBe(kid);
    expect(kindlFormForAge(9)).toBe(kid);
    expect(kindlFormForAge(10)).toBeUndefined();
    expect(kindlFormForAge(Number.NaN)).toBeUndefined();
    for (const form of [kiddy, kid]) {
      expect(form.items.map(({ id }) => id)).toEqual(Array.from({ length: 24 }, (_, i) => `q${i + 1}`));
      expect(form.options.map(({ label }) => label)).toEqual(['从不', '较少', '有时', '经常', '总是']);
    }
    expect(kiddy.items[22].label).toBe('我的孩子盼望上托儿所/幼儿园');
    expect(kid.items[22].label).toBe('我的孩子担心他（她）的未来');
  });

  it('recodes the official negative items and anchors the six scales and total at 0 and 100', () => {
    const reverseCommon = [1, 2, 3, 6, 7, 8, 15, 16, 20, 24];
    for (const [form, reverse] of [
      [kiddy, reverseCommon],
      [kid, [...reverseCommon, 23]],
    ] as const) {
      const high = answersAt(form, 5);
      const low = answersAt(form, 1);
      for (const number of reverse) {
        high[`q${number}`] = 1;
        low[`q${number}`] = 5;
      }
      expect(scoreKindl(form, high)?.map((entry) => entry.value)).toEqual(Array(7).fill('100.0'));
      expect(scoreKindl(form, low)?.map((entry) => entry.value)).toEqual(Array(7).fill('0.0'));
    }
  });

  it('calculates the distinct school and total scores for the same responses in the two versions', () => {
    const answers = { ...answersAt(kid, 3), q23: 5 };
    expect(scoreKindl(kiddy, answers)?.map((entry) => entry.value)).toEqual([
      '52.1',
      '50.0',
      '50.0',
      '50.0',
      '50.0',
      '50.0',
      '62.5',
    ]);
    expect(scoreKindl(kid, answers)?.map((entry) => entry.value)).toEqual([
      '47.9',
      '50.0',
      '50.0',
      '50.0',
      '50.0',
      '50.0',
      '37.5',
    ]);
  });

  it('leaves an unfinished or invalid questionnaire unscored', () => {
    expect(scoreKindl(kid, { ...answersAt(kid, 3), q11: 0 })).toBeNull();
    expect(scoreKindl(kid, { ...answersAt(kid, 3), q24: 2.5 })).toBeNull();
    const incomplete = answersAt(kid, 3);
    delete incomplete.q3;
    expect(scoreKindl(kid, incomplete)).toBeNull();
  });
});
