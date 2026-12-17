import { localDay } from './dates';
import { cloneData } from './data';
import { cardFields, uid, type Card, type CardField, type CardItem, type ImageName, type SceneKind, type Method } from './model';

import { blankFact, cardItem, templates } from './language/cardFields';
export { setField, removeOption, cardItem } from './language/cardFields';
export { changesFromText } from './language/changes';

export function newCard(
  kind: SceneKind,
  date = new Date(),
  method?: Pick<Method, 'mode' | 'leadWith'>,
): Card {
  const id = uid();
  const template = templates[kind];
  return {
    id,
    seriesId: id,
    version: 1,
    kind,
    title: template.title,
    image: template.image,
    day: localDay(date),
    savedAt: date.toISOString(),
    original: '',
    fields: {
      before: blankFact(),
      after: blankFact(),
      companion: blankFact(),
      unchanged: blankFact(),
      time: blankFact(),
      reason: blankFact(),
    },
    options: [],
    steps: template.steps.map((label) => cardItem(label)),
    mode: method?.mode && method.mode !== 'any' ? method.mode : 'picture',
    leadWith: method?.leadWith ?? 'change',
    methodTip: '',
  };
}

export function copyForNewOccasion(card: Card, date = new Date()): Card {
  const next = newCard(card.kind, date, card);
  if (card.kind === 'express') {
    next.options = card.options.map((item) => cardItem(item.label, item.image));
  }
  if (card.kind === 'daily') {
    next.title = card.title;
    next.steps = card.steps.map((step) => cardItem(step.label, step.image));
    next.image = card.image;
  }
  return next;
}

export function isCurrentCard(card: Pick<Card, 'day'>, now = new Date()) {
  return card.day === localDay(now);
}

export function editCard(card: Card): Card {
  return { ...cloneData(card), id: uid(), version: card.version + 1 };
}

export function confirmCard(draft: Card, date = new Date()): Card {
  const card = cloneData(draft);
  card.title = card.title.trim() || templates[card.kind].title;
  card.savedAt = date.toISOString();
  for (const field of cardFields) {
    const fact = card.fields[field];
    fact.state = fact.value.trim() ? 'confirmed' : 'unknown';
  }
  card.options = card.options.filter((item) => item.label.trim());
  card.steps = card.steps.filter((item) => item.label.trim());
  return card;
}

const valueOf = (card: Card, field: CardField) => {
  const fact = card.fields[field];
  return fact.state === 'confirmed' ? fact.value : '';
};

// 临时场景只随本次出示转交，不属于 Card、家庭资料、打印或备份。
export interface LocalScene {
  src: string;
  spots: { x: number; y: number; label: string }[];
}
export interface CardDisplay {
  scene?: LocalScene;
  title: string;
  day: string;
  lines: string[];
  choices: { text: string; image: ImageName }[];
  steps: { text: string; image: ImageName }[];
  image: ImageName;
  showPictures: boolean;
  speech: string;
}

export function projectChild(card: Card): CardDisplay {
  const before = valueOf(card, 'before');
  const after = valueOf(card, 'after');
  const companion = valueOf(card, 'companion');
  const unchanged = valueOf(card, 'unchanged');
  const time = valueOf(card, 'time');
  const cancelled = /闭园|闭馆|不开门|今天不开|暂停开放|取消|不去|关门|关闭/.test(
    card.fields.before.evidence,
  );
  const beforeMessage =
    before &&
    (!after && !cancelled
      ? '原来安排的是' + before + '。'
      : before.startsWith('去')
        ? `今天不${before}了。`
        : /闭园|闭馆|不开门|今天不开|暂停开放|关门|关闭/.test(card.fields.before.evidence)
          ? `${before}今天不开。`
          : `「${before}」的安排变了。`);
  const pickupKnown = companion && /接/.test(card.fields.companion.evidence);
  const change =
    card.kind === 'change'
      ? [
          beforeMessage,
          time && after
            ? `${time}，${after}。`
            : after
              ? `${after}。`
              : time
                ? `时间改为${time}。`
                : pickupKnown
                  ? ''
                  : '下一步还没定。',
        ]
      : [];
  const role = /接(?:放学|你|送|我|孩子|我们|孩子放学|我放学|了|去|到|在|$)/.test(
    card.fields.companion.evidence,
  )
    ? '来接你'
    : '陪你';
  const keep = [
    companion && `${companion}${role}。`,
    unchanged &&
      (/^(?:还是|照旧|仍然|仍旧|依然|照常)/.test(card.fields.unchanged.evidence)
        ? `还是${unchanged}。`
        : /(不变|照旧)$/.test(unchanged)
          ? `${unchanged}。`
          : `${unchanged}不变。`),
  ].filter(Boolean);
  const lines = (card.leadWith === 'unchanged' ? [...keep, ...change] : [...change, ...keep]).filter(Boolean);
  const mapItem = (item: CardItem) => ({ text: item.label, image: item.image });
  const choices = card.options.map(mapItem);
  const steps = card.steps.map(mapItem);
  return {
    title: card.title,
    day: card.day,
    lines,
    choices,
    steps,
    image: card.image,
    showPictures: card.mode !== 'text',
    speech: [
      card.title,
      ...lines,
      ...steps.map((step) => step.text),
      ...choices.map((option) => option.text),
    ].join(' '),
  };
}

export function projectAdult(card: Card) {
  const response =
    card.methodTip ||
    (card.kind === 'express'
      ? '先听孩子想说什么。可以复述一遍，等孩子确认、改口或结束。'
      : card.leadWith === 'unchanged'
        ? '先说没有变化的事，再说今天的新安排。给孩子留些适应时间，可以不选。'
        : '先说哪里变了，再说没变的事。给孩子留些适应时间，可以不选。');
  return { day: card.day, lines: projectChild(card).lines, reason: valueOf(card, 'reason'), response };
}

export const handoffFields = ['message', 'choices', 'response', 'picture'] as const;
export type HandoffField = (typeof handoffFields)[number];
export const handoffLabels: Record<HandoffField, string> = {
  message: '这次允许转达的安排',
  choices: '本次可选项或步骤',
  response: '给接手人的回应提示',
  picture: '卡片图示',
};

export function projectHandoff(card: Card, selections: readonly HandoffField[]) {
  const child = projectChild(card);
  const adult = projectAdult(card);
  return {
    day: child.day,
    message: selections.includes('message') ? child.lines : [],
    choices: selections.includes('choices')
      ? [...child.choices, ...child.steps].map((item) => item.text)
      : [],
    response: selections.includes('response') ? adult.response : '',
    image: selections.includes('picture') ? child.image : ('none' as const),
  };
}
