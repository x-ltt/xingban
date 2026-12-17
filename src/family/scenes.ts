import type { SceneId } from './world';
type Destination = Exclude<SceneId, 'map' | 'desk'>;
type Spot = { label: string; icon: string; x: number; y: number; action: Action };
type Conversation = { title: string; line: string; choices: [string, Action][] };
type Action =
  | keyof typeof talks
  | 'desk'
  | 'water'
  | 'fish'
  | 'pause'
  | 'slide'
  | 'pass'
  | 'close'
  | 'apple'
  | 'orange'
  | 'plain'
  | 'leave'
  | 'direction'
  | 'accompany'
  | 'later'
  | 'watch'
  | 'refuse'
  | 'joinNow'
  | 'buy'
  | 'invite';
export const talks = {
  mail: {
    title: '点点的来信',
    line: '想带些什么出门？书包在屋里的桌子上。',
    choices: [
      ['进屋看看', 'desk'],
      ['先在院子玩', 'close'],
    ],
  },
  teacher: {
    title: '老师说',
    line: '操场还是湿的，今天我们去体育馆上课。',
    choices: [
      ['可以带我去吗？', 'accompany'],
      ['怎么走？', 'direction'],
      ['我想先坐一下', 'sit'],
    ],
  },
  notice: {
    title: '体育课换地方了',
    line: '原来去操场，现在去体育馆。',
    choices: [
      ['问问老师', 'teacher'],
      ['在旁边等一等', 'sit'],
    ],
  },
  sit: {
    title: '长椅在这里',
    line: '可以坐一会儿，想继续的时候再告诉我。',
    choices: [
      ['先休息', 'pause'],
      ['再看看', 'close'],
    ],
  },
  clerk: {
    title: '店员说',
    line: '想找什么？我可以帮忙。',
    choices: [
      ['挑水果', 'fruit'],
      ['想要牛奶', 'milk'],
      ['我先看看', 'leave'],
    ],
  },
  fruit: {
    title: '挑水果',
    line: '你想带走哪一样？',
    choices: [
      ['苹果', 'apple'],
      ['橙子', 'orange'],
      ['都不买', 'leave'],
    ],
  },
  milk: {
    title: '想要的口味卖完了',
    line: '草莓牛奶卖完了，架子上还有原味的。',
    choices: [
      ['换成原味', 'plain'],
      ['问问明天有吗', 'later'],
      ['今天不买了', 'leave'],
    ],
  },
  sold: {
    title: '店员说',
    line: '我还不知道什么时候到货。',
    choices: [
      ['下次再来', 'leave'],
      ['换成原味', 'plain'],
    ],
  },
  join: {
    title: '小伙伴问',
    line: '我们在传球，你想一起玩吗？',
    choices: [
      ['我也想玩', 'joinNow'],
      ['我先看看', 'watch'],
      ['现在不想玩', 'refuse'],
    ],
  },
  ask: {
    title: '一起看鱼',
    line: '想怎么邀请家人？',
    choices: [
      ['一起看鱼好吗？', 'invite'],
      ['我想自己看', 'close'],
    ],
  },
} as const;
export function conversation(key: keyof typeof talks): Conversation {
  const { title, line, choices } = talks[key];
  return { title, line, choices: choices.map(([label, action]) => [label, action]) };
}
type Scene = { intro: string; spots: Spot[]; phrases: string[] };
export const scenes: Record<Destination, Scene> = {
  home: {
    intro: '到家啦，想先做什么？',
    spots: [
      { label: '看看信', icon: 'letter', x: 17, y: 81, action: 'mail' },
      { label: '进屋收书包', icon: 'bag', x: 41, y: 74, action: 'desk' },
      { label: '浇花', icon: 'water', x: 85, y: 88, action: 'water' },
    ],
    phrases: ['我想自己装。', '请帮我扶住书包。', '我想等一下再出门。'],
  },
  change: {
    intro: '雨停了，操场还是湿的。',
    spots: [
      { label: '问老师', icon: 'knowledge', x: 19, y: 82, action: 'teacher' },
      { label: '看操场', icon: 'school', x: 47, y: 73, action: 'notice' },
      { label: '坐一会儿', icon: 'pause', x: 84, y: 84, action: 'sit' },
    ],
    phrases: ['老师，今天去哪里上课？', '我能坐着等吗？', '你可以陪我一起走吗？'],
  },
  rest: {
    intro: '在这里慢慢来。',
    spots: [
      { label: '坐一坐', icon: 'pause', x: 26, y: 87, action: 'sit' },
      { label: '看小鱼', icon: 'water', x: 78, y: 89, action: 'fish' },
    ],
    phrases: ['我想安静一会儿。', '请你坐在我旁边。', '我们去看看小鱼吧。'],
  },
  play: {
    intro: '点一下球，或拖给小伙伴。',
    spots: [
      { label: '滚小球', icon: 'ball', x: 16, y: 68, action: 'slide' },
      { label: '一起玩', icon: 'collab', x: 79, y: 82, action: 'join' },
    ],
    phrases: ['我可以一起玩吗？', '我想先看一会儿。', '我不想玩了。'],
  },
  shop: {
    intro: '到小店啦，想看看什么？',
    spots: [
      { label: '挑水果', icon: 'shop', x: 17, y: 88, action: 'fruit' },
      { label: '买牛奶', icon: 'bag', x: 51, y: 70, action: 'milk' },
      { label: '问店员', icon: 'knowledge', x: 82, y: 78, action: 'clerk' },
    ],
    phrases: ['我想买一个苹果。', '我想换一种。', '谢谢，今天不买了。'],
  },
};
export type { Action, Conversation, Destination };
