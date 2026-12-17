/**
 * 演示数据与状态模型。
 *
 * 核心约束（来自任务书与第4阶段 reviewer-fixes）：
 * 1. 演示数据使用独立命名空间，不读取、不覆盖现用平台数据。
 * 2. 严格区分 childId / assessmentId / planId+planVersion / goalId / activityId /
 *    sessionId / observationId / reportId+reportVersion。
 * 3. 报告引用保存快照，修改当前表单不会悄悄改写历史。
 * 4. 状态三态不可混：未观察(unknown) / 没发生(no-opportunity) / 暂停或未完成(paused)
 *    都不等于 0 分，也不等于失败。
 * 5. 屏幕过程与实际生活表现分开；屏幕完成不自动填写现实观察。
 */

export type Id = string;

/** 观察中"这一项到底发生了什么"，五态互斥。 */
export type OpportunityState =
  | 'unknown' // 未观察 / 没记录
  | 'no-opportunity' // 这次没出现机会
  | 'happened'; // 机会出现了（再看支持等级）

/** 实际支持等级。只有 happened 时才可填。 */
export type SupportLevel =
  | 'none' // 无额外成人提示
  | 'gesture' // 手势提示
  | 'verbal' // 口头提示
  | 'model' // 示范
  | 'joint' // 共同完成
  | 'mixed'; // 多种支持（必须补充具体方式）

export const SUPPORT_LABEL: Record<SupportLevel, string> = {
  none: '无额外成人提示',
  gesture: '手势提示',
  verbal: '口头提示',
  model: '示范',
  joint: '共同完成',
  mixed: '多种支持（需补充具体方式）',
};

/**
 * 这一步的结果（R04：必须与"机会是否发生"和"帮助方式"分开）。
 *
 * 关键语义：
 * - 帮助方式不能代替完成结果。用了多种支持也可能最终没做完。
 * - 无成人提示但未完成，不算成功。
 * - 暂停与未完成不同；两者都不等于 0 分，也不等于失败。
 */
export type StepOutcome = 'unknown' | 'completed' | 'not-completed' | 'paused';

export const OUTCOME_LABEL: Record<StepOutcome, string> = {
  unknown: '未记录结果',
  completed: '完成了',
  'not-completed': '没做完',
  paused: '中途暂停',
};

/** 只有明确记录"完成了"的行才算完成；帮助方式不参与这个判断。 */
export function isCompleted(s: { opportunity: OpportunityState; outcome: StepOutcome }): boolean {
  return s.opportunity === 'happened' && s.outcome === 'completed';
}

/** 无额外成人提示完成：既明确完成，又确实没有额外帮助。 */
export function isIndependentComplete(s: {
  opportunity: OpportunityState;
  outcome: StepOutcome;
  support: SupportLevel | null;
}): boolean {
  return isCompleted(s) && s.support === 'none';
}

/** 儿童体验，含"不想回答"，不把沉默记为满意。 */
export type ChildExperience = 'liked' | 'mixed' | 'disliked' | 'no-answer' | 'unknown';

export const EXPERIENCE_LABEL: Record<ChildExperience, string> = {
  liked: '喜欢',
  mixed: '有点想换',
  disliked: '不喜欢',
  'no-answer': '不想回答',
  unknown: '未观察',
};

/** 体验来源：孩子自己说的 / 成人转述 / 观察推测，必须分开。 */
export type ExperienceSource = 'child' | 'adult' | 'observation';

export interface Child {
  id: Id;
  code: string;
  nickname: string;
  age: number;
  ageBand: string;
  /** 已确诊 / 发展关注未确诊 */
  status: 'diagnosed' | 'concern';
  strengths: string[];
  interests: string[];
  communication: string;
  sensory: string;
  background: string;
  familyConcern: string;
}

export interface AssessmentFinding {
  id: Id;
  domain: string;
  statement: string;
  sources: string[];
  status: 'known' | 'gap' | 'partial';
}

export interface Assessment {
  id: Id;
  childId: Id;
  version: number;
  dataCutoff: string;
  formedAt: string;
  preparedBy: string;
  findings: AssessmentFinding[];
  /** 工具结果（导入型，带完整元数据） */
  toolResults: ToolResult[];
  /** 本轮只做介绍的工具 */
  introOnlyTools: string[];
  gaps: string[];
}

export interface ToolResult {
  id: Id;
  toolId: string;
  origin?: 'entered';
  version: string;
  language: string;
  ageForm: string;
  informantType: string;
  informantRole: string;
  filledAt: string;
  recallWindow: string;
  scene: string;
  assistance: string;
  sourceFile: string;
  rawUnit: string;
  scoringBasis: string;
  /** 结果状态 */
  status: 'valid' | 'partial' | 'not-administered' | 'not-applicable';
  /** 结果值：仅 valid 时显示；字符串保留原单位，不换算 */
  values: { label: string; value: string; unit: string }[];
  note: string;
}

export interface Goal {
  id: Id;
  code: string;
  title: string;
  /** 关联的评估发现 */
  findingIds: Id[];
  /** 孩子与家庭希望什么 */
  wish: string;
  /** 真实起点 */
  baseline: string;
  /** 支持条件 */
  supports: string;
  /** 可观察行动 */
  observable: string;
  /** 关联活动 */
  activityCodes: string[];
  /** 成人回应 */
  adultResponse: string;
  /** 观察方式 */
  observeHow: string;
  /** 回顾安排 */
  reviewPlan: string;
  /** GAS 五级定义；未定义则 null，不得自动补 0 或 -2 */
  gas: { level: number; text: string }[] | null;
  /** 状态 */
  state: 'active' | 'paused' | 'ended';
}

export interface PlanVersion {
  id: Id;
  planId: Id;
  version: number;
  formedAt: string;
  assessmentId: Id;
  assessmentVersion: number;
  /** 计划制定时实际引用的观察，供后续版本与报告回看。 */
  assessmentBasis?: { dataCutoff: string; findings: AssessmentFinding[] };
  /** 为什么形成这一版 */
  reason: string;
  /** 引用的回顾报告 */
  fromReportId: Id | null;
  fromObservationId?: Id;
  goals: Goal[];
  /** 步骤拆分方式：V2 会把放物拆小 */
  packingSteps: string[];
  note: string;
}

export interface ActivitySession {
  id: Id;
  activityCode: string;
  childId: Id;
  goalId: Id | null;
  planId: Id | null;
  planVersion: number | null;
  startedAt: string;
  /** 屏幕进度，与现实无关 */
  screenStep: number;
  screenDone: boolean;
  /** 声音是否开启 */
  soundOn: boolean;
  /** 中途暂停 / 求助 / 结束的痕迹 */
  events: { at: string; kind: 'pause' | 'help' | 'end' | 'resume'; step: number }[];
}

export interface ObservationStepRecord {
  stepIndex: number;
  stepLabel: string;
  /** 这次机会是否发生（与结果、帮助方式各自独立） */
  opportunity: OpportunityState;
  /** 结果：完成 / 没做完 / 暂停 / 未记录（R04） */
  outcome: StepOutcome;
  /** 实际帮助方式；不能代替 outcome */
  support: SupportLevel | null;
  supportNote: string;
}

export interface Observation {
  id: Id;
  childId: Id;
  goalId: Id;
  planId: Id;
  planVersion: number;
  activityCode: string;
  sessionId: Id | null;
  observedAt: string;
  observer: string;
  scene: string;
  materials: string;
  visualSupport: string;
  adultResponse: string;
  steps: ObservationStepRecord[];
  childExperience: ChildExperience;
  experienceSource: ExperienceSource;
  /** 儿童表达：原话或方式 */
  childExpression: string;
  /** 家庭负担 */
  familyBurden: 'none' | 'light' | 'heavy' | 'unknown';
  burdenNote: string;
  note: string;
  /** 成人是否赶时间：影响可比性 */
  rushed: boolean | null;
  /** 本记录的条件指纹，用于判断可比性 */
  conditionsKey: string;
  savedAt: string;
}

export interface ReportSnapshot {
  id: Id;
  kind: 'R1' | 'R2' | 'R3';
  version: number;
  childId: Id;
  formedAt: string;
  dataCutoff: string;
  preparedBy: string;
  status: 'draft' | 'formed' | 'superseded';
  /** 引用的来源 */
  refs: { kind: string; id: Id; version?: number }[];
  /** 快照内容：一旦形成，后续表单变化不改这里 */
  payload: Record<string, unknown>;
}

/**
 * 调整项的结构化动作类型。
 * R03：变更必须由这个字段决定，不能用文案里是否出现"拆"之类的字符串匹配。
 */
export type AdjustmentAction =
  | 'split-packing-step' // 把放物步骤拆小（唯一会改 packingSteps 的动作）
  | 'add-card' // 在清单/支持条件里增加一张卡
  | 'reduce-frequency' // 降低活动频次
  | 'none'; // 仅记录，不改结构

export interface AdjustmentChange {
  action: AdjustmentAction;
  what: string;
  detail: string;
  evidence: string;
  /** add-card 动作使用：要增加的那张卡的名字 */
  cardLabel?: string;
}

export interface PlanAdjustment {
  id: Id;
  fromPlanVersion: number;
  toPlanVersion: number;
  rationale: string;
  changes: AdjustmentChange[];
  /** 引用的回顾报告（有 R3 时） */
  basedOnReportId: Id | '';
  /** 引用的具体观察（没有 R3 时）；与 reportId 二选一，分别校验 */
  basedOnObservationId?: Id | '';
  appliedAt: string;
  applied: boolean;
}

/** 协作示例（合成，不填真实机构） */
export interface CollabMember {
  id: Id;
  role: string;
  scene: string;
  fakeLabel: string;
  focus: string;
  note: string;
}

export interface CollabFeedback {
  id: Id;
  memberId: Id;
  goalId: Id;
  scene: string;
  opportunity: OpportunityState;
  support: SupportLevel | null;
  experience: ChildExperience;
  note: string;
  at: string;
}

// ---------------------------------------------------------------------------
// 演示数据
// ---------------------------------------------------------------------------

export const DEMO_NOTICE =
  '演示资料：以下儿童、观察与报告均为合成示例，不是真实儿童记录，也不代表平台已产生帮助效果。';

export const DEMO_CHILD: Child = {
  id: 'child-demo-01',
  code: 'C-DEMO-01',
  nickname: '小禾',
  age: 8,
  ageBand: '8—9 岁（PedsQL 用 8—12 岁表）',
  status: 'diagnosed',
  strengths: ['喜欢按顺序把东西排好', '对熟悉的声音和节奏反应积极', '能自己穿鞋、拉拉链'],
  interests: ['小汽车', '轻拍铃鼓', '把东西装进包再拿出来'],
  communication: '主要用指物、递物和两张图卡（"帮我" "停一下"）表达；口语短句 2—3 字，需要时用成人确认。',
  sensory: '对突然的高音和嘈杂环境敏感；喜欢轻拍、低音量；不喜欢被突然触碰。',
  background:
    '已有三甲医院发育行为科诊断（2024 年），诊断资料在家长处保存；无听力、视力问题；睡眠偶有入睡困难。',
  familyConcern: '出门前准备经常需要连续催促，家长希望减少重复提醒；同时希望孩子能主动说出"帮我"。',
};

export const DEMO_ASSESSMENT: Assessment = {
  id: 'assess-demo-01',
  childId: DEMO_CHILD.id,
  version: 1,
  dataCutoff: '2026-11-10',
  formedAt: '2026-11-11',
  preparedBy: '家长（主要照护者）整理，未经过专业复核',
  findings: [
    {
      id: 'F01',
      domain: '沟通与社会互动',
      statement:
        '在需要帮助时，孩子会递出「帮我」图卡或把物品推给成人；成人多数能及时回应。已观察到 3 次自然机会，其中 2 次为主动递卡，1 次需成人先问「要不要帮忙」。',
      sources: ['X01 情境观察（星伴自编，非标准化量表）'],
      status: 'known',
    },
    {
      id: 'F02',
      domain: '生活适应与自主',
      statement:
        '出门准备时，孩子可以自己选物品。放进包时，口头提醒能帮孩子接着做。一起检查时，可以由成人带着看。',
      sources: ['X01 情境观察（星伴自编，非标准化量表）'],
      status: 'known',
    },
    {
      id: 'F03',
      domain: '照护者与家庭支持',
      statement:
        '主要照护者说，工作日早晨时间紧张，准备和提醒孩子占去大部分精力，平时大多由自己负责。到了周末，祖辈可以帮一小会儿。',
      sources: ['X01 家长访谈（星伴自编）'],
      status: 'known',
    },
    {
      id: 'F04',
      domain: '感官与健康背景',
      statement: '在家长描述和两次现场观察中，孩子对突然的高音比较敏感，在嘈杂场所会捂耳朵。',
      sources: ['X01 家长访谈'],
      status: 'partial',
    },
    {
      id: 'F05',
      domain: '学习、认知与运动',
      statement: '如果家里想进一步了解学习、认知或运动，可以先从孩子平时的活动看起。',
      sources: [],
      status: 'gap',
    },
    {
      id: 'F06',
      domain: '情绪、注意与行为',
      statement: '家长提到，孩子在切换活动时会明显抗拒。回顾时可以留意容易发生在什么场景。',
      sources: [],
      status: 'gap',
    },
    {
      id: 'F07',
      domain: '生活质量与体验',
      statement: '想了解孩子的体验时，可以先听孩子用自己熟悉的方式表达。',
      sources: [],
      status: 'gap',
    },
    {
      id: 'F08',
      domain: '优势兴趣与偏好',
      statement: '孩子喜欢轻拍的声音，也喜欢按顺序排列物品。在熟悉的环境里，孩子愿意重复自己喜欢的玩法。',
      sources: ['X01 家长访谈', '星伴自编辅助选择（非 PMP-C 结果）'],
      status: 'known',
    },
    {
      id: 'F09',
      domain: '生活参与与环境',
      statement: '目前主要了解的是孩子在家里的情况。需要了解学校或社区时，可以和熟悉这些场景的人聊聊。',
      sources: ['X01 家长访谈'],
      status: 'partial',
    },
  ],
  // 正式量表结果：本轮一律为"未提供 / 待录入"。
  // 按任务书第六节"没有实际结果就不画出标准分"，这里不填任何分数、常模或施测机构。
  // 字段结构保留，用于说明真实使用时应当记录哪些元数据。
  toolResults: [
    {
      id: 'TR-01',
      toolId: 'T02',
      version: 'ABAS-II 中文版（儿童用，6—18 岁）',
      language: '简体中文',
      ageForm: '6—18 岁',
      informantType: '家长',
      informantRole: '待填写',
      filledAt: '',
      recallWindow: '按手册',
      scene: '',
      assistance: '',
      sourceFile: '',
      rawUnit: '标准分（均值 100，标准差 15）',
      scoringBasis: '按中文版手册计分（须由正式施测方出具）',
      status: 'not-administered',
      values: [],
      note: '可参考正式施测报告中的原单位数值、报告者与日期。',
    },
    {
      id: 'TR-02',
      toolId: 'T03',
      version: 'Communication Matrix 简体中文专业版',
      language: '简体中文',
      ageForm: '按沟通水平（非年龄）',
      informantType: '评估人员',
      informantRole: '待填写',
      filledAt: '',
      recallWindow: '当前沟通水平',
      scene: '',
      assistance: '',
      sourceFile: '',
      rawUnit: '等级状态（初现 / 掌握 / 未使用 / 已超越）',
      scoringBasis: '按官方流程整理（须由受训评估人员完成）',
      status: 'not-administered',
      values: [],
      note: '报告中的表达方式描述来自星伴情境观察。',
    },
    {
      id: 'TR-03',
      toolId: 'T08',
      version: 'CGSQ 中文版（21 题，1—5 级）',
      language: '简体中文',
      ageForm: '照护者',
      informantType: '家长',
      informantRole: '待填写',
      filledAt: '',
      recallWindow: '近 6 个月',
      scene: '',
      assistance: '',
      sourceFile: '',
      rawUnit: '总分 21—105（越高负担越大）',
      scoringBasis: '按研究用计分方式',
      status: 'not-administered',
      values: [],
      note: '报告中的照护体验来自家长访谈。',
    },
  ],
  introOnlyTools: ['T01', 'T04', 'T05', 'T06', 'T07'],
  gaps: [
    '关于生活适应、沟通和照护体验的初步了解来自家庭访谈和日常观察。',
    '学校与社区的情况可以在家庭有需要时进一步了解。',
  ],
};

export const DEMO_PLAN_ID = 'plan-demo-01';

export const DEMO_GOALS_V1: Goal[] = [
  {
    id: 'goal-g01',
    code: 'G01',
    title: '出门准备：把选好的东西放进包',
    findingIds: ['F02', 'F01'],
    wish: '家长希望早晨少一些重复催促；孩子希望自己"像大人一样"把东西装好。',
    baseline:
      '3 次观察中，第 1 步可独立完成 3/3；第 2 步无额外提示完成 0/3，多数需要口头提示，1 次需要共同完成。',
    supports: '固定视觉清单（三张实物照片）、材料放在桌面固定位置、成人一次只给一条指令。',
    observable: '在第 2 步（放进包）中，孩子无需额外成人提示把选定物品放入包内。',
    activityCodes: ['C02-A01'],
    adultResponse: '成人等待 5—10 秒；若孩子停住，先指一下照片，再给一条短句。',
    observeHow: '每次出门准备后记录三步各自的实际支持，标清单版本。',
    reviewPlan: '按 3 次自然机会回顾；条件变化（换材料、赶时间）单独标注。',
    gas: [
      { level: -2, text: '第 2 步全程需要共同完成，物品由成人放入。' },
      { level: -1, text: '第 2 步需要口头提示 2 次以上才能放入。' },
      { level: 0, text: '第 2 步需要 1 次口头或手势提示后放入。' },
      { level: 1, text: '第 2 步无需提示，自己放入选定物品。' },
      { level: 2, text: '第 2 步无需提示，并主动检查是否漏放。' },
    ],
    state: 'active',
  },
  {
    id: 'goal-g02',
    code: 'G02',
    title: '共同活动中的轮流',
    findingIds: ['F08', 'F01'],
    wish: '孩子喜欢轻拍声音；家长希望有来有回的短互动，而不只是各自玩。',
    baseline: '2 次观察中，孩子愿意参与声音活动 2/2；出现可辨认的回应回合 0—1 次，需要成人先示范。',
    supports: '"你来 / 我来 / 一起 / 停"图卡、低音量铃鼓、安静角落、随时可停止。',
    observable: '在一次声音活动中，出现至少 2 个"一方动作—另一方回应"的完整回合。',
    activityCodes: ['C03-A02', 'C01-A01'],
    adultResponse: '成人先跟随孩子节奏一次，再尝试回应一次；不追求固定拍数。',
    observeHow: '记录实际机会数、发生回合数、所需提示；平行参与另记。',
    reviewPlan: '按 3 次活动机会回顾；音量或材料变化单独标注。',
    gas: [
      { level: -2, text: '孩子不参与或离开；回合数 0。' },
      { level: -1, text: '孩子参与，但只有成人单方面动作，无可辨认回应。' },
      { level: 0, text: '出现 1 个完整回合，需要成人示范。' },
      { level: 1, text: '出现 2 个完整回合，其中至少 1 次无需示范。' },
      { level: 2, text: '出现 3 个以上完整回合，孩子主动发起其中 1 次。' },
    ],
    state: 'active',
  },
  {
    id: 'goal-g03',
    code: 'G03',
    title: '表达求助或暂停',
    findingIds: ['F01', 'F04'],
    wish: '孩子已经会递"帮我"卡；家长希望"停一下"也能被用起来，并在嘈杂场合先说出来而不是直接捂耳朵。',
    baseline: '"帮我"卡：3 次机会中主动使用 2 次；"停一下"卡：3 次机会中主动使用 0 次，均为成人先发现不适。',
    supports: '两张图卡固定在桌面可见位置；成人收到卡后立即停止当前要求并调整环境。',
    observable: '在出现不适或需要帮助时，孩子主动递出对应图卡（不需要成人先问）。',
    activityCodes: ['C04-A01', 'C02-A01'],
    adultResponse: '收到卡后 5 秒内停止要求，说一句确认（"你要停，我们停"），并调整声音或位置。',
    observeHow: '分别记录"孩子表达可及性"与"成人回应落实"；不合并成一个分数。',
    reviewPlan: '按 3 次机会回顾；成人未及时回应也算证据，不归责孩子。',
    gas: [
      { level: -2, text: '孩子未表达，成人也未察觉不适。' },
      { level: -1, text: '孩子未表达，成人先行发现并调整。' },
      { level: 0, text: '孩子在被问一次后递卡。' },
      { level: 1, text: '孩子主动递卡，成人及时回应。' },
      { level: 2, text: '孩子主动递卡或说出短句，并在之后的情境中再次使用。' },
    ],
    state: 'active',
  },
];

export const PACKING_STEPS_V1 = ['选好要带的物品', '把物品放进包', '一起检查是否都在'];
export const PACKING_STEPS_V2 = ['先扶稳包口', '放进一件物品', '再放下一件', '一起检查是否都在'];

export const DEMO_PLAN_V1: PlanVersion = {
  id: 'planver-demo-01',
  planId: DEMO_PLAN_ID,
  version: 1,
  formedAt: '2026-11-11',
  assessmentId: DEMO_ASSESSMENT.id,
  assessmentVersion: 1,
  reason: '首次形成支持计划：把评估中的生活适应与沟通发现转成三个可观察目标。',
  fromReportId: null,
  goals: DEMO_GOALS_V1,
  packingSteps: PACKING_STEPS_V1,
  note: '本版为演示数据。三个目标各自独立记录，一次活动不会覆盖其他目标。',
};

export const DEMO_COLLAB_MEMBERS: CollabMember[] = [
  {
    id: 'cm-01',
    role: '家庭',
    scene: '家里 / 早晨出门',
    fakeLabel: '主要照护者（演示角色）',
    focus: '固定视觉清单与"帮我 / 停一下"图卡；记录每次实际支持。',
    note: '演示角色，不代表真实参与人。',
  },
  {
    id: 'cm-02',
    role: '学校',
    scene: '教室 / 收拾学习用品',
    fakeLabel: '班级教师（演示角色，未建立联系）',
    focus: '同一清单换到学校场景是否可用；目前无资料。',
    note: '本轮不实现邀请或真实共享；此条仅为信息结构示例。',
  },
  {
    id: 'cm-03',
    role: '社区',
    scene: '小区 / 出门路上',
    fakeLabel: '社区支持（演示角色，未建立联系）',
    focus: '在户外嘈杂环境使用"停一下"图卡。',
    note: '本轮不填真实机构名称，也不声称已建立合作。',
  },
];
