/**
 * 状态语义测试（R04 / R05）。
 * 这些测试针对"数据含义"而不是界面像素：
 * 机会、结果、帮助方式必须分开；可比条件必须纳入成人回应，且未填不等于一致。
 */
import { describe, it, expect } from 'vitest';
import {
  isCompleted, isIndependentComplete,
  type OpportunityState, type StepOutcome, type SupportLevel,
} from '../src/data/demo';
import {
  conditionsKeyOf, hasUnknownCondition, assessComparability,
  explainConditionDiff, compareToBaseline, CONDITION_FIELDS,
} from '../src/lib/charts';

interface Step {
  opportunity: OpportunityState;
  outcome: StepOutcome;
  support: SupportLevel | null;
}

function step(s: Partial<Step> = {}): Step {
  return {
    opportunity: s.opportunity ?? 'happened',
    outcome: s.outcome ?? 'completed',
    support: s.support === undefined ? null : s.support,
  };
}

const cond = {
  materials: '小包、水瓶',
  scene: '家里 / 早晨',
  visualSupport: '三张照片',
  adultResponse: '一次一条短句',
  rushed: false,
  stepsVersion: 'a>b>c',
};

describe('R04 机会、结果、帮助方式分开', () => {
  it('有机会、用多种支持、但没放进包 → 不算完成', () => {
    const s = step({ opportunity: 'happened', outcome: 'not-completed', support: 'mixed' });
    expect(isCompleted(s)).toBe(false);
    expect(isIndependentComplete(s)).toBe(false);
  });

  it('有机会、明确完成、多种支持 → 算完成但不算无提示完成', () => {
    const s = step({ opportunity: 'happened', outcome: 'completed', support: 'mixed' });
    expect(isCompleted(s)).toBe(true);
    expect(isIndependentComplete(s)).toBe(false);
  });

  it('有机会、明确完成、无额外提示 → 两者都算', () => {
    const s = step({ opportunity: 'happened', outcome: 'completed', support: 'none' });
    expect(isCompleted(s)).toBe(true);
    expect(isIndependentComplete(s)).toBe(true);
  });

  it('无额外提示但没做完 → 不算成功', () => {
    const s = step({ opportunity: 'happened', outcome: 'not-completed', support: 'none' });
    expect(isCompleted(s)).toBe(false);
    expect(isIndependentComplete(s)).toBe(false);
  });

  it('有机会但结果未记录 → 不算完成', () => {
    const s = step({ opportunity: 'happened', outcome: 'unknown', support: 'none' });
    expect(isCompleted(s)).toBe(false);
  });

  it('中途暂停不等于未完成，也不等于完成', () => {
    const paused = step({ outcome: 'paused', support: 'joint' });
    const notDone = step({ outcome: 'not-completed', support: 'joint' });
    expect(isCompleted(paused)).toBe(false);
    expect(isCompleted(notDone)).toBe(false);
    expect(paused.outcome).not.toBe(notDone.outcome);
  });

  it('没发生机会 / 未观察都不是完成，也不等于 0 分', () => {
    expect(isCompleted({ opportunity: 'no-opportunity', outcome: 'unknown' })).toBe(false);
    expect(isCompleted({ opportunity: 'unknown', outcome: 'unknown' })).toBe(false);
  });
});

describe('R05 可比条件', () => {
  it('成人回应参与条件指纹', () => {
    const a = conditionsKeyOf({ ...cond, adultResponse: '一次一条短句' });
    const b = conditionsKeyOf({ ...cond, adultResponse: '连续催促' });
    expect(a).not.toBe(b);
    const diffs = explainConditionDiff(a, b);
    expect(diffs.some((d) => d.includes('成人回应'))).toBe(true);
  });

  it('六个条件字段都在指纹里', () => {
    const key = conditionsKeyOf(cond);
    expect(key.split('|')).toHaveLength(CONDITION_FIELDS.length);
  });

  it('两条都未填成人回应 → 不能显示条件一致', () => {
    const blank = { ...cond, adultResponse: '' };
    const k1 = conditionsKeyOf(blank);
    const k2 = conditionsKeyOf(blank);
    expect(k1).toBe(k2);                       // 指纹相同
    expect(hasUnknownCondition(k1)).toBe(true); // 但含未知
    const cmp = assessComparability([k1, k2]);
    expect(cmp.comparable).toBe(false);
    expect(cmp.unknownFields).toContain('成人回应');
  });

  it('只有一条记录 → 不足以比较', () => {
    const cmp = assessComparability([conditionsKeyOf(cond)]);
    expect(cmp.comparable).toBe(false);
    expect(cmp.reason).toContain('只有一条');
  });

  it('两条条件完全一致且都已知 → 可比较', () => {
    const k = conditionsKeyOf(cond);
    const cmp = assessComparability([k, k]);
    expect(cmp.comparable).toBe(true);
    expect(cmp.unknownFields).toHaveLength(0);
  });

  it('中间一条不同、首尾相同 → 不能被首尾相同掩盖', () => {
    const kA = conditionsKeyOf(cond);
    const kB = conditionsKeyOf({ ...cond, adultResponse: '连续催促' });
    const cmp = assessComparability([kA, kB, kA]);
    expect(cmp.comparable).toBe(false);
    expect(cmp.differingFields.some((d) => d.includes('成人回应'))).toBe(true);
  });

  it('只改变成人回应 → 显示对应差异', () => {
    const k1 = conditionsKeyOf(cond);
    const k2 = conditionsKeyOf({ ...cond, adultResponse: '未填' });
    const diffs = explainConditionDiff(k1, k2);
    expect(diffs).toHaveLength(1);
    expect(diffs[0]).toContain('成人回应');
  });

  it('本期互相相同 ≠ 与评估起点相同', () => {
    const k = conditionsKeyOf(cond);
    const same = assessComparability([k, k]);
    expect(same.comparable).toBe(true);
    // 但起点未知时，仍不能与起点对照
    const base = compareToBaseline(k, null);
    expect(base.status).toBe('baseline-unknown');
    expect(base.note).toContain('无法与起点对照');
  });

  it('起点条件与本期不同 → 明确标记差异', () => {
    const cur = conditionsKeyOf(cond);
    const bas = conditionsKeyOf({ ...cond, materials: '旧清单' });
    const r = compareToBaseline(cur, bas);
    expect(r.status).toBe('different-from-baseline');
    expect(r.note).toContain('材料');
  });

  it('起点条件一致 → 允许有限对照，但不声称稳定改善', () => {
    const k = conditionsKeyOf(cond);
    const r = compareToBaseline(k, k);
    expect(r.status).toBe('matches-baseline');
    expect(r.note).toContain('不据此推断稳定改善');
  });

  it('占位写法不算已知条件', () => {
    const k = conditionsKeyOf({ ...cond, adultResponse: '未记录' });
    expect(hasUnknownCondition(k)).toBe(true);
  });
});
