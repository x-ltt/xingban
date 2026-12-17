import type { Assessment, AssessmentFinding, Goal } from '../data/demo';
import { CHILD_COURSE_CARDS } from '../data/courses';
import {
  FAMILY_FINDING_PREFIX,
  FAMILY_OBSERVATIONS,
  familyObservationById,
} from '../data/familyObservations';

export interface SupportGoalEdits {
  title: string;
  observable: string;
  adultResponse: string;
  wish: string;
  activityCode: string;
}

const goalPatterns = {
  'getting-ready': {
    code: 'G01',
    title: '出门前自己准备要带的东西',
    observable: '出门准备时，孩子照着熟悉的提示做一个步骤，例如把选好的东西放进包。',
    supports: '把要带的物品放在看得见的地方，准备熟悉的照片、实物或清单。',
    adultResponse: '先留一点时间让孩子看一看，停住时给一条短提示。孩子需要时再一起做。',
    observeHow: '记下孩子做了哪一步、用了哪种提示，以及孩子和家长觉得这个做法是否顺手。',
    activities: ['C02-A01'],
  },
  'asking-for-help': {
    code: 'G03',
    title: '遇到难处时表达需要帮助',
    observable: '在需要帮助时，孩子用熟悉的动作、图卡、沟通设备或话语表达，大人及时回应。',
    supports: '把孩子已经会用的求助方式放在容易够到的位置，选一项熟悉的共同活动。',
    adultResponse: '先留意孩子原本的表达并回应，意思不明确时再一起确认，不要求重说或换一种表达。',
    observeHow: '记下当时遇到了什么、孩子用了哪种方式、大人怎么回应，以及这样做是否省力。',
    activities: ['C01-A01', 'C04-A01'],
  },
  changes: {
    code: 'G04',
    title: '安排有变化时知道接下来怎么办',
    observable: '安排变化时，孩子可以确认新的地点或顺序，并用熟悉的方式选择继续、等一等或暂停。',
    supports: '准备新的地点或顺序提示，并把「再等一下」和「暂停」的选择放在孩子容易看到的位置。',
    adultResponse: '有机会就提前说清哪里变了，给孩子一点时间，再接住孩子的选择。',
    observeHow: '记下哪一件事变了、用过哪些提示、孩子怎么表达，以及家长是否容易做到。',
    activities: ['C04-A04', 'C04-A01'],
  },
};

function patternFor(formId: string) {
  return Object.hasOwn(goalPatterns, formId) ? goalPatterns[formId as keyof typeof goalPatterns] : undefined;
}

function observedAnswers(finding: AssessmentFinding) {
  if (!finding.id.startsWith(FAMILY_FINDING_PREFIX)) return [];
  const form = familyObservationById(finding.id.slice(FAMILY_FINDING_PREFIX.length));
  if (!form) return [];
  return finding.statement
    .split(/\r?\n/)
    .map((line) => {
      const question = form.questions.find((item) => line.startsWith(item.label + ' '));
      const text = (question ? line.slice(question.label.length) : line).trim();
      return { id: question?.id, option: question?.options.indexOf(text) ?? -1, text };
    })
    .filter((answer) => answer.text);
}

export function familyFindingAnswers(finding: AssessmentFinding): string[] {
  return observedAnswers(finding).map((answer) => answer.text);
}

const preparationSteps = {
  start: {
    title: '出门前开始准备',
    observable: '出门准备时，孩子看一眼熟悉的提示，选出要带的第一件物品。',
    adultResponse: '把要带的物品放在固定位置。孩子需要时，指一指第一件物品或用一句话提醒。',
  },
  check: {
    title: '离开前一起检查带齐了没有',
    observable: '离开前，孩子看一眼照片或清单，和家长一起确认有没有漏带东西。',
    adultResponse: '留一点时间给孩子自己检查，需要时一起对照清单，每次只提醒一样。',
  },
};

function planPattern(
  finding: AssessmentFinding,
  formId: string,
  pattern: NonNullable<ReturnType<typeof patternFor>>,
) {
  const answers = observedAnswers(finding);
  if (formId === 'getting-ready') {
    const steps = ['pack', 'check', 'start'];
    const focus =
      steps.find((id) => answers.some((a) => a.id === id && a.option > 0 && a.option < 4)) ??
      steps.find((id) => answers.some((a) => a.id === id));
    return focus === 'start' || focus === 'check' ? { ...pattern, ...preparationSteps[focus] } : pattern;
  }
  if (formId === 'asking-for-help') {
    const ways = ['说话或用声音', '指一指或做动作', '递东西或带家长过去', '使用图卡或沟通设备'];
    const signal = ways[answers.find((a) => a.id === 'signal')?.option ?? -1];
    if (signal)
      return {
        ...pattern,
        observable: '遇到难处时，孩子可以用已经熟悉的方式求助，例如' + signal + '，家长及时回应。',
      };
  }
  return pattern;
}

export function assessmentGoalChoices(assessment: Assessment) {
  return FAMILY_OBSERVATIONS.flatMap((form) => {
    const pattern = patternFor(form.id);
    const finding = assessment.findings.find(
      (entry) =>
        entry.id === FAMILY_FINDING_PREFIX + form.id && entry.status !== 'gap' && entry.statement.trim(),
    );
    if (!pattern || !finding) return [];
    const draft = planPattern(finding, form.id, pattern);
    return [
      {
        form,
        finding,
        pattern: { ...draft, activities: availableActivities(draft.activities) },
        answers: familyFindingAnswers(finding),
      },
    ];
  });
}

export function validSupportGoal(edits: SupportGoalEdits, activityCodes: readonly string[]) {
  return (
    !!edits.title.trim() &&
    !!edits.observable.trim() &&
    !!edits.adultResponse.trim() &&
    activityCodes.includes(edits.activityCode)
  );
}

export function goalEdits(
  goal: Pick<Goal, 'title' | 'observable' | 'adultResponse' | 'activityCodes' | 'wish'>,
): SupportGoalEdits {
  return {
    title: goal.title,
    observable: goal.observable,
    adultResponse: goal.adultResponse,
    wish: goal.wish,
    activityCode: goal.activityCodes[0] ?? '',
  };
}

export function activitiesForGoal(goal: Goal) {
  return availableActivities(goal.activityCodes);
}

function availableActivities(preferred: readonly string[]) {
  return [...new Set([...preferred, ...CHILD_COURSE_CARDS.map((card) => card.code)])];
}

export function updatedSupportGoal(goal: Goal, edits: SupportGoalEdits): Goal {
  return {
    ...goal,
    title: edits.title.trim(),
    observable: edits.observable.trim(),
    adultResponse: edits.adultResponse.trim(),
    wish: edits.wish.trim(),
    activityCodes: [
      edits.activityCode,
      ...goal.activityCodes.slice(1).filter((code) => code !== edits.activityCode),
    ],
  };
}
