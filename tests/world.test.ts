import { describe, expect, it } from 'vitest';
import {
  emptyBag,
  lagoon,
  placeItem,
  ports,
  routeExample,
  sceneFor,
  shopStories,
  supplies,
} from '../src/family/world';
import { scenes, talks, conversation } from '../src/family/scenes';
import { voyages, highlightedVoyage } from '../src/family/voyageGraph';
import { TOWN_STORIES } from '../src/data/town';

describe('生活群岛', () => {
  it('每个码头都有可以操作的生活场景，外部参数不构造新场景', () => {
    const ids = ports.map((port) => port.id);
    expect(Object.keys(lagoon.islands)).toEqual(ids);
    expect(Object.keys(scenes).sort()).toEqual([...ids].sort());
    for (const id of ids) {
      expect(sceneFor(id)).toBe(id);
      const scene = scenes[id];
      expect(new Set(scene.spots.map((p) => p.label)).size).toBeGreaterThan(1);
      for (const p of scene.spots) expect(p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100).toBe(true);
    }
    for (const value of ['constructor', '__proto__', undefined, ['shop'], 'http://localhost/'])
      expect(sceneFor(value)).toBe('map');
    expect(sceneFor('desk')).toBe('desk');
  });

  it('借用已有故事且每条航线只提出对应的公开示例', () => {
    for (const id of shopStories) expect(Object.hasOwn(TOWN_STORIES, id)).toBe(true);
    for (const topic of voyages) {
      const route = highlightedVoyage(topic.id);
      const examples = ports.flatMap((p) => routeExample(p.id, route) ?? []);
      expect(examples.length).toBeGreaterThan(0);
      for (const e of examples) expect(topic.stops).toContainEqual(e);
      const shop = routeExample('shop', route);
      if (shop) expect(shopStories).toContain(shop.id);
      expect(routeExample('map', route)).toBeUndefined();
    }
    expect(routeExample('home', highlightedVoyage('unknown'))).toBeUndefined();
  });

  it('同一件物品只装一次，未装不能误删其他物品，合上拉链冻结清单', () => {
    const bag = emptyBag();
    for (const item of supplies) {
      placeItem(bag, item.id, false);
      placeItem(bag, item.id, true);
      placeItem(bag, item.id, true);
    }
    expect(bag.items).toEqual([2, 3, 4, 5]);
    placeItem(bag, 3, false);
    bag.closed = true;
    placeItem(bag, 2, false);
    placeItem(bag, 3, true);
    expect(bag.items).toEqual([2, 4, 5]);
    expect(emptyBag().items).toEqual([]);
  });

  it('对话选择相互隔离，售罄后允许不买，保留到货时间未知', () => {
    for (const key of Object.keys(talks) as (keyof typeof talks)[]) {
      const result = conversation(key);
      expect(result.choices.length).toBeGreaterThan(1);
      result.choices.length = 0;
      expect(conversation(key).choices.length).toBeGreaterThan(1);
    }
    expect(conversation('sold').line).toContain('不知道');
    expect(conversation('milk').choices).toContainEqual(['今天不买了', 'leave']);
  });
});
