import { describe, expect, it } from 'vitest';
import { REVIEW_EXAMPLE_OBSERVATIONS } from '../src/data/reviewExample';
import { buildReviewChartSeries } from '../src/lib/reviewChartSeries';
import type { ReviewEvidence } from '../src/lib/reviewHighlights';

const [first, middle, latest] = REVIEW_EXAMPLE_OBSERVATIONS;

describe('回顾报告的逐步观察小图', () => {
  it('按报告中的目标、活动、计划版本和步骤定义配对', () => {
    const alternateGoal = (record: ReviewEvidence) => ({
      ...record,
      id: record.id + '-g02',
      goalId: 'goal-g02',
    });
    const series = buildReviewChartSeries(
      [
        first,
        { ...middle, activityCode: 'C02-A02' },
        { ...middle, planVersion: first.planVersion + 1 },
        {
          ...middle,
          steps: middle.steps.map((step) => ({ ...step, stepLabel: step.stepLabel + '（新版本）' })),
        },
        latest,
        alternateGoal(first),
        alternateGoal(latest),
      ],
      first.planVersion,
    );

    expect(series.map(({ goalId, totalCount }) => [goalId, totalCount])).toEqual([
      ['goal-g01', 2],
      ['goal-g02', 2],
    ]);
    expect(series[0].records).toEqual([first, latest]);
  });

  it('排除只有未记录结果或没有机会的观察，并要求至少重复观察过同一步骤', () => {
    const atStep = (record: ReviewEvidence, index?: number): ReviewEvidence => ({
      ...record,
      steps: record.steps.map((step) =>
        step.stepIndex === index
          ? step
          : {
              ...step,
              opportunity: index === undefined ? 'happened' : 'no-opportunity',
              outcome: 'unknown',
            },
      ),
    });
    expect(
      buildReviewChartSeries([atStep(first, 0), atStep(middle, 1), atStep(latest)], first.planVersion),
    ).toEqual([]);
    const [result] = buildReviewChartSeries(
      [atStep(first, 0), atStep(middle, 0), atStep(latest)],
      first.planVersion,
    );
    expect(result.totalCount).toBe(2);
  });

  it('保留最早和最近两条，且同一天记录按保存顺序展示', () => {
    const earlierSameDay = { ...latest, id: 'earlier-visit' };
    const [result] = buildReviewChartSeries([middle, earlierSameDay, first, latest], first.planVersion);
    expect(result.totalCount).toBe(4);
    expect(result.records).toEqual([first, earlierSameDay, latest]);
  });

  it('旧报告能根据冻结字段重建条件，同时保留条件不同或不明的逐次记录', () => {
    const oldFirst = { ...first, conditionsKey: undefined };
    const oldLatest = { ...latest, conditionsKey: undefined };
    expect(buildReviewChartSeries([oldFirst, oldLatest], first.planVersion)[0].comparable).toBe(true);
    for (const difference of [
      { adultResponse: '直接口头提醒' },
      { adultResponse: '' },
      { rushed: undefined },
      { conditionsKey: '缺少成人回应字段的旧指纹' },
    ]) {
      const [result] = buildReviewChartSeries([oldFirst, { ...oldLatest, ...difference }], first.planVersion);
      expect(result.records).toHaveLength(2);
      expect(result.comparable).toBe(false);
    }
  });
});
