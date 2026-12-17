import { describe, expect, it } from 'vitest';
import {
  extract,
  itinerary,
  inspectJourney,
  spokenStep,
  backdropFor,
  neutral,
} from '../src/family/play/journey';
import { begin, blankIsland, newStory } from '../src/family/play/session';
import { describe as story, interests } from '../src/family/play/story';
import { makeWork, workSchema, archive, keep, forget } from '../src/family/play/works';
import { emptyFamily, expressionOptions } from '../src/family/model';
import { parseFamily } from '../src/family/data';
import { CHILD_COURSE_CARDS } from '../src/data/courses';

describe('家庭体验复验', () => {
  it.each([
    ['周末我和爷爷不去游泳馆了，在家读绘本。', '游泳馆'],
    ['下周暂时不考虑去图书馆', '图书馆'],
    ['明天没有去医院的安排', '医院'],
    ['暂不前往车站', '车站'],
    ['奶奶说不用再去活动中心了', '活动中心'],
    ['明天去诊所这件事推迟了', '诊所'],
    ['明天坐地铁去科技馆，行程延期了。', '科技馆|地铁'],
    ['原来乘轮船去海岛，现在取消行程。', '轮船|海岛'],
    ['明天不是妈妈来接，换成姑姑。', '妈妈'],
    ['下午外公陪我去美术馆，叔叔没空不来。', '叔叔'],
    ['今天去学校的安排取消了。', '学校'],
    ['先别去动物园，改为在家休息。', '动物园|去在家'],
    ['如果风小就去野餐。', '野餐'],
    ['明天去游乐园吗？', '游乐园'],
  ])('不把不确定或取消事项当成事实 · %s', (input, forbidden) => {
    const { facts, warnings } = inspectJourney(input);
    expect(warnings.length).toBeGreaterThan(0);
    expect(itinerary(facts).join('')).not.toMatch(new RegExp(forbidden));
  });
  it('否定另一人或另一件东西不抹掉确定事实', () => {
    expect(extract('下午爷爷接我，爸爸今天不来。').who).toBe('爷爷');
    expect(extract('阿姨带我去书店，妈妈不去。')).toMatchObject({ where: '书店', who: '阿姨' });
    expect(extract('带上帽子和水壶，不要带积木。').bring).toBe('帽子、水壶');
    expect(extract('明天就待在家，不出门。')).toMatchObject({ where: '在家', when: '明天', how: '' });
    expect(extract('原来去展览馆，改去公园。').where).toBe('公园');
  });
  it('送去和接回、不同地点不能跨事件合并', () => {
    for (const input of ['明早奶奶送我去幼儿园，放学后爸爸接我。', '周日先去海边，再去买书。']) {
      const result = inspectJourney(input);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(itinerary(result.facts)).toEqual([]);
    }
  });
  it('原话有来源，标签不直接朗读，未知地点不指向海边', () => {
    const { facts, sources } = inspectJourney('周四和姐姐去市图书馆，带上借书证。');
    expect(sources.who).toContain('姐姐');
    expect(itinerary(facts).map(spokenStep)).toEqual([
      '时间是周四。',
      '和姐姐一起。',
      '带上借书证。',
      '去市图书馆',
    ]);
    for (const place of ['理发店', '学校', '图书馆', '海洋馆', '']) expect(backdropFor(place)).toBe(neutral);
    expect(backdropFor('沙滩')).toBe(7);
    expect(expressionOptions.quiet).not.toMatch(/地方|离开/);
  });
  it('不同作品不隐式共享画与声音', () => {
    const state = begin(undefined, undefined);
    state.post.art = 'post';
    state.illustration.voice = 'story';
    expect(state.illustration.art).toBe('');
    expect(state.post.voice).toBe('');
    expect(state.calm.art).toBe('');
  });
  it('家庭录音只允许固定提示，无任意文本或其他作品内容', () => {
    const item = makeWork('熟悉的声音', {
      voice: 'data:audio/webm;base64,YWJj',
      prompt: expressionOptions.help,
    });
    const data = emptyFamily();
    keep(data, item);
    expect(archive(parseFamily(data))[0].prompt).toBe(expressionOptions.help);
    expect(workSchema.safeParse({ ...item, prompt: '任意私密话语' }).success).toBe(false);
    expect(workSchema.safeParse({ ...item, story: newStory(blankIsland()) }).success).toBe(false);
    forget(data, item.id);
    expect(archive(parseFamily(data))).toHaveLength(0);
  });
  it('孩子听到具体的短句，保留成人指导', () => {
    const steps = CHILD_COURSE_CARDS.flatMap((c) => c.steps);
    expect(steps).toHaveLength(92);
    for (const step of steps) {
      expect(step.child).not.toMatch(/自然机会|原有方式|成人|演练|参与|模仿|沟通方式/);
      expect(step.child.length).toBeGreaterThan(3);
      expect(step.adult).toBeTruthy();
    }
  });
  it('所有可选角色和物品的故事保持图文含义，不假称已送达', () => {
    for (const lead of [11, 4, 2, 8])
      for (const thing of interests)
        for (const event of ['找不到了', '想一起玩', '想歇一会'] as const)
          for (let path = 0; path < 8; path++) {
            const lines = story({
              ...newStory(blankIsland()),
              lead,
              thing,
              event,
              path: [path & 1, (path >> 1) & 1, path >> 2],
            });
            expect(lines).toHaveLength(4);
            expect(lines.join('')).not.toMatch(/小兔找不到小兔|接住了钢琴|家人听到了|留在了画里|undefined/);
          }
  });
});
