import { describe, expect, it } from 'vitest';
import { basicPetReply, localReply } from '../src/lib/petDialog';
import { PET_CONTEXT } from '../src/lib/petContext';

describe('点点在本机回答的基础问题', () => {
  const now = new Date('2026-11-18T09:07:00+08:00');

  it('读设备日期和时间，天气与普通对话交给模型', () => {
    expect(basicPetReply('请问今天几号啦？', {}, now)?.text).toMatch(/2026年11月18日.*星期三/);
    expect(basicPetReply('现在几点了？', {}, now)?.text).toContain('09:07');
    expect(basicPetReply('今天济南天气怎么样？', {}, now)).toBeNull();
    expect(basicPetReply('我今天想聊点别的')).toBeNull();
  });

  it('常见的日期问法直接按北京时间回答，跨午夜时也能算对星期', () => {
    const midnight = new Date('2026-11-22T16:06:00Z');
    expect(basicPetReply('点点，你知道今天是星期几吗？', {}, midnight)?.text).toMatch(
      /2026年11月23日.*星期一/,
    );
    expect(basicPetReply('帮我联网查一下明天几号？', {}, midnight)?.text).toMatch(
      /明天.*2026年11月24日.*星期二/,
    );
    expect(basicPetReply('可以告诉我昨天几月几日吗？', {}, midnight)?.text).toMatch(
      /昨天.*2026年11月22日.*星期日/,
    );
    expect(basicPetReply('点点，现在几点几分？', {}, midnight)?.text).toContain('00:06');
    expect(basicPetReply('点点，帮我看看明天济南的天气', {}, midnight)).toBeNull();
  });

  it('从现有课程数据回答标题、适合的活动和筹备状态', () => {
    for (const question of ['「你一下，我一下」要多久？', '有练习轮流的活动吗？', '声音活动在哪儿？']) {
      const reply = basicPetReply(question);
      expect(reply?.text).toContain('约 5—8 分钟');
      expect(reply?.actions[0]?.to).toBe('/courses/C03-A02');
    }
    expect(basicPetReply('一起做声音故事')?.actions[0]?.to).toBe('/courses/C03-A03');
    expect(basicPetReply('请联网查济南有什么活动')).toBeNull();
  });

  it('家长练习跳到独立入口，儿童课程查询不列家长练习', () => {
    expect(basicPetReply('课程库有哪些')?.text).toContain('28 张');
    expect(basicPetReply('把买来的东西收好')?.actions[0]?.to).toBe('/courses/C02-A07');
    expect(basicPetReply('放学回家三件事')?.actions[0]?.to).toBe('/courses/C02-A02');
    expect(basicPetReply('家长支持在哪')?.actions[0]?.to).toBe('/family-support');
    expect(localReply('帮我打开先照顾自己，再回应孩子').actions[0]?.to).toBe('/family-support/practice/act');
    const child = { routePath: '/child-space' };
    expect(basicPetReply('先照顾自己，再回应孩子', child)?.actions).toEqual([]);
  });

  it('能找到真实的报告、设置入口，只按本机记录的日期计数', () => {
    expect(basicPetReply('阶段回顾在哪')?.actions[0]?.to).toBe('/records/report-r3');
    expect(basicPetReply('点点怎么调大小？')?.actions[0]?.to).toBe('/settings');
    const context = { observationDates: ['2026-11-17', '2026-11-18', '2026-11-18'] };
    expect(basicPetReply('今天有记录吗', context, now)?.text).toContain('2 条');
    expect(basicPetReply('我有几条观察', context, now)?.text).toContain('3 条');
    expect(basicPetReply('今天有记录吗', { observationDates: [] }, now)?.text).toContain('0 条');
  });

  it('儿童端就当前活动答步骤，儿童入口和联网查询仍能使用', () => {
    const path = '/child-space/activity/C02-A01';
    const context = {
      routePath: path,
      currentActivityPath: path,
      activityCode: 'C02-A01',
      stepLabels: ['先选物品', '把东西放进包'],
      stepIndex: 1,
    };
    expect(basicPetReply('我忘了下一步', context)?.text).toBe('这一步是「把东西放进包」。');
    expect(basicPetReply('支持计划在哪', context)?.actions).toEqual([]);
    expect(basicPetReply('我想一起玩', context)?.actions[0]?.to).toBe('/child-space/play');
    expect(basicPetReply('我想歇一会儿', context)?.intent).toBe('rest');
    expect(basicPetReply('帮我联网查济南有什么活动', context)).toBeNull();
    expect(PET_CONTEXT(context)).toEqual({ audience: 'child', lead: '我在这儿，想说就说吧。' });
  });

  it('家长卡片仅在活动页有当前步骤时展示进度', () => {
    const context = { routeName: 'home', activityCode: 'C02-A01', stepLabels: ['放进包'] };
    expect(PET_CONTEXT(context).activity?.step).toBeUndefined();
    const run = { ...context, currentActivityPath: '/courses/C02-A01/run', stepIndex: 0 };
    expect(PET_CONTEXT(run).activity).toMatchObject({ step: '放进包', action: { label: '继续这一步' } });
  });
});
