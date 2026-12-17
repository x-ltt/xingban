import type { KnowledgePost } from './knowledgePosts';

export const EXAMPLE_SHARES: KnowledgePost[] = [
  {
    id: 'sample-school-gate',
    nickname: '小梨妈妈',
    title: '接孩子放学，我给自己留了一个「先不问」的约定',
    body: [
      '接到孩子，我总想马上问「今天学校怎么样？」有一回刚走出校门，他没回答，先把水杯递给我，再指了指路边的小凳子。我这才看到他嘴唇有点干，鞋带也松了。',
      '第二天我把一路想问的话先留着，走到小凳子边才问他：「想喝口水，还是坐一会儿？」他把书包放下，指了指水杯。我帮他拧开盖子，就挨着他坐着。',
      '路过文具店时，他自己提了一句今天用的是蓝色彩笔。还有几天，我们就安静往家走。现在我接孩子时会先看看，他此刻最想做什么。',
    ].join('\n\n'),
    createdAt: '',
    topic: '生活经验',
  },
  {
    id: 'sample-teacher-message',
    nickname: '树树爸爸',
    title: '给老师发消息时，我把建议换成了一句具体的话',
    body: [
      '孩子有时会提到体育课的哨声很响。跟老师发消息前，我想了想哪一刻最容易说明白。我们在一张画出来的操场上指出来，是体育课开始排队等哨声的时候。',
      '我给老师写的是：「体育课排队等哨声时，如果他捂住耳朵，方便请他站到队伍边上看看吗？」也留了一句请老师按当天的场地安排，告诉我哪个位置比较方便。',
      '后来我想聊这件事时，会先问孩子「那个位置听起来怎么样？」如果他暂时不想说，我就等下次有机会再听他讲。对我来说，一次说清一个场景也容易跟老师接上话。',
    ].join('\n\n'),
    createdAt: '',
    topic: '家校沟通',
  },
  {
    id: 'sample-sunday-shoes',
    nickname: '柚子妈妈',
    title: '周末出门前，我们把要带的东西放在同一个地方',
    body: [
      '周六要去公园，我常常穿好鞋才发现水杯放在客厅，纸巾还在柜子里。后来我们在玄关腾出一小块地方，放一个浅篮子，旁边摆上水杯、钥匙和纸巾的照片。',
      '出门前，孩子挑一张照片，把拿到的东西放到篮子里。我找钥匙，他拿水。有一回他把小车也摆进去，我往旁边挪了挪纸巾，请他看看袋子还有多少位置。',
      '今天去公园用这个篮子，下次去图书馆可能会把钥匙的照片换成借书卡。每次我们自己挑要带的东西，然后决定谁拿袋子。',
    ].join('\n\n'),
    createdAt: '',
    topic: '亲子活动',
  },
  {
    id: 'sample-playground-plan',
    nickname: '小松家长',
    title: '滑梯上人多，我们先去看了一圈',
    body: [
      '周末到公园，孩子想去的滑梯排了好几个小朋友。他站在入口往里面看，我把两种走法说给他听：可以在这里等，也可以先沿着旁边的小路走一圈。',
      '他指了指小路，我们就去看了两棵他认识的树。回到路口时，我问还想去滑梯吗。他说想在这边再走一会儿，我就陪他往前走。',
      '回来画小地图时，除了滑梯，他还想标出那两棵树和旁边的长椅。下回去公园，我们可以先让他看看地图上想去哪儿。',
    ].join('\n\n'),
    createdAt: '',
    topic: '生活经验',
  },
  {
    id: 'sample-after-school-handoff',
    nickname: '阿禾妈妈',
    title: '奶奶来接他，我发了一条看得懂的交接消息',
    body: [
      '有一天加班，我请奶奶帮忙接孩子。我原来会一下子把课表、接送点和回家的东西都发给她，等到校门口又担心她没找到自己需要看的那一句。',
      '这一次我最后只发了一条：「在西门旁边的小树下等他。今天黄色袋子里有水杯。回家后问他要先吃点心还是先坐会儿。」孩子放学前也知道奶奶会在那里等。',
      '如果下周还是奶奶去接，我准备请她告诉我，哪条消息有用，还有哪件事得临时打电话说。交接消息也可以随着他们的习惯慢慢变。',
    ].join('\n\n'),
    createdAt: '',
    topic: '家长互助',
  },
  {
    id: 'sample-drawing-turns',
    nickname: '七七爸爸',
    title: '一张纸两支笔，我们轮流添了一条路',
    body: [
      '下雨那天下午，孩子找出一张纸画公交站。我问能不能在旁边加一条路，他把蓝色笔递给我，自己拿着橙色笔等。',
      '我画完一小段就把纸推过去，他给那条路接了一个弯。轮到我时，他指着画里一个空地方说「这里可以有桥」。我就顺着他指的地方画。',
      '后来他想自己画一会儿，我在另一张纸上继续。下回如果他还想一起画，我想让他来定开头画什么、什么时候把纸推过来。',
    ].join('\n\n'),
    createdAt: '',
    topic: '亲子活动',
  },
];

const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'Asia/Shanghai',
});

export function formatKnowledgeDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date);
}

export function shareExcerpt(body: string) {
  const excerpt = body.trim().replace(/\s+/g, ' ');
  return excerpt.length > 74 ? excerpt.slice(0, 74) + '…' : excerpt;
}
