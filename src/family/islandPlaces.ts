import { TOWN_ACTIVITIES } from '../data/town';

// The map only indexes the public catalogue. Titles, scenes and routes stay in town.ts.
export const islandPlaces = [
  {
    id: 'home',
    name: '在家里',
    hint: '收书包、摆点心、准备睡觉',
    items: ['bag', 'routine', 'snack', 'groceries', 'bedtime', 'zipper'],
  },
  {
    id: 'change',
    name: '安排变了',
    hint: '换个地方，看看怎么走',
    items: ['sport', 'rain', 'new-room', 'instructions', 'trail'],
  },
  {
    id: 'rest',
    name: '歇一歇',
    hint: '排队、找个安静的地方、说不',
    items: ['queue', 'quiet', 'choose', 'wrap-up'],
  },
  {
    id: 'play',
    name: '一起玩',
    hint: '画画、拍节奏、搭车站',
    items: [
      'draw',
      'rail',
      'rhythm',
      'echo',
      'draw-together',
      'conduct',
      'rhythm-story',
      'join',
      'borrow',
      'different-ideas',
    ],
  },
].map(({ items, ...place }) => ({
  ...place,
  activities: items.flatMap((id) => TOWN_ACTIVITIES.filter((item) => item.id === id)),
}));

export const islandCatalogue = [
  { name: '游戏工坊', activities: TOWN_ACTIVITIES.filter((item) => item.type !== 'story') },
  { name: '情境故事', activities: TOWN_ACTIVITIES.filter((item) => item.type === 'story') },
];
