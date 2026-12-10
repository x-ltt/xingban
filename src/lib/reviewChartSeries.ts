import { assessComparability, CONDITION_FIELDS, isKnownCondition } from './charts';
import { isObservedReviewStep, reviewEvidenceConditionKey, type ReviewEvidence } from './reviewHighlights';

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
    const indices = record.steps.filter(isObservedReviewStep).map(step => step.stepIndex);
    if (indices.some(index => seenIndices.has(index))) return true;
    indices.forEach(index => seenIndices.add(index));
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
    const stepDefinition = [...record.steps].sort((a, b) => a.stepIndex - b.stepIndex)
      .map(step => [step.stepIndex, step.stepLabel]);
    const key = JSON.stringify([record.goalId, record.activityCode, stepDefinition]);
    const group = groups.get(key);
    if (group) group.push(record);
    else groups.set(key, [record]);
  }

  const series: ReviewChartSeries[] = [];
  for (const [key, group] of groups) {
    if (group.length < 2 || !hasRepeatedStep(group)) continue;
    // Stable ordering preserves the saved sequence when encounters share a date.
    group.sort((a, b) => a.observedAt.localeCompare(b.observedAt));
    const first = group[0];
    const conditionKeys = group.map(reviewEvidenceConditionKey);
    const completeKeys = conditionKeys.every(key => {
      const fields = key.split('|');
      return fields.length === CONDITION_FIELDS.length && fields.every(isKnownCondition);
    });
    series.push({
      key,
      goalId: first.goalId,
      activityCode: first.activityCode,
      records: group.length > 3 ? [first, ...group.slice(-2)] : group,
      totalCount: group.length,
      comparable: completeKeys && assessComparability(conditionKeys).comparable,
    });
  }
  return series;
}
