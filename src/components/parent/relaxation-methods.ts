import catalog from './relaxation-catalog.json';

export interface RelaxationStage {
  title: string;
  prompt: string;
  visual?: string;
  tighten?: { title: string; prompt: string };
}

export interface RelaxationMethod {
  key: string;
  subtitle: string;
  mode: string;
  durations: number[];
  default_duration: number;
  overview: string;
  preparation: string[];
  stages: RelaxationStage[];
  stop_instructions: string;
  practice_note: string;
  sources: { label: string; url: string }[];
}

export const RELAXATION_METHODS: RelaxationMethod[] = [
  ...catalog.items,
  {
    key: 'music',
    subtitle: '音乐放松',
    mode: 'music',
    durations: [60, 180, 300],
    default_duration: 180,
    overview: '想歇一歇时，可以选一种顺耳的音色，让自己安静听一会儿。',
    preparation: [],
    stages: [
      { title: '听一段旋律', prompt: '把音量调到听得舒服的大小，留意声音的起落。想歇一会儿时，随时暂停。' },
    ],
    stop_instructions: '',
    practice_note:
      '音乐干预研究观察到了压力相关指标的改善。短时间听音乐的研究结果存在差异，选你当下喜欢的声音，以自己的感受为准。',
    sources: [
      { label: 'de Witte 等 · 音乐干预与压力研究综述', url: 'https://pubmed.ncbi.nlm.nih.gov/31167611/' },
      { label: '2022 · 日常听音乐与短期压力恢复研究综述', url: 'https://pubmed.ncbi.nlm.nih.gov/35714120/' },
    ],
  },
];

export const RELAXATION_TRACKS = [
  {
    id: 'piano',
    style: '柔和钢琴',
    description: '音符疏缓，适合想安静一会儿时。',
    title: 'Meditation Impromptu 01',
    path: '/media/caregiver-soft-piano.mp3',
    source: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100163',
  },
  {
    id: 'slow-beat',
    style: '舒缓节拍',
    description: '钢琴配轻打击乐，有一点流动感。',
    title: 'Dream Culture',
    path: '/media/caregiver-slow-beat.mp3',
    source: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300046',
  },
  {
    id: 'strings',
    style: '轻快拨弦',
    description: '明亮的尤克里里，适合想换换心情时。',
    title: 'Carefree',
    path: '/media/caregiver-carefree.mp3',
    source: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1400037',
  },
] as const;

export const RELAXATION_PRESENTATION: Record<string, { icon: string; description: string }> = {
  breathing: { icon: 'support', description: '给自己几分钟，跟着舒服的节奏呼吸。' },
  grounding: { icon: 'home', description: '用看、听、触摸，把注意带回身边。' },
  mindfulness: { icon: 'star', description: '选一个注意点，慢慢留意此刻的感受。' },
  muscle: { icon: 'pause', description: '留意手、肩膀和下巴放松时的感觉。' },
  music: { icon: 'sound', description: '挑一段喜欢的音色，安静听一会儿。' },
};

export function relaxationMethod(key: string) {
  return RELAXATION_METHODS.find((method) => method.key === key);
}
