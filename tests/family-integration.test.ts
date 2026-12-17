import { expect, it } from 'vitest';
import { CHILD_COURSE_CARDS } from '../src/data/courses';
import { TOWN_STORIES } from '../src/data/town';
import { familyLink } from '../src/family/activity';
import { emptyFamily, uid, type JournalItem } from '../src/family/model';
import { cloneData, mergeFamily, parseFamily } from '../src/family/data';
import { buildReport } from '../src/family/review';

function entry(): JournalItem {
  return {
    id: uid(),
    topic: 'parent',
    day: '2026-12-12',
    title: 'PRIVATE TITLE',
    source: 'reflection',
    lines: ['PRIVATE WORDS'],
  };
}
it('T35 T38 旧格式补齐空白集合，无声覆盖和重复写入均不可发生', () => {
  const original = emptyFamily();
  const { journal, favoriteCourse, ...old } = original;
  expect(parseFamily(old)).toEqual(original);
  const active = parseFamily(old);
  const backup = cloneData(active);
  active.journal.push(entry());
  backup.journal.push(entry());
  const merged = mergeFamily(active, backup);
  expect(merged.data.journal).toHaveLength(2);
  expect(mergeFamily(merged.data, backup).duplicates).toBe(1);
  expect(mergeFamily(active, emptyFamily()).conflicts).toBeGreaterThan(0);
  const changed = cloneData(active);
  changed.journal[0].lines = ['OTHER'];
  expect(mergeFamily(active, changed).conflicts).toBe(1);
});
it('T30 T41 私密问卷与家长感受不进入报告，删除后从旧备份合并也不恢复', () => {
  const data = emptyFamily();
  data.profile.alias = 'test';
  data.journal.push(entry(), { ...entry(), topic: 'assessment' }, { ...entry(), topic: 'reading' });
  for (const type of ['R1', 'R2', 'R3'] as const) {
    expect(JSON.stringify(buildReport(data, type, []))).not.toContain('PRIVATE');
  }
  const old = cloneData(data);
  data.deleted.push(...data.journal.map((item) => item.id));
  data.journal = [];
  expect(mergeFamily(data, old).data.journal).toEqual([]);
});
it('T43 全部儿童活动匹配家庭小岛中的游戏或情境，无合成演示跳转', () => {
  expect(CHILD_COURSE_CARDS.length).toBeGreaterThan(20);
  for (const activity of CHILD_COURSE_CARDS) {
    expect(activity.presentation).toBeDefined();
    const target = familyLink(activity.presentation!.childPath);
    expect(target.path).toBe('/family/island');
    if (!('query' in target)) throw new Error(activity.code);
    const query = target.query as Record<string, string>;
    if (query.story) expect(Object.hasOwn(TOWN_STORIES, query.story)).toBe(true);
    else expect(['rail', 'bag', 'play', 'trail', 'draw', 'routine']).toContain(query.game);
  }
});
