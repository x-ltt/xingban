import { islandPlaces } from './islandPlaces';
import type { highlightedVoyage } from './voyageGraph';
import type { Point } from './seaLayout';

export type PlayMode = 'guided' | 'free' | 'quiet';
export const ports = [
  { id: 'home', name: '温暖家园', hint: '进屋收书包', icon: 'home' },
  { id: 'change', name: '阳光校园', hint: '问老师怎么走', icon: 'school' },
  { id: 'rest', name: '安心花园', hint: '看看小鱼', icon: 'leaf' },
  { id: 'play', name: '伙伴沙滩', hint: '和伙伴传球', icon: 'ball' },
  { id: 'shop', name: '海边小店', hint: '挑选水果', icon: 'shop' },
] as const;
export const destinations = [
  ...ports,
  { id: 'desk', name: '我的书桌', hint: '直接收书包', icon: 'bag' },
] as const;
export type SceneId = (typeof destinations)[number]['id'] | 'map';
export const sceneFor = (query: unknown): SceneId =>
  destinations.find((item) => item.id === query)?.id ?? 'map';
export type Voyage = ReturnType<typeof highlightedVoyage>;

// Coordinate system of the 2:1 painting, independent of physical screen orientation.
export const lagoon = {
  islands: {
    home: { label: [16.5, 38], pier: [30, 43] },
    change: { label: [79, 38], pier: [65, 42] },
    rest: { label: [15, 81], pier: [31, 69] },
    play: { label: [49, 89], pier: [49, 60] },
    shop: { label: [84, 81], pier: [64, 68] },
  } as Record<string, { label: Point; pier: Point }>,
  start: [48, 48] as Point,
  animals: [
    [35, 57],
    [60, 27],
  ] as Point[],
  channel: 48,
};
export function lagoonTarget(x: number, y: number): Point {
  const half = y < 39 ? 11 : 18;
  return [Math.max(48 - half, Math.min(48 + half, x)), Math.max(28, Math.min(61, y))];
}

// Locations index the same public activities as the classic catalogue. A story can
// also be found at a second location, without duplicating its contents in storage.
export const shopStories = ['queue', 'borrow', 'choose'];
export function routeExample(id: SceneId, route: Voyage) {
  if (!route || id === 'map') return;
  const items =
    id === 'desk'
      ? ['zipper']
      : id === 'shop'
        ? shopStories
        : islandPlaces.find((p) => p.id === id)?.activities.map((a) => a.id);
  return route.stops.find((stop) => items?.includes(stop.id));
}

export const supplies = [
  { id: 2, name: '水杯' },
  { id: 3, name: '图书' },
  { id: 4, name: '笔袋' },
  { id: 5, name: '苹果' },
] as const;
export type Supply = (typeof supplies)[number]['id'];
export const nameOf = (id: Supply) => supplies.find((s) => s.id === id)!.name;
export interface BagState {
  items: Supply[];
  closed: boolean;
}
export const emptyBag = (): BagState => ({ items: [], closed: false });
export function placeItem(bag: BagState, item: Supply, inside: boolean) {
  if (bag.closed || bag.items.includes(item) === inside) return;
  if (inside) bag.items.push(item);
  else bag.items.splice(bag.items.indexOf(item), 1);
}
export function noMotion(mode: PlayMode) {
  return (
    mode === 'quiet' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.classList.contains('reduce-motion')
  );
}
