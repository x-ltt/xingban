/**
 * 工具登记（T01—T09 + X01）。
 *
 * 依据：第2阶段《星伴筛查与评估工具选型表》。
 * 严格约束：本轮不编造量表条目、常模、阈值、中文验证或授权状态。
 * 每个工具都带 status，页面上必须原样呈现，不能把"未接入"写成"已上线"。
 */

import type { ToolResult } from './demo';

export type ToolStatus = 'result-import' | 'intro-only' | 'self-designed' | 'online';

export const KINDL_TOOL_ID = 'T10';

export interface ToolEntry {
  id: string;
  code: string;
  name: string;
  fullName: string;
  /** 6—9 岁适用条件 */
  ageFit: string;
  /** 谁提供信息 */
  informant: string;
  /** 得到什么 */
  yields: string;
  /** 对应报告领域 */
  reportDomains: string[];
  /** 版本 / 来源 */
  version: string;
  source: string;
  sourceUrl: string;
  /** 本轮可用状态 */
  status: ToolStatus;
  statusNote: string;
  /** 用途分类 */
  role: 'screening' | 'assessment' | 'planning' | 'review' | 'base';
}

export const TOOLS: ToolEntry[] = [
  {
    id: 'T01',
    code: 'T01',
    name: 'CAST',
    fullName: '儿童孤独症谱系筛查（Childhood Autism Spectrum Test）',
    ageFit: '4—11 岁；本项目用于 6—9 岁未确诊且存在相关担忧的家庭',
    informant: '家长填写',
    yields: '需要进一步了解的谱系特征线索；不是确诊概率',
    reportDomains: ['沟通与社会互动', '情绪、注意与行为'],
    version: 'Sun 等大陆普通话版研究（37 题中 31 题计分，0—31，研究采用 ≥15 为筛查界点）',
    source: '选型表 T01 / [E02]',
    sourceUrl: '',
    status: 'intro-only',
    statusNote: '剑桥公开中文题本与大陆普通话研究采用的版本不同。查看既有结果时，请核对题本版本。',
    role: 'screening',
  },
  {
    id: 'T02',
    code: 'T02',
    name: 'ABAS-II',
    fullName: '适应性行为评定量表第二版（儿童用，中文版）',
    ageFit: '大陆中文版 6—18 岁',
    informant: '熟悉日常表现的家长、教师分别填写',
    yields: '一般适应、概念、社会、实用领域及具体技能；家长与教师结果分开',
    reportDomains: ['生活适应与自主', '沟通与社会互动', '学习、认知与运动'],
    version: '李毓秋、邱卓英（2016）大陆标准化研究；家长常模 1362、教师常模 1321',
    source: '选型表 T02 / [E04] / [M01]',
    sourceUrl: 'https://www.crrc.com.cn/Sites/Uploaded/File/2017/02/246362353422969335944440814.pdf',
    status: 'result-import',
    statusNote: '查看既有报告时，请按施测方注明的版本和常模解读。',
    role: 'assessment',
  },
  {
    id: 'T03',
    code: 'T03',
    name: '沟通矩阵',
    fullName: 'Communication Matrix',
    ageFit: '仍处于早期沟通阶段的孩子；适用性取决于沟通水平而非年龄',
    informant: '评估人员结合家长、教师提供的真实例子',
    yields:
      '拒绝、获得、社会交往、信息交流等目的与动作/图卡/声音/词语等方式；保留"初现、掌握、未使用、已超越"',
    reportDomains: ['沟通与社会互动'],
    version: '官方简体中文专业版入口；未建立大陆 6—9 岁孤独症常模',
    source: '选型表 T03 / [E05—E07] / [M02]',
    sourceUrl: 'https://www.communicationmatrix.org/Matrix/Pages/UsingTheMatrix',
    status: 'result-import',
    statusNote: '作为功能描述工具。资料未核实时标缺失，不自动写"未使用"。普通表达按钮不是正式矩阵评估。',
    role: 'assessment',
  },
  {
    id: 'T04',
    code: 'T04',
    name: 'PEM-CY',
    fullName: '儿童青少年参与和环境测量',
    ageFit: '原工具 5—17 岁；中文验证来自香港 5—12 岁样本',
    informant: '家长报告（学校部分仍是家长报告，不是教师现场观察）',
    yields: '家庭、学校、社区活动的参与频率、投入程度、希望改变之处与环境支持/阻碍',
    reportDomains: ['生活参与与环境', '生活适应与自主'],
    version: 'Chien 等（2020）中文版；回顾过去 4 个月',
    source: '选型表 T04 / [E08] / [M03]',
    sourceUrl: 'https://ira.lib.polyu.edu.hk/handle/10397/89342',
    status: 'result-import',
    statusNote:
      '4 个月时间窗决定它适合阶段性全景，不能改成每周重测的打卡表；香港样本不能给大陆孩子划"正常线"。',
    role: 'assessment',
  },
  {
    id: 'T05',
    code: 'T05',
    name: 'PMP-C',
    fullName: '图片参与访谈（简体中文版）',
    ageFit: '大陆 5—9 岁研究；孩子需理解图片等级并能回应',
    informant: '受过流程训练的访谈者；儿童本人回答',
    yields: '参与频率、投入程度、最重要的 3 项活动',
    reportDomains: ['优势兴趣与偏好', '生活参与与环境'],
    version: 'Li 等（2023）大陆内容效度研究；无全国常模',
    source: '选型表 T05 / [E09] / [M04]',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/37293965/',
    status: 'result-import',
    statusNote: '无法完成正式访谈时可用星伴自编的辅助选择记录偏好，但必须标明来源，不生成 PMP 标准结果。',
    role: 'assessment',
  },
  {
    id: 'T06',
    code: 'T06',
    name: 'SDQ',
    fullName: '长处与困难问卷（含影响补充）',
    ageFit: '官方简体中文 4—17 岁家长、教师版；不选 11—17 岁儿童自评版',
    informant: '家长、教师各自填写',
    yields: '情绪、品行、多动与注意、同伴、亲社会五领域；总困难分不含亲社会；影响分单列',
    reportDomains: ['情绪、注意与行为', '沟通与社会互动'],
    version: 'Du 等（2008）中国版；标准版回顾近 6 个月或本学年，随访版近 1 个月',
    source: '选型表 T06 / [E10—E11] / [M05]',
    sourceUrl: 'https://www.sdqinfo.org/a0.html',
    status: 'result-import',
    statusNote: '家长版和教师版各自保留。解释分数时以施测所用版本和计分说明为准。',
    role: 'assessment',
  },
  {
    id: 'T07',
    code: 'T07',
    name: 'PedsQL 4.0',
    fullName: '儿童生活质量普适核心量表',
    ageFit: '6—7 岁用 5—7 岁表；8—9 岁用 8—12 岁表',
    informant: '儿童自述与家长代报分别保留',
    yields: '身体、情绪、社交、学校生活四方面；按手册转换 0—100',
    reportDomains: ['生活质量与体验', '情绪、注意与行为'],
    version: 'Varni & Mapi Research Trust（2023）计分资料 V21.3',
    source: '选型表 T07 / [E13—E15] / [M06]',
    sourceUrl: 'https://pedsql.org/PedsQL-Scoring.pdf',
    status: 'result-import',
    statusNote: '某量表缺失超过 50% 时不计算该分数；不预设"提升几分即有效"的界值；不与其他工具混成总能力分。',
    role: 'review',
  },
  {
    id: 'T08',
    code: 'T08',
    name: 'CGSQ',
    fullName: '照护者负担问卷',
    ageFit: '家长填写；大陆研究含 1—14 岁儿童家庭',
    informant: '照护者独立填写，不让孩子替答',
    yields: '客观生活负担与主观感受；21 题 1—5 级，总分 21—105，越高负担越大',
    reportDomains: ['照护者与家庭支持'],
    version: 'Yang 等（2021）中文版；不同家长分别记录',
    source: '选型表 T08 / [E16] / [M07]',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/33782658/',
    status: 'result-import',
    statusNote: '不把母亲与父亲结果拼成一条前后曲线；CGSQ 不是 K08 试验的 PSI-SF，不能借用其阈值。',
    role: 'assessment',
  },
  {
    id: 'T09',
    code: 'T09',
    name: 'GAS',
    fullName: '目标达成评定法（Goal Attainment Scaling）',
    ageFit: '与每个孩子共同明确可观察目标；Ruble 等 3—8 岁教育干预研究',
    informant: '家庭与实施者共同约定；回顾时按证据评分',
    yields: '个人目标有没有按约定推进；−2 至 +2 五级表现',
    reportDomains: ['优势兴趣与偏好', '生活适应与自主', '沟通与社会互动'],
    version: 'Ruble 等（2012）；Staunton 等（2025）5—17 岁方法开发',
    source: '选型表 T09 / [E17—E18] / [M08—M09]',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3358457/',
    status: 'self-designed',
    statusNote:
      '本轮实现人工建立目标等级、记录与复核；不计算跨目标综合 T 分，不生成"治疗有效率"，不让系统自动决定基线级别。',
    role: 'planning',
  },
  {
    id: KINDL_TOOL_ID,
    code: KINDL_TOOL_ID,
    name: 'KINDL-R 家长问卷',
    fullName: 'KINDL-R 儿童健康相关生活质量问卷（家长版）',
    ageFit: '星伴适用年龄为 6—9 岁，按孩子年龄匹配题本。',
    informant: '熟悉孩子近一周情况的家长或主要照护者',
    yields: '了解孩子在身体、情绪、自我感受、家庭、朋友与学校或幼儿园方面的生活体验。',
    reportDomains: ['生活质量与体验'],
    version: 'Kiddy-KINDL 3—6 岁 / KINDL-R 7—17 岁，官方简体中文家长版核心题本',
    source: 'Ravens-Sieberer & Bullinger，KINDL-R 官方简体中文版本和计分说明',
    sourceUrl: 'https://www.kindl.org/english/questionnaires/language-versions-view-and-download/',
    status: 'online',
    statusNote:
      '家长根据过去一周填写。报告列出各维度与总分，满分 100 分，分数越高表示家长报告的生活体验越好。',
    role: 'assessment',
  },
  {
    id: 'X01',
    code: 'X01',
    name: '星伴基础访谈与情境观察',
    fullName: '星伴自编基础访谈与情境观察记录',
    ageFit: '6—9 岁全部家庭；用于补齐标准工具未覆盖的信息',
    informant: '家长访谈 + 自然情境观察 + 儿童表达',
    yields: '优势兴趣、喜欢/不喜欢的活动、既有诊断与语言认知资料、睡眠饮食等健康背景、家庭资源、当前需要',
    reportDomains: [
      '优势兴趣与偏好',
      '沟通与社会互动',
      '生活适应与自主',
      '学习、认知与运动',
      '情绪、注意与行为',
      '感官与健康背景',
      '生活参与与环境',
      '生活质量与体验',
      '照护者与家庭支持',
    ],
    version: '星伴产品设计（自编记录，非标准化量表）',
    source: '选型表 X01 / [E01]',
    sourceUrl: '',
    status: 'self-designed',
    statusNote: '由星伴为家庭设计，记录生活中的具体例子，便于选择下一步支持。',
    role: 'base',
  },
];

/** 九个报告维度，顺序固定，任何报告都不得删减。 */
export const NINE_DOMAINS = [
  '优势兴趣与偏好',
  '沟通与社会互动',
  '生活适应与自主',
  '学习、认知与运动',
  '情绪、注意与行为',
  '感官与健康背景',
  '生活参与与环境',
  '生活质量与体验',
  '照护者与家庭支持',
] as const;

export type DomainName = (typeof NINE_DOMAINS)[number];

export function toolById(id: string): ToolEntry | undefined {
  return TOOLS.find((t) => t.id === id);
}

export function canRecordToolResult(tool: ToolEntry | undefined): tool is ToolEntry {
  return !!tool && tool.status !== 'self-designed';
}

export function hasAssessmentResult(result: ToolResult): boolean {
  return (
    result.status === 'valid' &&
    (result.values.length > 0 || (result.origin === 'entered' && !!result.note.trim()))
  );
}

export const TOOL_STATUS_LABEL: Record<ToolStatus, string> = {
  'result-import': '已有结果解读参考',
  'intro-only': '工具介绍',
  'self-designed': '星伴自编（非标准化量表）',
  online: '可在线填写',
};
