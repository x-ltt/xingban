import { describe, expect, it } from 'vitest';
import { assessComparability, conditionsKeyOf, explainConditionDiff } from '../src/lib/charts';

const known = {
  materials: '水杯',
  scene: '家里',
  visualSupport: '图片',
  adultResponse: '等待',
  rushed: false,
  stepsVersion: 'v1',
};

describe('首版修复前回归样例', () => {
  it('T26 未回答时间压力不是已经确认不赶时间', () => {
    const unknown = conditionsKeyOf({ ...known, rushed: null });
    const result = assessComparability([unknown, unknown]);
    expect(result.comparable).toBe(false);
    expect(result.unknownFields).toContain('时间压力');
  });

  it('T26 旧 calm 原样保留，但在新比较里作为未核实处理', () => {
    const raw = '水杯|家里|图片|等待|calm|v1';
    const unknown = assessComparability([raw, raw]);
    expect(unknown.unknownFields).toEqual(['时间压力']);
    expect(unknown.comparable).toBe(false);
    expect(raw).toBe('水杯|家里|图片|等待|calm|v1');
  });

  it('T26 缺视觉支持和缺成人回应分别指出正确的字段', () => {
    const a = conditionsKeyOf(known);
    const b = conditionsKeyOf({ ...known, visualSupport: '' });
    const c = conditionsKeyOf({ ...known, adultResponse: '' });
    expect(assessComparability([a, b, c]).unknownFields).toEqual(['视觉支持', '成人回应']);
  });

  it('T27 文字中的分隔符不改变条件边界', () => {
    const a = conditionsKeyOf({ ...known, materials: '水杯|毛巾' });
    const b = conditionsKeyOf({ ...known, scene: '毛巾|家里' });
    expect(explainConditionDiff(a, b)).toHaveLength(2);
    expect(assessComparability([a, b]).comparable).toBe(false);
  });
});
