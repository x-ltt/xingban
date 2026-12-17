import { describe, expect, it } from 'vitest';
import { TOWN_STORIES } from '../src/data/town';
import { highlightedVoyage, voyageFor, voyages } from '../src/family/voyageGraph';
import { bays, sailPosition, seaLayout, waterPoint, waterRoute, type Layout } from '../src/family/seaLayout';

describe('生活表达的关系', () => {
  it('每种表达都有原始分支、岛屿和课程，所有故事原话均可到达', () => {
    const source = Object.entries(TOWN_STORIES).flatMap(([id, story]) =>
      Object.keys(story.branches).map((key) => id + '.' + key),
    );
    const stops = voyages.flatMap((route) => route.stops);
    expect(new Set(stops.map((stop) => stop.edge))).toEqual(new Set(source));
    for (const stop of stops) {
      expect(stop.option.phrase).toBe(TOWN_STORIES[stop.id].branches[stop.branch].phrase);
      expect(stop.island?.activities.map((item) => item.id)).toContain(stop.id);
      expect(stop.courses.length).toBeGreaterThan(0);
      expect(voyageFor(stop.id, stop.branch)).toBeDefined();
    }
  });
  it('同一意图跨场景查找，不把所有同岛活动当成匹配', () => {
    const route = highlightedVoyage('break')!;
    expect(route.activities).toContain('queue');
    expect(route.activities).toContain('zipper');
    expect(route.activities).not.toContain('bedtime');
    expect(route.islands).toContain('home');
    expect(route.islands).toContain('rest');
    expect(highlightedVoyage('__proto__')).toBeUndefined();
    expect(voyageFor('queue', 'seat')?.id).toBe('break');
  });
});
describe('海面航行', () => {
  it('横屏、竖屏和桌面都有独立的泊位', () => {
    expect(seaLayout(360, 600)).toBe('tall');
    expect(seaLayout(568, 155)).toBe('strip');
    expect(seaLayout(1280, 680)).toBe('wide');
  });
  it('转弯经过岛间水路，末点停在码头，原地点击不产生无效坐标', () => {
    for (const layout of Object.keys(bays) as Layout[]) {
      const bay = bays[layout];
      for (const dock of Object.values(bay.islands)) {
        const path = waterRoute(layout, bay.start, dock.pier);
        expect(sailPosition(path, 0, 1)).toEqual(bay.start);
        expect(sailPosition(path, 1, 1)).toEqual(dock.pier);
        expect(sailPosition([dock.pier, dock.pier], 0.5, 2)).toEqual(dock.pier);
      }
      const [x, y] = waterPoint(layout, -400, 700);
      expect(x).toBeGreaterThan(0);
      expect(y).toBeLessThan(100);
    }
  });
});
