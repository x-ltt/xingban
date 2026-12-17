/**
 * 复核 05 关联返修测试。
 * 覆盖：打印准备幂等、调整依据不串目标、抓取观察 vs 报告分别校验、
 * R3 起点可比性、保存失败不产生"已保存"。
 */
import { describe, it, expect, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import type { PlanAdjustment, Observation } from '../src/data/demo';

function makeStorage(opts: { fail?: boolean } = {}) {
  const map = new Map<string, string>();
  let fail = !!opts.fail;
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

async function freshStore(storage = makeStorage()) {
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', {
    setTimeout: (fn: () => void) => {
      fn();
      return 1;
    },
    clearTimeout: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => {
    fn();
    return 1;
  });
  const { useDemo } = await import('../src/stores/demo');
  setActivePinia(createPinia());
  return { store: useDemo(), storage };
}

const obsOf = (over: Partial<Observation> = {}): Observation => ({
  id: 'obs-g01-1',
  childId: 'child-demo-01',
  goalId: 'goal-g01',
  planId: 'plan-demo-01',
  planVersion: 1,
  activityCode: 'C02-A01',
  sessionId: null,
  observedAt: '2026-11-18',
  observer: '测试',
  scene: '家里',
  materials: 'm',
  visualSupport: 'v',
  adultResponse: 'a',
  steps: [
    {
      stepIndex: 0,
      stepLabel: '选好要带的物品',
      opportunity: 'happened',
      outcome: 'completed',
      support: 'none',
      supportNote: '',
    },
    {
      stepIndex: 1,
      stepLabel: '把物品放进包',
      opportunity: 'happened',
      outcome: 'not-completed',
      support: 'mixed',
      supportNote: '拿起但没有放进',
    },
    {
      stepIndex: 2,
      stepLabel: '一起检查是否都在',
      opportunity: 'unknown',
      outcome: 'unknown',
      support: null,
      supportNote: '',
    },
  ],
  childExperience: 'unknown',
  experienceSource: 'observation',
  childExpression: '',
  familyBurden: 'unknown',
  burdenNote: '',
  note: '',
  rushed: false,
  conditionsKey: 'm|家里|v|a|calm|s',
  savedAt: new Date().toISOString(),
  ...over,
});

const adjOf = (over: Partial<PlanAdjustment> = {}): PlanAdjustment => ({
  id: 'adj-1',
  fromPlanVersion: 1,
  toPlanVersion: 0,
  rationale: '测试',
  changes: [{ action: 'split-packing-step', what: '拆小', detail: '四步', evidence: '测试' }],
  basedOnReportId: '',
  appliedAt: new Date().toISOString(),
  applied: false,
  ...over,
});

describe('复核05-3 打印准备幂等', () => {
  it('重复 openAllDetails 不覆盖原始折叠状态，恢复后回到原状', async () => {
    const mod = await import('../src/lib/printPrep');
    mod.resetDetailsTracking();

    const mk = (open: boolean) => ({ open, isConnected: true }) as unknown as HTMLDetailsElement;
    const d1 = mk(false);
    const d2 = mk(true);
    const root = { querySelectorAll: () => [d1, d2] } as unknown as ParentNode;

    // 第一次准备：记录 false/true
    mod.openAllDetails(root);
    expect(mod.recordedDetailStates()).toEqual([false, true]);
    expect(d1.open).toBe(true);

    // 模拟 beforeprint 再次准备：不能把记录覆盖成 [true,true]
    mod.openAllDetails(root);
    expect(mod.recordedDetailStates()).toEqual([false, true]);

    mod.restoreDetails();
    expect(d1.open).toBe(false);
    expect(d2.open).toBe(true);

    mod.resetDetailsTracking();
  });

  it('重复 restore 不会把已恢复的状态再改错', async () => {
    const mod = await import('../src/lib/printPrep');
    mod.resetDetailsTracking();
    const d = { open: false, isConnected: true } as unknown as HTMLDetailsElement;
    const root = { querySelectorAll: () => [d] } as unknown as ParentNode;

    mod.openAllDetails(root);
    mod.restoreDetails();
    expect(d.open).toBe(false);

    // 再调用一次不应重新展开或误改
    mod.restoreDetails();
    expect(d.open).toBe(false);

    mod.resetDetailsTracking();
  });

  it('准备→恢复→重置后可以开始新一轮', async () => {
    const mod = await import('../src/lib/printPrep');
    mod.resetDetailsTracking();
    const d = { open: false, isConnected: true } as unknown as HTMLDetailsElement;
    const root = { querySelectorAll: () => [d] } as unknown as ParentNode;

    mod.openAllDetails(root);
    mod.restoreDetails();
    mod.resetDetailsTracking();
    expect(mod.detailsTrackingActive()).toBe(false);

    // 第二轮：用户手动展开后打印，应记录 true
    d.open = true;
    mod.openAllDetails(root);
    expect(mod.recordedDetailStates()).toEqual([true]);
    mod.restoreDetails();
    expect(d.open).toBe(true);
    mod.resetDetailsTracking();
  });
});

describe('复核05-4 调整依据的引用校验', () => {
  it('引用不存在的报告 → 拒绝', async () => {
    const { store } = await freshStore();
    const r = store.applyAdjustment(adjOf({ basedOnReportId: 'R3-not-exist' }));
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('回顾报告不存在');
  });

  it('引用观察用 basedOnObservationId，存在则通过', async () => {
    const { store } = await freshStore();
    store.saveObservation(obsOf());
    const r = store.applyAdjustment(
      adjOf({
        id: 'adj-obs',
        basedOnReportId: '',
        basedOnObservationId: 'obs-g01-1',
      }),
    );
    expect(r.ok).toBe(true);
  });

  it('把 observation id 当成 reportId → 被拒绝（不能蒙混过关）', async () => {
    const { store } = await freshStore();
    store.saveObservation(obsOf());
    const r = store.applyAdjustment(
      adjOf({
        id: 'adj-wrong',
        basedOnReportId: 'obs-g01-1',
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('回顾报告不存在');
  });

  it('引用不存在的观察 → 拒绝', async () => {
    const { store } = await freshStore();
    const r = store.applyAdjustment(
      adjOf({
        id: 'adj-no-obs',
        basedOnReportId: '',
        basedOnObservationId: 'obs-not-exist',
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('观察记录不存在');
  });
});

describe('复核05-5 保存失败语义', () => {
  it('保存失败时观察不入列表，saveState 为 failed', async () => {
    const st = makeStorage({ fail: true });
    const { store } = await freshStore(st);
    const before = store.observations.length;
    const ok = store.saveObservation(obsOf());
    expect(ok).toBe(false);
    expect(store.observations.length).toBe(before);
    expect(store.saveState.status).toBe('failed');
    // 不能把失败草稿塞进已保存观察
    expect(store.observations.some((o) => o.id === 'obs-g01-1')).toBe(false);
  });

  it('恢复存储后重新提交同一张表单 → 真正写入', async () => {
    const st = makeStorage({ fail: true });
    const { store } = await freshStore(st);
    const draft = obsOf({ id: 'obs-retry', note: '独有标记-RETRY' });
    expect(store.saveObservation(draft)).toBe(false);
    expect(store.observations.length).toBe(0);

    st.setFail(false);
    // 重试：重新提交当前草稿（而不是 store.retrySave 写旧状态）
    const ok = store.saveObservation(draft);
    expect(ok).toBe(true);
    expect(store.observations.length).toBe(1);
    expect(store.observations[0].note).toBe('独有标记-RETRY');
  });

  it('store.retrySave 只重写存储，不会凭空产生观察（区别于重新提交）', async () => {
    const st = makeStorage({ fail: true });
    const { store } = await freshStore(st);
    store.saveObservation(obsOf());
    st.setFail(false);
    expect(store.retrySave()).toBe(true);
    // 旧状态里没有这张表单，所以观察数仍为 0 —— 这正是不能拿它冒充保存成功的原因
    expect(store.observations.length).toBe(0);
  });
});

describe('复核05-6 R3 起点可比性', () => {
  it('本期条件一致但起点未知 → 不能与起点对照', async () => {
    const { compareToBaseline, assessComparability } = await import('../src/lib/charts');
    // v2 denotes an explicitly confirmed answer; legacy calm may be an old default.
    const key = 'v2:m|家里|v|a|calm|s';
    const cmp = assessComparability([key, key]);
    expect(cmp.comparable).toBe(true); // 本期一致
    const base = compareToBaseline(key, null);
    expect(base.status).toBe('baseline-unknown'); // 起点未知
    // 严格判定：本期一致 AND 起点 matched 才允许对照
    const canCompare = cmp.comparable && base.status === 'matches-baseline';
    expect(canCompare).toBe(false);
  });
});
