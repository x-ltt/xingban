import {
  EXPERIENCE_LABEL,
  SUPPORT_LABEL,
  isCompleted,
  isIndependentComplete,
  type AssessmentFinding,
  type Child,
  type Observation,
  type ObservationStepRecord,
} from '../data/demo';
import { cardByCode } from '../data/courses';
import { FAMILY_FINDING_PREFIX, familyObservationById } from '../data/familyObservations';
import { assessComparability, hasUnknownCondition } from './charts';

export type StatusKind = 'change' | 'support' | 'feeling' | 'observed';

export interface StatusWord {
  id: string;
  kind: StatusKind;
  text: string;
  detail: string;
  source: string;
  observationIds: string[];
}

export interface RecentStatus {
  origin: 'observations' | 'profile';
  start: string;
  end: string;
  latestObservedAt?: string;
  words: StatusWord[];
}

function dayLabel(date: Date) {
  return new Intl.DateTimeFormat('sv-SE').format(date);
}

function observedDay(record: Observation) {
  return record.observedAt.slice(0, 10);
}

function activityName(record: Observation) {
  return cardByCode(record.activityCode)?.title || record.scene?.trim() || '生活观察';
}

function completeConditions(key: string) {
  return !hasUnknownCondition(key);
}

function changedStep(current: Observation, previous: Observation): ObservationStepRecord | undefined {
  return current.steps.find((step) => {
    if (!isCompleted(step)) return false;
    const before = previous.steps.find(
      (other) =>
        other.stepIndex === step.stepIndex &&
        other.stepLabel === step.stepLabel &&
        other.opportunity === 'happened',
    );
    if (!before) return false;
    return (
      before.outcome === 'not-completed' ||
      (isCompleted(before) &&
        before.support !== null &&
        before.support !== 'none' &&
        isIndependentComplete(step))
    );
  });
}

function changeWord(recent: Observation[]): StatusWord | undefined {
  const checked = new Set<string>();
  for (const current of recent) {
    const context = JSON.stringify([
      current.goalId,
      current.activityCode,
      current.planId,
      current.planVersion,
    ]);
    if (checked.has(context)) continue;
    checked.add(context);
    const previous = recent.find(
      (other) =>
        observedDay(other) < observedDay(current) &&
        other.goalId === current.goalId &&
        other.activityCode === current.activityCode &&
        other.planId === current.planId &&
        other.planVersion === current.planVersion,
    );
    if (
      !previous ||
      !completeConditions(current.conditionsKey) ||
      !completeConditions(previous.conditionsKey) ||
      !assessComparability([current.conditionsKey, previous.conditionsKey]).comparable
    )
      continue;
    const step = changedStep(current, previous);
    if (!step) continue;
    return {
      id: 'change-' + current.id,
      kind: 'change',
      text: step.stepLabel + (isIndependentComplete(step) ? ' · 这次独立完成' : ' · 这次完成了'),
      detail:
        activityName(current) +
        '。对照 ' +
        observedDay(previous) +
        ' 和 ' +
        observedDay(current) +
        ' 两次同条件记录。',
      source: '两次记录中的变化',
      observationIds: [current.id, previous.id],
    };
  }
}

function supportWord(record: Observation): StatusWord | undefined {
  const step =
    record.steps.find((item) => item.opportunity === 'happened' && item.outcome === 'not-completed') ??
    record.steps.find((item) => isCompleted(item) && item.support && item.support !== 'none');
  if (!step) return;
  const assistance = step.support === 'mixed' ? '多种帮助' : step.support ? SUPPORT_LABEL[step.support] : '';
  const completed = isCompleted(step);
  return {
    id: 'support-' + record.id,
    kind: 'support',
    text: step.stepLabel + (completed ? ' · 在帮助下完成' : ' · 这次没做完'),
    detail:
      observedDay(record) +
      ' 的' +
      activityName(record) +
      (assistance ? '，当时的支持是' + assistance + '。' : '。'),
    source: completed ? '当时的支持' : '值得留意',
    observationIds: [record.id],
  };
}

function feelingWord(recent: Observation[]): StatusWord | undefined {
  const record = recent.find(
    (item) =>
      item.experienceSource === 'child' && ['liked', 'mixed', 'disliked'].includes(item.childExperience),
  );
  if (!record) return;
  const expression = record.childExpression?.trim();
  return {
    id: 'feeling-' + record.id,
    kind: 'feeling',
    text: EXPERIENCE_LABEL[record.childExperience],
    detail:
      observedDay(record) +
      ' 的' +
      activityName(record) +
      (expression ? '，记录了「' + expression + '」。' : '。'),
    source: '孩子自己的表达',
    observationIds: [record.id],
  };
}

function recentFamilyWords(findings: AssessmentFinding[], start: string, end: string) {
  return findings
    .flatMap((finding) => {
      if (!finding.id.startsWith(FAMILY_FINDING_PREFIX) || finding.status !== 'known') return [];
      const form = familyObservationById(finding.id.slice(FAMILY_FINDING_PREFIX.length));
      const source = finding.sources.find((item) => item.startsWith('家长日常观察 · '));
      const day = source?.split(' · ')[1];
      if (!form || !day || day < start || day > end) return [];
      const first = finding.statement.split('\n')[0];
      const answer = first.split('？ ')[1] ?? form.title;
      const word: StatusWord = {
        id: finding.id,
        kind: 'observed',
        text: answer,
        detail: day + ' 的' + form.title + '。' + first,
        source: '家长日常观察',
        observationIds: [],
      };
      return [{ day, word }];
    })
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 2);
}

function profileWords(child: Child, limit = 3): StatusWord[] {
  const strength = child.strengths.slice(0, limit).map(
    (text, index): StatusWord => ({
      id: 'strength-' + index,
      kind: 'observed',
      text,
      detail: text,
      source: '档案优势',
      observationIds: [],
    }),
  );
  const interest = child.interests.slice(0, limit).map(
    (text, index): StatusWord => ({
      id: 'interest-' + index,
      kind: 'observed',
      text,
      detail: text,
      source: '档案兴趣',
      observationIds: [],
    }),
  );
  const concern: StatusWord[] = child.familyConcern.trim()
    ? [
        {
          id: 'family-concern',
          kind: 'support',
          text: child.familyConcern.split(/[，。；]/)[0].trim() || '家庭关注的事',
          detail: child.familyConcern,
          source: '家庭关注',
          observationIds: [],
        },
      ]
    : [];
  return [...strength, ...concern, ...interest];
}

export function buildRecentStatus(
  child: Child,
  observations: Observation[],
  findings: AssessmentFinding[],
  now = new Date(),
): RecentStatus {
  const start = dayLabel(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
  const end = dayLabel(now);
  const recent = observations
    .filter(
      (record) => record.childId === child.id && observedDay(record) >= start && observedDay(record) <= end,
    )
    .sort(
      (a, b) => b.observedAt.localeCompare(a.observedAt) || (b.savedAt ?? '').localeCompare(a.savedAt ?? ''),
    );
  const latest = recent[0];
  const family = recentFamilyWords(findings, start, end);
  if (!latest && !family.length) return { origin: 'profile', start, end, words: profileWords(child) };

  const change = changeWord(recent);
  const support = latest && supportWord(latest);
  const feeling = feelingWord(recent);
  const independent = latest?.steps.find(isIndependentComplete);
  const observed: StatusWord | undefined = latest && {
    id: 'record-' + latest.id,
    kind: 'observed',
    text: !change && independent ? independent.stepLabel + ' · 独立完成' : activityName(latest),
    detail: observedDay(latest) + ' 在' + (latest.scene?.trim() || '生活情境') + '的观察。',
    source: '最近一次观察',
    observationIds: [latest.id],
  };
  const words = [change, feeling, support, observed, ...family.map((item) => item.word)].filter(
    (word): word is StatusWord => !!word,
  );
  const knownText = new Set(words.map((word) => word.text));
  const contextWords = profileWords(child)
    .filter((word) => !knownText.has(word.text))
    .slice(0, Math.max(0, 6 - words.length));
  const latestObservedAt = [latest ? observedDay(latest) : '', family[0]?.day ?? ''].sort().pop();
  return { origin: 'observations', start, end, latestObservedAt, words: [...words, ...contextWords] };
}

export function isProfileWord(word: StatusWord) {
  return word.source === '家庭关注' || word.source.startsWith('档案');
}

function homePriority(word: StatusWord) {
  if (word.kind === 'change') return 0;
  if (word.source === '最近一次观察' && word.text.endsWith(' · 独立完成')) return 1;
  if (word.kind === 'feeling' && word.text === EXPERIENCE_LABEL.liked) return 2;
  if (word.source === '家长日常观察' && /^(?:自己|(?:看到|听到).+后开始|用了|接着参与)/.test(word.text))
    return 2;
  if (word.source === '当时的支持') return 2;
  if (word.source === '档案优势') return 3;
  if (word.source === '档案兴趣') return 4;
  return 5;
}

export function homeStatusWords(status: RecentStatus, child: Child): StatusWord[] {
  const limit = 9;
  const unique = new Map<string, StatusWord>();
  for (const word of [...status.words, ...profileWords(child, limit)]) {
    if (!unique.has(word.text)) unique.set(word.text, word);
  }
  const ranked = [...unique.values()].sort(
    (a, b) => homePriority(a) - homePriority(b) || a.text.length - b.text.length,
  );
  const encouraging = ranked.filter((word) => homePriority(word) < 5);
  return (encouraging.length ? encouraging : ranked).slice(0, limit);
}

export function hasNewStatus(current: RecentStatus, previous: unknown) {
  const priorWords = (previous as RecentStatus | undefined)?.words;
  return (
    current.origin === 'observations' &&
    JSON.stringify(current.words.filter((word) => !isProfileWord(word))) !==
      JSON.stringify(priorWords?.filter((word) => !isProfileWord(word)))
  );
}
