import { TOWN_STORY_ADDITIONS } from './townStoryAdditions';

export type TownTheme = 'speak' | 'route' | 'wait';

export interface TownCard {
  id: string;
  activityId: string;
  branch?: string;
  phrase: string;
  theme: TownTheme;
  items?: string[];
  shared: boolean;
  invited?: boolean;
}

export interface TownSupport {
  destination: string;
  contact: string;
  timing: string;
  visible: boolean;
}

export interface TownObservation {
  id: string;
  cardId: string | null;
  activityId: string;
  title: string;
  phrase: string;
  note: string;
  observedAt: string;
  support: string;
  destination?: string;
  contact?: string;
}

export interface TownState {
  support: TownSupport;
  supportPhrase: string;
  branches: Record<string, string>;
  cards: TownCard[];
  recommended: string;
  observations: TownObservation[];
  station: unknown;
  bag: unknown;
  bagDraft: { phrase: string; theme: 'route'; items: string[] } | null;
}

interface TownBranch {
  icon: string;
  label: string;
  title: string;
  text: string;
  phrase: string;
  theme: TownTheme;
}

export interface TownActivity {
  id: string;
  path: string;
  title: string;
  image: string;
  routineScene?: string;
  libraryOnly?: boolean;
  place: string;
  summary: string;
  cue: string;
  coach: string;
  placeInLife: string;
  branches: Record<string, TownBranch>;
  type: 'story' | 'bag' | 'rail' | 'routine' | 'trail' | 'draw' | 'rhythm';
}

export interface TownStory extends Omit<TownActivity, 'id' | 'path' | 'type'> {
  playPath?: string;
  alt: string;
  intro: string;
  hotspots: { branch: string; label: string; left: number; top: number }[];
}

export function emptyTown(): TownState {
  return {
    support: { destination: '', contact: '体育老师', timing: '', visible: false },
    supportPhrase: 'directions',
    branches: {},
    cards: [],
    recommended: '',
    observations: [],
    station: null,
    bag: null,
    bagDraft: null,
  };
}

export function townSupportPhrases(support: TownSupport): Record<string, string> {
  return {
    directions: support.destination
      ? '老师，能指给我看' + support.destination + '怎么走吗？'
      : '老师，能告诉我体育课在哪里上吗？',
    accompany: '老师，可以陪我过去吗？',
    pause: '我想在这里等一下。',
  };
}

export const TOWN_STORIES: Record<string, TownStory> = {
  sport: {
    title: '体育课换地方了',
    image: '/town/school.webp',
    place: '学校里',
    summary: '看看新通知，选一个你想试的办法。',
    alt: '操场下雨了，小禾站在走廊，老师和课程通知都在里面',
    intro: '雨突然大了。操场上不了课了，走廊贴了一张新通知。小禾想知道接下来去哪儿。',
    cue: '体育课今天换地方了。',
    coach: '家长当老师，说一句「体育课今天换地方了」。请孩子选要先看通知、问一句，还是在门边等一下。',
    placeInLife: '在哪里遇到地点变化？孩子选了哪个办法？',
    hotspots: [
      { branch: 'notice', label: '看通知', left: 36, top: 34 },
      { branch: 'teacher', label: '找老师', left: 64, top: 52 },
    ],
    branches: {
      notice: {
        icon: 'route',
        label: '看走廊的通知',
        title: '找到新场地了',
        text: '通知上说，今天的体育课改到一楼活动室。你可以先看一下去活动室的路。',
        phrase: '我想先看一下怎么走。',
        theme: 'route',
      },
      teacher: {
        icon: 'speak',
        label: '去问问老师',
        title: '老师指了指走廊另一头',
        text: '老师会告诉你新场地，也可以带你走一段。',
        phrase: '老师，今天体育课在哪儿上？',
        theme: 'speak',
      },
      wait: {
        icon: 'wait',
        label: '在门口等一下',
        title: '可以先在门边等一下',
        text: '你可以等老师过来再问，也可以让身边熟悉的人陪你去看通知。',
        phrase: '我想先在这里等一下。',
        theme: 'wait',
      },
    },
  },
  rain: {
    title: '放学下雨了',
    image: '/town/rain.webp',
    place: '出门和路上',
    summary: '找到能等家长的地方，想好怎么说。',
    alt: '下雨的校门口，小禾和老师站在屋檐下',
    intro: '放学了，校门口突然下起大雨。小禾站在屋檐下，想知道在哪儿等来接他的家长。',
    cue: '下雨了，今天在有屋檐的地方等。',
    coach: '和孩子在简图上圈出一个熟悉的雨天等候点。换一个地点，再让孩子用卡说说自己在哪儿等。',
    placeInLife: '孩子在哪儿等？用了什么办法让家长知道？',
    hotspots: [{ branch: 'where', label: '问等候点', left: 77, top: 43 }],
    branches: {
      where: {
        icon: 'route',
        label: '看看在哪儿等',
        title: '等候点就在屋檐下',
        text: '值班老师指给小禾看今天的等候点，小禾可以和老师一起过去。',
        phrase: '老师，我可以在哪里等家长？',
        theme: 'route',
      },
      umbrella: {
        icon: 'speak',
        label: '问问能不能借伞',
        title: '在屋檐下问一句',
        text: '老师可以陪小禾看看值班室有没有备用伞。他们先在屋檐下等。',
        phrase: '可以帮我看看哪里能借伞吗？',
        theme: 'speak',
      },
      call: {
        icon: 'speak',
        label: '请老师联系家长',
        title: '请老师把地点告诉家长',
        text: '小禾和老师确认在哪里等，再请老师把地点告诉家长。',
        phrase: '能帮我告诉家长，我在哪里等吗？',
        theme: 'speak',
      },
    },
  },
  join: {
    title: '我想加入他们',
    image: '/town/join.webp',
    place: '学校里',
    summary: '想一起画，还是先看看？都可以。',
    alt: '操场上几个孩子正用粉笔画一条彩色小路',
    intro: '操场上，两个同学正用粉笔画一条彩色小路。小禾也拿着一支粉笔，想过去看看。',
    cue: '我们想先把这条路画完。',
    coach:
      '扮演同学说「我们先画完这一段」或「你想帮我们画拐弯吗」。留一点时间，让孩子选等一会儿、看一看，还是自己画。',
    placeInLife: '当时同学在玩什么？孩子选了哪种参与方式？',
    hotspots: [{ branch: 'ask', label: '问同学', left: 54, top: 51 }],
    branches: {
      ask: {
        icon: 'speak',
        label: '问能不能一起画',
        title: '你可以问下一段',
        text: '同学说还差最后一个转弯。小禾可以问，等他们画完这一段，下一段能不能一起画。',
        phrase: '下一段我可以一起画吗？',
        theme: 'speak',
      },
      watch: {
        icon: 'wait',
        label: '在旁边看一会儿',
        title: '先看看他们怎么画',
        text: '小禾看到小路从蓝线转到黄线。他可以看一会儿，再决定要不要问。',
        phrase: '我想先在旁边看一会儿。',
        theme: 'wait',
      },
      own: {
        icon: 'route',
        label: '去画自己想画的',
        title: '自己也能画一条路',
        text: '小禾选了一块空地，画了一条去小车站的路。他可以邀请别人，也可以自己画完。',
        phrase: '我想先自己画一条路。',
        theme: 'route',
      },
    },
  },
  quiet: {
    title: '走廊有点吵',
    image: '/town/quiet.webp',
    place: '学校里',
    summary: '试试请老师陪你去安静一点的地方。',
    alt: '下课的走廊里有些人，小禾站在一处安静角落旁',
    intro: '下课了，走廊里一下子多了很多声音。小禾旁边有老师，还有一处人少一点的地方。',
    cue: '想先在旁边停一下，还是换个地方？',
    coach: '一起找两个可以停一下的地方，请孩子选一个。他可以说出来，也可以试着出示卡，请你陪着过去。',
    placeInLife: '孩子在哪儿表示太吵？什么样的帮助让他觉得舒服？',
    hotspots: [],
    branches: {
      move: {
        icon: 'speak',
        label: '请老师陪我换个地方',
        title: '先到人少的地方',
        text: '老师陪小禾去约好的安静处。小禾想继续时，可以再和老师说。',
        phrase: '这里有点吵，可以陪我去安静一点的地方吗？',
        theme: 'speak',
      },
      point: {
        icon: 'route',
        label: '请老师指给我看',
        title: '看看接下来往哪走',
        text: '走廊里说话听不清，老师可以指给小禾看接下来要去的门。',
        phrase: '我这儿听不清，能指给我看吗？',
        theme: 'route',
      },
      pause: {
        icon: 'wait',
        label: '人少一点再走',
        title: '在一旁等一会儿',
        text: '小禾和老师在一旁等走廊里的人少一些，再一起过去。',
        phrase: '我想先在旁边等一下。',
        theme: 'wait',
      },
    },
  },
  ...TOWN_STORY_ADDITIONS,
};

const bagInfo = {
  title: '出门前，书包带什么？',
  image: '/town/bag.webp',
  place: '出门和路上',
  summary: '选场景、装书包，留下你的清单。',
  cue: '今天要出门了，我们看看你想带什么。',
  coach:
    '照着孩子自己做的清单一起找物品。家长可以指位置、帮忙打开柜子，或者把孩子选的东西放在容易拿到的地方。',
  placeInLife: '孩子按清单找到了哪些东西？如果有帮忙，是在哪一步？',
  branches: {},
};

const stationInfo = {
  title: '一起搭个小车站',
  image: '/town/train.webp',
  place: '一起动手',
  summary: '摆轨道、转方向，看看小车会跑哪条路。',
};

export const TOWN_ACTIVITIES: TownActivity[] = [
  ...Object.entries(TOWN_STORIES).map(([id, story]) => ({
    ...story,
    id,
    path: story.playPath ?? '/child-space/story/' + id,
    type: 'story' as const,
  })),
  {
    id: 'routine',
    type: 'routine',
    path: '/child-space/routine',
    title: '我来排顺序',
    image: '/town/routine-pictures.png',
    place: '家里',
    summary: '拖着图卡排出先后，带走一张自己的顺序卡。',
    cue: '你想先做哪一件？',
    coach: '把孩子排好的顺序卡放在要用的地方，先让孩子看图或指下一步。',
    placeInLife: '孩子在哪件事上看了图卡？哪一步还想有人帮忙？',
    branches: {},
  },
  {
    id: 'trail',
    type: 'trail',
    path: '/child-space/trail',
    title: '给点点带路',
    image: '/town/school.webp',
    place: '学校里',
    summary: '拖着点点去找通知、问老师或找个地方歇一下。',
    cue: '想先到哪儿？我陪你去。',
    coach: '和孩子选一个熟悉的地点，用地图或一张照片指给孩子看。',
    placeInLife: '孩子选择了哪个办法？身边的人怎么回应？',
    branches: {},
  },
  {
    id: 'draw',
    type: 'draw',
    path: '/child-space/draw',
    title: '画画接力',
    image: '/town/join.webp',
    place: '一起动手',
    summary: '手指画一笔，点点就跟着你画。',
    cue: '你先画，我等你画完再接一笔。',
    coach: '玩过屏幕后可以拿纸和笔轮流画，让孩子决定画什么、什么时候停。',
    placeInLife: '孩子用什么方式把这一回合交给家人？',
    branches: {},
  },
  { ...bagInfo, id: 'bag', path: '/child-space/bag', type: 'bag' },
  {
    ...stationInfo,
    id: 'rail',
    path: '/child-space/rail',
    type: 'rail',
    cue: '你想先试哪一条路？',
    coach: '让孩子选一种搭法，试跑后一起看看小车停在哪里，再商量下一块怎么放。',
    placeInLife: '一起玩的过程中，孩子提出了什么办法？',
    branches: {},
  },
  {
    id: 'rhythm',
    type: 'rhythm',
    path: '/child-space/play',
    title: '节奏接力',
    image: '/media/course-taking-turns.png',
    place: '一起动手',
    summary: '你拍一下，点点拍一下，轮流接着拍。',
    cue: '你想先来，还是我先来？',
    coach: '先跟孩子的动作或声音接一下，留一点时间让他决定要不要继续。',
    placeInLife: '孩子选了哪一种舒服的玩法？你们怎么交替？',
    branches: {},
  },
  {
    id: 'echo',
    type: 'rhythm',
    path: '/child-space/play?echo=duet',
    title: '点点跟我拍',
    image: '/media/tambourine-painted.png',
    place: '一起动手',
    summary: '你拍几下，点点会照着你的节奏接回来。',
    cue: '等我跟你拍完，再由你来。',
    coach: '在同一张桌上找两个软垫。孩子拍一小段，你跟着拍回来，然后等他发起下一次。',
    placeInLife: '孩子用什么节奏开始，又用什么动作请人接上？',
    branches: {},
  },
  {
    id: 'groceries',
    type: 'routine',
    path: '/child-space/routine?scene=groceries',
    title: '把买来的东西收好',
    image: '/town/home-activity-pictures.png',
    routineScene: 'groceries',
    place: '家里',
    summary: '拖动苹果、牛奶和绘本，把它们放到对的地方。',
    cue: '你想先帮哪一样东西找到家？',
    coach: '先看看家里真正用的果篮、冰箱和书架，让孩子选一件能拿的东西，陪他找到合适的位置。',
    placeInLife: '孩子放好哪一样？他是看图找到的，还是请家人帮忙的？',
    branches: {},
  },
  {
    id: 'draw-together',
    type: 'draw',
    path: '/child-space/draw?mode=together',
    title: '同一张纸画下去',
    image: '/town/borrow-pencils.png',
    place: '一起动手',
    summary: '你画一段，点点从最后一笔接出一个小弯。',
    cue: '你想在我画完的这里接着画吗？',
    coach: '用两支不同颜色的笔和同一张纸。孩子先画，等他示意后，从他的线末尾接一点。',
    placeInLife: '孩子怎么把这一笔交给你，又怎样回来接？',
    branches: {},
  },
  {
    id: 'conduct',
    type: 'rhythm',
    path: '/child-space/play?echo=signal',
    title: '我来当小指挥',
    image: '/town/train.webp',
    place: '一起动手',
    summary: '按住让点点走，松手让点点停。',
    cue: '你给信号，我照着让车走或停。',
    coach: '拿一辆小车或用手指代替。照孩子发出的走、停信号回应，然后让孩子决定是否交换角色。',
    placeInLife: '孩子用什么信号让家人停？家人有没有及时接住？',
    branches: {},
  },
  {
    id: 'snack',
    type: 'routine',
    path: '/child-space/routine?scene=snack',
    title: '给点心摆桌子',
    image: '/town/home-activity-pictures.png',
    routineScene: 'snack',
    place: '家里',
    summary: '把餐垫、盘子和餐巾排好，一会儿照着摆。',
    cue: '你愿意摆哪一样？我把它给你。',
    coach: '在准备点心时先让孩子选一件好拿的餐具，摆放位置可以用指图或示范一小步来说明。',
    placeInLife: '今天孩子摆了哪一件？下一次想继续负责哪件？',
    branches: {},
    libraryOnly: true,
  },
  {
    id: 'bedtime',
    type: 'routine',
    path: '/child-space/routine?scene=bedtime',
    title: '睡前的小顺序',
    image: '/town/routine-pictures.png',
    routineScene: 'bedtime',
    place: '家里',
    summary: '给刷牙、换睡衣和看故事排个顺序。',
    cue: '这张图做过了，你想看看哪一张？',
    coach: '照家里真实的晚间安排摆图，孩子可以选先做哪件或在哪一步请你帮忙。',
    placeInLife: '哪张图孩子看懂了？他在哪里想有人搭把手？',
    branches: {},
    libraryOnly: true,
  },
  {
    id: 'rhythm-story',
    type: 'rhythm',
    path: '/child-space/play?echo=story',
    title: '给故事配节奏',
    image: '/town/rain.webp',
    place: '一起动手',
    summary: '挑小雨或火车，用鼓点或亮点演下一段。',
    cue: '你拍的小雨是什么样？我照着接一小段。',
    coach: '和孩子一起选图，听或看孩子怎么起拍，再照着接回来。',
    placeInLife: '孩子怎么开始和结束这段故事？',
    branches: {},
    libraryOnly: true,
  },
];

export const TOWN_GAMES = TOWN_ACTIVITIES.filter((item) => item.type !== 'story' && !item.libraryOnly);

export function townActivity(id: string): TownActivity | undefined {
  return TOWN_ACTIVITIES.find((item) => item.id === id);
}
