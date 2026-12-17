/**
 * R12—R18 返修验证测试。
 * 只测真实的版本/状态语义；界面按钮行为另有浏览器实测（见 04_返修交付回执.txt）。
 */
import { describe, it, expect, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import type { PlanAdjustment, Observation } from '../src/data/demo';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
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
    raw: map,
  };
}

async function freshStore() {
  vi.stubGlobal('localStorage', makeStorage());
  vi.stubGlobal('window', {
    setTimeout: (fn: () => void) => {
      fn();
      return 1;
    },
    clearTimeout: () => {},
  });
  const { useDemo } = await import('../src/stores/demo');
  setActivePinia(createPinia());
  return useDemo();
}

const adj = (over: Partial<PlanAdjustment> = {}): PlanAdjustment => ({
  id: 'adj-preview-fixed-1',
  fromPlanVersion: 1,
  toPlanVersion: 0,
  rationale: '测试',
  changes: [
    {
      action: 'split-packing-step',
      what: '把放进包拆小',
      detail: '四步',
      evidence: '测试依据',
    },
  ],
  basedOnReportId: '（无已保存依据）',
  appliedAt: new Date().toISOString(),
  applied: false,
  ...over,
});

const obs = (over: Partial<Observation> = {}): Observation => ({
  id: 'obs-1',
  childId: 'child-demo-01',
  goalId: 'goal-g02',
  planId: 'plan-demo-01',
  planVersion: 1,
  activityCode: 'C03-A02',
  sessionId: null,
  observedAt: '2026-11-17',
  observer: '测试',
  scene: '家里',
  materials: 'm',
  visualSupport: 'v',
  adultResponse: 'a',
  steps: [
    {
      stepIndex: 0,
      stepLabel: '选择玩法（声音或安静）',
      opportunity: 'happened',
      outcome: 'completed',
      support: 'none',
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
  conditionsKey: 'k',
  savedAt: new Date().toISOString(),
  ...over,
});

describe('R13 同一份预览不得重复生成版本', () => {
  it('同一个预览 id 连续应用只产生一版', async () => {
    const s = await freshStore();
    const first = s.applyAdjustment(adj());
    expect(first.ok).toBe(true);
    const count = s.planVersions.length;
    expect(count).toBe(2);

    // 模拟真实 UI 连续点三次同一按钮
    for (let i = 0; i < 3; i++) {
      const r = s.applyAdjustment(adj());
      expect(r.ok).toBe(true);
      expect(r.plan?.version).toBe(first.plan?.version);
    }
    expect(s.planVersions.length).toBe(count);
  });

  it('不同预览 id 会正常生成新版本（不是一刀切禁止）', async () => {
    const s = await freshStore();
    s.applyAdjustment(adj({ id: 'p1' }));
    s.applyAdjustment(adj({ id: 'p2', fromPlanVersion: 2 }));
    expect(s.planVersions.length).toBe(3);
  });

  it('旧预览的 fromPlanVersion 已过期 → 拒绝', async () => {
    const s = await freshStore();
    s.applyAdjustment(adj({ id: 'p1' }));
    const r = s.applyAdjustment(adj({ id: 'p2', fromPlanVersion: 1 }));
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('重新预览');
  });
});

describe('R15 九维状态不被报告页面升级', () => {
  it('有观察但该领域 findings 全为 gap → 仍是 gap', async () => {
    const s = await freshStore();
    // 学习、认知与运动 只有一条 gap finding
    s.saveObservation(obs({ goalId: 'goal-g01', activityCode: 'C02-A01' }));
    const { NINE_DOMAINS } = await import('../src/data/tools');
    expect(NINE_DOMAINS).toContain('学习、认知与运动');
    const fs = s.assessment.findings.filter((f) => f.domain === '学习、认知与运动');
    expect(fs.every((f) => f.status === 'gap')).toBe(true);
  });

  it('R3 附录保留真实工具名与来源，不是一句状态', async () => {
    const s = await freshStore();
    const tr = s.assessment.toolResults[0];
    const { TOOLS } = await import('../src/data/tools');
    const tool = TOOLS.find((t) => t.id === tr.toolId);
    expect(tool).toBeTruthy();
    expect(tool!.source.length).toBeGreaterThan(0);
    expect(tool!.statusNote.length).toBeGreaterThan(0);
  });
});

describe('R14 观察版本与来源', () => {
  it('保存时使用记录自己的版本，不被当前版本覆盖', async () => {
    const s = await freshStore();
    // 先做一次调整让当前版本变成 V2
    s.applyAdjustment(adj());
    expect(s.currentPlanVersion).toBe(2);

    // 保存一条 V1 的记录
    s.saveObservation(obs({ planVersion: 1 }));
    const saved = s.observations[0];
    expect(saved.planVersion).toBe(1);
    expect(s.currentPlanVersion).toBe(2);
  });

  it('编辑旧记录不会把版本改成当前版本', async () => {
    const s = await freshStore();
    s.saveObservation(obs({ planVersion: 1 }));
    s.applyAdjustment(adj());
    const old = s.observations[0];
    // 模拟编辑：只改备注，版本沿用
    s.saveObservation({ ...old, note: '改了备注' });
    expect(s.observations[0].planVersion).toBe(1);
    expect(s.observations[0].note).toBe('改了备注');
  });
});

describe('R17 打印辅助函数', () => {
  it('展开与恢复 details 状态', async () => {
    const { openAllDetails, restoreDetails } = await import('../src/lib/printPrep');
    // 用最小替身模拟 details
    const mk = (open: boolean) => ({ open, isConnected: true }) as unknown as HTMLDetailsElement;
    const d1 = mk(false);
    const d2 = mk(true);
    const root = {
      querySelectorAll: () => [d1, d2],
    } as unknown as ParentNode;

    openAllDetails(root);
    expect(d1.open).toBe(true);
    expect(d2.open).toBe(true);

    restoreDetails();
    expect(d1.open).toBe(false); // 原本折叠的恢复折叠
    expect(d2.open).toBe(true); // 原本展开的保持展开
  });
});
