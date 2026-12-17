/** 「具体怎么陪」中的日常情境与示范话术。 */

export type GuideSceneKey =
  | 'barber'
  | 'waiting'
  | 'place_change'
  | 'new_place'
  | 'express_rest'
  | 'activity_end'
  | 'ask_help';

export interface GuideScene {
  key: GuideSceneKey;
  /** 卡片标题：一个具体时刻，不是抽象分类。 */
  title: string;
  /** 这个时刻通常发生什么。 */
  situation: string;
  /** 孩子可能的感觉。用「也许/可能」表述，不做判断。 */
  maybeFeeling: string[];
  /** 可以试着做的具体动作。 */
  canTry: string[];
  /** 容易让事情更难的做法。 */
  avoid: string[];
  /** 可以直接说出口的话。 */
  words: string[];
  /** 事后可以记一句什么（对应「活动记录」里的观察）。 */
  recordHint: string;
}

export const GUIDE_SCENES: GuideScene[] = [
  {
    key: 'barber',
    title: '去理发店，推子一响就不肯坐',
    situation: '孩子不愿坐理发椅时，先停下核对声音、围布、靠近头部的动作和身体是否舒服，不凭这一表现猜原因。',
    maybeFeeling: ['推子声音有点刺，也许贴着耳朵很难受', '被围布裹住，可能觉得动不了', '不知道什么时候结束'],
    canTry: [
      '先请理发师停下工具，看看孩子是对声音、围布还是头部触碰不舒服。',
      '和孩子商量要不要换个安静时段。约好一个停下的信号，孩子一示意就停。',
    ],
    avoid: ['按住头把流程做完', '反复说「不疼的，别怕」', '当着别人说「他就是胆小」'],
    words: [
      '我们先停工具，再说你想怎样。',
      '你可以用这个信号告诉我们停下。',
      '还要多久，我先问理发师，不会随便说马上结束。',
    ],
    recordHint:
      '愿意时记一句：在哪一步示意不舒服、怎样停下、最后选择继续还是离开；不把重新坐回去当成唯一目标。',
  },
  {
    key: 'waiting',
    title: '排队等不住',
    situation: '等叫号、结账或进场',
    maybeFeeling: ['时间感可能和大人不一样', '没事可做，也许会觉得很闷', '不知道要忍到什么时候'],
    canTry: [
      '先问要等多久，离开一下会不会过号。',
      '可以换位置时，陪孩子到人少的地方等。',
      '还是很难受，就陪孩子先离开队伍缓一缓。',
    ],
    avoid: [
      '没核实就保证「马上就好」或数几个人就轮到',
      '强迫做一项活动来填满等待',
      '说「别人都能等，你怎么不行」',
    ],
    words: [
      '还不知道要等多久，我先问一下。',
      '你想留在这里，还是和我换个可以等的位置？',
      '不想继续等，也可以告诉我。',
    ],
    recordHint:
      '愿意时记一句：实际等了多久、孩子怎样表达、提供了什么选择；不把分散注意写成等待时间真的变短。',
  },
  {
    key: 'place_change',
    title: '临时换地方',
    situation: '比如体育课从操场改到体育馆',
    maybeFeeling: ['可能需要一点时间理解新的地点和接下来的安排'],
    canTry: [
      '确认新地点，告诉孩子体育课照常上。',
      '指一指照片或路标，让孩子知道下一步去哪儿。',
      '孩子想先看看，就陪他在门口停一会儿。',
    ],
    avoid: ['边催边把孩子带进新地方', '一口气解释整节课的安排'],
    words: ['体育课改到体育馆了。我们先去门口看看。', '今天还是上体育课，我陪你去新地点。'],
    recordHint: '记下孩子是听到哪一句、看到什么提示后知道接下来去哪。',
  },
  {
    key: 'new_place',
    title: '到新地方，想先在门口看看',
    situation: '没来过的房间、没听过的声音和气味，也不知道这里要做什么。',
    maybeFeeling: ['信息太多、来不及处理', '不知道规则', '怕做错'],
    canTry: [
      '陪孩子在门口看一会儿，让他决定想不想进去。',
      '指一指出口和能休息的位置。孩子想进去时，可以先看一样熟悉的东西。',
    ],
    avoid: ['从背后直接推进去', '催「快去跟小朋友玩」', '替他解释「他就是害羞」'],
    words: ['我们先在门口看看，你也可以选择不进去。', '你想先看哪儿？', '出口在这里，想离开可以告诉我。'],
    recordHint: '愿意时记一句：孩子选择看哪里、是否进去、什么安排有帮助；不以多久进去评价表现。',
  },
  {
    key: 'express_rest',
    title: '做到一半想休息',
    situation: '拼图拼到一半、写字写到一半，突然说累、说不想做，或者直接趴下去。',
    maybeFeeling: ['手指或眼睛可能真的累了', '声音和光线也许堆到一起了', '怕做不完'],
    canTry: [
      '先停下手里的事，陪孩子找个适合休息的位置。',
      '等孩子愿意商量，再一起选继续、再休息或今天结束。',
    ],
    avoid: ['说「再坚持一下就好了」', '休息完了顺手多塞一道题', '把休息当成做完才给的奖励'],
    words: [
      '好，我们先停下来。',
      '你想安静待着，还是用别的方式休息？',
      '接下来想继续、再休息，还是今天结束？',
    ],
    recordHint: '愿意时记一句：休息前发生了什么、提供了哪些选择、后来怎样决定；不推断固定多久才够。',
  },
  {
    key: 'activity_end',
    title: '喜欢的活动要结束',
    situation: '喜欢的活动要收起来了，可是正玩到兴头上，转换不过来。',
    maybeFeeling: ['也许觉得被打断得很突然', '不知道下次还有没有', '来不及收尾'],
    canTry: [
      '用熟悉的短句、图卡或计时器提前说一声，留一点时间收尾。',
      '一起选作品放哪里。知道下次什么时候能玩时，就把时间告诉孩子。',
    ],
    avoid: ['突然把东西收走', '说「再不结束下次就别玩了」', '结束后马上安排下一件事'],
    words: [
      '接下来要换活动，我们一起看看怎样收尾。',
      '作品可以先放在这里，下次什么时候玩我们再商量。',
      '你想自己收、一起收，还是先停一会儿？',
    ],
    recordHint: '愿意时记一句：用了什么预告、孩子怎样表达、是否需要改收尾方式；不把按时收起当成唯一结果。',
  },
  {
    key: 'ask_help',
    title: '想求助，说不清要什么',
    situation: '东西打不开、找不到，或暂时不方便说话时，孩子可能用动作、声音或熟悉的沟通工具表示需要。',
    maybeFeeling: ['可能越说不出来越着急', '怕被说笨', '不知道怎么开始说'],
    canTry: [
      '等一等，看看孩子会不会指图、做手势或把东西递过来。',
      '拿不准时，问「是这个、那个，还是都不是？」确认后再帮忙。',
    ],
    avoid: ['追问「你说话呀，你要什么」', '一句话不说就替他全做完', '当着别人说「他不会说」'],
    words: [
      '你可以用习惯的方式告诉我。',
      '是这个、那个，还是都不是？',
      '我还没明白。你是想打开这个吗？也可以告诉我不是。',
    ],
    recordHint: '记一句：他用哪种方式求助，哪句话最容易接上。',
  },
];

const AUTISM = {
  title: 'NHS：支持孤独症儿童',
  url: 'https://www.nhs.uk/conditions/autism/supporting-a-child/',
  focus: '调整声音与光线、提前说明变化、留出休息和选择的空间。',
};
const COMMUNICATION = {
  title: 'NHS Devon：支持沟通',
  url: 'https://childrenandfamilyhealthdevon.nhs.uk/resources/supporting-communication-a-1-minute-guide-about-autism/',
  focus: '清楚的短句、视觉支持和足够的理解时间。',
};
const BEHAVIOUR = {
  title: 'NHS：理解孩子在困难情境中的行为',
  url: 'https://www.nhs.uk/social-care-and-support/caring-for-children-and-young-people/how-to-deal-with-challenging-behaviour-in-children/',
  focus: '留意当时的情境、身体不适及孩子的实际需要。',
};
const CHANGE = {
  title: '英国孤独症协会：应对变化',
  url: 'https://www.autism.org.uk/advice-and-guidance/about-autism/preference-for-order-predictability-or-routine',
  focus: '说明变化、用视觉提示介绍新地点，并留出理解和选择的时间。',
};

export const GUIDE_SOURCES = {
  barber: [AUTISM, COMMUNICATION],
  waiting: [AUTISM, COMMUNICATION],
  place_change: [AUTISM, COMMUNICATION, CHANGE],
  new_place: [AUTISM, BEHAVIOUR],
  express_rest: [AUTISM, BEHAVIOUR],
  activity_end: [AUTISM, COMMUNICATION],
  ask_help: [COMMUNICATION, BEHAVIOUR],
} satisfies Record<GuideSceneKey, { title: string; url: string; focus: string }[]>;
