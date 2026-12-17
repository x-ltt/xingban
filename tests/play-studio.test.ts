import { describe, expect, it } from 'vitest';
import { mergeFamily, parseFamily, cloneData } from '../src/family/data';
import { emptyFamily, type Method } from '../src/family/model';
import { extract, itinerary, suggestions } from '../src/family/play/journey';
import { archive, makeWork, keep, forget, workSchema } from '../src/family/play/works';
import { begin, blankIsland, newStory, visit } from '../src/family/play/session';
import { choices, describe as tell } from '../src/family/play/story';
import { freePlace } from '../src/family/play/placement';

describe('家庭预演只整理明说的信息', () => {
  it('日常行程中区分时间、伙伴、物件和支持', () => {
    expect(extract('后天傍晚和奶奶坐公交车去海洋馆，带上小毛巾，可以先在门口休息')).toEqual({
      when: '后天傍晚',
      who: '奶奶',
      how: '坐公交车',
      where: '海洋馆',
      bring: '小毛巾',
      support: '可以先在门口休息',
    });
  });
  it('改口后不复用前一位接送人的交通方式', () => {
    const draft = extract('明天妈妈开车去超市，改成爸爸带我去天文馆，带水，改成牛奶');
    expect(draft).toMatchObject({ when: '明天', who: '爸爸', where: '天文馆', how: '', bring: '牛奶' });
    expect(itinerary(draft).join('')).not.toMatch(/妈妈|超市|开车|带上 · 水/);
  });
  it('临时换地点保留没有改动的时间', () => {
    expect(extract('周六上午去自然博物馆，改去新街书店')).toMatchObject({
      when: '周六上午',
      where: '新街书店',
    });
  });
  it('否定、疑问与未确定不能当成肯定', () => {
    expect(itinerary(extract('妈妈不来了，不去商场，坐地铁吗？时间不确定，不带小车'))).toEqual([]);
    expect(extract('可能去新社区图书馆，家人还没定')).toMatchObject({ where: '', who: '' });
  });
  it('地点中的车站不是交通方式，带孩子不是随身物件', () => {
    expect(extract('周日爸爸带孩子去新汽车站')).toEqual({
      when: '周日',
      who: '爸爸',
      where: '新汽车站',
      bring: '',
      how: '',
      support: '',
    });
  });
  it('只展示有效且情境匹配的做法，不自动写入预演', () => {
    const method = {
      scene: '医院',
      aliases: ['诊所'],
      status: 'active',
      cue: '陪我',
      expiresOn: null,
    } as unknown as Method;
    const facts = extract('明天去海滨诊所');
    const items = suggestions(
      [
        method,
        { ...method, status: 'disabled' },
        { ...method, status: 'unconfirmed' },
        { ...method, expiresOn: '2026-01-01' },
        { ...method, scene: '车站', aliases: [] },
      ],
      facts,
      '2026-01-02',
    );
    expect(items).toEqual([{ match: '诊所', m: method }]);
    expect(facts.support).toBe('');
  });
});

describe('本机作品边界', () => {
  it('新增物件避开已有物件和码头，双人合作保留左右顺序', () => {
    const { pieces } = blankIsland();
    for (const ratio of [0.8, 2, 4]) {
      const next = freePlace(pieces, ratio);
      expect(pieces.every((p) => Math.hypot((p.x - next.x) * ratio, p.y - next.y) > 10)).toBe(true);
      expect(Math.hypot((next.x - 49) * ratio, next.y - 74)).toBeGreaterThan(12);
      expect(freePlace(pieces, ratio, 'left').x).toBeLessThan(freePlace(pieces, ratio, 'right').x);
    }
  });
  it('原版本家庭解析不新增空字段；有作品的家庭不能被外来备份视作空库', () => {
    const original = emptyFamily();
    expect(parseFamily(original)).toEqual(original);
    keep(original, makeWork('测试', { note: '这条只留在本机' }));
    expect(mergeFamily(original, emptyFamily()).ownFamily).toBe(false);
  });
  it('作品去重、冲突提示和删除标记在合并时生效', () => {
    const f = emptyFamily(),
      work = makeWork('岛', { island: blankIsland() });
    keep(f, work);
    keep(f, work);
    const backup = cloneData(f);
    expect(mergeFamily(f, backup).duplicates).toBe(1);
    archive(backup)[0].title = '另一版';
    expect(mergeFamily(f, backup).conflicts).toBe(1);
    forget(f, work.id);
    expect(archive(mergeFamily(f, backup).data)).toHaveLength(0);
    expect(() => parseFamily({ ...f, keepsakes: [work] })).toThrow();
  });
  it('拒绝任意图片、脚本媒体和越界标记，接受本机样例', () => {
    const w = visit(0);
    expect(workSchema.safeParse({ ...w, art: 'https://site.example/track' }).success).toBe(false);
    expect(workSchema.safeParse({ ...w, voice: 'data:text/html;base64,AAAA' }).success).toBe(false);
    const photo = { src: '/town/bag.webp', spots: [{ x: 23, y: 23, label: '帮忙' }] };
    expect(workSchema.safeParse({ ...w, photo }).success).toBe(true);
    photo.spots[0].x = 500;
    expect(workSchema.safeParse({ ...w, photo }).success).toBe(false);
  });
  it('二维码仅识别公开枚举，不接收私人内容或越界输入', () => {
    for (const n of ['visit99', 'visit-2', 'visit1&who=private', 'hello', 'mail'])
      expect(begin(undefined, n).page).toBe('map');
    expect(begin(undefined, 'visit1').trip?.trip?.where).toBe('车站');
    expect(begin(undefined, 'visit1').trip?.trip?.who).toBe('');
  });
  it('活动用作品副本，改动不能污染原作或另一个会话', () => {
    const w = makeWork('岛屿', { island: blankIsland() });
    const play = begin(w, null);
    play.island.likes.push(8);
    play.island.pieces = [];
    expect(w.island!.likes).toEqual([]);
    expect(begin(w, null).island.pieces.length).toBeGreaterThan(0);
  });
  it('根据显式兴趣选主物件，故事回退后可以重走其他分支', () => {
    const s = newStory({ ...blankIsland(), likes: [5] });
    expect(s.thing).toBe(5);
    expect(s.place).toBe(2);
    for (const event of ['找不到了', '想一起玩', '想歇一会'] as const) {
      s.event = event;
      const lines = new Set<string>();
      for (let n = 0; n < 8; n++) {
        s.path = [n % 2, (n >> 1) & 1, (n >> 2) & 1];
        lines.add(tell(s).join(''));
        expect(choices(s)).toHaveLength(0);
        s.path.pop();
        expect(choices(s)).toHaveLength(2);
      }
      expect(lines.size).toBe(8);
    }
  });
});
