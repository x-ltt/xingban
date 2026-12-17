import { describe, expect, it } from 'vitest';
import {
  cardItem,
  changesFromText,
  confirmCard,
  copyForNewOccasion,
  editCard,
  isCurrentCard,
  newCard,
  projectAdult,
  projectChild,
  projectHandoff,
  removeOption,
  setField,
} from '../src/family/cards';
import { mergeFamily, parseFamily, putCard, putEvent, removeEvent } from '../src/family/data';
import { emptyFamily, uid } from '../src/family/model';
import {
  buildReport,
  compareObservations,
  newEvent,
  observationDraft,
  saveFormal,
  upsertPlan,
} from '../src/family/review';
import { extractNote } from '../src/family/quickNote';
import { explainConditionDiff, conditionsKeyOf } from '../src/lib/charts';

const date = new Date(2026, 11, 11, 23, 58);
const pack = (name = '出门准备') => ({
  id: uid(),
  planId: 'plan-A',
  goalId: 'shared',
  version: 1,
  childId: '',
  title: name,
  observable: '看看是否有机会放进所需物品',
  adultResponse: '等待',
  activity: '准备出门',
  steps: [cardItem('书'), cardItem('帽子')],
  savedAt: date.toISOString(),
});

describe('童屿首版领域规则', () => {
  it('T01 真正空白，没有从合成数据生成对象或引用', () => {
    const empty = emptyFamily();
    expect(empty.profile).toEqual({ alias: '', wayToCommunicate: '', preferredSupport: '' });
    expect(
      [empty.cards, empty.events, empty.methods, empty.plans, empty.observations, empty.reports].map(
        (value) => value.length,
      ),
    ).toEqual([0, 0, 0, 0, 0, 0]);
    expect(parseFamily(empty)).toEqual(empty);
  });

  it('T05 先改时间，再换陪同人，再置未知，四种输出使用当前字段', () => {
    const initial = newCard('change', date);
    changesFromText(initial, '本来去车站，改去邮局，叔叔陪我，时间是上午，可以看路牌');
    const first = confirmCard(initial, date);
    const second = editCard(first);
    changesFromText(second, '改到下午');
    const current = confirmCard(second, date);
    expect(projectChild(current).speech).toContain('下午');
    expect(projectChild(current).speech).not.toContain('上午');
    expect(current.fields.after).toEqual(first.fields.after);
    const third = editCard(current);
    changesFromText(third, '阿姨陪我');
    expect(projectChild(confirmCard(third, date)).speech).toContain('阿姨');
    expect(projectChild(confirmCard(third, date)).speech).not.toContain('叔叔');
    changesFromText(third, '还没定谁陪');
    const view = confirmCard(third, date);
    const content = JSON.stringify([
      projectChild(view),
      projectAdult(view),
      projectHandoff(view, ['message', 'choices', 'response']),
    ]);
    expect(content).not.toMatch(/叔叔|阿姨|上午/);
    expect(content).toMatch(/邮局.*下午|下午.*邮局/);
    expect(content).toContain('看路牌');
  });

  it('T06 新安排只继承呈现偏好，身份、选项、地点、自由文本和事后事实全部清空', () => {
    const card = newCard('change', date);
    changesFromText(card, '原本去操场，改去体育馆，爷爷陪我，可以跳绳，时间是下午');
    card.methodTip = '旧约定：爷爷在操场等';
    card.mode = 'text';
    const copied = copyForNewOccasion(confirmCard(card, date), new Date(2026, 11, 12, 8));
    changesFromText(copied, '明天放学安排变了');
    const view = confirmCard(copied, date);
    expect(projectChild(view).showPictures).toBe(false);
    expect(projectChild(view).speech).toContain('下一步还没定');
    expect(
      JSON.stringify([
        projectChild(view),
        projectAdult(view),
        projectHandoff(view, ['message', 'choices', 'response']),
      ]),
    ).not.toMatch(/爷爷|操场|体育馆|跳绳|下午|旧约定/);
  });

  it('T06 上次爸爸来接，明天放学变了，接送人地点时间均留空', () => {
    const first = newCard('change', date);
    changesFromText(first, '爸爸来接，改去东门，时间是下午，可以先看书');
    const next = copyForNewOccasion(confirmCard(first), new Date(2026, 11, 12, 8));
    changesFromText(next, '明天放学安排变了');
    const confirmed = confirmCard(next, date);
    expect(confirmed.fields.companion.state).toBe('unknown');
    expect(confirmed.fields.after.state).toBe('unknown');
    expect(confirmed.fields.time.state).toBe('unknown');
    expect(confirmed.options).toEqual([]);
    expect(JSON.stringify(projectHandoff(confirmed, ['message', 'choices', 'response']))).not.toMatch(
      /爸爸|东门|下午|看书/,
    );
  });

  it('T07 删掉重复引用的选项，保留旧卡所有字段与完整引用', () => {
    const card = newCard('change', date);
    changesFromText(card, '改在家，可以搭积木、看书');
    card.methodTip = '留出时间搭积木';
    setField(card, 'unchanged', '搭积木还可以选');
    const old = confirmCard(card, date);
    const later = editCard(old);
    removeOption(later, later.options[0].id);
    const latest = confirmCard(later, date);
    expect(
      JSON.stringify([
        projectChild(latest),
        projectAdult(latest),
        projectHandoff(latest, ['message', 'choices', 'response']),
      ]),
    ).not.toContain('搭积木');
    expect(projectChild(old).speech).toContain('搭积木');
    expect(latest.version).toBe(old.version + 1);
  });

  it('T08 本地零点过后卡片只可历史查看', () => {
    const card = newCard('change', date);
    expect(isCurrentCard(card, new Date(2026, 11, 11, 23, 59, 59))).toBe(true);
    expect(isCurrentCard(card, new Date(2026, 11, 12, 0, 0, 0))).toBe(false);
  });

  it('T17 新日常清单可以复用步骤和图，临时选择和显示结果不进入下一次', () => {
    const start = newCard('daily', date);
    start.steps.unshift(cardItem('手套'));
    start.steps.splice(2, 1);
    start.options.push(cardItem('晚点再做'));
    const next = copyForNewOccasion(confirmCard(start), date);
    expect(next.steps.map((step) => step.label)).toEqual(['手套', '水壶', '雨伞']);
    expect(next.options).toEqual([]);
    expect(next.steps[0].id).not.toBe(start.steps[0].id);
  });

  it.each([
    ['画册没有放好，我指了一下', '画册', 'not-completed', 'gesture'],
    ['颜料装到一半停下', '颜料', 'paused', undefined],
    ['铃铛今天没机会拿', '铃铛', undefined, undefined],
    ['毛衣自己放好了，不对，是叔叔放的', '毛衣', undefined, undefined],
  ])('T19 T20 否定、纠正、暂停与未发生的例句 %s', (text, step, outcome, support) => {
    const actual = extractNote(text, [step]);
    expect(actual.find((fact) => fact.field === 'outcome')?.value).toBe(outcome);
    expect(actual.find((fact) => fact.field === 'support')?.value).toBe(support);
  });

  function observationPair() {
    const family = emptyFamily();
    const plan = { ...pack(), childId: family.childId };
    upsertPlan(family, plan);
    const event = { ...newEvent('daily', date), note: '书装好了。' };
    const other = { ...newEvent('daily', date), note: event.note };
    putEvent(family, event);
    putEvent(family, other);
    const a = observationDraft(family, event, plan, date);
    const b = observationDraft(family, other, plan, date);
    a.steps[0] = { ...a.steps[0], opportunity: 'happened', outcome: 'completed', support: 'gesture' };
    b.steps[0] = { ...b.steps[0], opportunity: 'happened', outcome: 'completed', support: 'none' };
    a.conditions = {
      ...a.conditions,
      materials: '纸|书',
      scene: '家',
      visualSupport: '图片',
      adultResponse: '等待',
      rushed: false,
    };
    b.conditions = { ...a.conditions };
    return { family, plan, event, other, a, b };
  }

  it('T24 一件事重复确认只有一条正式观察，相同内容的另一事件仍是第二条', () => {
    const { family, a, b } = observationPair();
    saveFormal(family, a);
    saveFormal(family, a);
    saveFormal(family, b);
    expect(family.observations.map((entry) => entry.eventId)).toEqual([a.eventId, b.eventId]);
    expect(compareObservations(family.observations)).toMatchObject({
      comparable: true,
      complete: 2,
      independent: 1,
    });
    expect(compareObservations([a, a])).toMatchObject({ comparable: false, complete: 1 });
  });

  it('T25 已发生但结果未知、没机会却填了完成、多种帮助没说明均被拒绝', () => {
    const { family, a } = observationPair();
    a.steps[0].outcome = 'unknown';
    expect(() => saveFormal(family, a)).toThrow('补齐结果');
    a.steps[0].outcome = 'completed';
    a.steps[0].opportunity = 'no-opportunity';
    expect(() => saveFormal(family, a)).toThrow('机会和结果');
    a.steps[0].opportunity = 'happened';
    a.steps[0].support = 'mixed';
    expect(() => saveFormal(family, a)).toThrow('具体用了哪些帮助');
    expect(family.observations).toEqual([]);
    a.steps[0].supportNote = '指书架，同时用短句提示';
    a.steps[1].opportunity = 'happened';
    a.steps[1].outcome = 'paused';
    expect(() => saveFormal(family, a)).not.toThrow();
    expect(compareObservations(family.observations)).toMatchObject({ complete: 1, independent: 0 });
  });

  it.each([
    ['materials', '材料'],
    ['scene', '场景'],
    ['visualSupport', '视觉支持'],
    ['adultResponse', '成人回应'],
    ['rushed', '时间压力'],
    ['stepsVersion', '步骤版本'],
  ] as const)('T26 六项条件单独缺失时定位 %s', (key, label) => {
    const { a, b } = observationPair();
    if (key === 'rushed') b.conditions[key] = null;
    else b.conditions[key] = '';
    expect(compareObservations([a, b])).toMatchObject({ comparable: false, unknownFields: [label] });
  });

  it('T27 家庭、孩子、计划、版本、活动、步骤与场景分别阻止错误分组', () => {
    const { a, b } = observationPair();
    expect(compareObservations([a, b]).comparable).toBe(true);
    for (const changed of [
      { familyId: 'other' },
      { childId: 'other' },
      { planId: 'other' },
      { goalId: 'other' },
      { version: 2 },
      { activity: 'other' },
      { steps: [b.steps[0]] },
    ]) {
      expect(compareObservations([a, { ...b, ...changed }]).comparable).toBe(false);
    }
    b.conditions.scene = '门口|电梯';
    expect(explainConditionDiff(conditionsKeyOf(a.conditions), conditionsKeyOf(b.conditions))).toEqual([
      '场景不同（家 → 门口|电梯）',
    ]);
  });

  it('T28 R1、R2、R3 保存后不会因档案、步骤和快记修订而变动', () => {
    const { family, a, event, plan } = observationPair();
    saveFormal(family, a);
    family.profile.alias = '合成称呼';
    family.reports = [
      buildReport(family, 'R1', [], date),
      buildReport(family, 'R2', [], date),
      buildReport(family, 'R3', [event.id], date),
    ];
    const before = JSON.stringify(family.reports);
    family.profile.alias = '另一个合成称呼';
    upsertPlan(family, { ...plan, id: uid(), version: 2, steps: [cardItem('另外一步')] });
    putEvent(family, {
      ...event,
      note: '后来才核对。',
      facts: [{ subject: '成人', field: 'response', value: '另写的说明', evidence: '', source: '人工确认' }],
    });
    expect(JSON.stringify(family.reports)).toBe(before);
    expect(buildReport(family, 'R3', [event.id], date).summary.join(' ')).toContain('另写的说明');
  });

  it('T30 交接只输出允许的字段，默认空，撤掉项不出现在数据对象', () => {
    const card = newCard('change', date);
    setField(card, 'after', '活动室');
    setField(card, 'reason', 'PRIVATE_MEDICAL');
    card.original = 'PRIVATE_CHAT';
    card.methodTip = 'PRIVATE_NOTE';
    const current = confirmCard(card, date);
    expect(projectHandoff(current, [])).toEqual({
      day: card.day,
      message: [],
      choices: [],
      response: '',
      image: 'none',
    });
    expect(JSON.stringify(projectHandoff(current, ['message']))).not.toMatch(
      /PRIVATE|seriesId|original|confirm/,
    );
    expect(projectHandoff(current, ['message']).message).toEqual(['活动室。']);
  });

  it('T39 同编号不同事实不覆盖当前资料，另一家庭禁止混入', () => {
    const { family, event } = observationPair();
    const modified = {
      ...family,
      events: family.events.map((item) => (item.id === event.id ? { ...item, note: '另外的内容' } : item)),
    };
    expect(mergeFamily(family, modified)).toMatchObject({ conflicts: 1, ownFamily: true, data: family });
    expect(mergeFamily(family, emptyFamily())).toMatchObject({
      conflicts: 1,
      ownFamily: false,
      data: family,
    });
  });

  it('T41 源事件删除以后，正式观察、引用报告和旧备份都不能隐式恢复它', () => {
    const { family, event, a } = observationPair();
    const card = confirmCard(newCard('daily', date));
    putCard(family, card);
    putEvent(family, { ...event, cardId: card.id });
    saveFormal(family, a);
    const report = buildReport(family, 'R3', [event.id]);
    family.reports.push(report);
    const old = parseFamily(family);
    removeEvent(family, event.id);
    const merged = mergeFamily(family, old);
    expect(merged.conflicts).toBe(0);
    expect(merged.data.events.find((entry) => entry.id === event.id)).toBeUndefined();
    expect(merged.data.observations).toEqual([]);
    expect(merged.data.reports).toEqual([]);
    expect(merged.data.cards).toHaveLength(1);
  });
});
