import type { Story } from './works';
import { scenes } from './journey';
export const toys = [
  '小屋',
  '苹果树',
  '小火车',
  '长椅',
  '小恐龙',
  '望远镜',
  '信箱',
  '向日葵',
  '小汽车',
  '钢琴',
  '画板',
  '小兔',
];
export const interests = [2, 4, 5, 8, 9, 10, 11, 7];
export const favorites = (likes: number[], pool = interests) => [
  ...new Set([...likes.filter((n) => pool.includes(n)), ...pool]),
];
// The action is chosen from the object, never from the position of the option.
const playWith: Record<number, [string, string, string]> = {
  0: ['一起进小屋', '点点轻轻敲了敲门', '一起推开小屋的门'],
  1: ['一起摘苹果', '点点提来了篮子', '一起把苹果放进篮子'],
  2: ['一起铺轨道', '点点搬来一段轨道', '小火车沿着轨道开过来了'],
  3: ['一起坐坐', '点点挪出了一个位置', '一起坐在长椅上'],
  4: ['学恐龙走路', '点点迈了一大步', '小恐龙也跟着走了两步'],
  5: ['一起看远处', '点点调好了望远镜', '一起看远处的云'],
  6: ['一起寄信', '点点拿来一张邮票', '一起把信投进信箱'],
  7: ['一起浇水', '点点拿来小水壶', '水珠挂在向日葵的叶子上'],
  8: ['一起推小车', '点点把小车推了过来', '小汽车慢慢滑过来'],
  9: ['一起弹琴', '点点轻轻按了一个琴键', '一起弹了一小段曲子'],
  10: ['一起画画', '点点画了一条弯弯的线', '一起画了一座小岛'],
  11: ['和小兔打招呼', '点点向小兔挥挥手', '小兔也挥了挥爪子'],
};
export function choices(s: Story): string[] {
  const [first, second] = s.path;
  const [action] = playWith[s.thing];
  if (!s.path.length) {
    if (s.event === '找不到了') return ['一起找找', '先问点点'];
    if (s.event === '想一起玩') return ['邀请点点', action];
    return ['去树下', '去小屋'];
  }
  if (s.path.length === 1) {
    if (s.event === '找不到了') return first ? ['请画个样子', '说说在哪里见过'] : ['看看周围', '沿着脚印找'];
    if (s.event === '想一起玩') return first ? ['你先来', '一起试试'] : ['等一等', '换个玩法'];
    return first ? ['关小灯', '靠着软垫'] : ['听听风', '看看花'];
  }
  if (s.path.length === 2) return [second ? '画下来' : '告诉家人', '留到明天'];
  return [];
}
export function describe(s: Story): string[] {
  const lead = toys[s.lead],
    thing = (s.lead === s.thing ? '另一' + ([4, 11].includes(s.lead) ? '只' : '辆') : '') + toys[s.thing];
  const [, response, together] = playWith[s.thing];
  const beginning =
    s.event === '找不到了'
      ? lead + '找不到' + thing + '了'
      : s.event === '想一起玩'
        ? lead + '想邀请点点' + playWith[s.thing][0]
        : lead + '想歇一会儿';
  const lines = [s.sky + '，在' + scenes[s.place] + '，' + beginning];
  const [a, b, c] = s.path;
  if (a !== undefined) {
    const middle =
      s.event === '找不到了'
        ? ['点点也来帮忙找', '点点说，刚才好像见过它']
        : s.event === '想一起玩'
          ? ['点点还想再想一想', response]
          : ['树荫里凉凉的', '屋里有一盏小灯'];
    lines.push(middle[a]);
  }
  if (b !== undefined) {
    const outcomes =
      s.event === '找不到了'
        ? [
            '看见了，' + thing + '就在旁边',
            '脚印一直通到小屋，' + thing + '在那里',
            '点点画出了' + thing,
            '点点指了指长椅旁的' + thing,
          ]
        : s.event === '想一起玩'
          ? ['点点准备好啦', '它们一起玩起了影子', '轮到' + lead + '了', together]
          : ['风吹得树叶沙沙响', '一朵花慢慢开了', '房间暗了一点', lead + '靠在软软的垫子上'];
    lines.push(outcomes[a * 2 + b]);
  }
  if (c !== undefined)
    lines.push(c ? '明天再接着讲吧' : b ? lead + '想把这一刻画下来' : lead + '想把故事讲给家人听');
  return lines;
}
