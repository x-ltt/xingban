/**
 * R09 / R10 测试：
 * - 按版本取计划快照；拆分调整真实改变步骤；V1 仍是原步骤。
 * - 保存失败后的重试保持内存、持久化、版本一致：不出现幽灵版本或假成功。
 */
import { describe, it, expect, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import type { PlanAdjustment, ReportSnapshot } from '../src/data/demo';
import { assessmentGoalChoices } from '../src/lib/supportPlan';

function makeStorage(opts: { failWrites?: boolean } = {}) {
  const map = new Map<string, string>();
  let fail = !!opts.failWrites;
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      if (fail) {
        const e = new Error('quota exceeded');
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
  });
  const { useDemo } = await import('../src/stores/demo');
  setActivePinia(createPinia());
  return { store: useDemo(), storage };
}

const splitAdj = (over: Partial<PlanAdjustment> = {}): PlanAdjustment => ({
  id: 'adj-split',
  fromPlanVersion: 1,
  toPlanVersion: 0,
  rationale: '把放物步骤拆小',
  changes: [
    {
      action: 'split-packing-step',
      what: '把放进包拆小',
      detail: '拆成四步',
      evidence: '第 2 步常停在半途',
    },
  ],
  basedOnReportId: '（测试用）',
  appliedAt: new Date().toISOString(),
  applied: false,
  ...over,
});

const report = (over: Partial<ReportSnapshot> = {}): ReportSnapshot => ({
  id: 'R3-v1',
  kind: 'R3',
  version: 1,
  childId: 'child-demo-01',
  formedAt: '2026-11-15',
  dataCutoff: '2026-11-15',
  preparedBy: '测试',
  status: 'formed',
  refs: [],
  payload: { totalObservations: 1 },
  ...over,
});

const assessmentPlanInput = (assessmentVersion: number, planVersion = 1) => ({
  assessmentVersion,
  planVersion,
  goals: [
    {
      findingId: 'family-getting-ready',
      edits: {
        title: '早晨一起装书包',
        observable: '孩子看实物卡，把水壶放进包。',
        adultResponse: '先给孩子看水壶，等一会儿再问。',
        wish: '早晨少一些来回提醒。',
        activityCode: 'C02-A01',
      },
    },
  ],
});

describe('从家庭观察制定和调整计划', () => {
  it('只使用选中的家长观察并保存独立的起点，换一份回答还可回看原记录', async () => {
    const { store, storage } = await freshStore();
    expect(store.completeFamilyObservation('getting-ready', { start: 2, pack: 2 })).toBe(true);
    expect(store.completeFamilyObservation('asking-for-help', { signal: 1 })).toBe(true);
    const result = store.createSupportPlan(assessmentPlanInput(store.assessment.version));
    expect(result.ok).toBe(true);
    expect(store.plan.version).toBe(2);
    expect(store.plan.goals.map((g) => g.title)).toEqual(['早晨一起装书包']);
    expect(store.plan.goals[0].baseline).toContain('大人说一步，孩子做一步');
    expect(store.plan.assessmentBasis?.findings.map((entry) => entry.id)).toEqual(['family-getting-ready']);
    expect(store.planForVersion(1)?.goals).toHaveLength(3);

    expect(store.completeFamilyObservation('getting-ready', { pack: 0 })).toBe(true);
    const { store: reopened } = await freshStore(storage);
    expect(reopened.plan.assessmentBasis?.findings[0].statement).toContain('大人说一步，孩子做一步');
    expect(
      reopened.assessment.findings.find((entry) => entry.id === 'family-getting-ready')?.statement,
    ).toContain('自己能放好');
  });

  it('依据实际观察到的步骤和表达方式生成可编辑的草稿', async () => {
    const { store } = await freshStore();
    expect(assessmentGoalChoices(store.assessment)).toHaveLength(0);
    store.completeFamilyObservation('getting-ready', { pack: 0, check: 2 });
    store.completeFamilyObservation('asking-for-help', { signal: 3 });
    const choices = assessmentGoalChoices(store.assessment);
    expect(choices.find((choice) => choice.form.id === 'getting-ready')?.pattern.title).toContain('检查');
    expect(choices.find((choice) => choice.form.id === 'asking-for-help')?.pattern.observable).toContain(
      '使用图卡或沟通设备',
    );
  });

  it('资料更新或写入失败时保留原计划', async () => {
    const { store, storage } = await freshStore();
    expect(store.completeFamilyObservation('getting-ready', { pack: 2 })).toBe(true);
    expect(store.createSupportPlan(assessmentPlanInput(store.assessment.version - 1)).ok).toBe(false);
    storage.setFail(true);
    expect(store.createSupportPlan(assessmentPlanInput(store.assessment.version)).ok).toBe(false);
    expect(store.planVersions).toHaveLength(1);
    storage.setFail(false);
    expect(store.createSupportPlan(assessmentPlanInput(store.assessment.version)).ok).toBe(true);
    expect(store.planVersions).toHaveLength(2);
  });

  it('调整只改当前目标，保留上版的做法以及制定计划时的观察', async () => {
    const { store } = await freshStore();
    expect(store.completeFamilyObservation('getting-ready', { pack: 2 })).toBe(true);
    const input = assessmentPlanInput(store.assessment.version);
    expect(store.createSupportPlan(input).ok).toBe(true);
    const goal = store.plan.goals[0];
    const change = {
      planVersion: 2,
      goalId: goal.id,
      edits: { ...input.goals[0].edits, adultResponse: '先把照片放到桌上。', activityCode: 'C04-A01' },
    };
    expect(store.reviseSupportGoal({ ...change, observationId: 'wrong-record' }).ok).toBe(false);
    expect(store.reviseSupportGoal(change).ok).toBe(true);
    expect(store.plan.goals[0].adultResponse).toBe('先把照片放到桌上。');
    expect(store.plan.goals[0].activityCodes).toEqual(['C04-A01']);
    expect(store.plan.packingSteps).toEqual([]);
    expect(store.planForVersion(2)?.goals[0].adultResponse).toBe(goal.adultResponse);
    expect(store.plan.goals[0].id).toBe(goal.id);
    expect(store.plan.assessmentBasis).toEqual(store.planForVersion(2)?.assessmentBasis);
    expect(store.reviseSupportGoal(change).ok).toBe(false);
  });
});

describe('R09 计划版本与步骤联动', () => {
  it('V1 有 3 步；拆分调整后 V2 有 4 步', async () => {
    const { store } = await freshStore();
    expect(store.planById(1)!.packingSteps).toHaveLength(3);
    const r = store.applyAdjustment(splitAdj());
    expect(r.ok).toBe(true);
    expect(store.planById(2)!.packingSteps).toHaveLength(4);
    expect(store.planById(2)!.packingSteps[0]).toContain('扶稳');
  });

  it('调整后回看 V1 仍是原三步（历史不被改动）', async () => {
    const { store } = await freshStore();
    const before = [...store.planById(1)!.packingSteps];
    store.applyAdjustment(splitAdj());
    expect(store.planById(1)!.packingSteps).toEqual(before);
  });

  it('planForVersion 按版本返回快照，不总是当前版本', async () => {
    const { store } = await freshStore();
    store.applyAdjustment(splitAdj());
    expect(store.currentPlanVersion).toBe(2);
    expect(store.planForVersion(1)!.packingSteps).toHaveLength(3);
    expect(store.planForVersion(2)!.packingSteps).toHaveLength(4);
    expect(store.planForVersion(99)).toBeNull();
  });

  it('目标在同一版本内可取，跨版本按版本取', async () => {
    const { store } = await freshStore();
    expect(store.goalById('goal-g01', 1)).toBeTruthy();
    expect(store.goalById('goal-not-exist', 1)).toBeNull();
  });

  it('非拆分动作不改变步骤', async () => {
    const { store } = await freshStore();
    const before = [...store.plan.packingSteps];
    store.applyAdjustment(
      splitAdj({
        id: 'adj-freq',
        changes: [
          {
            action: 'reduce-frequency',
            what: '把这一步拆小（文案含拆字）',
            detail: '减频次',
            evidence: '测试',
          },
        ],
      }),
    );
    expect(store.plan.packingSteps).toEqual(before);
  });
});

describe('R10 失败重试的事务一致性', () => {
  it('新报告存储失败 → 内存无新报告，旧报告仍是 formed', async () => {
    const st = makeStorage();
    const { store } = await freshStore(st);
    store.addReport(report({ id: 'R3-v1' }));
    expect(store.reports).toHaveLength(1);
    expect(store.reports[0].status).toBe('formed');

    st.setFail(true);
    const ok = store.addReport(report({ id: 'R3-v2', version: 2 }));
    expect(ok).toBe(false);
    // 关键：内存没有新报告，旧的也没被标成 superseded
    expect(store.reports).toHaveLength(1);
    expect(store.reports[0].status).toBe('formed');
  });

  it('失败后重试 → 磁盘只有当前合法状态，刷新后无幽灵版本', async () => {
    const st = makeStorage();
    const { store } = await freshStore(st);
    store.addReport(report({ id: 'R3-v1' }));

    st.setFail(true);
    store.addReport(report({ id: 'R3-v2', version: 2 }));
    expect(store.saveState.status).toBe('failed');

    // 恢复后重试
    st.setFail(false);
    expect(store.retrySave()).toBe(true);

    // 磁盘内容里不应有 R3-v2
    const onDisk = JSON.parse(st.raw.get('xingban.candidate.v1')!);
    expect(onDisk.reports).toHaveLength(1);
    expect(onDisk.reports[0].id).toBe('R3-v1');

    // 模拟刷新
    const { useDemo } = await import('../src/stores/demo');
    setActivePinia(createPinia());
    const reloaded = useDemo();
    expect(reloaded.reports).toHaveLength(1);
    expect(reloaded.reports[0].id).toBe('R3-v1');
  });

  it('调整失败 → 内存无新版本；重试后刷新也无幽灵版本', async () => {
    const st = makeStorage();
    const { store } = await freshStore(st);
    expect(store.planVersions).toHaveLength(1);

    st.setFail(true);
    const r = store.applyAdjustment(splitAdj());
    expect(r.ok).toBe(false);
    expect(store.planVersions).toHaveLength(1);
    expect(store.currentPlanVersion).toBe(1);

    st.setFail(false);
    expect(store.retrySave()).toBe(true);
    const onDisk = JSON.parse(st.raw.get('xingban.candidate.v1')!);
    expect(onDisk.planVersions).toHaveLength(1);
    expect(onDisk.currentPlanVersion).toBe(1);
  });

  it('成功写入后内存与磁盘一致', async () => {
    const st = makeStorage();
    const { store } = await freshStore(st);
    store.addReport(report({ id: 'R3-ok' }));
    const onDisk = JSON.parse(st.raw.get('xingban.candidate.v1')!);
    expect(onDisk.reports).toHaveLength(1);
    expect(onDisk.reports[0].id).toBe('R3-ok');
    expect(store.reports).toHaveLength(1);
  });

  it('pending 在失败后指向当前合法状态（不含未生效内容）', async () => {
    const st = makeStorage();
    const { store } = await freshStore(st);
    st.setFail(true);
    store.applyAdjustment(splitAdj());
    const pending = JSON.parse(store.saveState.pending!);
    expect(pending.planVersions).toHaveLength(1);
    expect(pending.currentPlanVersion).toBe(1);
  });

  it('两次失败再重试，仍然只有一份合法状态', async () => {
    const st = makeStorage();
    const { store } = await freshStore(st);
    st.setFail(true);
    store.applyAdjustment(splitAdj({ id: 'a1' }));
    store.applyAdjustment(splitAdj({ id: 'a2' }));
    expect(store.planVersions).toHaveLength(1);
    st.setFail(false);
    expect(store.retrySave()).toBe(true);
    const onDisk = JSON.parse(st.raw.get('xingban.candidate.v1')!);
    expect(onDisk.planVersions).toHaveLength(1);
  });
});
