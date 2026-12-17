/**
 * 站内问答（第二批三·C）。
 *
 * 定位：这是**站内问答**，不是通用 AI 对话。回复来自已审定的活动、使用方法和
 * 需求表达，用本地意图映射 + 内容检索生成简短答复与可点行动。
 * 不调用外部模型或付费接口，不发送儿童资料到外部服务。
 *
 * 上下文（负责人复核 01 · 2）：
 * 回复引擎必须接收明确的页面上下文（route/goalId/planVersion/activity/step），
 * 不能凭空声称"现在在第几步"。读不到实际步骤时就说"打开活动，一起看步骤"。
 */
import {
  CHILD_COURSE_CARDS,
  CHILD_COURSE_LINES,
  CHILD_COURSE_UNITS,
  PARENT_COURSE_LINE_ID,
  cardByCode,
} from '../data/courses';
import { TOOLS } from '../data/tools';

export interface ReplyAction {
  label: string;
  to: string;
}

export interface Reply {
  text: string;
  actions: ReplyAction[];
  understood: boolean;
  intent: string;
}

/**
 * 页面上下文。由组件从 route 与 store 组装后传入。
 * 全部可选：读不到就不猜。
 */
export interface DialogContext {
  /** 当前路由名 */
  routeName?: string;
  routePath?: string;
  currentActivityPath?: string;
  /** 当前活动的代码（来自 route.query.activity 或儿童资源） */
  activityCode?: string;
  /** 当前目标 */
  goalId?: string;
  goalCode?: string;
  /** 计划版本 */
  planVersion?: number | null;
  /** 该版本该活动的步骤标签（真实步骤，读不到就是空数组） */
  stepLabels?: string[];
  /** 当前处于第几步（0 基）；未知为 null */
  stepIndex?: number | null;
  /** 报告类型（在报告页时） */
  reportKind?: 'R1' | 'R2' | 'R3';
  observationDates?: readonly string[];
}

export interface ReplyEngine {
  reply(input: string, ctx?: DialogContext): Reply;
}

/** 从上下文推导"打开活动"的正确链接（带目标与版本） */
export function inChildSpace(ctx: DialogContext) {
  return ctx.routePath?.startsWith('/child-space') ?? false;
}

export function activityLink(ctx: DialogContext): ReplyAction {
  const card = ctx.activityCode ? cardByCode(ctx.activityCode) : undefined;
  const child = inChildSpace(ctx);
  if (card?.lineId === PARENT_COURSE_LINE_ID) {
    return child ? { label: '选一个活动', to: '/child-space' } : PARENT_ACT;
  }
  if (!card)
    return child ? { label: '选一个活动', to: '/child-space' } : { label: '选一个活动', to: '/courses' };
  if (ctx.currentActivityPath) return { label: '回到这一步', to: ctx.currentActivityPath };
  const play = card.media === 'packing' || card.media === 'turn';
  const route = child ? '/child-space/activity/' + card.code : '/courses/' + card.code + (play ? '/run' : '');
  return { label: `打开「${card.title}」`, to: route + activityQuery(ctx) };
}

function activityQuery(ctx: DialogContext): string {
  if (!ctx.goalId || !ctx.planVersion) return '';
  return '?' + new URLSearchParams({ goalId: ctx.goalId, planVersion: String(ctx.planVersion) }).toString();
}

/** 报告页对应的报告链接 */
function reportLink(ctx: DialogContext): ReplyAction {
  if (ctx.reportKind === 'R1') return { label: '看这份报告', to: '/child-profile/report-r1' };
  if (ctx.reportKind === 'R2') return { label: '看这份报告', to: '/plan/report-r2' };
  if (ctx.reportKind === 'R3') return { label: '看这份报告', to: '/records/report-r3' };
  // 不在报告页时给最近的一份
  return { label: '看阶段回顾', to: '/records/report-r3' };
}

const ACT = {
  plan: { label: '看支持计划', to: '/plan' },
  records: { label: '看这几次记录', to: '/records' },
  newRecord: { label: '记一次观察', to: '/records/new' },
  tools: { label: '看评估工具库', to: '/child-profile/tools' },
  play: { label: '和点点玩一下', to: '/child-space/play' },
};

/**
 * 当前步骤描述（负责人复核 01 · 2）。
 * 只有拿到真实步骤标签与步骤索引时才说"现在在第几步"，
 * 否则退回到"打开活动一起看"。
 */
export function currentStepText(ctx: DialogContext): { text: string; knowsStep: boolean } {
  const labels = ctx.stepLabels || [];
  const idx = ctx.stepIndex;

  if (labels.length && idx !== null && idx !== undefined && idx >= 0 && idx < labels.length) {
    return {
      text: `这一步是「${labels[idx]}」，一共 ${labels.length} 步。想停一下也可以。`,
      knowsStep: true,
    };
  }
  if (labels.length) {
    return {
      text: `这个活动有 ${labels.length} 步：${labels.slice(0, 3).join('、')}${labels.length > 3 ? '…' : ''}。打开活动就能看到现在走到哪一步。`,
      knowsStep: false,
    };
  }
  return {
    text: '打开活动，我们一起看步骤，每一步都会写清楚要做什么。',
    knowsStep: false,
  };
}

interface IntentRule {
  key: string;
  any: string[];
  /** 命中后是否直接返回；否则继续尝试上下文相关回复 */
  build: (ctx: DialogContext) => Reply;
}

/** 真实按钮文本也要命中（负责人复核 01 · 2） */
const RULES: IntentRule[] = [
  {
    key: 'rest',
    any: ['休息', '歇一会儿', '歇一下', '停一下', '累了', '不想做', '暂停', '有点累'],
    build: (ctx) => ({
      text: '好，先休息。想继续的时候再回来，不继续也可以。',
      actions: [activityLink(ctx)],
      understood: true,
      intent: 'rest',
    }),
  },
  {
    key: 'help',
    any: ['帮帮我', '帮我', '帮忙', '不会', '怎么做', '教教我', '需要帮助', '不知道'],
    build: (ctx) => {
      const step = currentStepText(ctx);
      return {
        text: `需要帮忙很正常。${step.knowsStep ? step.text : '打开活动，我们一起看这一步要做什么。'}`,
        actions: [activityLink(ctx)],
        understood: true,
        intent: 'help',
      };
    },
  },
  {
    key: 'next-step',
    any: ['下一步', '做什么', '接着做什么', '步骤', '现在做什么', '到哪了'],
    build: (ctx) => {
      const step = currentStepText(ctx);
      return {
        text: step.text,
        actions: [activityLink(ctx)],
        understood: true,
        intent: 'next-step',
      };
    },
  },
  {
    key: 'choose-activity',
    any: ['选一个活动', '换个活动', '有什么活动', '想玩什么', '找活动', '我想玩'],
    build: () => ({
      text: `课程库里有 ${CHILD_COURSE_LINES.length} 条方向，写好的卡片可以直接打开。`,
      actions: [{ label: '打开课程库', to: '/courses' }, ACT.play],
      understood: true,
      intent: 'choose-activity',
    }),
  },
  {
    key: 'records',
    any: ['记录', '看看今天', '做过什么', '观察', '之前做'],
    build: () => ({
      text: '这里能看到已经记下的生活观察。做一次就可以记一条。',
      actions: [ACT.records, ACT.newRecord],
      understood: true,
      intent: 'records',
    }),
  },
  {
    key: 'report',
    any: ['报告', '读懂', '看不懂', '评估结果', '回顾', '这个图'],
    build: (ctx) => ({
      text:
        ctx.reportKind === 'R1'
          ? '可以先看孩子的优势、兴趣和家里最关心的事。每条发现旁边都有资料来源。'
          : ctx.reportKind === 'R2'
            ? '先看每个目标和可以在家试的小活动。计划里也写了大人怎样陪、过多久一起回顾。'
            : '先看每个目标这段时间的观察，再一起决定哪种支持可以继续用、哪里可以换个办法。',
      actions: [reportLink(ctx), ACT.plan],
      understood: true,
      intent: 'report',
    }),
  },
  {
    key: 'tools',
    any: ['工具', '量表', '评估工具', '要不要测评', '测评'],
    build: () => ({
      text: `工具库现在有 ${TOOLS.length} 项可选，按你关心的方面找就行。`,
      actions: [ACT.tools, ACT.plan],
      understood: true,
      intent: 'tools',
    }),
  },
  {
    key: 'play',
    any: ['玩', '一起玩', '游戏', '轮流', '你一下我一下', '我想玩'],
    build: () => ({
      text: '可以玩「你一下，我一下」：我先做一个动作，你点一下回应，然后我再回应你。',
      actions: [ACT.play, { label: '看声音活动', to: '/courses/C03-A02' }],
      understood: true,
      intent: 'play',
    }),
  },
];

const COURSES: ReplyAction = { label: '打开课程库', to: '/courses' };
const PARENT_SUPPORT: ReplyAction = { label: '打开家长支持', to: '/family-support' };
const PARENT_ACT: ReplyAction = {
  label: '打开「先照顾自己，再回应孩子」',
  to: '/family-support/practice/act',
};
const REPORTS: ReplyAction[] = [
  { label: '看评估报告', to: '/child-profile/report-r1' },
  { label: '看支持计划报告', to: '/plan/report-r2' },
  { label: '看阶段回顾', to: '/records/report-r3' },
];
const SETTINGS: ReplyAction = { label: '打开设置', to: '/settings' };
const BEIJING_ZONE = 'Asia/Shanghai';
const LOCAL_DATE = new Intl.DateTimeFormat('zh-CN', {
  timeZone: BEIJING_ZONE,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
});
const LOCAL_TIME = new Intl.DateTimeFormat('zh-CN', {
  timeZone: BEIJING_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const DAY_OFFSETS = new Map([
  ['前天', -2],
  ['昨天', -1],
  ['明天', 1],
  ['后天', 2],
]);
const DATE_QUESTION =
  /^(前天|昨天|今天|今日|明天|后天|现在|当前)?(?:的|是)?(?:(?:几[号日]|几月(?:几[号日])?)(?:星期几|周几)?|(?:星期|礼拜|周)几(?:几月几[号日])?|什么日[期子]|哪一天|日期(?:是?(?:多少|几[号日]))?)$/;
const TIME_QUESTION = /^(?:(?:现在|此刻|当前)(?:是|的)?(?:几点(?:几分)?|什么时间|时间)|几点(?:几分)?)$/;

function basicReply(text: string, actions: ReplyAction[] = [], intent = 'platform'): Reply {
  return { text, actions, understood: true, intent };
}

function lookupKey(text: string) {
  return text.normalize('NFKC').replace(/[\p{P}\s]/gu, '');
}

function calendarReply(question: string, now: Date): Reply | null {
  const request = question
    .replace(
      /^(?:点点|请问|请|你知道|(?:能不能|能|可以)?告诉我|我想知道|(?:帮我|给我)?(?:(?:联网|上网)?查(?:一下|查)?|看看))+/,
      '',
    )
    .replace(/[呗吧哈]+$/, '');
  const date = request.match(DATE_QUESTION);
  if (date) {
    const day = date[1] ?? '今天';
    const offset = DAY_OFFSETS.get(day) ?? 0;
    const target = new Date(now.getTime() + offset * 86_400_000);
    const label = offset === 0 ? '今天' : day;
    return basicReply(label + '是 ' + LOCAL_DATE.format(target) + '。', [], 'date');
  }
  if (TIME_QUESTION.test(request)) {
    return basicReply('现在是 ' + LOCAL_TIME.format(now) + '。', [], 'time');
  }
  return null;
}

function parentSupportLookup(question: string, isLookup: boolean, ctx: DialogContext): Reply | null {
  const practice = /先照顾自己(?:再回应孩子)?/;
  const practiceMatch =
    /^(?:先照顾自己(?:再回应孩子)?|C05A01)$/i.test(question) || (isLookup && practice.test(question));
  const module = /家庭支持|家长支持|家长.{0,5}(?:放松|练习|课程)|正念练习|音乐放松|放松练习/;
  if (
    !practiceMatch &&
    !/^(?:家庭支持|家长支持|陪伴也照顾自己|正念练习|音乐放松|放松练习)$/.test(question) &&
    !(isLookup && module.test(question))
  )
    return null;
  if (inChildSpace(ctx)) return basicReply('这件事可以请家长一起看。', [], 'family-info');
  return practiceMatch
    ? basicReply('这项练习可以在家长支持里打开。', [PARENT_ACT], 'family-info')
    : basicReply('家长支持里可以找到给照护者的放松和陪伴练习。', [PARENT_SUPPORT], 'family-info');
}

function courseLookup(question: string, isLookup: boolean, ctx: DialogContext): Reply | null {
  const child = inChildSpace(ctx);
  const unit = CHILD_COURSE_UNITS.find((item) => {
    const title = lookupKey(item.title);
    return question === title || (isLookup && question.includes(title));
  });
  const topic =
    (isLookup || /^有.{0,18}(?:活动|课程|练习|卡片|游戏)$/.test(question)) &&
    /(?:活动|课程|练习|卡片|游戏)/.test(question);
  const card = unit
    ? cardByCode(unit.code)
    : topic && /轮流|声音|节奏/.test(question)
      ? CHILD_COURSE_CARDS.find((item) => item.media === 'turn')
      : topic && /收拾书包|出门准备/.test(question)
        ? CHILD_COURSE_CARDS.find((item) => item.media === 'packing')
        : undefined;
  if (card) {
    return child
      ? basicReply(
          `可以试试「${card.title}」。`,
          [{ label: '打开活动', to: '/child-space/activity/' + card.code }],
          'course',
        )
      : basicReply(
          '「' + card.title + '」' + card.minutes + '。' + card.goal,
          [{ label: '打开活动卡', to: '/courses/' + card.code }],
          'course',
        );
  }
  if (child) {
    return unit || (isLookup && question.includes('活动'))
      ? basicReply('到孩子活动空间挑一个吧。', [{ label: '选一个活动', to: '/child-space' }], 'course')
      : null;
  }
  if (unit) return basicReply('「' + unit.title + '」在课程库里标为筹备中。', [COURSES], 'course');

  const line = CHILD_COURSE_LINES.find((item) => {
    const title = lookupKey(item.name);
    return question === title || (isLookup && question.includes(title));
  });
  if (line) return basicReply('「' + line.name + '」这条课程线里，' + line.need, [COURSES], 'course');
  const courseQuestion =
    /^(?:星伴(?:里面|里)?(?:有)?|课程库里的?)?(?:都有|有)?(?:什么|哪些|啥)?(?:课程库|课程|活动|亲子活动)(?:有哪些|有什么|在哪|在哪里|入口)?$/;
  const siteCourse =
    /(?:星伴|站内|平台|课程库).{0,12}(?:课程|活动)|(?:课程|活动).{0,12}(?:星伴|站内|平台|课程库)/;
  if (courseQuestion.test(question) || (isLookup && siteCourse.test(question))) {
    return basicReply(
      '课程库里有 ' + CHILD_COURSE_CARDS.length + ' 张可以打开的完整活动卡。',
      [COURSES, ACT.play],
      'course',
    );
  }
  return null;
}

/** 日期和可核对的站内问题直接回答，其余交给对话模型。 */
export function basicPetReply(input: string, ctx: DialogContext = {}, now = new Date()): Reply | null {
  const question = lookupKey(input.trim()).replace(/(?:啦|呀|呢|啊|吗|嘛|了)+$/, '');
  const calendar = calendarReply(question, now);
  if (calendar) return calendar;
  const child = inChildSpace(ctx);
  if (
    /^(?:点点|你|星伴)?(?:都|还)?(?:有什么(?:功能|用处)|能做什么|能干什么|会做什么|可以做什么|功能介绍|怎么用)$/.test(
      question,
    )
  ) {
    if (child)
      return basicReply('你可以跟我说话、一起玩，或者问我这一步怎么做。', [ACT.play], 'capabilities');
    return basicReply(
      '你可以问我日期、找星伴里的活动或报告，也可以和我聊天。想查新消息的话，可以直接说「帮我联网查」。',
      [COURSES, ACT.play],
      'capabilities',
    );
  }
  const isSiteQuestion = /星伴|站内|平台里/.test(question);
  const externalSearch =
    /(?:联网|上网|网上|百度).{0,6}(?:查|搜|找|核实|看看)|(?:帮我|请|给我)(?:再)?联网|搜索网页/;
  if (!isSiteQuestion && externalSearch.test(question)) return null;

  const stepQuestion =
    /^(?:(?:请问|点点|我|我们)?(?:现在|接着|接下来)?(?:做什么|该做什么)|(?:现在)?(?:到哪一步|第几步)|(?:我)?(?:忘了|忘记|不知道)?下一步(?:做什么|干什么)?|这一步(?:做什么|怎么做))$/;
  if (stepQuestion.test(question) && (ctx.currentActivityPath || child)) {
    const step = ctx.stepIndex == null ? undefined : ctx.stepLabels?.[ctx.stepIndex];
    const text = child
      ? step
        ? `这一步是「${step}」。`
        : '打开活动，我们一起看要做哪一步。'
      : currentStepText(ctx).text;
    return basicReply(text, [activityLink(ctx)], 'next-step');
  }
  const lookup =
    /在哪|哪里|怎么(?:去|找|看|做|用|打开|进|调|改|设置)|(?:帮我|请|给我)(?:看|查|找|打开)|有什么|有没有|有(?:哪些|什么)|入口|找(?:个|一下)?|打开|我想(?:看|找|做|用|打开|问)|多久|几分钟|多少分钟/.test(
      question,
    );
  const family = parentSupportLookup(question, lookup, ctx);
  if (family) return family;
  if (child) {
    if (
      /^(?:点点|我)?(?:想|要|可以|先)?(?:一起玩|玩一会儿|玩个游戏|玩|休息|歇一会儿|歇一下|停一下|暂停|帮帮我|需要帮助)$/.test(
        question,
      )
    ) {
      return localReply(input, ctx);
    }
    if (/支持计划|观察记录|孩子档案|评估报告/.test(question) && (lookup || isSiteQuestion)) {
      return basicReply('这件事可以请家长一起看。', [], 'family-info');
    }
    return courseLookup(question, lookup, ctx);
  }

  const countRequest =
    /(?:记录|观察).{0,7}(?:有|多少|几条|几次)|(?:有|记了|记录了|做了)(?:多少|几条|几次|没有).{0,10}(?:记录|观察)|今天.{0,6}(?:有|做过|记过|记了|记录了).{0,6}(?:记录|观察)/;
  if (ctx.observationDates && countRequest.test(question)) {
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');
    const todayOnly = question.includes('今天');
    const count = todayOnly
      ? ctx.observationDates.filter((day) => day.startsWith(today)).length
      : ctx.observationDates.length;
    const detail = todayOnly ? '今天有 ' : '星伴里共有 ';
    return basicReply(detail + count + ' 条生活观察记录。', [ACT.records], 'records-count');
  }

  const course = courseLookup(question, lookup, ctx);
  if (course) return course;
  if (
    /^(?:星伴|点点)?(?:设置|调整点点|显示点点|恢复点点)$/.test(question) ||
    (lookup && /设置|点点.{0,8}(?:大小|位置|停靠|减少动作)|(?:隐藏|显示|恢复)点点/.test(question))
  ) {
    return basicReply('到设置里的「点点」就能调整大小、停靠位置，也可以重新显示点点。', [SETTINGS]);
  }
  if (
    /^(?:报告|评估报告|支持计划报告|阶段回顾|评估结果)$/.test(question) ||
    (lookup && /报告|阶段回顾|评估结果/.test(question))
  ) {
    const report = /阶段|成长|回顾|报告三/.test(question)
      ? REPORTS[2]
      : /计划|报告二/.test(question)
        ? REPORTS[1]
        : /评估|报告一/.test(question)
          ? REPORTS[0]
          : null;
    return basicReply(
      report ? '可以从这里打开这份报告。' : '星伴里可以查看评估、支持计划和阶段回顾。',
      report ? [report] : REPORTS,
    );
  }
  if (
    /^(?:生活记录|生活观察|观察记录|记一次观察)$/.test(question) ||
    (lookup && /生活记录|生活观察|观察记录|记一次|观察|记录/.test(question))
  ) {
    return basicReply('在「生活记录」可以查看已有的观察，也可以记下一次新观察。', [
      ACT.records,
      ACT.newRecord,
    ]);
  }
  if (/^(?:评估工具|评估工具库)$/.test(question) || (lookup && /评估工具|工具库|量表/.test(question))) {
    return basicReply('星伴的评估工具都在评估工具库里，可以按你关心的方面找。', [ACT.tools]);
  }
  if (question === '支持计划' || (lookup && /支持计划|星伴里.{0,10}目标/.test(question))) {
    return basicReply('在「支持计划」可以看当前目标和对应的活动建议。', [ACT.plan]);
  }
  if (lookup && /儿童空间|儿童活动空间|和点点一起玩|一起玩/.test(question)) {
    return basicReply('可以直接玩轮流小游戏，或到儿童活动空间挑一个活动。', [
      ACT.play,
      { label: '打开儿童活动空间', to: '/child-space' },
    ]);
  }
  return null;
}

/** 内容检索：问题里出现活动标题时指向那个活动 */
function matchActivity(input: string): Reply | null {
  const hit = CHILD_COURSE_CARDS.find((c) => {
    const head = c.title.slice(0, 4);
    return head.length >= 3 && input.includes(head);
  });
  if (!hit) return null;
  return {
    text: `「${hit.title}」大约 ${hit.minutes}。`,
    actions: [
      { label: '打开这个活动', to: `/courses/${hit.code}` },
      { label: '打开课程库', to: '/courses' },
    ],
    understood: true,
    intent: 'activity-match',
  };
}

export function unknownReply(ctx: DialogContext = {}): Reply {
  return {
    text: '这个问题我还不太懂。你可以换个说法，也可以请家长一起看看。',
    actions: [activityLink(ctx)],
    understood: false,
    intent: 'unknown',
  };
}

/** 空输入 */
export function emptyReply(): Reply {
  return {
    text: '你还没有输入内容。可以说一句想做的事，或者点下面的卡片。',
    actions: [],
    understood: false,
    intent: 'empty',
  };
}

/**
 * 本地回复实现。
 * @param input 用户输入
 * @param ctx   页面上下文；读不到实际步骤时不会自称知道第几步
 */
export function localReply(input: string, ctx: DialogContext = {}): Reply {
  const text = String(input || '').trim();
  if (!text) return emptyReply();
  const family = parentSupportLookup(lookupKey(text), true, ctx);
  if (family) return family;

  // 报告页优先解释报告
  for (const rule of RULES) {
    if (!rule.any.some((k) => text.includes(k))) continue;
    if (inChildSpace(ctx)) {
      if (rule.key === 'choose-activity' || rule.key === 'play') {
        return {
          text: '我们来轮流玩。我先做一个动作，再到你。',
          actions: [ACT.play],
          understood: true,
          intent: 'play',
        };
      }
      if (!['rest', 'help', 'next-step'].includes(rule.key)) break;
    }
    return rule.build(ctx);
  }

  const activityHit = !inChildSpace(ctx) && matchActivity(text);
  if (activityHit) return activityHit;
  // 在报告页问"这是什么"时也能给出解释
  if (ctx.reportKind && /这|什么|意思|怎么/.test(text)) {
    return RULES.find((r) => r.key === 'report')!.build(ctx);
  }
  return unknownReply(ctx);
}

/**
 * "再说一遍"：重复上一条点点回复，保留同样的可点行动
 * （负责人复核 01 · 2：不是一律改说装包第一步）。
 */
export function repeatReply(lastPet: { text: string; actions?: ReplyAction[] } | null): Reply {
  if (!lastPet) {
    return {
      text: '我还没有说过什么。你可以先问我一句，或者说想做什么。',
      actions: [],
      understood: false,
      intent: 'repeat-empty',
    };
  }
  return {
    text: lastPet.text,
    actions: lastPet.actions || [],
    understood: true,
    intent: 'repeat',
  };
}

/** 快捷按钮及未填写密钥时使用的站内引擎。 */
export const localEngine: ReplyEngine = {
  reply: (input: string, ctx?: DialogContext) => localReply(input, ctx),
};
