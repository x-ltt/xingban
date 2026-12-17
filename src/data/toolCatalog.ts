/**
 * 评估工具库的家长可读组织（第二批四）。
 *
 * 原则：
 * - 标准工具的分类与文案基于 data/tools.ts 的登记；
 * - 不杜撰填写时长、条目数、评分阈值或文献；这些字段一律来自登记或标为"了解与整理"；
 * - 分类按"你关心的方面"组织，不是按工具编号；
 * - "加入我的选择"只表示想了解/想用，不等于已测评。
 */
import { KINDL_TOOL_ID, TOOLS, type ToolEntry } from './tools';

export type PurposeKey = 'development' | 'communication' | 'emotion' | 'goal';

export interface PurposeGroup {
  key: PurposeKey;
  title: string;
  /** 一句话说明这一类在解决什么 */
  lead: string;
  /** 分类色的 CSS 变量名 */
  tone: string;
  tools: string[];
}

export const PURPOSES: PurposeGroup[] = [
  {
    key: 'development',
    title: '了解发展特点',
    lead: '想先了解孩子在哪些方面需要更多支持。',
    tone: 'dev',
    tools: ['T01', 'T02'],
  },
  {
    key: 'communication',
    title: '沟通与日常生活',
    lead: '想知道孩子怎么表达、怎样参与家里和外面的活动。',
    tone: 'comm',
    tools: ['T03', 'T04', 'T05'],
  },
  {
    key: 'emotion',
    title: '情绪与家庭感受',
    lead: '关注情绪、注意力，或照护者自己的负担。',
    tone: 'emo',
    tools: [KINDL_TOOL_ID, 'T06', 'T07', 'T08'],
  },
  {
    key: 'goal',
    title: '目标与回顾',
    lead: '把想改变的事变成可以观察的目标，过一段时间一起看。',
    tone: 'goal',
    tools: ['T09', 'X01'],
  },
];

/** 工具在卡片上的一句话：帮助了解什么 */
const CARD_SUMMARY: Record<string, string> = {
  T01: '了解孩子的社交沟通特点，用于判断要不要进一步了解。',
  T02: '了解自理、沟通等日常适应能力，看看孩子通常需要多少帮助。',
  T03: '了解孩子现在用什么方式表达需要，适合早期沟通阶段。',
  T04: '了解孩子在家庭、学校、社区里的参与情况和环境支持。',
  T05: '了解孩子自己重视哪些活动，以及参与时的感受。',
  T06: '了解情绪、注意力、行为和同伴相处的大致情况。',
  T07: '了解孩子在身体、情绪、社交和学校方面的生活体验。',
  T08: '了解照护对生活与心理感受的影响，由照护者填写。',
  T09: '把目标写成可以观察的几级表现，方便之后一起回顾。',
  X01: '把日常发生的具体事情记下来，看看哪些支持帮得上忙。',
};

/** 适合谁：一句话 */
const WHO_FOR: Record<string, string> = {
  T01: '未确诊、但家长有发展方面担忧的孩子',
  T02: '想了解日常适应能力的家庭，家长或老师填写',
  T03: '仍处在早期沟通阶段的孩子',
  T04: '想按家庭、学校、社区分别看参与情况的家庭',
  T05: '能理解图片等级并愿意回答的孩子',
  T06: '关注情绪、注意力或行为表现的家庭',
  T07: '想了解孩子生活质量的 6—9 岁儿童家庭',
  T08: '主要照护者自己填写',
  T09: '已经有想推进的具体目标的家庭',
  X01: '想记录孩子真实生活情况的家长',
};

// 列表直接显示家长做选择时需要的条件和填写角色。
const CARD_FACTS: Record<string, { title?: string; fit: string; by: string }> = {
  T01: {
    title: '儿童孤独症谱系筛查',
    fit: '4—11 岁，家长对孩子的发展有担忧、想进一步了解时。星伴关注其中 6—9 岁尚未确诊的孩子。',
    by: '家长',
  },
  T02: {
    title: '适应性行为评定量表',
    fit: '6—18 岁，想了解孩子的日常适应能力。',
    by: '熟悉孩子日常表现的家长、老师分别填写',
  },
  T03: {
    fit: '处于早期沟通阶段的孩子，按孩子目前的表达方式选择。',
    by: '家长或老师提供生活中的例子，也可和评估人员一起梳理',
  },
  T04: {
    title: '日常参与与环境问卷',
    fit: '原版 5—17 岁。中文版研究覆盖香港 5—12 岁孩子。',
    by: '家长根据日常了解的情况填写',
  },
  T05: {
    title: '图片参与访谈',
    fit: '中文版研究覆盖 5—9 岁，适合能理解图片选项并回答的孩子。',
    by: '由受过训练的访谈者引导，孩子本人回答',
  },
  T06: {
    title: '长处与困难问卷',
    fit: '4—17 岁，关注孩子的情绪、注意力、行为或同伴相处。',
    by: '家长版、老师版各自填写',
  },
  T07: {
    title: '儿童生活质量量表',
    fit: '6—7 岁用 5—7 岁表，8—9 岁用 8—12 岁表。',
    by: '儿童自述与家长代报分别填写',
  },
  T08: {
    title: '照护者负担问卷',
    fit: '希望了解自身照护压力的家庭。中文版研究覆盖 1—14 岁孩子的照护者。',
    by: '主要照护者本人填写',
  },
  T09: {
    title: '目标达成评定法',
    fit: '家里已经有一个具体想推进的目标，想看一段时间后有怎样的变化。',
    by: '家庭和共同支持孩子的人一起约定，并根据实际记录回顾',
  },
  [KINDL_TOOL_ID]: {
    fit: '6—9 岁，想从家长视角了解孩子近一周的生活体验。',
    by: '熟悉孩子近一周情况的家长或主要照护者',
  },
  X01: {
    title: '基础访谈与情境观察',
    fit: '6—9 岁，适合想记下孩子平时的表现和支持需要的家庭。',
    by: '家长记录日常情况，也可以写下孩子自己的表达',
  },
};

export interface ToolCard {
  tool: ToolEntry;
  title: string;
  summary: string;
  whoFor: string;
  fit: string;
  filledBy: string;
  purposes: PurposeKey[];
  canAnswerInline: boolean;
  /** 是否有"整理已有结果"的入口 */
  canImportResult: boolean;
  availabilityLabel: string;
}

export const PARENT_TOOL_LINKS: Partial<Record<string, { href: string; label: string }>> = {
  T01: {
    href: 'https://www.autismresearchcentre.com/tests/childhood-autism-spectrum-test-cast/',
    label: '看剑桥官方题本',
  },
  T03: {
    href: 'https://communicationmatrix.org/TryTheMatrix/',
    label: '去官网试填',
  },
  T06: {
    href: 'https://sdqinfo.org/py/sdqinfo/b3.py?language=Chineseqz%28Simplified%29',
    label: '看简体中文题本',
  },
};

function purposesOf(toolId: string): PurposeKey[] {
  return PURPOSES.filter((p) => p.tools.includes(toolId)).map((p) => p.key);
}

function availabilityLabelOf(status: ToolEntry['status']): string {
  if (status === 'online') return '星伴内填写';
  if (status === 'result-import') return '评估参考';
  if (status === 'intro-only') return '筛查参考';
  return '日常记录';
}

export const TOOL_CARDS: ToolCard[] = TOOLS.map((t) => ({
  tool: t,
  title: CARD_FACTS[t.id]?.title || t.name,
  summary: CARD_SUMMARY[t.id] || t.yields,
  whoFor: WHO_FOR[t.id] || t.ageFit,
  fit: CARD_FACTS[t.id]?.fit || t.ageFit,
  filledBy: CARD_FACTS[t.id]?.by || t.informant,
  purposes: purposesOf(t.id),
  canAnswerInline: t.status === 'online',
  canImportResult: t.status === 'result-import',
  availabilityLabel: t.id === 'T09' ? '目标回顾方法' : availabilityLabelOf(t.status),
}));

export function cardOf(toolId: string): ToolCard | undefined {
  return TOOL_CARDS.find((c) => c.tool.id === toolId);
}

export function purposeOf(key: PurposeKey): PurposeGroup | undefined {
  return PURPOSES.find((p) => p.key === key);
}

/** 搜索：按名称、摘要、适合谁、能了解到什么 */
export function searchTools(query: string): ToolCard[] {
  const q = query.trim().toLowerCase();
  if (!q) return TOOL_CARDS;
  return TOOL_CARDS.filter((c) =>
    [
      c.tool.code,
      c.tool.name,
      c.tool.fullName,
      c.title,
      c.summary,
      c.fit,
      c.filledBy,
      c.whoFor,
      c.tool.yields,
      c.tool.reportDomains.join(' '),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q),
  );
}

/** 详情里"能了解到什么"的可读条目：来自登记字段，不编造 */
export function whatYouLearn(card: ToolCard): string[] {
  const t = card.tool;
  return [
    t.yields,
    `适用条件：${t.ageFit}`,
    `谁提供信息：${t.informant}`,
    `对应报告领域：${t.reportDomains.join('、')}`,
  ];
}
