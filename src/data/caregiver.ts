export interface CaregiverCheckin {
  date: string;
  burden: number;
  feelings: string[];
  note: string;
}

export interface ParentPracticeRecord {
  id: string;
  practiceId: string;
  title: string;
  recordedAt: string;
  outcome: 'completed' | 'stopped';
  seconds: number;
  feedback?: string;
  takeaway?: string;
  musicTrack?: string;
}

export interface CaregiverReflection {
  need: string;
  action: string;
  updatedAt: string;
}

export interface CaregiverState {
  checkins: Record<string, CaregiverCheckin>;
  practiceHistory: ParentPracticeRecord[];
  reflection: CaregiverReflection | null;
}

export function emptyCaregiver(): CaregiverState {
  return { checkins: {}, practiceHistory: [], reflection: null };
}

export const CAREGIVER_TEXT_PRACTICES = [
  {
    id: 'notice-now',
    title: '关注当下',
    steps: ['看一件周围的物品。', '留意它的形状或触感，不必闭眼。', '选择继续观察或结束。'],
    source: 'https://www.who.int/publications/i/item/9789240003927',
    sourceLabel: 'WHO 日常压力管理指南',
  },
  {
    id: 'gentle-stretch',
    title: '温和伸展',
    steps: ['在舒服的位置坐好。', '如果愿意，轻轻活动肩膀或手指。', '任何不舒服都可以立即停止。'],
    source: 'https://www.nhs.uk/live-well/exercise/sitting-exercises/',
    sourceLabel: 'NHS 坐姿活动',
  },
  {
    id: 'daily-resources',
    title: '整理当日资源',
    steps: ['想一件今天已经完成的小事。', '写下一个今天可用的资源。', '选择一件可以暂缓的事。'],
    source: 'https://www.nhs.uk/every-mind-matters/supporting-others/helping-others/',
    sourceLabel: 'NHS 照顾他人时也照顾自己',
  },
  {
    id: 'people-to-ask',
    title: '记录可求助的人',
    steps: ['想一个愿意听你说话的人。', '想想希望对方提供什么帮助。', '是否联系对方由你决定。'],
    source: 'https://www.nhs.uk/every-mind-matters/supporting-others/helping-others/',
    sourceLabel: 'NHS 照顾他人时也照顾自己',
  },
  {
    id: 'self-kindness',
    title: '简短自我关怀',
    steps: ['留意此刻的感受，不必评价。', '对自己说一句温和的话。', '选择一件能让自己舒服的小事。'],
    source: 'https://www.who.int/publications/i/item/9789240003927',
    sourceLabel: 'WHO 日常压力管理指南',
  },
  {
    id: 'plan-a-break',
    title: '安排休息',
    steps: ['找一个可休息的时间。', '选择安静坐着或一项轻松活动。', '允许计划按实际情况改变。'],
    source: 'https://www.nhs.uk/every-mind-matters/supporting-others/helping-others/',
    sourceLabel: 'NHS 照顾他人时也照顾自己',
  },
] as const;
