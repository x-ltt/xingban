/**
 * 报告图表与可比性判断。
 *
 * 硬约束（任务书第六节 + 报告说明第八节 + 负责人复核 02 R05）：
 * - 只画数据真实支持的内容；没有结果就画缺口，不画 0，不画"正常"；
 * - 不同量纲不拼成一个"综合能力总分"；
 * - 每个图都提供同内容的文字/表格替代；
 * - 可比性必须把成人回应纳入条件，且"都未填"不等于"已知一致"。
 */

export interface DomainRow {
  domain: string;
  status: 'known' | 'partial' | 'gap';
  summary: string;
  sources: string[];
}

export function coverageOf(rows: DomainRow[]) {
  const known = rows.filter((r) => r.status === 'known').length;
  const partial = rows.filter((r) => r.status === 'partial').length;
  const gap = rows.filter((r) => r.status === 'gap').length;
  return { known, partial, gap, total: rows.length };
}

export interface ScaledPoint {
  label: string;
  value: number | null;
  unit: string;
  informant: string;
  version: string;
  date: string;
}

export function barWidth(value: number | null, min: number, max: number): number {
  if (value === null || Number.isNaN(value)) return 0;
  const pct = ((value - min) / (max - min)) * 100;
  return Math.min(100, Math.max(0, pct));
}

export function gasPosition(level: number | null): number | null {
  if (level === null) return null;
  return ((level + 2) / 4) * 100;
}

// ---------------------------------------------------------------------------
// 可比条件（R05）
// ---------------------------------------------------------------------------

/** 参与可比性判断的五个条件字段，顺序固定，与 explainConditionDiff 对应。 */
export const CONDITION_FIELDS = ['材料', '场景', '视觉支持', '成人回应', '时间压力', '步骤版本'] as const;

export interface ConditionInput {
  materials: string;
  scene: string;
  visualSupport: string;
  /** R05：成人回应必须纳入，它是干预条件的一部分 */
  adultResponse: string;
  rushed: boolean;
  stepsVersion: string;
}

/** 判断一个条件值是否"已知"（空白/占位视为未知，不能当成一致）。 */
export function isKnownCondition(v: string): boolean {
  const s = String(v || '').trim();
  if (!s) return false;
  // 常见占位写法都不算已知
  return !['未填', '未记录', '待确认', '未知', '—', '-', 'n/a', 'NA'].includes(s);
}

/**
 * 条件指纹。
 * 已知值原样参与比较；未知值标记为 ?，这样"两条都未填"不会与"两条都填了同样的值"等价。
 */
export function conditionsKeyOf(input: ConditionInput): string {
  const parts = [
    input.materials,
    input.scene,
    input.visualSupport,
    input.adultResponse,
    input.rushed ? 'rushed' : 'calm',
    input.stepsVersion,
  ].map((raw) => {
    const s = String(raw ?? '').trim();
    return isKnownCondition(s) ? s : '?';
  });
  return parts.join('|');
}

/** 指纹里是否含未知字段（含未知就不能断言"条件一致"）。 */
export function hasUnknownCondition(key: string): boolean {
  return key.split('|').some((p) => p === '?');
}

/**
 * 一组记录是否构成"可比较"。
 * - 至少 2 条？
 * - 全部条件字段已知？
 * - 指纹完全一致？
 */
export interface Comparability {
  comparable: boolean;
  reason: string;
  unknownFields: string[];
  differingFields: string[];
}

export function assessComparability(keys: string[]): Comparability {
  if (keys.length < 2) {
    return {
      comparable: false,
      reason: '只有一条记录，不足以比较；本次只做单次描述。',
      unknownFields: unknownFieldsOf(keys[0] || ''),
      differingFields: [],
    };
  }
  const first = keys[0];
  const unknownFields = unknownFieldsOf(first);
  if (unknownFields.length) {
    return {
      comparable: false,
      reason: `关键条件未填（${unknownFields.join('、')}），无法确认条件一致，因此不判定可比较。`,
      unknownFields,
      differingFields: [],
    };
  }
  const diffs = new Set<string>();
  for (let i = 1; i < keys.length; i++) {
    for (const d of explainConditionDiff(first, keys[i])) diffs.add(d);
  }
  if (diffs.size) {
    return {
      comparable: false,
      reason: '记录之间条件不同，已分开展示，不计算自动差值。',
      unknownFields: [],
      differingFields: Array.from(diffs),
    };
  }
  return { comparable: true, reason: '所有记录的关键条件一致。', unknownFields: [], differingFields: [] };
}

function unknownFieldsOf(key: string): string[] {
  const parts = key.split('|');
  const out: string[] = [];
  parts.forEach((p, i) => {
    if (p === '?') out.push(CONDITION_FIELDS[i] || `字段${i + 1}`);
  });
  return out;
}

/** 两条（或两组首尾）指纹的可读差异说明。 */
export function explainConditionDiff(a: string, b: string): string[] {
  const labels = CONDITION_FIELDS;
  const av = a.split('|');
  const bv = b.split('|');
  const diffs: string[] = [];
  for (let i = 0; i < labels.length; i++) {
    const x = av[i] || '?';
    const y = bv[i] || '?';
    if (x === y) continue;
    if (x === '?' || y === '?') {
      diffs.push(`${labels[i]}至少一侧未填，无法确认一致`);
    } else {
      diffs.push(`${labels[i]}不同（${x} → ${y}）`);
    }
  }
  return diffs;
}

/**
 * 与"评估起点"的对照。
 * R05：本期记录互相相同，不代表与评估起点相同；这里明确区分两件事。
 */
export interface BaselineComparison {
  status: 'not-comparable' | 'different-from-baseline' | 'matches-baseline' | 'baseline-unknown';
  note: string;
}

export function compareToBaseline(currentKey: string, baselineKey: string | null): BaselineComparison {
  if (!baselineKey) {
    return {
      status: 'baseline-unknown',
      note: '评估起点没有记录支持条件，因此本期记录无法与起点对照；只能描述本期实际发生了什么。',
    };
  }
  if (hasUnknownCondition(currentKey) || hasUnknownCondition(baselineKey)) {
    return {
      status: 'not-comparable',
      note: '本期或起点的关键条件未填，无法确认与此前的条件一致。',
    };
  }
  const diffs = explainConditionDiff(baselineKey, currentKey);
  if (diffs.length) {
    return {
      status: 'different-from-baseline',
      note: '本期条件与评估起点不同：' + diffs.join('；'),
    };
  }
  return {
    status: 'matches-baseline',
    note: '本期条件与评估起点一致，可以做有限对照；仍不据此推断稳定改善。',
  };
}
