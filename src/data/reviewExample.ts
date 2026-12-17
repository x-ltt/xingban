import { conditionsKeyOf } from '../lib/charts';
import {
  DEMO_CHILD,
  DEMO_PLAN_V1,
  type Observation,
  type ObservationStepRecord,
  type SupportLevel,
} from './demo';

const packingConditions = {
  scene: '上学前，在家里餐桌旁',
  materials: '同一只书包和水杯，摆在桌面固定位置',
  visualSupport: '同一张三步照片清单，放在孩子看得见的位置',
  adultResponse: '家长先等 5—10 秒，需要时指清单，再补一句短提示',
  rushed: false,
};

const packingExamples = [
  {
    date: '2026-11-13',
    support: 'mixed',
    supportNote: '家长先指向第二张照片，再说「放进侧袋」，孩子随后把水杯放进去。',
    experience: 'unknown',
    experienceSource: 'observation',
    expression: '孩子拿着水杯，举给家长看。',
  },
  {
    date: '2026-11-16',
    support: 'gesture',
    supportNote: '家长指了一下第二张照片，孩子看过后把水杯放进侧袋。',
    experience: 'unknown',
    experienceSource: 'observation',
    expression: '孩子看了看清单，又拍了拍书包侧袋。',
  },
  {
    date: '2026-11-19',
    support: 'none',
    supportNote: '家长摆好材料和清单后等了一会儿，孩子自己看照片，把水杯放进侧袋。',
    experience: 'liked',
    experienceSource: 'child',
    expression: '孩子指着侧袋说「放这里」，结束后指了「喜欢」。',
  },
] as const;

const packingObservations: Observation[] = packingExamples.map((example, index) => {
  const support: SupportLevel[] = ['none', example.support, 'gesture'];
  const supportNotes = [
    '家长把清单和水杯摆好，孩子自己选好水杯。',
    example.supportNote,
    '家长指向第三张照片，孩子随后摸了摸侧袋，确认水杯在里面。',
  ];
  return {
    ...packingConditions,
    id: 'review-example-g01-' + (index + 1),
    childId: DEMO_CHILD.id,
    goalId: 'goal-g01',
    planId: DEMO_PLAN_V1.planId,
    planVersion: DEMO_PLAN_V1.version,
    activityCode: 'C02-A01',
    sessionId: null,
    observedAt: example.date,
    observer: '模拟观察 · 家长',
    steps: DEMO_PLAN_V1.packingSteps.map((stepLabel, stepIndex) => ({
      stepIndex,
      stepLabel,
      opportunity: 'happened',
      outcome: 'completed',
      support: support[stepIndex],
      supportNote: supportNotes[stepIndex],
    })),
    childExperience: example.experience,
    experienceSource: example.experienceSource,
    childExpression: example.expression,
    familyBurden: 'light',
    burdenNote: '使用家中已有的物品和照片清单。',
    note: '模拟观察。' + example.supportNote,
    conditionsKey: conditionsKeyOf({
      ...packingConditions,
      stepsVersion: DEMO_PLAN_V1.packingSteps.join('>'),
    }),
    savedAt: example.date + 'T07:40:00+08:00',
  };
});

type ExampleConditions = Pick<
  Observation,
  'scene' | 'materials' | 'visualSupport' | 'adultResponse' | 'rushed'
>;
type ExampleStep = Pick<ObservationStepRecord, 'support' | 'supportNote'> &
  Partial<Pick<ObservationStepRecord, 'opportunity' | 'outcome'>>;
type ExampleObservation = Pick<
  Observation,
  'observedAt' | 'childExperience' | 'experienceSource' | 'childExpression' | 'familyBurden' | 'note'
> & {
  conditions: ExampleConditions;
  steps: ExampleStep[];
};

function exampleObservations(
  goalId: string,
  activityCode: string,
  stepLabels: string[],
  examples: ExampleObservation[],
): Observation[] {
  return examples.map(({ conditions, steps, note, ...example }, index) => ({
    ...example,
    ...conditions,
    id: `review-example-${goalId.slice('goal-'.length)}-${index + 1}`,
    childId: DEMO_CHILD.id,
    goalId,
    planId: DEMO_PLAN_V1.planId,
    planVersion: DEMO_PLAN_V1.version,
    activityCode,
    sessionId: null,
    observer: '模拟观察 · 家长',
    burdenNote: '',
    note: '模拟观察。' + note,
    steps: steps.map((step, stepIndex) => ({
      opportunity: 'happened',
      outcome: 'completed',
      ...step,
      stepIndex,
      stepLabel: stepLabels[stepIndex],
    })),
    conditionsKey: conditionsKeyOf({ ...conditions, stepsVersion: stepLabels.join('>') }),
    savedAt: example.observedAt + 'T19:00:00+08:00',
  }));
}

const turnConditions: ExampleConditions = {
  scene: '晚饭后，家里客厅的游戏垫上',
  materials: '同一面小铃鼓和软垫，轻拍的音量',
  visualSupport: '「你来」「我来」「停」三张图卡放在垫子边',
  adultResponse: '家长轻拍一次后等孩子回应，需要时指图卡或示范',
  rushed: false,
};

const turnObservations = exampleObservations(
  'goal-g02',
  'C03-A02',
  ['选择玩法', '本轮谁先来', '接上回合', '结束与体验'],
  [
    {
      observedAt: '2026-11-14',
      conditions: turnConditions,
      childExperience: 'mixed',
      experienceSource: 'child',
      childExpression: '孩子指着软垫说「换这个」。',
      familyBurden: 'light',
      note: '试了轻拍铃鼓。家长示范后，孩子接了一回合，随后想换成拍软垫。',
      steps: [
        { support: 'none', supportNote: '孩子选了放在软垫上的铃鼓。' },
        { support: 'gesture', supportNote: '家长指向「你来」卡，孩子把手放到鼓面上。' },
        { support: 'model', supportNote: '家长先示范轻拍，孩子随后拍了一下。' },
        { support: 'none', supportNote: '孩子自己指向软垫并提出换玩法。' },
      ],
    },
    {
      observedAt: '2026-11-17',
      conditions: turnConditions,
      childExperience: 'no-answer',
      experienceSource: 'child',
      childExpression: '家长问起体验时，孩子摇头并把图卡推回去。记录到此结束。',
      familyBurden: 'none',
      note: '家长指一下「你来」卡，孩子接上一回合。下一回合前，孩子举起「停」卡，两人就停下。',
      steps: [
        { support: 'none', supportNote: '孩子先拿起了铃鼓。' },
        { support: 'gesture', supportNote: '家长指向「你来」卡确定顺序。' },
        { support: 'gesture', supportNote: '家长指一下「你来」卡，看到孩子轻拍回应。' },
        { outcome: 'paused', support: 'none', supportNote: '孩子主动举起「停」卡结束轮流游戏。' },
      ],
    },
    {
      observedAt: '2026-11-21',
      conditions: turnConditions,
      childExperience: 'liked',
      experienceSource: 'child',
      childExpression: '两回合结束后，孩子说「再来一下」。',
      familyBurden: 'none',
      note: '开始时仍用手势确认谁先来。家长轻拍后停下来等，孩子自己接了两回合。',
      steps: [
        { support: 'none', supportNote: '孩子自己选了铃鼓。' },
        { support: 'gesture', supportNote: '家长指向「你来」卡，帮孩子确认先后。' },
        { support: 'none', supportNote: '家长停下来等，孩子自己轻拍回应，接了两回合。' },
        { support: 'none', supportNote: '孩子主动提出再来一回合。' },
      ],
    },
  ],
);

const pauseHomeConditions: ExampleConditions = {
  scene: '在家整理小汽车，客厅里有轻声说话',
  materials: '小汽车、收纳盒和「停一下」图卡',
  visualSupport: '「停一下」图卡放在桌边，伸手可拿',
  adultResponse: '看到孩子示意后让活动停下来，等孩子选择接着做什么',
  rushed: false,
};

const pauseLibraryConditions: ExampleConditions = {
  scene: '社区图书室拼图，旁边临时有椅子挪动声',
  materials: '拼图和随身卡套',
  visualSupport: '「停一下」图卡在卡套里，由家长拿着',
  adultResponse: '先陪孩子走到安静处，把卡递到孩子手边，再等孩子选择',
  rushed: false,
};

const pauseObservations = exampleObservations(
  'goal-g03',
  'C04-A01',
  ['准备与环境', '孩子实际参与', '成人回应', '结束与体验'],
  [
    {
      observedAt: '2026-11-15',
      conditions: pauseHomeConditions,
      childExperience: 'unknown',
      experienceSource: 'observation',
      childExpression: '孩子把小汽车放下，接着递出「停一下」卡。',
      familyBurden: 'light',
      note: '整理小汽车时，家长指向桌边的卡，孩子把卡递过来。家长停下整理，留出休息时间。',
      steps: [
        { support: null, supportNote: '家长把图卡放到孩子伸手能拿到的地方。' },
        { support: 'gesture', supportNote: '家长指向「停一下」图卡，孩子将卡递给家长。' },
        { support: null, supportNote: '家长接到图卡后停下整理。' },
        { outcome: 'paused', support: null, supportNote: '孩子休息了一会儿。' },
      ],
    },
    {
      observedAt: '2026-11-18',
      conditions: pauseLibraryConditions,
      childExperience: 'mixed',
      experienceSource: 'child',
      childExpression: '到安静的桌边后，孩子指着图书说「看这个」。',
      familyBurden: 'light',
      note: '挪椅子响时，孩子捂耳朵放下拼图。家长先带孩子到安静处，再把卡递过去。孩子选择改看书。',
      steps: [
        { support: null, supportNote: '拼图放在公共桌面，图卡随家长携带。' },
        { outcome: 'paused', support: 'joint', supportNote: '家长和孩子一起把拼图留在桌上，走到安静处。' },
        { support: null, supportNote: '家长降低了当时的声音负担，再将图卡递到孩子手边。' },
        { support: 'none', supportNote: '孩子自己选择看书。' },
      ],
    },
    {
      observedAt: '2026-11-20',
      conditions: pauseHomeConditions,
      childExperience: 'liked',
      experienceSource: 'child',
      childExpression: '休息后指了「喜欢」，又说「今天够了」。',
      familyBurden: 'none',
      note: '收汽车到一半，孩子自己拿起「停一下」卡放在家长手里。休息后决定今天先到这里。',
      steps: [
        { support: null, supportNote: '桌边留有「停一下」卡。' },
        { support: 'none', supportNote: '孩子主动拿卡并递给家长。' },
        { support: null, supportNote: '家长收到卡后停止整理，等待孩子选择。' },
        { support: 'none', supportNote: '孩子用短句选择结束活动。' },
      ],
    },
  ],
);

// Used only for the report's simulated preview.
export const REVIEW_EXAMPLE_OBSERVATIONS = [
  ...packingObservations,
  ...turnObservations,
  ...pauseObservations,
];
export const REVIEW_EXAMPLE_CUTOFF = REVIEW_EXAMPLE_OBSERVATIONS.reduce(
  (latest, { observedAt }) => (observedAt > latest ? observedAt : latest),
  '',
);
