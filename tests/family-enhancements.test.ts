import { describe, expect, it } from 'vitest';
import { suggestForScene, suggestSimilarMethods } from '../src/family/recommend';
import type { Method } from '../src/family/model';

function makeMethod(overrides: Partial<Method> = {}): Method {
  return {
    id: 'm1',
    familyId: 'fam-1',
    childId: 'child-1',
    kind: 'change',
    scene: '去理发店',
    title: '理发提前看照片',
    cue: '先看理发店照片，说明可能听到的声音，保留随时暂停卡。',
    mode: 'picture',
    materials: ['照片'],
    conflictKey: '',
    leadWith: 'unchanged',
    status: 'active',
    expiresOn: null,
    confirmedAt: '2026-12-10T09:00:00.000Z',
    sourceEventId: 'ev-1',
    favorite: false,
    ...overrides,
  };
}

const baseContext = {
  familyId: 'fam-1',
  childId: 'child-1',
  kind: 'change' as const,
  scene: '带他剪头发',
  day: '2026-12-13',
  materials: ['照片'],
};

describe('相似情境家庭经验推荐（suggestSimilarMethods）', () => {
  it('不放宽严格 suggestForScene 口径，同时能在相似生活情境给出参考理由', () => {
    const history = [makeMethod()];
    expect(suggestForScene(history, baseContext).status).toBe('template');

    const sim = suggestSimilarMethods(history, baseContext);
    expect(sim.status).toBe('suggestion');
    expect(sim.methods.map((m) => m.id)).toEqual(['m1']);
    expect(sim.reason).toContain('去理发店');
    expect(sim.reason).toContain('重新确认');
  });

  it('严格遵守暂停、仅用卡片模式、停用、过期、材料不足与跨家庭隔离', () => {
    const history = [
      makeMethod({ id: 'other-family', familyId: 'fam-2' }),
      makeMethod({ id: 'disabled', status: 'disabled' }),
      makeMethod({ id: 'expired', expiresOn: '2026-12-01' }),
      makeMethod({ id: 'missing-mat', materials: ['蓝牙耳机'] }),
    ];
    expect(suggestSimilarMethods(history, baseContext).methods).toEqual([]);

    const active = [makeMethod()];
    expect(suggestSimilarMethods(active, { ...baseContext, interaction: 'pause' }).status).toBe('stopped');
    expect(suggestSimilarMethods(active, { ...baseContext, cardsOnly: true }).status).toBe('stopped');
  });

  it('精确匹配命中时直接沿用精确结果，不重复降级推荐', () => {
    const history = [
      makeMethod({ id: 'exact', scene: '带他剪头发' }),
      makeMethod({ id: 'sim', scene: '理发' }),
    ];
    const hit = suggestSimilarMethods(history, baseContext);
    expect(hit.status).toBe('suggestion');
    expect(hit.methods[0].id).toBe('exact');
  });
});
