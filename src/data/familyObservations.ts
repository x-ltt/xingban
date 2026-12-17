import type { DomainName } from './tools';

export interface FamilyObservation {
  id: string;
  title: string;
  summary: string;
  instructions: string;
  domain: DomainName;
  art: string;
  questions: { id: string; label: string; shortLabel: string; options: string[] }[];
  nextStep: string;
  activity: { title: string; path: string };
}

export const FAMILY_FINDING_PREFIX = 'family-';

export const FAMILY_OBSERVATIONS: FamilyObservation[] = [
  {
    id: 'getting-ready',
    title: '出门和日常准备',
    summary: '看看孩子能自己做哪一步，什么提示能帮上忙。',
    instructions: '回想最近一次需要带东西出门的时候。按当时发生的情况选，有印象的题就可以记。',
    domain: '生活适应与自主',
    art: '/town/bag.webp',
    questions: [
      {
        id: 'start',
        label: '那次出门准备，孩子是怎么开始的？',
        shortLabel: '开始准备',
        options: [
          '自己想起来开始',
          '看到物品或图片后开始',
          '听到一句提醒后开始',
          '大人陪着做第一步',
          '那次大人先准备好了',
        ],
      },
      {
        id: 'pack',
        label: '孩子把要带的东西放进包时，哪种情况最接近？',
        shortLabel: '把东西装进包',
        options: [
          '自己能放好',
          '照着图或实物放进去',
          '大人说一步，孩子做一步',
          '大人和孩子一起放',
          '那次没有让孩子装包',
        ],
      },
      {
        id: 'check',
        label: '准备离开时，孩子怎么确认东西带齐了？',
        shortLabel: '检查带齐没有',
        options: [
          '自己看了看或说带齐了',
          '照着清单或照片检查',
          '大人问一句后一起检查',
          '大人检查',
          '那次没有检查',
        ],
      },
    ],
    nextStep: '下次出门，留一个孩子可以自己做的环节，有需要时再给提示。',
    activity: { title: '出门前的小准备', path: '/courses/C02-A01' },
  },
  {
    id: 'asking-for-help',
    title: '表达与求助',
    summary: '看看孩子遇到难处时怎么让身边的人知道。',
    instructions:
      '想一想最近一次孩子需要帮忙时发生了什么，比如打不开盒子或找不到想要的东西。选最接近当时的情况。',
    domain: '沟通与社会互动',
    art: '/town/join.webp',
    questions: [
      {
        id: 'signal',
        label: '孩子先用了什么方式表达？',
        shortLabel: '怎么表达',
        options: [
          '用了声音或说话',
          '指过去或做动作',
          '拿来东西或拉大人过去',
          '用了图卡或沟通设备',
          '大人先留意到了',
        ],
      },
      {
        id: 'prompt',
        label: '当时孩子是在什么时候表达的？',
        shortLabel: '什么时候表达',
        options: [
          '大人问之前就表达了',
          '大人等了一会儿后表达',
          '大人问「要帮忙吗」后表达',
          '大人示范怎么表达后跟着做',
          '那次没有看到明确的表达',
        ],
      },
      {
        id: 'response',
        label: '大人当时是怎么回应的？',
        shortLabel: '家长的回应',
        options: [
          '直接回应了孩子的意思',
          '和孩子确认是哪一件事',
          '给了两个选择让孩子指出来',
          '还没弄清孩子需要什么',
        ],
      },
    ],
    nextStep: '遇到类似的情形，顺着孩子习惯的表达方式回应，再和孩子确认需要哪种帮助。',
    activity: { title: '看看沟通支持活动', path: '/courses/C01-A01' },
  },
  {
    id: 'changes',
    title: '变化时的感受',
    summary: '记录一次计划变化，看看孩子怎样接着参与。',
    instructions: '回想最近一次时间、地点或安排有变化的时候。只记看见或听见的情况，也可以先填一题。',
    domain: '情绪、注意与行为',
    art: '/town/school.webp',
    questions: [
      {
        id: 'notice',
        label: '孩子是怎么知道安排变了的？',
        shortLabel: '怎么知道有变化',
        options: ['自己先发现了变化', '听到大人提前说', '看到了新版图片或日程', '到了现场才知道'],
      },
      {
        id: 'reaction',
        label: '知道变化后，孩子做了什么？',
        shortLabel: '孩子的反应',
        options: [
          '接着参与了',
          '问了接下来要做什么',
          '停下来观察了一会儿',
          '表达了想离开或暂停',
          '走开了或表示不参加',
        ],
      },
      {
        id: 'support',
        label: '当时尝试了哪种支持？',
        shortLabel: '当时的支持',
        options: [
          '一起确认新的地点或顺序',
          '给一点时间，等孩子准备好',
          '让孩子选接下来怎么做',
          '一起去安静一点的地方',
          '那次没有额外安排',
        ],
      },
    ],
    nextStep: '用日程或图片一起看看哪里变了、接下来做什么，给孩子一点准备时间。',
    activity: { title: '体育课换地方了', path: '/child-space/story/sport' },
  },
];

export function familyObservationById(id: string): FamilyObservation | undefined {
  return FAMILY_OBSERVATIONS.find((item) => item.id === id);
}
