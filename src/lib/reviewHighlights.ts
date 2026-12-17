import { OUTCOME_LABEL, PACKING_STEPS_V1, PACKING_STEPS_V2, SUPPORT_LABEL } from '../data/demo';
import type { Observation, ObservationStepRecord, StepOutcome, SupportLevel } from '../data/demo';
import type { TownObservation } from '../data/town';
import { assessComparability, conditionsKeyOf, isKnownCondition } from './charts';

type ReviewStep = Pick<ObservationStepRecord, 'stepIndex' | 'stepLabel' | 'supportNote'> & {
  opportunity: string;
  outcome: string;
  support: string | null;
};

export type ReviewEvidence = Pick<
  Observation,
  'id' | 'goalId' | 'activityCode' | 'planVersion' | 'observedAt' | 'scene'
> &
  Partial<
    Pick<
      Observation,
      | 'childId'
      | 'planId'
      | 'materials'
      | 'visualSupport'
      | 'adultResponse'
      | 'rushed'
      | 'conditionsKey'
      | 'childExpression'
      | 'childExperience'
      | 'experienceSource'
      | 'note'
    >
  > & {
    steps: ReviewStep[];
  };

interface SavedGoal {
  goalId?: string;
  latest: {
    observedAt: string;
    scene: string;
    steps: ReviewStep[];
    childExpression: string;
  } | null;
}

interface ReviewHighlightInput {
  planVersion?: number;
  goalReviews?: SavedGoal[];
  evidenceSnapshot?: ReviewEvidence[];
  townObservations?: TownObservation[];
}

interface Highlight {
  text: string;
  evidence?: string;
}

export interface ReviewHighlights {
  change: Highlight;
  support: Highlight;
  adjustment: Highlight;
}

type ObservedStep = ReviewStep & { outcome: Exclude<StepOutcome, 'unknown'> };

export function isObservedReviewStep(step: ReviewStep): step is ObservedStep {
  return step.opportunity === 'happened' && ['completed', 'not-completed', 'paused'].includes(step.outcome);
}

function dateLabel(value: string): string {
  const match = /^\d{4}-0?(\d{1,2})-0?(\d{1,2})/.exec(value);
  return match ? `${match[1]}月${match[2]}日` : '';
}

function observationLabel(record: { observedAt: string; scene: string }): string {
  return [dateLabel(record.observedAt), record.scene].filter(Boolean).join(' · ');
}

function supportLabel(step: ReviewStep): string {
  return step.supportNote?.trim() || SUPPORT_LABEL[step.support as SupportLevel] || '';
}

function outcomeLabel(step: ObservedStep): string {
  if (step.outcome !== 'completed' || !step.support) return OUTCOME_LABEL[step.outcome];
  switch (step.support) {
    case 'none':
      return '没有额外成人提示就完成了';
    case 'joint':
      return '和成人一起完成了';
    case 'mixed':
      return '在多种提示下完成了';
    default: {
      const method = SUPPORT_LABEL[step.support as SupportLevel];
      return method ? `在${method}下完成了` : OUTCOME_LABEL.completed;
    }
  }
}

function sentence(value: string): string {
  const text = value.trim();
  return !text || /[。！？.!?]$/.test(text) ? text : text + '。';
}

function matchingStep(record: { steps: ReviewStep[] }, step: ReviewStep): ObservedStep | undefined {
  return record.steps.find(
    (entry): entry is ObservedStep =>
      isObservedReviewStep(entry) && entry.stepIndex === step.stepIndex && entry.stepLabel === step.stepLabel,
  );
}

export function reviewEvidenceConditionKey(record: ReviewEvidence): string {
  return (
    record.conditionsKey ||
    conditionsKeyOf({
      materials: record.materials ?? '',
      scene: record.scene,
      visualSupport: record.visualSupport ?? '',
      adultResponse: record.adultResponse ?? '',
      rushed: record.rushed ?? null,
      stepsVersion:
        typeof record.rushed === 'boolean' ? record.steps.map((step) => step.stepLabel).join('>') : '',
    })
  );
}

export function reviewContextKey(record: ReviewEvidence): string {
  const steps = [...record.steps]
    .sort((a, b) => a.stepIndex - b.stepIndex)
    .map((step) => [step.stepIndex, step.stepLabel]);
  return JSON.stringify([
    record.childId,
    record.planId,
    record.planVersion,
    record.goalId,
    record.activityCode,
    steps,
  ]);
}

function latestGoalIn(input: ReviewHighlightInput): NonNullable<SavedGoal['latest']> | undefined {
  return (input.goalReviews ?? [])
    .flatMap((goal) => (goal.latest ? [goal.latest] : []))
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt))
    .find((latest) => latest.steps.some(isObservedReviewStep));
}

function fallbackHighlights(input: ReviewHighlightInput): ReviewHighlights {
  // Older reports may only have a per-goal excerpt. A full snapshot lets us
  // avoid using an excerpt from an earlier plan as evidence for this one.
  const latest = input.evidenceSnapshot ? undefined : latestGoalIn(input);
  const step = latest?.steps.find(isObservedReviewStep);
  if (latest && step) {
    const evidence = observationLabel(latest);
    const support = supportLabel(step);
    return {
      change: { text: `最近一次的记录里，「${step.stepLabel}」${outcomeLabel(step)}。`, evidence },
      support: {
        text: step.supportNote?.trim()
          ? sentence(step.supportNote)
          : support
            ? `做「${step.stepLabel}」这一步时，记录了「${support}」。`
            : '可以结合下方逐步记录看看当时的支持。',
        evidence,
      },
      adjustment: { text: '下次可以在同一情境再记一次，看看孩子想自己试、需要帮忙，还是想停一停。' },
    };
  }
  const town = [...(input.townObservations ?? [])].sort((a, b) =>
    b.observedAt.localeCompare(a.observedAt),
  )[0];
  if (town) {
    const evidence = [dateLabel(town.observedAt), town.title].filter(Boolean).join(' · ');
    return {
      change: { text: town.note || `本期记下了一次「${town.title}」的小城现场使用。`, evidence },
      support: { text: town.support || `这次记录里用了「${town.phrase}」作为提示。`, evidence },
      adjustment: {
        text: '下次遇到类似场景时，可以看看孩子想继续用这次的提示，还是换一种表达方式。',
        evidence,
      },
    };
  }
  return {
    change: { text: '这里会汇总生活观察里孩子这段时间的表现。' },
    support: { text: '记录孩子当时用到的提示、图卡或环境安排，就能在这里回看。' },
    adjustment: { text: '下次可以从一个熟悉的生活场景开始，记下孩子怎么参与和表达。' },
  };
}

export function deriveReviewHighlights(input: ReviewHighlightInput): ReviewHighlights {
  const entries = (input.evidenceSnapshot ?? [])
    .filter((record) => record.planVersion === input.planVersion && record.steps.some(isObservedReviewStep))
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt));
  const latest = entries[0];
  if (!latest) return fallbackHighlights(input);

  const context = reviewContextKey(latest);
  const series = entries.filter((record) => reviewContextKey(record) === context);
  const first = series.at(-1)!;
  const canCompare =
    Number.isFinite(Date.parse(first.observedAt)) &&
    Date.parse(first.observedAt) < Date.parse(latest.observedAt) &&
    assessComparability(series.map(reviewEvidenceConditionKey)).comparable;
  const observed = latest.steps.filter(isObservedReviewStep);
  const paired = canCompare ? observed.filter((step) => matchingStep(first, step)) : [];
  const changed = paired.find((step) => {
    const prior = matchingStep(first, step)!;
    return outcomeLabel(prior) !== outcomeLabel(step);
  });
  const focus = changed ?? paired[0] ?? observed[0];
  const prior = canCompare ? matchingStep(first, focus) : undefined;
  const change = prior
    ? {
        text:
          outcomeLabel(prior) === outcomeLabel(focus)
            ? `在条件相同的两次记录里，「${focus.stepLabel}」都${outcomeLabel(focus)}。`
            : `在条件相同的两次记录里，「${focus.stepLabel}」前一次${outcomeLabel(prior)}，后一次${outcomeLabel(focus)}。`,
        evidence: [dateLabel(first.observedAt), observationLabel(latest)].filter(Boolean).join(' → '),
      }
    : {
        text: `最近一次的记录里，「${focus.stepLabel}」${outcomeLabel(focus)}。`,
        evidence: observationLabel(latest),
      };

  const supported = series.flatMap((record) => {
    const step = matchingStep(record, focus);
    return step?.outcome === 'completed' && (supportLabel(step) || record.visualSupport)
      ? [{ record, step }]
      : [];
  })[0] ?? { record: latest, step: focus };
  const visual = supported.record.visualSupport || '';
  const hasVisual = isKnownCondition(visual) && !['无', '没有', '不用'].includes(visual.trim());
  const supportingText = hasVisual ? sentence(visual) : '';
  const expression =
    supported.record.childExpression ||
    input.goalReviews?.find(
      (goal) =>
        goal.goalId === supported.record.goalId &&
        goal.latest?.observedAt === supported.record.observedAt &&
        goal.latest.scene === supported.record.scene,
    )?.latest?.childExpression;
  const method = supportLabel(supported.step);
  const support = {
    text:
      supportingText +
      (supported.step.supportNote?.trim()
        ? sentence(supported.step.supportNote)
        : method
          ? `「${focus.stepLabel}」这一步记录了「${method}」。`
          : '可以结合下方逐步记录看看当时的支持。') +
      (expression ? sentence(expression) : ''),
    evidence: observationLabel(supported.record),
  };

  const packingPause =
    latest.goalId === 'goal-g01' && latest.activityCode === 'C02-A01'
      ? series.find((record) =>
          record.steps.some(
            (step) =>
              isObservedReviewStep(step) &&
              step.stepIndex === 1 &&
              step.stepLabel === PACKING_STEPS_V1[1] &&
              step.outcome !== 'completed',
          ),
        )
      : undefined;
  const adjustment = packingPause
    ? {
        text: `下次可以把「${PACKING_STEPS_V1[1]}」拆小，先${PACKING_STEPS_V2[0]}，再${PACKING_STEPS_V2[1]}。留意孩子在哪一步想自己来或想停一下。`,
        evidence: observationLabel(packingPause),
      }
    : {
        text:
          focus.outcome === 'completed'
            ? `下次做「${focus.stepLabel}」时，先保留这次的${hasVisual ? '视觉提示' : '准备方式'}，给孩子一点自己开始的时间。需要时再提示，并记下实际用了什么支持。`
            : `下次到「${focus.stepLabel}」这一步时，可以给孩子留出一点时间，让他用习惯的方式求助或表示想停一停。`,
        evidence: observationLabel(latest),
      };
  return { change, support, adjustment };
}
