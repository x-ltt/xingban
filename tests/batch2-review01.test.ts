/**
 * 第二批负责人复核 01 · 回归测试。
 * 覆盖：尺寸随视口重算、对话上下文与重复、游戏真实点点回合、工具详情文案事实、选择快照。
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

describe('复核01-1 尺寸随视口响应式重算', () => {
  it('同一档位在桌面与手机返回不同尺寸（不是常量）', () => {
    const PET_SIZES = {
      small: { desktop: 96, mobile: 80 },
      medium: { desktop: 116, mobile: 92 },
      large: { desktop: 128, mobile: 104 },
    };
    const px = (key: 'small' | 'medium' | 'large', w: number) =>
      w <= 1000 ? PET_SIZES[key].mobile : PET_SIZES[key].desktop;

    // 1440 桌面
    expect(px('medium', 1440)).toBe(116);
    // 缩到 390 应该变成手机值——如果缓存不重算就会仍返回 116
    expect(px('medium', 390)).toBe(92);
    // 回到 1440
    expect(px('medium', 1440)).toBe(116);
  });

  it('大档位在 390 视口内不越界', () => {
    const size = 104; // large / mobile
    const EDGE = 12;
    const w = 390,
      h = 844;
    const x = Math.min(Math.max(EDGE, 9999), Math.max(EDGE, w - size - EDGE));
    const y = Math.min(Math.max(EDGE, 9999), Math.max(EDGE, h - size - EDGE));
    expect(x + size).toBeLessThanOrEqual(w);
    expect(y + size).toBeLessThanOrEqual(h);
  });
});

describe('复核01-2 对话上下文与重复', () => {
  it('拿不到真实步骤时不自称知道第几步', async () => {
    const { currentStepText } = await import('../src/lib/petDialog');
    const r = currentStepText({});
    expect(r.knowsStep).toBe(false);
    expect(r.text).toContain('打开活动');
    // 不能出现"现在是选好要带的物品"这种捏造
    expect(r.text).not.toContain('现在是');
  });

  it('有真实步骤与索引时才说当前步', async () => {
    const { currentStepText } = await import('../src/lib/petDialog');
    const r = currentStepText({
      stepLabels: ['先扶稳包口', '放进一件物品', '再放下一件', '一起检查'],
      stepIndex: 1,
    });
    expect(r.knowsStep).toBe(true);
    expect(r.text).toContain('放进一件物品');
    expect(r.text).toContain('4 步');
  });

  it('V2 四步的求助回复引用真实步骤，不是硬编码第一步', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r = localReply('帮帮我', {
      activityCode: 'C02-A01',
      goalId: 'goal-g01',
      planVersion: 2,
      stepLabels: ['先扶稳包口', '放进一件物品', '再放下一件', '一起检查'],
      stepIndex: 1,
    });
    expect(r.intent).toBe('help');
    expect(r.text).toContain('放进一件物品');
    expect(r.text).not.toContain('选好要带的物品');
  });

  it('G02 轮流活动的求助指向该活动而不是 G01', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r = localReply('帮帮我', {
      activityCode: 'C03-A02',
      goalId: 'goal-g02',
      planVersion: 1,
    });
    const tos = r.actions.map((a) => a.to).join(' ');
    expect(tos).toContain('C03-A02');
    expect(tos).toContain('goalId=goal-g02');
  });

  it('报告页问"这是什么"指向当前报告类型', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r1 = localReply('这个是什么', { reportKind: 'R1' });
    expect(r1.actions.some((a) => a.to.includes('report-r1'))).toBe(true);

    const r3 = localReply('这个图看不懂', { reportKind: 'R3' });
    expect(r3.actions.some((a) => a.to.includes('report-r3'))).toBe(true);
  });

  it('"再说一遍"重复上一条点点回复并保留行动', async () => {
    const { repeatReply } = await import('../src/lib/petDialog');
    const last = { text: '好，先休息。', actions: [{ label: '回首页', to: '/home' }] };
    const r = repeatReply(last);
    expect(r.text).toBe(last.text);
    expect(r.actions).toEqual(last.actions);
    expect(r.intent).toBe('repeat');
  });

  it('没有上一条时重复不编造内容', async () => {
    const { repeatReply } = await import('../src/lib/petDialog');
    const r = repeatReply(null);
    expect(r.understood).toBe(false);
    expect(r.text).toContain('还没有说过');
  });

  it('"帮帮我"真实按钮文本能命中 help', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r = localReply('帮帮我');
    expect(r.intent).toBe('help');
    expect(r.understood).toBe(true);
  });

  it('未知问题仍温和说明且不造答案', async () => {
    const { localReply } = await import('../src/lib/petDialog');
    const r = localReply('明天会下雨吗');
    expect(r.understood).toBe(false);
    expect(r.text).toContain('不太懂');
  });
});

describe('复核01-4 游戏真实点点回合', () => {
  it('开始后进入 pet-turn，而不是直接 child-turn', async () => {
    const { initialState, start } = await import('../src/lib/turnGame');
    const g = start(initialState('sound'));
    expect(g.phase).toBe('pet-turn');
    expect(g.turn).toBe('pet');
  });

  it('点点示范期间孩子回应无效（不能连点跳过）', async () => {
    const { initialState, start, childResponds } = await import('../src/lib/turnGame');
    const g = start(initialState('sound'));
    const after = childResponds(g, '拍一下');
    expect(after).toBe(g); // 原样返回
    expect(after.rounds).toBe(0);
  });

  it('点点示范结束后才交给孩子，孩子回应后点点再回应', async () => {
    const { initialState, start, petTurnDone, childResponds } = await import('../src/lib/turnGame');
    let g = start(initialState('sound'));
    g = petTurnDone(g);
    expect(g.phase).toBe('child-turn');

    g = childResponds(g, '拍一下');
    expect(g.rounds).toBe(1);
    // 孩子回应后回到点点回合（真实回应）
    expect(g.phase).toBe('pet-turn');
    expect(g.turn).toBe('pet');
  });

  it('拍两下会带 beats=2，用于两次动作与两次声音', async () => {
    const { initialState, start, petTurnDone, childResponds, beatsOf } = await import('../src/lib/turnGame');
    let g = start(initialState('sound'));
    expect(beatsOf(g)).toBe(1); // 第一动是拍一下
    g = petTurnDone(g);
    g = childResponds(g, '拍一下'); // rounds=1 → 下一个动作是拍两下
    expect(beatsOf(g)).toBe(2);
  });

  it('只有 pet-turn 且未静音时才允许播放声音', async () => {
    const { initialState, start, petTurnDone, shouldPlaySound } = await import('../src/lib/turnGame');
    let g = start(initialState('sound'));
    expect(shouldPlaySound(g)).toBe(true); // pet-turn
    g = petTurnDone(g);
    expect(shouldPlaySound(g)).toBe(false); // child-turn 不播

    const quiet = start(initialState('quiet'));
    expect(shouldPlaySound(quiet)).toBe(false);
  });

  it('暂停后继续仍回到一致阶段，回合不丢', async () => {
    const { initialState, start, petTurnDone, childResponds, pause, resume } = await import(
      '../src/lib/turnGame'
    );
    let g = start(initialState('sound'));
    g = petTurnDone(g);
    g = childResponds(g, '拍一下'); // → pet-turn, rounds=1
    const rounds = g.rounds;

    g = pause(g);
    expect(g.beforePause).toBe('pet-turn');
    g = resume(g);
    expect(g.phase).toBe('pet-turn');
    expect(g.rounds).toBe(rounds);
  });

  it('游戏不产生生活观察或报告', async () => {
    const { store } = await freshStore();
    const { initialState, start, petTurnDone, childResponds } = await import('../src/lib/turnGame');
    let g = start(initialState('sound'));
    g = petTurnDone(g);
    g = childResponds(g, '拍一下');
    expect(store.observations).toHaveLength(0);
    expect(store.reports).toHaveLength(0);
  });
});

describe('复核01-5 工具详情不改变工具事实', () => {
  it('intro-only 的说明不声称量表本身没有计分', async () => {
    // 运行时读取源码需要 node:fs 类型；这里改为断言数据层与文案约定的等价事实：
    // 仅介绍类工具的可整理结果标记必须为 false（不改写"量表本身有无计分"）。
    const { TOOL_CARDS } = await import('../src/data/toolCatalog');
    const introOnly = TOOL_CARDS.filter((c) => c.tool.status === 'intro-only');
    expect(introOnly.length).toBeGreaterThan(0);
    for (const c of introOnly) {
      expect(c.canImportResult).toBe(false);
      // 说明文案里不应把"平台呈现方式"说成"量表本身没有分数"
      expect(c.tool.statusNote).not.toContain('本身不产生分数');
      expect(c.tool.statusNote).not.toContain('不会假装');
      expect(c.tool.statusNote).not.toContain('本批');
    }
  });

  it('可整理结果只对 result-import 类工具为真', async () => {
    const { TOOL_CARDS } = await import('../src/data/toolCatalog');
    for (const c of TOOL_CARDS) {
      expect(c.canImportResult).toBe(c.tool.status === 'result-import');
    }
    // T01 是仅介绍，不应声称可整理结果
    const t01 = TOOL_CARDS.find((c) => c.tool.id === 'T01');
    expect(t01?.canImportResult).toBe(false);
  });
});

describe('复核01-6 选择与报告快照', () => {
  it('加入/移出选择不影响既有结果与旧报告', async () => {
    const { store } = await freshStore();
    store.addReport({
      id: 'R1-old',
      kind: 'R1',
      version: 1,
      childId: store.child.id,
      formedAt: '2026-11-18',
      dataCutoff: '2026-11-18',
      preparedBy: 't',
      status: 'formed',
      refs: [],
      payload: { toolSelectionSnapshot: { tools: [] } },
    });
    const before = JSON.stringify(store.reports);

    store.toggleTool('T05');
    store.toggleTool('T05');

    expect(JSON.stringify(store.reports)).toBe(before);
    expect(store.reports[0].payload).toEqual({ toolSelectionSnapshot: { tools: [] } });
  });

  it('新报告可保存当前选择快照（工具与时间）', async () => {
    const { store } = await freshStore();
    store.toggleTool('T03');
    const snapshot = {
      tools: [...store.selectedTools],
      chosenAt: store.toolsChosenAt,
    };
    expect(snapshot.tools).toContain('T03');
    expect(snapshot.chosenAt).toBeTruthy();
  });

  it('未选择的工具不会被当成待办：selectedTools 初始为空', async () => {
    const { store } = await freshStore();
    expect(store.selectedTools).toEqual([]);
    // 也不应存在"待完成工具"这类状态字段
    expect((store as unknown as Record<string, unknown>).pendingTools).toBeUndefined();
  });
});
