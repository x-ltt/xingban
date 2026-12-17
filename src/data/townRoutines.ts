export const ROUTINE_ORDER_LABELS = ['先', '再', '最后'];

interface TownRoutine {
  id: string;
  name: string;
  cards: string[];
  destinations?: { label: string; item: string; hint: string }[];
}

const illustratedRoutines = [
  { id: 'after-school', name: '放学回家', cards: ['放好书包', '洗手', '喝水'] },
  { id: 'tidy', name: '东西归位', cards: ['鞋子放上鞋架', '挂好外套', '书本放上书架'] },
  { id: 'bedtime', name: '睡前准备', cards: ['刷牙', '换睡衣', '选一本故事书'] },
];

export const TOWN_ROUTINES: TownRoutine[] = [
  ...illustratedRoutines,
  { id: 'before-leaving', name: '出门前看看', cards: ['背上书包', '拿水杯', '穿好鞋'] },
  { id: 'snack', name: '给点心摆桌子', cards: ['铺餐垫', '放盘子', '放餐巾'] },
  {
    id: 'groceries',
    name: '把买来的东西收好',
    cards: ['绘本', '苹果', '冷藏鲜奶'],
    destinations: [
      { label: '果篮', item: '苹果', hint: '想一想，苹果可以和别的水果放在哪儿？' },
      { label: '冰箱', item: '冷藏鲜奶', hint: '这盒鲜奶要放在能冷藏的地方。' },
      { label: '书架', item: '绘本', hint: '找一找有别的书的地方。' },
    ],
  },
];

const pictureSheets = [
  { src: '/town/routine-pictures.png', labels: illustratedRoutines.flatMap((routine) => routine.cards) },
  {
    src: '/town/home-activity-pictures.png',
    labels: ['铺餐垫', '放盘子', '放餐巾', '苹果', '冷藏鲜奶', '绘本', '果篮', '冰箱', '书架'],
  },
];
const pictures = new Map(
  pictureSheets.flatMap(({ src, labels }) =>
    labels.map(
      (label, index) =>
        [label, { src, position: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 50 + '%' }] as const,
    ),
  ),
);

const pictureAliases: Record<string, string> = {
  背上书包: '放好书包',
  拿水杯: '喝水',
  穿好鞋: '鞋子放上鞋架',
};

export function routinePicture(label: string) {
  return pictures.get(pictureAliases[label] ?? label);
}
