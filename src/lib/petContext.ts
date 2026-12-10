import { cardByCode } from '../data/courses';
import { activityLink, inChildSpace, type DialogContext, type ReplyAction } from './petDialog';

export interface PetGuide {
  audience: 'child' | 'parent';
  lead: string;
  activity?: {
    title: string;
    step?: string;
    action: ReplyAction;
  };
}

export function PET_CONTEXT(ctx: DialogContext): PetGuide {
  if (inChildSpace(ctx)) {
    return { audience: 'child', lead: '我在这儿，想说就说吧。' };
  }
  const card = ctx.activityCode ? cardByCode(ctx.activityCode) : undefined;
  const step = ctx.currentActivityPath && ctx.stepIndex != null
    ? ctx.stepLabels?.[ctx.stepIndex]
    : undefined;
  const action = activityLink(ctx);
  let lead = '忙完可以把刚才发生的事告诉我，我帮你整理。';
  if (ctx.reportKind) lead = '可以问我怎么看这份报告，也可以找活动或计划。';
  if (ctx.routeName === 'child-profile' || ctx.routeName === 'tools') {
    lead = '可以跟我说你关心的问题，我帮你找星伴里的内容。';
  }
  return {
    audience: 'parent',
    lead,
    activity: card && {
      title: card.title,
      step,
      action: { ...action, label: step ? '继续这一步' : '打开活动' },
    },
  };
}
