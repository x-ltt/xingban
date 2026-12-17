import { assessComparability } from './charts';
import {
  isObservedReviewStep,
  reviewContextKey,
  reviewEvidenceConditionKey,
  type ReviewEvidence,
} from './reviewHighlights';

export interface ReviewChartSeries {
  key: string;
  goalId: string;
  activityCode: string;
  records: ReviewEvidence[];
  totalCount: number;
  comparable: boolean;
}

function hasRepeatedStep(records: readonly ReviewEvidence[]): boolean {
  const seenIndices = new Set<number>();
  for (const record of records) {
    const indices = record.steps.filter(isObservedReviewStep).map((step) => step.stepIndex);
    if (indices.some((index) => seenIndices.has(index))) return true;
    indices.forEach((index) => seenIndices.add(index));
  }
  return false;
}

export function buildReviewChartSeries(
  evidence: readonly ReviewEvidence[],
  planVersion: number,
): ReviewChartSeries[] {
  const groups = new Map<string, ReviewEvidence[]>();
  for (const record of evidence) {
    if (record.planVersion !== planVersion || !record.steps.some(isObservedReviewStep)) continue;
    const key = reviewContextKey(record);
    const group = groups.get(key);
    if (group) {
      if (!group.some((previous) => previous.id === record.id)) group.push(record);
    } else groups.set(key, [record]);
  }

  const series: ReviewChartSeries[] = [];
  for (const [key, group] of groups) {
    if (group.length < 2 || !hasRepeatedStep(group)) continue;
    // Stable ordering preserves the saved sequence when encounters share a date.
    group.sort((a, b) => a.observedAt.localeCompare(b.observedAt));
    const first = group[0];
    const conditionKeys = group.map(reviewEvidenceConditionKey);
    series.push({
      key,
      goalId: first.goalId,
      activityCode: first.activityCode,
      records: group.length > 3 ? [first, ...group.slice(-2)] : group,
      totalCount: group.length,
      comparable: assessComparability(conditionKeys).comparable,
    });
  }
  return series;
}
