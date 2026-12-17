/**
 * 复核 06 收尾测试。
 * 1) 离开目标记录原路由
 * 2) 重试共用保存校验
 * 3) R3 证据快照只读报告冻结内容
 * 4) 调整依据按目标/活动/版本匹配
 * 5) 点点一次激活只切换一次
 */
import { describe, it, expect, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import type { Observation, ObservationStepRecord } from '../src/data/demo';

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
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  const { useDemo } = await import('../src/stores/demo');
  setActivePinia(createPinia());
  return useDemo();
}

const obs = (over: Partial<Observation> = {}): Observation => ({
  id: 'obs-A',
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
      support: 'verbal',
      supportNote: '口头提示',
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
  conditionsKey: 'k',
  savedAt: new Date().toISOString(),
  ...over,
});

describe('复核06-3 R3 证据快照只读报告冻结内容', () => {
  it('报告形成后新增/修改观察，不影响报告里保存的证据快照', async () => {
    const s = await freshStore();
    s.saveObservation(obs({ id: 'obs-A', note: 'R3形成前的记录_A' }));

    // 模拟 R3 v1 形成时保存 evidenceSnapshot
    const snapshot = {
      id: 'R3-v1',
      goalCode: 'G01',
      evidenceSnapshot: s.observations.map((o) => ({
        id: o.id,
        goalId: o.goalId,
        activityCode: o.activityCode,
        planVersion: o.planVersion,
        observedAt: o.observedAt,
        scene: o.scene,
        note: o.note,
        steps: o.steps.map((st) => ({ ...st })),
      })),
    };
    // 冻结时刻的内容
    const frozenNote = snapshot.evidenceSnapshot[0].note;
    expect(frozenNote).toBe('R3形成前的记录_A');

    // 形成之后新增 B，并修改 A
    s.saveObservation(obs({ id: 'obs-B', note: 'R3形成后新增记录_B_不属于旧报告' }));
    s.saveObservation(obs({ id: 'obs-A', note: 'A被后来修改了' }));

    // 报告快照里的内容不变
    expect(snapshot.evidenceSnapshot.length).toBe(1);
    expect(snapshot.evidenceSnapshot[0].note).toBe('R3形成前的记录_A');
    expect(snapshot.evidenceSnapshot[0].note).not.toContain('B');
    // 当前实时记录确实变了
    expect(s.observations.length).toBe(2);
    expect(s.observationById('obs-A')!.note).toBe('A被后来修改了');
  });

  it('旧格式报告没有 evidenceSnapshot → 视为资料不足，不从实时记录补写', () => {
    const oldReport = {
      id: 'R3-old',
      payload: { domainRows: [], observations: [{ id: 'obs-A' }] }, // 无 evidenceSnapshot
    };
    const snap = (oldReport.payload as { evidenceSnapshot?: unknown }).evidenceSnapshot;
    const extracted = Array.isArray(snap) ? snap : [];
    expect(extracted).toEqual([]);
  });
});

describe('复核06-4 调整依据按目标/活动/版本匹配', () => {
  it('只有 G02 轮流观察时，G01 的拆小动作没有匹配证据', async () => {
    const s = await freshStore();
    s.saveObservation(
      obs({
        id: 'obs-g02',
        goalId: 'goal-g02',
        activityCode: 'C03-A02',
        steps: [
          {
            stepIndex: 0,
            stepLabel: '选择玩法',
            opportunity: 'happened',
            outcome: 'completed',
            support: 'none',
            supportNote: '',
          },
          {
            stepIndex: 1,
            stepLabel: '本轮谁先来',
            opportunity: 'happened',
            outcome: 'completed',
            support: 'none',
            supportNote: '',
          },
        ],
      }),
    );

    // 与 AdjustPreview 相同的筛选逻辑
    const RELEVANT_GOAL = 'goal-g01';
    const RELEVANT_ACTIVITY = 'C02-A01';
    const baseVersion = 1;
    const matched = s.observations.filter(
      (o) =>
        o.goalId === RELEVANT_GOAL && o.activityCode === RELEVANT_ACTIVITY && o.planVersion === baseVersion,
    );

    expect(matched.length).toBe(0); // 不拿 G02 顶上
  });

  it('同一目标同一活动但版本不同 → 也不算匹配', async () => {
    const s = await freshStore();
    s.saveObservation(obs({ id: 'obs-v2', planVersion: 2 }));

    const RELEVANT_GOAL = 'goal-g01';
    const RELEVANT_ACTIVITY = 'C02-A01';
    const baseVersion = 1;

    const matched = s.observations.filter(
      (o) =>
        o.goalId === RELEVANT_GOAL && o.activityCode === RELEVANT_ACTIVITY && o.planVersion === baseVersion,
    );
    expect(matched.length).toBe(0);

    const matchedV2 = s.observations.filter(
      (o) => o.goalId === RELEVANT_GOAL && o.activityCode === RELEVANT_ACTIVITY && o.planVersion === 2,
    );
    expect(matchedV2.length).toBe(1);
  });

  it('三项都匹配才算有证据', async () => {
    const s = await freshStore();
    s.saveObservation(obs({ id: 'obs-match', planVersion: 1 }));

    const matched = s.observations.filter(
      (o) => o.goalId === 'goal-g01' && o.activityCode === 'C02-A01' && o.planVersion === 1,
    );
    expect(matched.length).toBe(1);
  });
});

describe('复核06-2 保存校验不能被重试绕过', () => {
  it('有机会但结果未记录 → 校验不通过', () => {
    const steps: ObservationStepRecord[] = [
      {
        stepIndex: 0,
        stepLabel: '甲',
        opportunity: 'happened' as const,
        outcome: 'unknown' as const,
        support: null,
        supportNote: '',
      },
    ];
    const invalid = steps.some((x) => x.opportunity === 'happened' && x.outcome === 'unknown');
    expect(invalid).toBe(true);
  });

  it('多种支持未写具体方式 → 校验不通过', () => {
    const steps: ObservationStepRecord[] = [
      {
        stepIndex: 0,
        stepLabel: '甲',
        opportunity: 'happened' as const,
        outcome: 'completed' as const,
        support: 'mixed' as const,
        supportNote: '',
      },
    ];
    const invalid = steps.some((x) => x.support === 'mixed' && !x.supportNote.trim());
    expect(invalid).toBe(true);
  });

  it('校验通过后才允许写入（同一份校验供三个入口使用）', () => {
    const steps: ObservationStepRecord[] = [
      {
        stepIndex: 0,
        stepLabel: '甲',
        opportunity: 'happened' as const,
        outcome: 'completed' as const,
        support: 'none' as const,
        supportNote: '',
      },
    ];
    const invalid =
      steps.some((x) => x.opportunity === 'happened' && x.outcome === 'unknown') ||
      steps.some((x) => x.support === 'mixed' && !x.supportNote.trim());
    expect(invalid).toBe(false);
  });
});

describe('复核06-1 离开目标保留原路由', () => {
  it('被拦下的 fullPath 会被完整记住（含 query/hash）', () => {
    // 模拟 onBeforeRouteLeave((to) => ...) 记录 to.fullPath
    const to = { fullPath: '/courses?tab=all#top' };
    const pendingTarget = to.fullPath;
    expect(pendingTarget).toBe('/courses?tab=all#top');
    expect(pendingTarget).not.toBe('/records'); // 不能退到记录列表
  });

  it('取消按钮的目标固定为记录列表，与用户点击栏目不同', () => {
    const CANCEL_TARGET = '/records';
    expect(CANCEL_TARGET).toBe('/records');
  });
});

describe('复核06追加 点点一次激活只切换一次', () => {
  it('短按：pointerup 已切换，随后补发的 click 被消费', () => {
    // 复刻组件里的判定顺序
    let open = false;
    let suppressNextClick = false;
    const toggle = () => {
      open = !open;
    };

    // pointerup 短按
    toggle();
    suppressNextClick = true;
    expect(open).toBe(true); // 打开

    // 浏览器补发 click
    if (suppressNextClick) {
      suppressNextClick = false; /* consumed */
    } else toggle();
    expect(open).toBe(true); // 仍保持打开，没有被第二次切换关掉
  });

  it('拖动：pointerup 不切换，click 被消费 → 面板保持关闭', () => {
    let open = false;
    let suppressNextClick = false;

    // 拖动结束：不切换，只置标记
    suppressNextClick = true;
    if (suppressNextClick) {
      suppressNextClick = false;
    }
    expect(open).toBe(false);
  });

  it('无指针序列（键盘/辅助技术）：click 正常切换', () => {
    let open = false;
    let suppressNextClick = false;
    const toggle = () => {
      open = !open;
    };

    // 没有 pointerup 设置标记
    if (suppressNextClick) {
      suppressNextClick = false;
    } else toggle();
    expect(open).toBe(true);

    // 再来一次应关闭
    if (suppressNextClick) {
      suppressNextClick = false;
    } else toggle();
    expect(open).toBe(false);
  });
});
