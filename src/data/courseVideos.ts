export const COURSE_VIDEO_TOPICS = [
  { id: 'daily', label: '生活自理' },
  { id: 'communication', label: '沟通与相处' },
  { id: 'rhythm', label: '音乐与节奏' },
  { id: 'feelings', label: '情绪与感受' },
] as const;

export type CourseVideoTopic = (typeof COURSE_VIDEO_TOPICS)[number]['id'];

interface CourseVideo {
  id: string;
  topic: CourseVideoTopic;
  title: string;
  summary: string;
  duration: string;
  cover: string;
  bvid: string;
  source: string;
  activityId: string;
  activityPath?: string;
  activityTitle: string;
  activityAction: string;
  activitySummary: string;
  parentTip: string;
  courseCode: string;
}

export const COURSE_VIDEOS: readonly CourseVideo[] = [
  {
    id: 'schoolbag',
    topic: 'daily',
    title: '整理书包',
    summary: '看看书本和文具怎么分类，再把书包装好。',
    duration: '6:00',
    cover: '/town/bag.webp',
    bvid: 'BV1fr4y1E75T',
    source: '小学劳动教育微课《整理书包》 · 东莞市南城阳光第一小学（片源署名）',
    activityId: 'bag',
    activityTitle: '出门三步清单',
    activityAction: '打开出门三步清单',
    activitySummary: '选东西、装进包、一起检查。',
    parentTip: '让孩子照着清单自己装包，检查时再问一句「还差什么？」。',
    courseCode: 'C02-A01',
  },
  {
    id: 'desk',
    topic: 'daily',
    title: '整理自己的课桌',
    summary: '看看怎样把桌上的学习用品分开收好。',
    duration: '6:48',
    cover: '/town/classroom-choices.png',
    bvid: 'BV1AMUnBEErh',
    source: '劳动微课《整理课桌》 · 哔哩哔哩「婵伊伊」',
    activityId: 'routine',
    activityPath: '/child-space/routine?scene=tidy',
    activityTitle: '我的东西有个家',
    activityAction: '去摆一张整理图卡',
    activitySummary: '选一件要收的东西，用图卡排好顺序。',
    parentTip: '请孩子先挑一样常用文具，和他商量放在哪里最方便拿。',
    courseCode: 'C02-A03',
  },
  {
    id: 'ask-for-help',
    topic: 'communication',
    title: '请你帮个忙',
    summary: '看看同学遇到困难时，怎样说清自己需要什么帮助。',
    duration: '10:32',
    cover: '/town/borrow-pencils.png',
    bvid: 'BV1se411n75U',
    source: '小学语文《口语交际：请你帮个忙》 · 执教马煦海 · 哔哩哔哩「51备课」',
    activityId: 'trail',
    activityPath: '/child-space/trail?scene=borrow',
    activityTitle: '借我一支彩笔',
    activityAction: '试试怎么借彩笔',
    activitySummary: '在美术桌前试一句借笔的话，也可以做成图卡。',
    parentTip: '拿孩子喜欢的文具试一次。可以用说话、指一指或出示卡片提出请求。',
    courseCode: 'C01-A05',
  },
  {
    id: 'clap',
    topic: 'rhythm',
    title: '跟着拍一拍',
    summary: '看看怎样用拍手和身体动作打一小段节奏。',
    duration: '2:52',
    cover: '/media/course-taking-turns.png',
    bvid: 'BV1eM41197de',
    source: '小学音乐微课《蜗牛与黄鹂鸟》',
    activityId: 'echo',
    activityTitle: '点点跟我拍',
    activityAction: '和点点拍一轮',
    activitySummary: '你先拍一小段，点点会接回来。',
    parentTip: '让孩子选声音或安静的玩法，他拍完后你接一下，再等他决定下一轮。',
    courseCode: 'C03-A02',
  },
  {
    id: 'music-line',
    topic: 'rhythm',
    title: '看旋律跑起来',
    summary: '听《时间像小马车》，跟着画面上的旋律线走一走。',
    duration: '0:57',
    cover: '/town/train.webp',
    bvid: 'BV1Hw411N78h',
    source: '小学音乐《时间像小马车》旋律线 · 哔哩哔哩「音乐老师来小聚」',
    activityId: 'rhythm-story',
    activityTitle: '给故事配节奏',
    activityAction: '给小火车配节奏',
    activitySummary: '用鼓点或亮点，给你的火车配一段开动的节奏。',
    parentTip: '可以跟着画面用手指划，或者让孩子自选拍几下，再照着接回来。',
    courseCode: 'C03-A03',
  },
  {
    id: 'name-feelings',
    topic: 'feelings',
    title: '认识不同的心情',
    summary: '跟齐宝和志宝认识生活里会遇到的不同心情。',
    duration: '2:38',
    cover: '/town/quiet.webp',
    bvid: 'BV1y3411b7f7',
    source: '《齐宝和志宝的情绪小故事》第一集 · 齐志社会工作服务中心',
    activityId: 'quiet',
    activityTitle: '我想找个安静角',
    activityAction: '选一个舒服的地方',
    activitySummary: '选你想歇一下的地方，把想说的话做成卡片。',
    parentTip: '孩子想聊时可以问「你有过这样的感觉吗？」给他指图、说话或暂时不回答的空间。',
    courseCode: 'C04-A02',
  },
  {
    id: 'pause-first',
    topic: 'feelings',
    title: '着急时先停一停',
    summary: '看看手表弄丢后，故事里的朋友怎样停一停再商量。',
    duration: '3:19',
    cover: '/town/rain.webp',
    bvid: 'BV11q4y1m7fd',
    source: '《齐宝和志宝的情绪小故事》第六集《保持冷静的心态》 · 齐志社会工作服务中心',
    activityId: 'quiet',
    activityTitle: '我可以说暂停',
    activityAction: '试做一张暂停卡',
    activitySummary: '想休息一下时，可以指给家人看这张卡。',
    parentTip: '和孩子约好一个可以暂停的信号，看见信号时先停下来，再问要不要帮忙。',
    courseCode: 'C04-A01',
  },
];
