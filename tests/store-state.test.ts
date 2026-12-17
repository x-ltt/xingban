/**
 * 仓库状态测试（R01 保存失败语义 / R03 结构化调整）。
 * 使用可控的失败存储，不弱化断言。
 */
import { describe, it, expect, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import type { PlanAdjustment } from '../src/data/demo';

/** 可控的 localStorage 替身 */
function makeStorage(opts: { failWrites?: boolean } = {}) {
  const map = new Map<string, string>();
  let fail = !!opts.failWrites;
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      if (fail) {
        const e = new Error('quota');
        e.name = 'QuotaExceededError';
        throw e;
      }
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size;
    },
    setFail(v: boolean) {
      fail = v;
    },
    raw: map,
  };
}

async function freshStore(storage: ReturnType<typeof makeStorage>) {
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', {
    setTimeout: (fn: () => void) => {
      fn();
      return 1;
    },
    clearTimeout: () => {},
    confirm: () => true,
  });
  const { useDemo } = await import('../src/stores/demo');
  setActivePinia(createPinia());
  return useDemo();
}

const baseAdj = (over: Partial<PlanAdjustment> = {}): PlanAdjustment => ({
  id: 'adj-test-1',
  fromPlanVersion: 1,
  toPlanVersion: 0,
  rationale: '测试调整',
  changes: [
    {
      action: 'split-packing-step',
      what: '把放进包拆小',
      detail: '拆成四步',
      evidence: '观察显示第 2 步常停在半途',
    },
  ],
  basedOnReportId: '（测试用，不引用报告）',
  appliedAt: new Date().toISOString(),
  applied: false,
  ...over,
});

describe('儿童综合评估报告入口', () => {
  it('已有评估摘要可独立打开报告，刷新后仍保留原来源与日期', async () => {
    const storage = makeStorage();
    const store = await freshStore(storage);
    const entry = {
      date: '2026-10-12',
      source: '演示学校',
      summary: '用图片和实物时更容易参与。',
      values: [],
    };
    expect(store.recordToolResult('T02', entry)).toBe(true);
    expect(store.canViewAssessmentReport).toBe(true);
    expect(store.assessment.dataCutoff).toBe('2026-11-10');
    const reopened = await freshStore(storage);
    expect(reopened.assessment.toolResults.at(-1)).toMatchObject({
      toolId: 'T02',
      origin: 'entered',
      sourceFile: entry.source,
      filledAt: entry.date,
      note: entry.summary,
      values: [],
    });
    expect(reopened.canViewAssessmentReport).toBe(true);
  });

  it('不保存残缺条目，写入失败时不产生报告结果，重试后保留原单位', async () => {
    const storage = makeStorage();
    const store = await freshStore(storage);
    const entry = {
      date: '2026-11-22',
      source: '原报告',
      summary: '',
      values: [{ label: '沟通', value: '75', unit: '标准分' }],
    };
    expect(store.recordToolResult('T02', { ...entry, values: [{ label: '', value: '75', unit: '' }] })).toBe(
      false,
    );
    storage.setFail(true);
    expect(store.recordToolResult('T02', entry)).toBe(false);
    expect(store.canViewAssessmentReport).toBe(false);
    storage.setFail(false);
    expect(store.recordToolResult('T02', entry)).toBe(true);
    expect(store.assessment.toolResults.at(-1)?.values).toEqual(entry.values);
  });

  it('以保存的评估结果为准，草稿和收藏不会提前开放报告', async () => {
    const store = await freshStore(makeStorage());
    expect(store.canViewAssessmentReport).toBe(false);
    expect(store.toggleTool('T01')).toBe(true);
    expect(store.saveAssessmentDraft('getting-ready', { start: 0 })).toBe(true);
    expect(store.canViewAssessmentReport).toBe(false);
    expect(store.completeFamilyObservation('getting-ready', { start: 0 })).toBe(true);
    expect(store.canViewAssessmentReport).toBe(true);
  });

  it('填完一份正式问卷即可打开报告', async () => {
    const store = await freshStore(makeStorage());
    const { kindlFormForAge } = await import('../src/data/kindl');
    const form = kindlFormForAge(store.child.age)!;
    const answers = Object.fromEntries(form.items.map((item) => [item.id, form.options[0].value]));
    expect(store.completeKindl(form.id, answers)).toBe(true);
    expect(store.canViewAssessmentReport).toBe(true);
  });
});

describe('R01 保存失败不能静默', () => {
  it('写入成功时返回 true 且状态为 saved', async () => {
    const s = await freshStore(makeStorage());
    const ok = s.flush();
    expect(ok).toBe(true);
    expect(s.saveState.status).toBe('saved');
    expect(s.saveState.error).toBeNull();
  });

  it('写入失败时返回 false、状态为 failed，并保留待写内容', async () => {
    const st = makeStorage({ failWrites: true });
    const s = await freshStore(st);
    const ok = s.flush();
    expect(ok).toBe(false);
    expect(s.saveState.status).toBe('failed');
    expect(s.saveState.error).toContain('存储空间不足');
    expect(s.saveState.pending).toBeTruthy();
  });

  it('保存失败时不显示已保存，且 hasUnsavedFailure 为真', async () => {
    const s = await freshStore(makeStorage({ failWrites: true }));
    s.flush();
    expect(s.hasUnsavedFailure).toBe(true);
    expect(s.saveState.status).not.toBe('saved');
  });

  it('失败后重试成功可恢复为 saved', async () => {
    const st = makeStorage({ failWrites: true });
    const s = await freshStore(st);
    s.flush();
    expect(s.saveState.status).toBe('failed');
    st.setFail(false);
    expect(s.retrySave()).toBe(true);
    expect(s.saveState.status).toBe('saved');
    expect(s.saveState.pending).toBeNull();
  });

  it('导出快照在保存失败时仍包含完整内容', async () => {
    const s = await freshStore(makeStorage({ failWrites: true }));
    s.flush();
    const snap = JSON.parse(s.exportSnapshot());
    expect(snap._保存状态).toBe('failed');
    expect(snap.data.planVersions.length).toBeGreaterThan(0);
    expect(snap.data.assessment).toBeTruthy();
  });

  it('观察保存失败时内存不变，不会出现"看着已存其实没存"的记录', async () => {
    const s = await freshStore(makeStorage({ failWrites: true }));
    const before = s.observations.length;
    const ok = s.saveObservation({
      id: 'obs-x',
      childId: s.child.id,
      goalId: 'goal-g01',
      planId: 'plan-demo-01',
      planVersion: 1,
      activityCode: 'C02-A01',
      sessionId: null,
      observedAt: '2026-11-17',
      observer: '测试',
      scene: '家里',
      materials: 'm',
      visualSupport: 'v',
      adultResponse: 'a',
      steps: [],
      childExperience: 'unknown',
      experienceSource: 'observation',
      childExpression: '',
      familyBurden: 'unknown',
      burdenNote: '',
      note: '',
      rushed: false,
      conditionsKey: 'k',
      savedAt: new Date().toISOString(),
    });
    expect(ok).toBe(false);
    // R10 事务式：写入失败时内存完全不变，列表里不会多出一条未持久化的记录
    expect(s.observations.length).toBe(before);
    expect(s.saveState.status).toBe('failed');
    expect(s.saveState.pending).toBeTruthy();
  });

  it('报告形成失败时撤回，不留"看起来已形成"的历史', async () => {
    const s = await freshStore(makeStorage({ failWrites: true }));
    const ok = s.addReport({
      id: 'R1-x',
      kind: 'R1',
      version: 1,
      childId: s.child.id,
      formedAt: '2026-11-17',
      dataCutoff: '2026-11-17',
      preparedBy: 't',
      status: 'formed',
      refs: [],
      payload: {},
    });
    expect(ok).toBe(false);
    expect(s.reports).toHaveLength(0);
  });

  it('损坏数据会被另存，不被默认数据静默覆盖', async () => {
    const st = makeStorage();
    st.raw.set('xingban.candidate.v1', '{ this is not json');
    const s = await freshStore(st);
    expect(s.saveState.corruptFound).toBe(true);
    expect(st.raw.get('xingban.candidate.v1.corrupt')).toBe('{ this is not json');
  });
});

describe('R03 结构化调整', () => {
  it('按 action 拆分步骤，而不是匹配文案', async () => {
    const s = await freshStore(makeStorage());
    const before = s.plan.packingSteps.length;
    const r = s.applyAdjustment(baseAdj());
    expect(r.ok).toBe(true);
    expect(s.plan.packingSteps.length).toBeGreaterThan(before);
  });

  it('文案里含"拆"但不带 split action → 步骤不变', async () => {
    const s = await freshStore(makeStorage());
    const before = [...s.plan.packingSteps];
    const r = s.applyAdjustment(
      baseAdj({
        changes: [
          {
            action: 'reduce-frequency',
            what: '把这一步拆小（文案里带拆字）',
            detail: '只降低频次',
            evidence: '测试',
          },
        ],
      }),
    );
    expect(r.ok).toBe(true);
    expect(s.plan.packingSteps).toEqual(before);
  });

  it('重复应用同一调整只生成一版', async () => {
    const s = await freshStore(makeStorage());
    const adj = baseAdj({ id: 'adj-dup' });
    const first = s.applyAdjustment(adj);
    expect(first.ok).toBe(true);
    const countAfterFirst = s.planVersions.length;

    const second = s.applyAdjustment(adj);
    expect(second.ok).toBe(true);
    expect(s.planVersions.length).toBe(countAfterFirst);
    expect(second.plan?.version).toBe(first.plan?.version);
  });

  it('来源版本过期 → 拒绝并提示重新预览', async () => {
    const s = await freshStore(makeStorage());
    s.applyAdjustment(baseAdj({ id: 'adj-a' })); // 现在到 V2
    const stale = baseAdj({ id: 'adj-b', fromPlanVersion: 1 }); // 仍声称基于 V1
    const r = s.applyAdjustment(stale);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('重新预览');
    expect(s.planVersions).toHaveLength(2);
  });

  it('引用的回顾报告不存在 → 拒绝', async () => {
    const s = await freshStore(makeStorage());
    const r = s.applyAdjustment(baseAdj({ id: 'adj-ref', basedOnReportId: 'R3-not-exist' }));
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('回顾报告不存在');
  });

  it('写入失败时调整回滚，不产生已生效假象', async () => {
    const s = await freshStore(makeStorage({ failWrites: true }));
    const before = s.planVersions.length;
    const r = s.applyAdjustment(baseAdj({ id: 'adj-fail' }));
    expect(r.ok).toBe(false);
    expect(s.planVersions.length).toBe(before);
    expect(s.currentPlanVersion).toBe(1);
  });

  it('add-card 动作会写进目标支持条件', async () => {
    const s = await freshStore(makeStorage());
    const r = s.applyAdjustment(
      baseAdj({
        id: 'adj-card',
        changes: [
          {
            action: 'add-card',
            cardLabel: '停一下',
            what: '增加停一下卡',
            detail: '放到桌面右侧',
            evidence: '测试',
          },
        ],
      }),
    );
    expect(r.ok).toBe(true);
    const g01 = s.plan.goals.find((g) => g.id === 'goal-g01');
    expect(g01?.supports).toContain('停一下');
  });
});
