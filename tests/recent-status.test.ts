import { describe, expect, it } from 'vitest';
import { DEMO_CHILD, type Observation } from '../src/data/demo';
import { conditionsKeyOf } from '../src/lib/charts';
import { buildRecentStatus, hasNewStatus, homeStatusWords, isProfileWord } from '../src/lib/recentStatus';

const now = new Date(2026, 10, 20, 12);
const conditionsKey = conditionsKeyOf({
  materials: '水壶',
  scene: '家门口',
  visualSupport: '书包清单',
  adultResponse: '等待孩子尝试',
  rushed: false,
  stepsVersion: 'v1',
});

function observation(id: string, day: string, patch: Partial<Observation> = {}): Observation {
  return {
    id,
    childId: DEMO_CHILD.id,
    goalId: 'goal-g01',
    planId: 'plan-1',
    planVersion: 1,
    activityCode: 'C02-A01',
    sessionId: null,
    observedAt: day,
    observer: '家长',
    scene: '家门口',
    materials: '水壶',
    visualSupport: '书包清单',
    adultResponse: '等待孩子尝试',
    steps: [
      {
        stepIndex: 1,
        stepLabel: '装好水壶',
        opportunity: 'happened',
        outcome: 'completed',
        support: 'none',
        supportNote: '',
      },
    ],
    childExperience: 'unknown',
    experienceSource: 'observation',
    childExpression: '',
    familyBurden: 'unknown',
    burdenNote: '',
    note: '',
    rushed: false,
    conditionsKey,
    savedAt: day,
    ...patch,
  };
}

describe('孩子近况热词', () => {
  const older = observation('older', '2026-11-18', {
    steps: [
      {
        stepIndex: 1,
        stepLabel: '装好水壶',
        opportunity: 'happened',
        outcome: 'completed',
        support: 'verbal',
        supportNote: '',
      },
    ],
  });
  const latest = observation('latest', '2026-11-20', {
    childExperience: 'liked',
    experienceSource: 'child',
    childExpression: '我喜欢',
  });

  it('用两次同条件记录核对独立完成并标明体验来源', () => {
    const status = buildRecentStatus(DEMO_CHILD, [latest, older], [], now);
    expect(status.words.find((word) => word.kind === 'change')).toMatchObject({
      text: '装好水壶 · 这次独立完成',
      observationIds: ['latest', 'older'],
    });
    expect(status.words.find((word) => word.kind === 'feeling')).toMatchObject({
      text: '喜欢',
      source: '孩子自己的表达',
    });
    expect(hasNewStatus(status, structuredClone(status))).toBe(false);
    expect(status.words.some(isProfileWord)).toBe(true);
    expect(
      hasNewStatus(status, { ...status, words: status.words.filter((word) => !isProfileWord(word)) }),
    ).toBe(false);
    expect(hasNewStatus(status, undefined)).toBe(true);
  });

  it('不会用不同计划、未知条件或同一天的记录判断变化', () => {
    const unmatched = [
      { ...older, planVersion: 2 },
      { ...older, conditionsKey: '?|家门口|书包清单|等待孩子尝试|calm|v1' },
      { ...older, observedAt: latest.observedAt },
    ];
    for (const previous of unmatched) {
      const status = buildRecentStatus(DEMO_CHILD, [latest, previous], [], now);
      expect(status.words.some((word) => word.kind === 'change')).toBe(false);
    }
  });

  it('跳过旧记录和其他孩子的记录，保留档案线索的来源', () => {
    const status = buildRecentStatus(
      DEMO_CHILD,
      [observation('old', '2026-11-13'), observation('other', '2026-11-20', { childId: 'other-child' })],
      [],
      now,
    );
    expect(status.origin).toBe('profile');
    expect(status.words.every((word) => !word.observationIds.length)).toBe(true);
  });

  it('家长观察可成为当前线索，成人转述不会变成孩子自述', () => {
    const status = buildRecentStatus(
      DEMO_CHILD,
      [{ ...latest, experienceSource: 'adult' }],
      [
        {
          id: 'family-getting-ready',
          domain: '生活适应与自主',
          status: 'known',
          statement: '那次出门准备，孩子是怎么开始的？ 听到一句提醒后开始',
          sources: ['家长日常观察 · 2026-11-20'],
        },
      ],
      now,
    );
    expect(status.words.some((word) => word.kind === 'feeling')).toBe(false);
    expect(status.words.find((word) => word.id === 'family-getting-ready')).toMatchObject({
      text: '听到一句提醒后开始',
      source: '家长日常观察',
    });
  });

  it('首页优先展示近期亮点并补齐档案线索，保留报告原有的词', () => {
    const status = buildRecentStatus(
      DEMO_CHILD,
      [latest, older],
      [
        {
          id: 'family-getting-ready',
          domain: '生活适应与自主',
          status: 'known',
          statement: '那次出门准备，孩子是怎么开始的？ 听到一句提醒后开始',
          sources: ['家长日常观察 · 2026-11-20'],
        },
      ],
      now,
    );
    const reportStatus = structuredClone(status);
    const words = homeStatusWords(status, DEMO_CHILD);
    expect(words[0].text).toBe('装好水壶 · 这次独立完成');
    expect(words).toHaveLength(9);
    expect(words.filter(isProfileWord).map((word) => word.text)).toEqual(
      expect.arrayContaining([...DEMO_CHILD.strengths, ...DEMO_CHILD.interests]),
    );
    expect(status).toEqual(reportStatus);
  });
});
