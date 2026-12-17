import { assessComparability, conditionsKeyOf, unknownFieldsOf, type ConditionInput } from '../lib/charts';
import { isCompleted, isIndependentComplete, OUTCOME_LABEL, SUPPORT_LABEL } from '../data/demo';
import { cloneData } from './data';
import { localDay } from './dates';
import {
  factLabels,
  uid,
  type Fact,
  type FamilyData,
  type FormalObservation,
  type LifeEvent,
  type ObservationStep,
  type Plan,
  type Report,
} from './model';

export const opportunityLabels = { unknown: '未观察', 'no-opportunity': '没发生机会', happened: '发生了' };
export const timePressureLabels = { true: '赶时间', false: '不赶时间', unknown: '未知' };
export const emptyConditions = (): ConditionInput => ({
  materials: '',
  scene: '',
  visualSupport: '',
  adultResponse: '',
  rushed: null,
  stepsVersion: '',
});

export function factValue(fact: Fact) {
  switch (fact.field) {
    case 'opportunity':
      return opportunityLabels[fact.value as keyof typeof opportunityLabels] ?? fact.value;
    case 'outcome':
      return OUTCOME_LABEL[fact.value as keyof typeof OUTCOME_LABEL] ?? fact.value;
    case 'support':
      return SUPPORT_LABEL[fact.value as keyof typeof SUPPORT_LABEL] ?? fact.value;
    case 'rushed':
      return timePressureLabels[fact.value as keyof typeof timePressureLabels] ?? fact.value;
    default:
      return fact.value;
  }
}

export function newEvent(kind: LifeEvent['kind'] = 'express', date = new Date()): LifeEvent {
  return {
    id: uid(),
    cardId: null,
    day: localDay(date),
    scene: '',
    kind,
    note: '',
    question: '',
    facts: [],
    savedAt: date.toISOString(),
    noteSource: 'life',
  };
}

export function confirmedEvent(source: LifeEvent, date = new Date()): LifeEvent {
  const event = cloneData(source);
  event.facts = event.facts.filter((fact) => fact.value.trim() && fact.subject.trim());
  if (!event.facts.length && !event.note.trim() && !event.question.trim())
    throw new Error('请先留下一句原话、一个事实或待确认的问题。');
  event.savedAt = date.toISOString();
  return event;
}

export function upsertPlan(data: FamilyData, plan: Plan) {
  if (data.plans.some((entry) => entry.id === plan.id)) return;
  if (
    !plan.title.trim() ||
    !plan.observable.trim() ||
    !plan.steps.length ||
    plan.steps.some((step) => !step.label.trim())
  ) {
    throw new Error('请填写目标、怎样观察及至少一步。');
  }
  if (new Set(plan.steps.map((step) => step.label.trim())).size !== plan.steps.length) {
    throw new Error('请给每一步一个不同的名字，方便核对记录。');
  }
  if (data.plans.some((entry) => entry.planId === plan.planId && entry.version >= plan.version)) {
    throw new Error('该计划出现了更新版本，请从最新版本继续。');
  }
  data.plans.push(cloneData(plan));
}

export function observationDraft(
  data: FamilyData,
  event: LifeEvent,
  plan: Plan,
  date = new Date(),
): FormalObservation {
  const previous = data.observations.find((entry) => entry.eventId === event.id);
  if (previous) return cloneData(previous);
  const rushed = event.facts.find((fact) => fact.subject === '情境' && fact.field === 'rushed')?.value;
  const manualResponse = event.facts.find((fact) => fact.field === 'response')?.value ?? '';
  const steps = plan.steps.map((step): ObservationStep => {
    const matching = event.facts.filter((fact) => fact.subject === step.label);
    const opportunity = matching.find((fact) => fact.field === 'opportunity')?.value;
    const outcome = matching.find((fact) => fact.field === 'outcome')?.value;
    const support = matching.find((fact) => fact.field === 'support')?.value ?? null;
    return {
      stepId: step.id,
      label: step.label,
      opportunity: opportunity === 'happened' || opportunity === 'no-opportunity' ? opportunity : 'unknown',
      outcome:
        outcome === 'completed' || outcome === 'not-completed' || outcome === 'paused' ? outcome : 'unknown',
      support:
        support === 'none' ||
        support === 'gesture' ||
        support === 'verbal' ||
        support === 'model' ||
        support === 'joint' ||
        support === 'mixed'
          ? support
          : null,
      supportNote: '',
    };
  });
  return {
    id: uid(),
    eventId: event.id,
    familyId: data.familyId,
    childId: data.childId,
    day: event.day,
    planVersionId: plan.id,
    planId: plan.planId,
    goalId: plan.goalId,
    version: plan.version,
    activity: plan.activity,
    steps,
    savedAt: date.toISOString(),
    conditions: {
      ...emptyConditions(),
      scene: event.scene,
      adultResponse: manualResponse.slice(0, 160),
      rushed: rushed === 'true' ? true : rushed === 'false' ? false : null,
      stepsVersion: JSON.stringify(plan.steps.map((step) => [step.id, step.label])),
    },
  };
}

export function saveFormal(data: FamilyData, observation: FormalObservation) {
  const plan = data.plans.find((entry) => entry.id === observation.planVersionId);
  const event = data.events.find((entry) => entry.id === observation.eventId);
  if (
    !plan ||
    !event ||
    observation.day !== event.day ||
    observation.planId !== plan.planId ||
    observation.familyId !== data.familyId ||
    observation.childId !== data.childId ||
    observation.goalId !== plan.goalId ||
    observation.version !== plan.version ||
    observation.activity !== plan.activity
  ) {
    throw new Error('来源事件或支持计划版本已变动，请重新选择。');
  }
  if (
    observation.steps.length !== plan.steps.length ||
    observation.steps.some(
      (step, index) => step.stepId !== plan.steps[index].id || step.label !== plan.steps[index].label,
    )
  ) {
    throw new Error('步骤与该计划版本不一致。');
  }
  for (const step of observation.steps) {
    if (step.opportunity === 'happened' && step.outcome === 'unknown')
      throw new Error(`「${step.label}」已有机会，补齐结果后才能形成正式观察。可以先保留快记。`);
    if (step.opportunity !== 'happened' && step.outcome !== 'unknown') {
      throw new Error(`请核对「${step.label}」的机会和结果。`);
    }
    if (step.support === 'mixed' && !step.supportNote.trim())
      throw new Error(`请补充「${step.label}」具体用了哪些帮助。`);
  }
  const previous = data.observations.findIndex((entry) => entry.eventId === observation.eventId);
  if (previous === -1) data.observations.push(cloneData(observation));
  else {
    if (data.observations[previous].id !== observation.id)
      throw new Error('这个事件已经有关联观察，请打开原记录继续。');
    data.observations[previous] = cloneData(observation);
  }
}

export function compareObservations(records: readonly FormalObservation[]) {
  const distinct = [...new Map(records.map((record) => [record.eventId, record])).values()];
  const contexts = distinct.map((record) =>
    JSON.stringify([
      record.familyId,
      record.childId,
      record.planId,
      record.goalId,
      record.version,
      record.activity,
      record.steps.map((step) => [step.stepId, step.label]),
    ]),
  );
  const conditions = distinct.map((record) => conditionsKeyOf(record.conditions));
  const result = assessComparability(conditions);
  const complete = distinct.flatMap((record) => record.steps.filter(isCompleted)).length;
  const independent = distinct.flatMap((record) => record.steps.filter(isIndependentComplete)).length;
  const hasSharedStep = distinct.some((record, index) =>
    distinct
      .slice(index + 1)
      .some((other) =>
        record.steps.some(
          (step) =>
            step.opportunity === 'happened' &&
            other.steps.some((pair) => pair.stepId === step.stepId && pair.opportunity === 'happened'),
        ),
      ),
  );
  if (new Set(contexts).size > 1)
    return {
      ...result,
      complete,
      independent,
      comparable: false,
      reason: '家庭、儿童、目标、计划版本、活动或步骤有差异，逐次展示。',
    };
  if (result.comparable && !hasSharedStep)
    return {
      ...result,
      complete,
      independent,
      comparable: false,
      reason: '还没有两次独立事件观察到同一个步骤，逐次展示。',
    };
  return { ...result, complete, independent };
}

export function eventSummary(event: LifeEvent) {
  const details = event.facts.map(
    (fact) => `${fact.subject} · ${factLabels[fact.field]}：${factValue(fact)}（${fact.source}）`,
  );
  if (!event.facts.some((fact) => fact.field === 'result' || fact.field === 'outcome'))
    details.push('后续结果：未知');
  if (!event.facts.some((fact) => fact.field === 'expression')) details.push('孩子的表达：未记录');
  if (event.question) details.push(`待确认：${event.question}`);
  return details;
}

export function buildReport(
  data: FamilyData,
  type: Report['type'],
  eventIds: readonly string[],
  date = new Date(),
): Report {
  const requested = new Set(eventIds);
  const events = type === 'R3' ? data.events.filter((event) => requested.has(event.id)) : [];
  const observations = type === 'R3' ? data.observations.filter((entry) => requested.has(entry.eventId)) : [];
  const comparison = compareObservations(observations);
  const plans =
    type === 'R2'
      ? data.plans
      : data.plans.filter((plan) => observations.some((o) => o.planVersionId === plan.id));
  const version =
    Math.max(0, ...data.reports.filter((report) => report.type === type).map((report) => report.version)) + 1;
  const title = { R1: '家庭支持资料', R2: '家庭支持计划', R3: '生活回顾' }[type];
  const summary =
    type === 'R1'
      ? [
          data.profile.alias && `家里常用称呼：${data.profile.alias}`,
          data.profile.wayToCommunicate && `常用表达：${data.profile.wayToCommunicate}`,
          data.profile.preferredSupport && `熟悉的帮助：${data.profile.preferredSupport}`,
        ].filter(Boolean)
      : type === 'R2'
        ? plans.map(
            (plan) =>
              `${plan.title} · v${plan.version}。观察：${plan.observable}。步骤：${plan.steps.map((step) => step.label).join('、')}`,
          )
        : [
            ...events.flatMap((event) => [`${event.day} ${event.scene}`, ...eventSummary(event)]),
            ...observations.flatMap((o) => {
              const plan = plans.find((entry) => entry.id === o.planVersionId);
              const missing = unknownFieldsOf(conditionsKeyOf(o.conditions));
              return [
                `正式观察 · ${plan?.title ?? o.activity} v${o.version}`,
                ...o.steps.map(
                  (step) =>
                    `${step.label}：${opportunityLabels[step.opportunity]}，${OUTCOME_LABEL[step.outcome]}${step.support ? `，${SUPPORT_LABEL[step.support]}` : ''}${step.supportNote ? `（${step.supportNote}）` : ''}`,
                ),
                missing.length ? `未确认条件：${missing.join('、')}` : '六项支持条件已记录。',
              ];
            }),
            ...(observations.length
              ? [
                  comparison.reason,
                  ...comparison.differingFields,
                  `确认完成 ${comparison.complete} 步，其中明确无额外成人提示 ${comparison.independent} 步。无可比起点时只描述记录。`,
                ]
              : []),
          ];
  return {
    id: uid(),
    type,
    version,
    day: localDay(date),
    savedAt: date.toISOString(),
    title,
    summary,
    eventIds: events.map((event) => event.id),
    planVersionIds: plans.map((plan) => plan.id),
    cardIds: [...new Set(events.flatMap((event) => (event.cardId ? [event.cardId] : [])))],
  };
}
