/**
 * 课程与活动内容。
 *
 * 依据：第3阶段《星伴首批课程总表与5张示范活动卡》。
 * 首批示范卡与星伴小城的生活活动共用这份目录。
 * 完整卡包含准备、孩子和家长的做法、点点提示、生活观察与资料来源。
 */

import { TOWN_COURSE_CARDS } from './townCourses';
import { EXPANDED_TOWN_COURSES } from './townCourseExpansion';
import { EVERYDAY_TOWN_COURSES } from './townEverydayCourses';

export interface CourseLine {
  id: string;
  code: string;
  name: string;
  need: string;
  firstCard: string;
  basis: string;
}

export const COURSE_LINES: CourseLine[] = [
  {
    id: 'C01',
    code: 'C01',
    name: '和我一起玩',
    need: '让选择、求助、拒绝和邀请能够被理解与回应。',
    firstCard: 'A01 一起搭个小车站',
    basis: '自然情境中的共同游戏；多种沟通方式。[K01–K04]',
  },
  {
    id: 'C02',
    code: 'C02',
    name: '生活有办法',
    need: '知道下一步，参与准备和整理，减少无效催促。',
    firstCard: 'A01 出门前的小准备',
    basis: '视觉支持用图片说明安排；任务分析把任务拆小。[K01、K04]',
  },
  {
    id: 'C03',
    code: 'C03',
    name: '你一回合，我一回合',
    need: '用孩子喜欢的声音或动作共同玩、轮流和选择。',
    firstCard: 'A02 你一下 我一下',
    basis: '音乐互动研究；可选的声音活动。[K05–K06]',
  },
  {
    id: 'C04',
    code: 'C04',
    name: '我的安心办法',
    need: '表达不适或暂停，得到环境调整和成人帮助。',
    firstCard: 'A01 我可以说暂停',
    basis: '环境适配；沟通支持；成人协助孩子调节。[K02、K04]',
  },
  {
    id: 'C05',
    code: 'C05',
    name: '陪伴也照顾自己',
    need: '家长看见自己的需要，练习回应，找到实际分担。',
    firstCard: 'A01 先照顾自己 再回应孩子',
    basis: '照护技能；帮助家长容纳感受并选择行动的支持。[K04、K08–K09]',
  },
];

export interface CourseUnit {
  lineId: string;
  code: string;
  title: string;
  /** 是否已展开为完整示范卡 */
  complete: boolean;
  /** 仅完整卡有的详情 */
  cardId?: string;
}

export const COURSE_UNITS: CourseUnit[] = [
  { lineId: 'C01', code: 'C01-A01', title: '一起搭个小车站', complete: true, cardId: 'C01-A01' },
  { lineId: 'C01', code: 'C01-A02', title: '我想要，我不要', complete: true, cardId: 'C01-A02' },
  { lineId: 'C01', code: 'C01-A03', title: '邀请你一起玩', complete: true, cardId: 'C01-A03' },
  { lineId: 'C01', code: 'C01-A04', title: '换个人也能表达', complete: true, cardId: 'C01-A04' },
  { lineId: 'C01', code: 'C01-A05', title: '借我一支彩笔', complete: true, cardId: 'C01-A05' },

  { lineId: 'C02', code: 'C02-A01', title: '出门前的小准备', complete: true, cardId: 'C02-A01' },
  { lineId: 'C02', code: 'C02-A02', title: '放学回家三件事', complete: true, cardId: 'C02-A02' },
  { lineId: 'C02', code: 'C02-A03', title: '我的东西有个家', complete: true, cardId: 'C02-A03' },
  { lineId: 'C02', code: 'C02-A04', title: '换个地方也有办法', complete: true, cardId: 'C02-A04' },
  { lineId: 'C02', code: 'C02-A05', title: '睡前的小顺序', complete: true, cardId: 'C02-A05' },

  { lineId: 'C03', code: 'C03-A01', title: '我来选声音或安静', complete: true, cardId: 'C03-A01' },
  { lineId: 'C03', code: 'C03-A02', title: '你一下 我一下', complete: true, cardId: 'C03-A02' },
  { lineId: 'C03', code: 'C03-A03', title: '一起做声音故事', complete: true, cardId: 'C03-A03' },
  { lineId: 'C03', code: 'C03-A04', title: '和熟人的小合奏', complete: true, cardId: 'C03-A04' },
  { lineId: 'C03', code: 'C03-A05', title: '画一笔，轮到你', complete: true, cardId: 'C03-A05' },

  { lineId: 'C04', code: 'C04-A01', title: '我可以说暂停', complete: true, cardId: 'C04-A01' },
  { lineId: 'C04', code: 'C04-A02', title: '我想找个安静角', complete: true, cardId: 'C04-A02' },
  { lineId: 'C04', code: 'C04-A03', title: '事情可以提前知道', complete: true, cardId: 'C04-A03' },
  { lineId: 'C04', code: 'C04-A04', title: '计划变了也能商量', complete: true, cardId: 'C04-A04' },
  { lineId: 'C04', code: 'C04-A05', title: '排队时想歇一歇', complete: true, cardId: 'C04-A05' },

  ...EVERYDAY_TOWN_COURSES.map(({ lineId, code, title }) => ({
    lineId,
    code,
    title,
    complete: true,
    cardId: code,
  })),

  { lineId: 'C05', code: 'C05-A01', title: '先照顾自己 再回应孩子', complete: true, cardId: 'C05-A01' },
  { lineId: 'C05', code: 'C05-A02', title: '跟随孩子 练习回应', complete: false },
  { lineId: 'C05', code: 'C05-A03', title: '把一件事分出去', complete: false },
  { lineId: 'C05', code: 'C05-A04', title: '回顾一周 留下有用的', complete: false },
];

export interface ActivityStep {
  n: number;
  title: string;
  minutes: string;
  child: string;
  adult: string;
  pet: string;
}

export interface FullCard {
  code: string;
  title: string;
  lineId: string;
  minutes: string;
  goal: string;
  fit: string;
  prepare: string;
  steps: ActivityStep[];
  lines: { speaker: string; text: string }[];
  /** 生活观察记录项 */
  observeItems: { label: string; how: string }[];
  /** 从评估进入计划 */
  fromAssessment: string;
  /** R2 目标句式 */
  goalSentence: string;
  /** R3 怎样表达 */
  reviewHow: string;
  /** 怎样调整 */
  adjust: string;
  /** 方法依据 */
  basis: string;
  /** 随卡简记 */
  quickNote: string;
  /** 多媒体活动键（仅两项） */
  media?: 'packing' | 'turn';
  /** 筛选标签 */
  tags: { need: string; scene: string; mode: string };
  /** 课程页的封面、简述和对应的儿童入口 */
  presentation?: {
    cover: string;
    containCover?: boolean;
    routineScene?: string;
    summary: string;
    materials: string[];
    when: string;
    duration?: string;
    childPath: string;
    childLabel: string;
  };
}

export const FULL_CARDS: FullCard[] = [
  {
    code: 'C01-A01',
    title: '一起搭个小车站',
    lineId: 'C01',
    minutes: '约 8 分钟',
    goal: '孩子在共同游戏中选择玩法，并用自己可用的方式表达继续、求助、拒绝或结束；成人听懂后作出对应回应。',
    fit: '适合愿意接触积木、小车或类似材料的 6—9 岁儿童；主题可换成动物、画画、拼图或孩子喜欢的其他游戏。沟通矩阵仅在孩子仍处于早期沟通阶段时选用。',
    prepare:
      '孩子熟悉的两类材料；现有沟通工具；"继续、帮我、不要、停一下"实物或图卡。材料可自由取用，不故意藏住物品或制造挫折。',
    steps: [
      {
        n: 1,
        title: '选玩法',
        minutes: '约1分钟',
        child: '想玩哪一个？指给我看也可以。',
        adult: '提供两种实际可玩选择；确认后按孩子的选择准备。',
        pet: '等待姿态；可说"你想玩哪个？"；随时可换实体选择。',
      },
      {
        n: 2,
        title: '成人跟随',
        minutes: '约2分钟',
        child: '你想自己玩，还是一起玩？',
        adult: '模仿或跟随孩子的一种玩法，少提问；例如一起让小车经过车站。',
        pet: '收起对话，静止在边缘；不持续抢占注意。',
      },
      {
        n: 3,
        title: '表达有回应',
        minutes: '约3分钟',
        child: '要帮忙吗？想停也可以。',
        adult: '示范一次可用表达；收到动作、图卡或口语就回应。例如"你要帮忙，我来扶住。"',
        pet: '点开时提供约定表达；按键只表示孩子选择，成人确认是否用于现实情境。',
      },
      {
        n: 4,
        title: '商量结束',
        minutes: '约1分钟',
        child: '再玩一次，还是先到这里？',
        adult: '按事先约定商量；尊重拒绝，不把说话或看眼睛作为继续游戏的条件。',
        pet: '显示"再玩一次／结束"；结束可轻点头，不因离开而难过。',
      },
      {
        n: 5,
        title: '留下体验',
        minutes: '约1分钟',
        child: '刚才喜欢哪儿？也可以不回答。',
        adult: '记一个最清楚的真实例子，以及自己怎样回应。',
        pet: '给可选体验入口；不将沉默自动记为满意。',
      },
    ],
    lines: [
      { speaker: '点点', text: '需要帮忙，可以用你喜欢的办法告诉我们。' },
      { speaker: '家长', text: '你把"停一下"给我了，我们先停。' },
    ],
    observeItems: [
      { label: '目标功能', how: '本次只重点观察计划约定的选择、求助、拒绝或邀请之一；其他表达仍需回应。' },
      {
        label: '自然机会与表达',
        how: '记录机会的具体发生情境、表达方式、是否有额外提示；连续点同一按钮不重复算多个机会。',
      },
      { label: '成人回应与体验', how: '记录表达后成人做了什么、是否理解；孩子愿否继续及其表达来源。' },
    ],
    fromAssessment:
      '报告一的沟通与社会互动、兴趣偏好、生活参与；来源可为 T03 沟通矩阵、T05 图片参与访谈及家庭或学校观察。[M02、M04]',
    goalSentence:
      '在【选定的共同游戏】中，保持【既有图卡或其他沟通工具】可及，孩子用【约定方式】表达【一个优先功能】；成人作出【约定回应】。基线、机会数、提示条件和回顾标准按真实观察补齐。',
    reviewHow:
      '报告三以"沟通功能 × 场景"呈现事实：在什么活动、对谁、怎样表达、用了哪些支持、成人是否回应。GAS 是先约定个人目标各级表现，再据证据回顾的方法；若已采用，按同版等级回顾，不能把点击量换成沟通能力分。',
    adjust:
      '表达没有被理解时，先修改图卡、成人确认方式或表达机会；孩子只在提示后使用时，保留沟通工具，尝试减少不必要的成人提示。换人时先保持材料和表达方式相同，再分别记录，不能据家庭表现直接推断学校已掌握。',
    basis:
      '自然游戏和辅助沟通有方法依据。[K01–K04] Kasari 等研究涉及 5—8 岁、口语很少的儿童及完整的混合干预；本卡是家庭活动设计，并非该研究方案的复制，9 岁适用性还需结合更广泛证据和个别情况。',
    quickNote:
      '场景【 】 目标功能【 】 自然机会【 】\n孩子表达及提示【 】 成人回应【 】\n孩子体验及来源【 】 下次保留或改变【 】',
    tags: { need: '共同游戏与表达', scene: '家里 / 室内', mode: '实物与动作' },
    presentation: {
      cover: '/town/train.webp',
      summary: '一起搭车站，让孩子选玩法，需要时可以指图或说「帮我」。',
      materials: [
        '小车、积木，或孩子喜欢的两种游戏材料。',
        '平时用的沟通工具，或「继续」「帮我」「停一下」图卡。',
      ],
      when: '家里一起玩时，孩子想选怎么玩，或需要用熟悉的方式请人帮忙。',
      childPath: '/child-space/rail',
      childLabel: '去小城搭车站',
    },
  },
  {
    code: 'C02-A01',
    title: '出门前的小准备',
    lineId: 'C02',
    minutes: '约 5—8 分钟',
    goal: '孩子知道准备出门的下一步，参与力所能及的步骤，并能在卡住时获得帮助；家庭不必靠连续口头催促推动。',
    fit: '适合在出门准备或其他日常顺序中需要支持的 6—9 岁儿童。先选孩子在身体和理解方面可参与的任务；运动困难时改材料和操作方式，不用认知解释所有困难。',
    prepare:
      '轻便小包和安全物品；三张实物照片或简图：①选所需物品 ②放进包 ③一起检查。步骤依真实情境确定，不让孩子承担不适合的重量或独立出行责任。',
    steps: [
      {
        n: 1,
        title: '预看安排',
        minutes: '约1分钟',
        child: '先看看照片，还是看看手里的东西？',
        adult: '在不赶时间时演练，讲清用途；先让孩子知道结束后去哪儿。',
        pet: '展示完整三步预告；说"今天准备这几样"。',
      },
      {
        n: 2,
        title: '一起示范',
        minutes: '约1分钟',
        child: '想先看我做一遍吗？',
        adult: '演示一项动作，必要时把动作拆小；已会的步骤不重复教。',
        pet: '指向当前一步，可选短示范；演示后安静。',
      },
      {
        n: 3,
        title: '孩子来做',
        minutes: '约2—3分钟',
        child: '试试你的办法吧。想停就停。',
        adult: '给处理时间，必要时用计划约定的提示；不连续发出多个指令。',
        pet: '按需显示"下一步／帮我／停一下"；不自动跳到完成。',
      },
      {
        n: 4,
        title: '一起检查',
        minutes: '约1分钟',
        child: '看看包里，还少什么吗？',
        adult: '说明各自完成了什么；需要的视觉清单继续保留。',
        pet: '由使用者确认后标记该步，允许撤回误点。',
      },
      {
        n: 5,
        title: '生活中使用',
        minutes: '约1—2分钟',
        child: '现在出门，还是再等一会儿？',
        adult: '记录各步实际支持，并在真实出门时继续使用同一清单。',
        pet: '收起界面；确认后可轻拍手一次，不以快慢排名。',
      },
    ],
    lines: [
      { speaker: '家长', text: '清单在这里，你想自己放，还是我们一起放？' },
      { speaker: '点点', text: '不清楚下一步，可以看照片，也可以请人帮忙。' },
    ],
    observeItems: [
      { label: '步骤清单版本', how: '固定本次步骤及可及材料；拆分、合并或更换步骤时记录版本。' },
      {
        label: '每步支持',
        how: '逐步标记：无额外成人提示、手势提示、口头提示、示范、共同完成，注明实际组合。',
      },
      { label: '体验与环境', how: '记录孩子意愿、卡住原因线索、成人是否赶时间；步骤未出现记未发生。' },
    ],
    fromAssessment:
      '报告一的生活适应、学习与运动条件、参与环境；T02 ABAS-II 即适应性行为评定量表，提供日常生活技能线索，真实准备过程提供具体起点。[M01]',
    goalSentence:
      '在【同一准备情境】中，孩子在【固定视觉清单及适配材料】条件下参与【明确的步骤】；记录每步是否需额外成人提示。独立参与可包含使用辅助工具，不等于必须撤掉工具。',
    reviewHow:
      '报告三用"步骤 × 日期"的支持记录表，旁列场景与清单版本。可以展示同一清单中无额外成人提示完成的步数及总步数；不能称为 ABAS-II 标准分或总体独立生活能力。',
    adjust:
      '同一步持续费力，先检查物品位置、图片含义、操作难度和赶时间因素；必要时拆小或共同完成。孩子持续自发使用图示时，可以减少成人口头提醒，而不是为追求"独立"撤掉有效清单。',
    basis:
      '任务分析指把一件事拆成可理解、可操作的小步骤；视觉支持帮助孩子知道安排。[K01、K04] 文献支持这些方法类别，具体"三步准备包"及本卡时间安排为星伴设计。',
    quickNote:
      '情境及清单版本【 】\n第1步实际支持【 】 第2步【 】 第3步【 】\n孩子体验【 】 环境或材料变化【 】 下次安排【 】',
    media: 'packing',
    tags: { need: '生活步骤与准备', scene: '出门 / 家门口', mode: '实物与照片' },
    presentation: {
      cover: '/town/bag.webp',
      summary: '照着清单选东西、放进包，出门前再一起检查。',
      materials: [
        '一个轻便的小包，和几样孩子能拿得动的随身物品。',
        '三张照片或简图，按「选东西 → 放进包 → 一起检查」排好。',
      ],
      when: '出门准备时容易卡在下一步，可以先挑孩子愿意试的一步。',
      childPath: '/child-space/bag',
      childLabel: '去小城装书包',
    },
  },
  {
    code: 'C03-A02',
    title: '你一下 我一下',
    lineId: 'C03',
    minutes: '约 5—8 分钟',
    goal: '在孩子愿意的声音或动作游戏里，形成短回合的共同互动，孩子能选择轮到谁、继续还是停止。',
    fit: '适合已表达对某种声音或节奏有兴趣、在当前音量下舒适的 6—9 岁儿童。对声音不舒服时可选无声手势、传物或其他课程；无声版本作为替代玩法，不宣称拥有音乐治疗效果。',
    prepare:
      '柔和且可控的声音材料，如轻拍软垫或熟悉的小乐器；"你来、我来、一起、停"图卡。先由孩子选择是否试声及音量；不用突然响铃、自动背景音乐或强制佩戴耳机。',
    steps: [
      {
        n: 1,
        title: '确认偏好',
        minutes: '约1分钟',
        child: '想听声音，还是安静地玩？',
        adult: '先询问再低音量试一次；观察并确认孩子是否觉得合适。',
        pet: '显示声音或安静选项；默认不自动播放。',
      },
      {
        n: 2,
        title: '跟随孩子',
        minutes: '约1分钟',
        child: '想怎么敲，都可以。',
        adult: '先跟随孩子的节奏，再尝试回应一次。',
        pet: '可示范一次简单动作，随后收起声音。',
      },
      {
        n: 3,
        title: '交替回应',
        minutes: '约2—3分钟',
        child: '轮到你了。也可以跳过。',
        adult: '留出回应时间；一次回合后停下来等，不追求固定拍数和速度。',
        pet: '按需提示"你来／我来"，不替成人持续主持。',
      },
      {
        n: 4,
        title: '让孩子指挥',
        minutes: '约1—2分钟',
        child: '接下来谁来？',
        adult: '让选择实际改变活动；不同节奏也可以被接住。',
        pet: '孩子触发时展示选项，停止后进入安静姿态。',
      },
      {
        n: 5,
        title: '简短回顾',
        minutes: '约1分钟',
        child: '声音合适吗？太响就停下来。',
        adult: '记舒适条件和一次真实互动；不把拍准当作主要效果。',
        pet: '呈现可选体验按钮，不从麦克风推断情绪。',
      },
    ],
    lines: [
      { speaker: '家长', text: '你拍了一下，我也接一下。接下来你来，还是一起？' },
      { speaker: '点点', text: '声音不合适，可以换小一点、换动作，或者停。' },
    ],
    observeItems: [
      {
        label: '共同回合',
        how: '约定一回合为"一方作出动作或声音，另一方作出可辨认回应"；可接受方式事先写明。',
      },
      {
        label: '参与和提示',
        how: '记录回应的实际机会与已发生回合、所需提示；平行参与另记，不能自动算互动。',
      },
      {
        label: '舒适与选择',
        how: '注明媒介、音量设置、持续时间、孩子表达及成人调整；重复播放次数不算疗效。',
      },
    ],
    fromAssessment:
      '报告一的兴趣、沟通与互动、感官背景、参与和体验；先看孩子的声音选择与真实共同活动机会，不按某一量表分数推断"适合音乐"。',
    goalSentence:
      '在【已确认舒适的媒介和音量】下，孩子与【实际伙伴】进行【定义清楚的短回合互动】，并可表达继续、换方式或停。回合数及目标水平依据真实起点确定，不预填所有儿童的统一标准。',
    reviewHow:
      '报告三分别呈现互动、舒适度和选择是否得到尊重；同条件下可列回合数，但不把回合增加等同语言、认知或"孤独症程度"改善。PedsQL 是儿童生活质量量表，其正式结果单列。[M06]',
    adjust:
      '有兴趣而交替困难，可先缩成一个回应，再逐步延长；音量或材料不适就立即调低、替换或停止。加入同伴前先保留熟悉的玩法，清楚告诉同伴双方都有停止权。',
    basis:
      'Sharda 等随机研究覆盖 6—12 岁，提供音乐互动的直接年龄参考。[K05] Cochrane 综述显示不同结果的证据并不一致。[K06] 本卡定位为有研究启发的家庭共同活动，完整音乐治疗需保留其人员、过程和适配要求。',
    quickNote:
      '声音或无声方式【 】 音量及伙伴【 】\n互动机会【 】 发生回合【 】 实际提示【 】\n孩子体验【 】 成人调整【 】 下次选择【 】',
    media: 'turn',
    tags: { need: '声音与共同互动', scene: '家里 / 安静角落', mode: '声音与动作' },
    presentation: {
      cover: '/media/course-taking-turns.png',
      summary: '用轻拍、手势或小乐器轮流玩，孩子可以选谁先来。',
      materials: [
        '一块软垫或孩子熟悉的小乐器，也可以空手做动作。',
        '需要时准备「你来」「我来」「一起」「停」图卡。',
      ],
      when: '孩子对声音、节奏或手势有兴趣时，选他觉得舒服的一种玩法。',
      childPath: '/child-space/activity/C03-A02',
      childLabel: '在儿童端一起玩',
    },
  },
  {
    code: 'C04-A01',
    title: '我可以说暂停',
    lineId: 'C04',
    minutes: '约 5 分钟的平静时演练',
    goal: '孩子有一个容易使用的暂停信号，身边成人知道收到信号后如何停止要求、了解需要并调整环境。',
    fit: '适合在活动转换、声音或任务要求中需要表达不适的 6—9 岁儿童。演练安排在平静、可选择的时刻；真实不适出现时先提供帮助，不要求完成练习才允许休息。',
    prepare:
      '孩子理解的"暂停、帮我、换一个"图卡或既有表达；事先能使用的安静位置或其他舒适安排；可选的继续与结束入口。无需专门的感统设备。',
    steps: [
      {
        n: 1,
        title: '共同选信号',
        minutes: '约1分钟',
        child: '想停的时候，你喜欢怎么告诉我？',
        adult: '确认信号的意思，告诉孩子谁会回应，并把信号放在可及处。',
        pet: '显示暂停选项；说"你可以用自己的办法告诉我们"。',
      },
      {
        n: 2,
        title: '成人做示范',
        minutes: '约1分钟',
        child: '我先试一次。我要停一下。',
        adult: '成人自己示范"我想停一下"，随后停止活动，展示真实结果。',
        pet: '切到坐下静止姿态，不用欢呼或催促。',
      },
      {
        n: 3,
        title: '孩子试选择',
        minutes: '约1分钟',
        child: '想试一试吗？也可以继续。',
        adult: '收到信号就回应；孩子未发信号但明显不适时也要主动减轻要求。',
        pet: '若孩子按暂停，保留清晰字卡供身边成人看到；不声称已通知远处家长。',
      },
      {
        n: 4,
        title: '选择帮助',
        minutes: '约1分钟',
        child: '小声一点，还是换个地方？',
        adult: '先处理声音、疼痛或基本需要等现实因素；减少追问，尊重孩子原有办法。',
        pet: '按计划显示个别化选项；不开启强制呼吸计时或闭眼练习。',
      },
      {
        n: 5,
        title: '商量之后',
        minutes: '约1分钟',
        child: '还想休息，就再歇一会儿。',
        adult: '共同决定安排，不把恢复平静或回到原任务当成必须通过的关卡。',
        pet: '等待或结束；不自动倒数重启活动。',
      },
    ],
    lines: [
      { speaker: '家长', text: '你想暂停，我听到了。我们先把声音关掉。' },
      { speaker: '点点', text: '可以继续、换一个，也可以今天结束。' },
    ],
    observeItems: [
      { label: '发生了什么', how: '记活动、环境、成人要求及孩子实际表现；将观察与推测分开。' },
      {
        label: '信号与回应',
        how: '记录主动表达、提示后表达或成人先行帮助；记录成人是否及时暂停与具体改变。',
      },
      { label: '休息后选择', how: '记录孩子选择继续、换活动、结束或暂未明确；不把结束记为失败。' },
    ],
    fromAssessment:
      '报告一的情绪与行为、感官健康背景、沟通、参与环境和儿童体验；T06 SDQ 即长处与困难问卷，可提示需进一步了解的困难，但不能单独说明不适原因或诊断焦虑。[M05]',
    goalSentence:
      '在【明确的生活情境】中，孩子能用【可接受的暂停方式】表达需要，成人提供【约定环境调整】。分别记录"孩子表达可及性"和"成人回应落实"，不要只设"减少哭闹"这类目标。',
    reviewHow:
      '报告三按场景总结触发背景、可用表达、实际获得的帮助和儿童体验。暂停次数增加可能意味着表达更可用，也可能意味着环境负担增加，需与情境合看，不能单独判好坏。',
    adjust:
      '若孩子仍难以获得帮助，先改成人回应、图卡位置和环境；没有表达也不撤回帮助。若困难涉及持续且影响生活的焦虑，在课程方案中另开适配的认知行为支持支线，保持人员带领、评估与练习结构。[K02、K07]',
    basis:
      '本卡依据沟通与环境支持原则设计。[K02、K04] "共同调节"指成人协助孩子获得更可承受的环境和支持。它不是已验证的独立焦虑治疗，也不把所有 6—9 岁孩子统一安排为正念或认知行为训练。',
    quickNote:
      '情境及可观察表现【 】 孩子信号【 】\n成人回应与环境改变【 】 孩子后续选择【 】\n体验来源【 】 仍未解决的需要【 】',
    tags: { need: '暂停与求助', scene: '任意 / 转换时', mode: '图卡与动作' },
    presentation: {
      cover: '/town/quiet.webp',
      summary: '和孩子选一个暂停信号，练一遍大人看到后怎么回应。',
      materials: ['一张孩子看得懂的「暂停」图卡，或一个已经会用的手势。', '一个随时能歇一会儿的地方。'],
      when: '趁孩子平静时试一遍。孩子真的不舒服时，先陪他休息。',
      duration: '约 5 分钟',
      childPath: '/child-space/story/quiet',
      childLabel: '看小城的暂停故事',
    },
  },
  {
    code: 'C05-A01',
    title: '先照顾自己 再回应孩子',
    lineId: 'C05',
    minutes: '家长约 10 分钟，可拆开',
    goal: '家长识别一个现实负担，练习一种更可行的回应，并落实一个照顾自己或寻求分担的小行动。家长自身的改善是独立目标。',
    fit: '面向 6—9 岁儿童的主要照护者；可由不同家长分别参与。孩子无需全程在场，也不承担安慰家长、完成任务让家长开心的责任。',
    prepare:
      '一个近期生活场景；可自用的简短记录；可选点点提示音或纯文字；如需他人分担，明确真实可联系的人或服务，没有时保留尚未落实。',
    steps: [
      {
        n: 1,
        title: '选一个时刻',
        minutes: '约2分钟',
        child: '无需参与；如在场，可继续安全的自主活动。',
        adult: '选一次费力情境，描述发生了什么；分开写自己的感受与对孩子的推测。',
        pet: '在家长端问"那一刻，什么让你最费力？"；可跳过。',
      },
      {
        n: 2,
        title: '看见自己的需要',
        minutes: '约2分钟',
        child: '不需要解释或评价成人情绪。',
        adult: '可把脚放稳、看周围或保持自然呼吸，留意疲惫、着急等感受；不强求立即放松。',
        pet: '提供一条短提示，随后安静；不输出心理诊断或给家长打分。',
      },
      {
        n: 3,
        title: '选一种回应',
        minutes: '约3分钟',
        child: '若一起练习，可用自己的方式表达；成人也可独自角色演练。',
        adult: '想清当下重视什么，如让孩子被理解；把一次连续催促改为一条短句、一个选择或环境调整。',
        pet: '展示可编辑话语："你想我帮哪一步？"；不宣称有唯一正确答案。',
      },
      {
        n: 4,
        title: '落实一点分担',
        minutes: '约2分钟',
        child: '无需以"表现好"换取家长休息。',
        adult: '选一个可执行行动：少做一项非必要任务、安排休息，或请真实支持者接手一件事。',
        pet: '整理行动、负责人和时间；提醒须由家长自行开启。',
      },
      {
        n: 5,
        title: '私下回顾',
        minutes: '约1分钟',
        child: '可在之后单独表达自己觉得哪种回应有帮助。',
        adult: '记录这次练习是否增加负担、哪项支持实际发生；允许保留私密内容。',
        pet: '仅在家长端展示回顾；不默认把私密感受发给学校。',
      },
    ],
    lines: [
      { speaker: '点点', text: '你也需要被照顾。今天想先减少哪一件负担？' },
      { speaker: '家长', text: '我有点着急，先把要求说简单一点。' },
    ],
    observeItems: [
      {
        label: '回应练习',
        how: '家长尝试了哪一种方法、在什么情境、是否可行；可用文字描述，不要求每日录视频。',
      },
      { label: '现实支持', how: '分担是否实际发生，准备和记录花了多少时间，是否减少或增加负担。' },
      { label: '家庭体验', how: '家长可选有帮助、想调整、不合适或不回答；儿童若表达感受，单独注明来源。' },
    ],
    fromAssessment:
      '报告一的照护者与家庭支持、家庭时间和资源；T08 CGSQ 即照护者负担问卷，与家长访谈和实际分工共同提供信息。孩子报告中的家庭支持摘要和家长私密练习内容分开。[M07]',
    goalSentence:
      '在【选定照护情境】中，家长尝试【具体回应】并获得【可执行的分担或休息安排】。填写家长自身希望改变的事项及真实起点；儿童目标另列，不能用孩子配合度代表家长是否学会。',
    reviewHow:
      '报告三的家庭支持部分呈现已落实分工、方法可行性、负担变化；适宜时按同版本、同报告者复测 CGSQ，另列分数。[M07] 不把私人反思全文或家庭关系猜测自动写进共享的儿童报告。',
    adjust:
      '负担增加时先缩短或减少练习、增加实际分担；不把未练习写成家长不配合。若选用完整接纳与承诺课程，保留其带领、互动和练习安排，不能只用聊天机器人替代。[K08]',
    basis:
      '接纳与承诺取向帮助人在容纳当下感受的同时，采取符合自己重视方向的行动。国内随机研究支持包含此成分的完整家长课程；WHO 也把照护者福祉列为可独立支持的内容。[K08–K09] 本卡是入门活动，尚不能据此预计减压幅度。',
    quickNote:
      '我遇到的实际困难【 】 我想先照顾的需要【 】\n尝试的回应【 】 分担行动及落实情况【 】\n是否增加负担【 】 愿意进入家庭支持摘要的内容【 】',
    tags: { need: '照护者负担与回应', scene: '家长端 / 任意', mode: '文字与练习' },
  },
  ...TOWN_COURSE_CARDS,
  ...EXPANDED_TOWN_COURSES,
  ...EVERYDAY_TOWN_COURSES,
];

export function cardByCode(code: string): FullCard | undefined {
  return FULL_CARDS.find((c) => c.code === code);
}

export const PLAN_ACTIVITY_ART: Readonly<Record<string, string>> = {
  'C02-A01': '/town/bag.webp',
  'C03-A02': '/town/join.webp',
  'C04-A01': '/town/quiet.webp',
  'C01-A01': '/town/train.webp',
  'C01-A03': '/town/join.webp',
  'C02-A02': '/town/routine-pictures.png',
  'C02-A03': '/town/routine-pictures.png',
  'C02-A04': '/town/school.webp',
  'C03-A05': '/town/join.webp',
  'C04-A02': '/town/quiet.webp',
  ...Object.fromEntries(
    [...EXPANDED_TOWN_COURSES, ...EVERYDAY_TOWN_COURSES].map((card) => [
      card.code,
      card.presentation?.cover ?? '/town/city.webp',
    ]),
  ),
};

export const PARENT_COURSE_LINE_ID = 'C05';
export const CHILD_COURSE_LINES = COURSE_LINES.filter((line) => line.id !== PARENT_COURSE_LINE_ID);
export const CHILD_COURSE_UNITS = COURSE_UNITS.filter((unit) => unit.lineId !== PARENT_COURSE_LINE_ID);
export const CHILD_COURSE_CARDS = FULL_CARDS.filter((card) => card.lineId !== PARENT_COURSE_LINE_ID);

export const FILTER_NEEDS = [...new Set(CHILD_COURSE_CARDS.map((card) => card.tags.need))];
export const FILTER_SCENES = [...new Set(CHILD_COURSE_CARDS.map((card) => card.tags.scene))];
export const FILTER_MODES = [...new Set(CHILD_COURSE_CARDS.map((card) => card.tags.mode))];

/** 文献登记（K / M 编号），附录与卡片引用都指到这里。 */
export interface Reference {
  id: string;
  text: string;
  note: string;
  url: string;
}

export const REFERENCES: Reference[] = [
  {
    id: 'K01',
    text: 'Hume, K., et al. (2021). Evidence-Based Practices for Children, Youth, and Young Adults with Autism: Third Generation Review. JADD, 51, 4013–4032.',
    note: '循证实践指有研究支持的具体方法。该综述整合 972 篇研究、识别 28 类实践，用于 C01–C02 的方法选择。列入综述不能替代个别匹配，也不证明星伴的组合课程已有效。',
    url: 'https://link.springer.com/article/10.1007/s10803-020-04844-2',
  },
  {
    id: 'K02',
    text: 'NICE. Autism spectrum disorder in under 19s: support and management. CG170.',
    note: '用于有意义的视觉支持、个体感官需要、游戏式沟通及焦虑支持的适配。本册 C04 通用部分是表达和环境支持，不由指南推定为焦虑疗效。',
    url: 'https://www.nice.org.uk/guidance/cg170/chapter/recommendations',
  },
  {
    id: 'K03',
    text: 'Kasari, C., et al. (2014). Communication Interventions for Minimally Verbal Children With Autism: SMARTER. JAACAP, 53(6), 635–646.',
    note: '61 名 5—8 岁口语很少的儿童。普通图卡、点点聊天及短家庭活动不能直接承接该试验的效果量。',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4030683/',
  },
  {
    id: 'K04',
    text: 'World Health Organization. (2022). Caregiver skills training for families of children with developmental delays or disabilities.',
    note: '面向 2—9 岁儿童家庭。正式 CST 包含结构化小组学习与家庭实践，星伴短活动并非 WHO 课程的等效替代，也不代表 WHO 认可本平台。',
    url: 'https://www.who.int/publications/i/item/9789240048836',
  },
  {
    id: 'K05',
    text: 'Sharda, M., et al. (2018). Music improves social communication and auditory–motor connectivity in children with autism. Translational Psychiatry, 8, 231.',
    note: '51 名 6—12 岁儿童随机分组。SRS-II 及接受性词汇未见音乐特异性改善。不支持把短节奏游戏或播放音频写成同等治疗。',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6199253/',
  },
  {
    id: 'K06',
    text: 'Geretsegger, M., et al. (2022). Music therapy for autistic people. Cochrane Database of Systematic Reviews, 5, CD004381.',
    note: '26 项研究共 1165 名参与者。治疗后社交互动、言语与非言语沟通证据不确定。C03 因此定位为按偏好选择的支持方向。',
    url: 'https://www.cochrane.org/evidence/CD004381_music-therapy-autistic-people',
  },
  {
    id: 'K07',
    text: 'Wood, J. J., et al. (2020). Cognitive Behavioral Treatments for Anxiety in Children With Autism Spectrum Disorder: A Randomized Clinical Trial. JAMA Psychiatry, 77(5), 474–483.',
    note: '纳入 7—13 岁、智商 70 及以上儿童，方案为 16 次、每次 90 分钟。不能推广成 6—9 岁全体儿童的统一课程。',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6902190/',
  },
  {
    id: 'K08',
    text: 'Li, S. N., & Chien, W. T. (2026). Acceptance and Commitment Training for Parents of Children With ASD: A Randomized Clinical Trial. JAMA Network Open, 9(1), e2552693.',
    note: '深圳 154 名 3—9 岁儿童家长，8 周复合家长课程。C05 借鉴其内容结构，10 分钟活动或 AI 对话尚不能推定同等效果。',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12784228/',
  },
  {
    id: 'K09',
    text: 'World Health Organization. (2026). Caregiver skills training: caregiver well-being: facilitators’ and participants’ guides. ISBN 9789240120983.',
    note: '官方资料设照护者福祉三次小组课程。官方指南的存在不等于星伴活动效果已获验证。',
    url: 'https://www.who.int/publications/i/item/9789240120983',
  },
  {
    id: 'K10',
    text: 'American Speech-Language-Hearing Association. Augmentative and Alternative Communication (AAC). Practice Portal.',
    note: '参考图片、指向、手势和口语等多种沟通方式，并在实际生活情境中提供表达机会。',
    url: 'https://www.asha.org/practice-portal/professional-issues/augmentative-and-alternative-communication/',
  },
  {
    id: 'M01',
    text: '李毓秋，邱卓英（2016）。适应性行为评定量表第二版中文版（儿童用）标准化研究。中国康复理论与实践，22(4)，378–382。',
    note: 'T02 大陆儿童版覆盖 6—18 岁。活动步数不换算成 ABAS-II 分数。',
    url: 'https://www.crrc.com.cn/Sites/Uploaded/File/2017/02/246362353422969335944440814.pdf',
  },
  {
    id: 'M02',
    text: 'Communication Matrix. Research Basis; Using the Matrix.',
    note: 'T03 用于早期沟通水平。普通表达按钮不是正式矩阵评估。',
    url: 'https://www.communicationmatrix.org/Matrix/Pages/UsingTheMatrix',
  },
  {
    id: 'M03',
    text: 'Chien, C. W., et al. (2020). Development and psychometric evaluation of the Chinese version of the PEM-CY. Disability and Rehabilitation, 42(15), 2204–2214.',
    note: '香港 5—12 岁样本，按过去 4 个月了解参与和环境。不能用每周短记录冒充正式复测。',
    url: 'https://ira.lib.polyu.edu.hk/handle/10397/89342',
  },
  {
    id: 'M04',
    text: 'Li, L., et al. (2023). Content validity of the Picture My Participation in mainland China. SJOT, 30(8), 1237–1247.',
    note: 'T05 大陆 5—9 岁内容效度研究。不能把点点自编的"喜欢"选项标为 PMP-C 结果或全国常模。',
    url: 'https://link.springer.com/article/10.1080/11038128.2023.2220911',
  },
  {
    id: 'M05',
    text: 'Youthinmind. What is the SDQ; Du, Y., Kou, J., & Coghill, D. (2008). The validity, reliability and normative scores of the SDQ in China. CAPMH, 2, 8.',
    note: 'T06 对 6—9 岁使用家长或教师版，标准与随访时间窗分开。不能独立诊断焦虑或判断不适原因。',
    url: 'https://www.sdqinfo.org/a0.html',
  },
  {
    id: 'M06',
    text: 'Varni, J. W., & Mapi Research Trust. (2023). Scaling and Scoring for the Acute and Standard Versions of the PedsQL. V21.3.',
    note: 'T07 用 5—7 岁或 8—12 岁适龄表。0—100 结果不与其他工具混成总能力分。',
    url: 'https://pedsql.org/PedsQL-Scoring.pdf',
  },
  {
    id: 'M07',
    text: 'Yang, R., et al. (2021). Psychometric properties of the Caregiver Strain Questionnaire among Chinese parents of children with ADHD or ASD. General Psychiatry, 34, e100246.',
    note: 'T08 大陆研究提供初步测量证据。CGSQ 不是 K08 试验所用的 PSI-SF，不能借用该试验结果设定阈值。',
    url: 'https://pubmed.ncbi.nlm.nih.gov/33782658/',
  },
  {
    id: 'M08',
    text: 'Ruble, L., McGrew, J. H., & Toland, M. D. (2012). Goal attainment scaling as an outcome measure in RCTs of psychosocial interventions in autism. JADD, 42(9), 1974–1983.',
    note: 'T09 需明确可观察等级、取样条件与评分依据。不合计成综合 T 分，不把等级差当等距改善。',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3358457/',
  },
  {
    id: 'M09',
    text: 'Staunton, H., et al. (2025). Development of a Goal Attainment Scale (GAS) outcome measure for clinical interventional studies in paediatric autism. Autism, 29(12), 2975–2990.',
    note: '面向 5—17 岁群体的方法开发。不等同已验证的大陆中文版。',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12618709/',
  },
];

export function refById(id: string): Reference | undefined {
  return REFERENCES.find((r) => r.id === id);
}
