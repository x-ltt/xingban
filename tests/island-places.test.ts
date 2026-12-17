import { describe, expect, it } from 'vitest';
import { TOWN_ACTIVITIES } from '../src/data/town';
import { islandCatalogue, islandPlaces } from '../src/family/islandPlaces';

describe('生活小岛和清单共用活动目录', () => {
  it('每种浏览方式都包含全部活动，各有一个入口', () => {
    const expected = TOWN_ACTIVITIES.map((item) => item.id).sort();
    for (const index of [islandPlaces, islandCatalogue]) {
      expect(index.flatMap((group) => group.activities.map((item) => item.id)).sort()).toEqual(expected);
      expect(index.every((group) => group.activities.length > 0)).toBe(true);
    }
  });

  it('每座岛都包含和场景相关的日常例子', () => {
    const examples = { home: 'bag', change: 'sport', rest: 'queue', play: 'draw' };
    for (const [place, id] of Object.entries(examples)) {
      expect(islandPlaces.find((group) => group.id === place)?.activities.map((a) => a.id)).toContain(id);
    }
  });
});
