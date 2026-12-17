/**
 * R06 报告快照测试：正文、图表、打印、JSON 必须来自同一个选中版本；
 * 历史版本不随当前状态变化。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { viewFromSnapshot, viewAsDraft, reportJsonOf } from '../src/lib/reportView';
import type { ReportSnapshot, Observation } from '../src/data/demo';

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

const snap = (over: Partial<ReportSnapshot> = {}): ReportSnapshot => ({
  id: 'R3-v1-t',
  kind: 'R3',
  version: 1,
  childId: 'child-demo-01',
  formedAt: '2026-11-15',
  dataCutoff: '2026-11-15',
  preparedBy: '测试',
  status: 'formed',
  refs: [],
  payload: {
    totalObservations: 1,
    domains: [{ domain: '优势兴趣与偏好', status: 'known', summary: '快照里的内容', sources: [] }],
    gaps: ['快照里的缺口'],
  },
  ...over,
});

describe('R06 报告快照冻结', () => {
  let store: Awaited<ReturnType<typeof freshStore>>;

  beforeEach(async () => {
    store = await freshStore();
  });

  it('查看快照时正文来自快照，不来自当前状态', () => {
    const r = snap();
    store.addReport(r);
    const v = viewFromSnapshot(r, 'C-DEMO-01');
    expect(v.fromSnapshot).toBe(true);
    expect(v.isDraft).toBe(false);
    expect(v.domains[0].summary).toBe('快照里的内容');
    expect(v.gaps).toContain('快照里的缺口');
  });

  it('新增观察后再看旧快照，内容不变', () => {
    const r = snap();
    store.addReport(r);
    const before = JSON.parse(JSON.stringify(viewFromSnapshot(r, 'C-DEMO-01')));

    // 增加一条观察（改变当前状态）
    const obs: Observation = {
      id: 'obs-new',
      childId: store.child.id,
      goalId: 'goal-g01',
      planId: 'plan-demo-01',
      planVersion: 1,
      activityCode: 'C02-A01',
      sessionId: null,
      observedAt: '2026-11-17',
      observer: '测试',
      scene: '新场景',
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
    };
    store.saveObservation(obs);

    const after = JSON.parse(JSON.stringify(viewFromSnapshot(r, 'C-DEMO-01')));
    expect(after).toEqual(before);
  });

  it('草稿明确标记，且 JSON 导出包含实际完整内容', () => {
    const v = viewAsDraft({
      kind: 'R3',
      childCode: 'C-DEMO-01',
      dataCutoff: '2026-11-17',
      preparedBy: '测试',
      domains: [{ domain: '沟通与社会互动', status: 'known', summary: '草稿内容', sources: ['X01'] }],
      body: { totalObservations: 3, goalReviews: [{ goalCode: 'G01', completedCount: 2 }] },
      gaps: ['学校资料缺失'],
      appendix: [{ id: 'T02', name: 'ABAS-II', source: '选型表', note: '未提供' }],
      refs: [{ kind: 'planVersion', id: 'plan-demo-01', version: 1 }],
    });
    expect(v.isDraft).toBe(true);
    expect(v.statusText).toContain('尚未形成版本');

    const json = JSON.parse(reportJsonOf(v));
    expect(json._导出范围).toContain('草稿');
    expect(json.report.body.totalObservations).toBe(3);
    expect(json.report.domains).toHaveLength(1);
    expect(json.report.gaps).toContain('学校资料缺失');
    expect(json.report.appendix).toHaveLength(1);
    // 不能只有一句说明
    expect(Object.keys(json.report.body).length).toBeGreaterThan(0);
  });

  it('快照导出的 JSON 与快照内容一致', () => {
    const r = snap();
    store.addReport(r);
    const v = viewFromSnapshot(r, 'C-DEMO-01');
    const json = JSON.parse(reportJsonOf(v));
    expect(json._导出范围).toContain('快照');
    expect(json.report.version).toBe(1);
    expect(json.report.domains[0].summary).toBe('快照里的内容');
  });

  it('新版本形成后，旧版本被标记为 superseded 但内容仍可读', () => {
    const r1 = snap({ id: 'R3-v1-a' });
    store.addReport(r1);
    const r2 = snap({ id: 'R3-v2-b', version: 2, payload: { totalObservations: 5, domains: [], gaps: [] } });
    store.addReport(r2);

    const old = store.reportById('R3-v1-a');
    expect(old?.status).toBe('superseded');
    // 内容仍是旧的
    const v = viewFromSnapshot(old!, 'C-DEMO-01');
    expect(v.domains[0].summary).toBe('快照里的内容');
    expect((v.body as { totalObservations: number }).totalObservations).toBe(1);
  });

  it('切换版本读到的分别是各自冻结内容', () => {
    const r1 = snap({ id: 'R3-v1-a', payload: { totalObservations: 1, domains: [], gaps: ['旧缺口'] } });
    const r2 = snap({
      id: 'R3-v2-b',
      version: 2,
      payload: { totalObservations: 5, domains: [], gaps: ['新缺口'] },
    });
    store.addReport(r1);
    store.addReport(r2);

    const v1 = viewFromSnapshot(store.reportById('R3-v1-a')!, 'C-DEMO-01');
    const v2 = viewFromSnapshot(store.reportById('R3-v2-b')!, 'C-DEMO-01');
    expect((v1.body as { totalObservations: number }).totalObservations).toBe(1);
    expect((v2.body as { totalObservations: number }).totalObservations).toBe(5);
    expect(v1.gaps).toContain('旧缺口');
    expect(v2.gaps).toContain('新缺口');
  });
});
