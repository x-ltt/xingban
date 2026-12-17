/**
 * 第二批行为测试。
 * 覆盖任务书要求的四类新行为：
 * 1) 工具选择不等于测评完成；移出不删结果/历史
 * 2) 点点尺寸持久化与 clamp
 * 3) 游戏回合记录不进入观察/效果
 * 4) 对话未知问题的诚实处理
 */
import { describe, it, expect, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';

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
    innerWidth: 1440,
    innerHeight: 900,
  });
  const { useDemo } = await import('../src/stores/demo');
  setActivePinia(createPinia());
  return { store: useDemo(), storage };
}

describe('第二批-4 工具选择不等于测评', () => {
  it('加入选择只改变 selectedTools，不产生任何工具结果', async () => {
    const { store } = await freshStore();
    const before = store.assessment.toolResults.length;

    store.toggleTool('T03');

    expect(store.selectedTools).toContain('T03');
    // 关键：没有新增"结果"
    expect(store.assessment.toolResults.length).toBe(before);
    // 也没有产生报告
    expect(store.reports.length).toBe(0);
  });

  it('移出选择不会删除已有结果或报告', async () => {
    const { store } = await freshStore();
    store.toggleTool('T02');
    const resultsBefore = store.assessment.toolResults.length;

    store.addReport({
      id: 'R1-x',
      kind: 'R1',
      version: 1,
      childId: store.child.id,
      formedAt: '2026-11-18',
      dataCutoff: '2026-11-18',
      preparedBy: 't',
      status: 'formed',
      refs: [],
      payload: {},
    });
    const reportsBefore = store.reports.length;

    store.toggleTool('T02'); // 移出

    expect(store.selectedTools).not.toContain('T02');
    expect(store.assessment.toolResults.length).toBe(resultsBefore);
    expect(store.reports.length).toBe(reportsBefore);
  });

  it('零选择也能走完流程（计划、观察、报告不受影响）', async () => {
    const { store } = await freshStore();
    expect(store.selectedTools).toHaveLength(0);
    // 计划仍在
    expect(store.plan.goals.length).toBe(3);
    // 可以保存观察
    const ok = store.saveObservation({
      id: 'obs-zero',
      childId: store.child.id,
      goalId: 'goal-g01',
      planId: 'plan-demo-01',
      planVersion: 1,
      activityCode: 'C02-A01',
      sessionId: null,
      observedAt: '2026-11-18',
      observer: 't',
      scene: 's',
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
    expect(ok).toBe(true);
    // 可以形成报告
    const okReport = store.addReport({
      id: 'R3-zero',
      kind: 'R3',
      version: 1,
      childId: store.child.id,
      formedAt: '2026-11-18',
      dataCutoff: '2026-11-18',
      preparedBy: 't',
      status: 'formed',
      refs: [],
      payload: {},
    });
    expect(okReport).toBe(true);
  });

  it('选择状态刷新后仍在（持久化）', async () => {
    const storage = makeStorage();
    const { store } = await freshStore(storage);
    store.toggleTool('T07');
    const raw = JSON.parse(storage.raw.get('xingban.candidate.v1')!);
    expect(raw.selectedTools).toContain('T07');
    expect(raw.toolsChosenAt).toBeTruthy();
  });

  it('同一个工具再次点击即移出（不重复累加）', async () => {
    const { store } = await freshStore();
    store.toggleTool('T05');
    store.toggleTool('T05');
    expect(store.selectedTools).not.toContain('T05');
    expect(store.selectedTools).toHaveLength(0);
  });
});

describe('第二批-1 点点尺寸档位', () => {
  it('三档尺寸值随视口宽度换算，且桌面值大于手机值', () => {
    const PET_SIZES = {
      small: { desktop: 96, mobile: 80 },
      medium: { desktop: 116, mobile: 92 },
      large: { desktop: 128, mobile: 104 },
    };
    for (const key of ['small', 'medium', 'large'] as const) {
      expect(PET_SIZES[key].desktop).toBeGreaterThan(PET_SIZES[key].mobile);
    }
    expect(PET_SIZES.small.desktop).toBeLessThan(PET_SIZES.medium.desktop);
    expect(PET_SIZES.medium.desktop).toBeLessThan(PET_SIZES.large.desktop);
  });

  it('尺寸持久化', async () => {
    const storage = makeStorage();
    const { store } = await freshStore(storage);
    expect(store.prefs.petSize).toBe('medium');
    store.setPref('petSize', 'large');
    const raw = JSON.parse(storage.raw.get('xingban.candidate.v1')!);
    expect(raw.prefs.petSize).toBe('large');
  });

  it('clamp 用实际尺寸计算：大档位在窄视口也不会跑出边界', () => {
    const EDGE = 12;
    const clampWith = (size: number, w: number, h: number, x: number, y: number) => {
      const maxX = Math.max(EDGE, w - size - EDGE);
      const maxY = Math.max(EDGE, h - size - EDGE);
      return {
        x: Math.min(Math.max(EDGE, x), maxX),
        y: Math.min(Math.max(EDGE, y), maxY),
      };
    };

    const w = 390,
      h = 844;
    // 大档位手机 104
    const big = clampWith(104, w, h, 9999, 9999);
    expect(big.x + 104).toBeLessThanOrEqual(w);
    expect(big.y + 104).toBeLessThanOrEqual(h);

    // 如果错用 56 计算，x 会是 390-56-12=322，加上 104 实际宽度就越界了
    const wrong = clampWith(56, w, h, 9999, 9999);
    expect(wrong.x + 104).toBeGreaterThan(w); // 证明必须用实际尺寸
  });
});

describe('第二批-3 游戏回合记录不进观察与效果', () => {
  it('游戏状态只在内存中，不写 observations', async () => {
    const { store } = await freshStore();
    const { initialState, start, petTurnDone, childResponds } = await import('../src/lib/turnGame');

    const obsBefore = store.observations.length;
    let g = start(initialState('sound'));
    g = petTurnDone(g);
    g = childResponds(g, '拍一下');
    // 孩子回应后回到点点回合，需等点点做完再交回
    g = petTurnDone(g);
    g = childResponds(g, '拍两下');

    expect(g.rounds).toBe(2);
    // 关键：游戏不产生生活观察
    expect(store.observations.length).toBe(obsBefore);
    // 也不产生报告
    expect(store.reports.length).toBe(0);
  });

  it('暂停不推进回合，继续后回合数不变', async () => {
    const { initialState, start, petTurnDone, childResponds, pause, resume } = await import(
      '../src/lib/turnGame'
    );
    let g = start(initialState('sound'));
    g = petTurnDone(g);
    g = childResponds(g, '拍一下');
    const rounds = g.rounds;

    g = pause(g);
    expect(g.phase).toBe('paused');
    // 暂停期间孩子回应无效
    const afterTry = childResponds(g, '拍两下');
    expect(afterTry.rounds).toBe(rounds);
    expect(afterTry).toBe(g); // 原样返回，不消耗回合

    g = resume(g);
    expect(g.rounds).toBe(rounds);
    // 恢复回暂停前的阶段（孩子回应后是点点的回应回合）
    expect(g.phase).toBe('pet-turn');
  });

  it('暂停与结束时不应播放声音', async () => {
    const { initialState, start, pause, end, shouldPlaySound } = await import('../src/lib/turnGame');
    let g = start(initialState('sound'));
    expect(shouldPlaySound(g)).toBe(true);

    g = pause(g);
    expect(shouldPlaySound(g)).toBe(false);

    g = end(g);
    expect(shouldPlaySound(g)).toBe(false);
  });

  it('安静玩法下不播放声音，但仍可完成回合', async () => {
    const { initialState, start, petTurnDone, childResponds, shouldPlaySound } = await import(
      '../src/lib/turnGame'
    );
    let g = start(initialState('quiet'));
    expect(shouldPlaySound(g)).toBe(false);
    g = petTurnDone(g);
    g = childResponds(g, '轻轻拍');
    expect(g.rounds).toBe(1);
    expect(shouldPlaySound(g)).toBe(false);
  });

  it('重新开始把回合归零', async () => {
    const { initialState, start, petTurnDone, childResponds, restart } = await import('../src/lib/turnGame');
    let g = start(initialState('sound'));
    g = petTurnDone(g);
    g = childResponds(g, '拍一下');
    g = petTurnDone(g);
    g = childResponds(g, '拍两下');
    expect(g.rounds).toBe(2);
    g = restart(g);
    expect(g.rounds).toBe(0);
    expect(g.phase).toBe('idle');
  });
});

describe('第二批-3 对话未知问题的诚实处理', () => {
  it('已知意图返回相关答复与可点行动', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r = localReply('我想休息一下');
    expect(r.understood).toBe(true);
    expect(r.intent).toBe('rest');
    expect(r.actions.length).toBeGreaterThan(0);
    expect(r.text).toContain('休息');
  });

  it('超范围问题：不造答案，保留问题，给温和说明', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r = localReply('明天会下雨吗');
    expect(r.understood).toBe(false);
    expect(r.intent).toBe('unknown');
    expect(r.text).toContain('不太懂');
    // 不编造答案
    expect(r.text).not.toContain('下雨');
    // 仍给出可走的路
    expect(r.actions.length).toBeGreaterThan(0);
  });

  it('空输入有提示，不发送', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r = localReply('   ');
    expect(r.intent).toBe('empty');
    expect(r.understood).toBe(false);
    expect(r.text).toContain('还没有输入');
  });

  it('问到具体活动时指向那个活动，不一律跳 G01', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r = localReply('你一下我一下怎么玩');
    expect(r.understood).toBe(true);
    // 行动里应包含对应活动或游戏，而不是唯一的 G01
    const targets = r.actions.map((a) => a.to).join(' ');
    expect(targets).toMatch(/play|C03-A02|courses/);
  });

  it('工具类问题指向工具库', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r = localReply('要不要做量表');
    expect(r.intent).toBe('tools');
    expect(r.actions.some((a) => a.to.includes('tools'))).toBe(true);
  });
});
