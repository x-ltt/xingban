import { cardFields, uid, type Card, type CardField, type CardFact, type CardItem, type ImageName } from '../model';
import { undetermined as uncertain } from '../changeLanguage';

export const blankFact = (): CardFact => ({ value: '', state: 'unknown', source: 'blank', evidence: '' });

export const templates = {
  change: { title: '安排变了', image: 'none', steps: [] },
  daily: { title: '出门前的小准备', image: 'bag', steps: ['水壶', '课本', '雨伞'] },
  express: { title: '我想说', image: 'none', steps: [] },
} as const;

export function cardItem(label = '', image: ImageName = 'none'): CardItem {
  return { id: uid(), label, image };
}

function invalidate(card: Card, word: string, except?: CardField) {
  if (!word) return;
  const place = word.replace(/^(?:去|在)(?=..)/u, '');
  const references = (text: string) => text.includes(word) || (place.length >= 2 && text.includes(place));
  for (const key of cardFields) {
    if (key !== except && key !== 'before' && references(card.fields[key].value))
      card.fields[key] = blankFact();
  }
  card.options = card.options.filter((item) => !references(item.label));
  if (references(card.methodTip)) card.methodTip = '';
  if (references(card.title)) card.title = templates[card.kind].title;
}

export function setField(
  card: Card,
  field: CardField,
  raw: string,
  evidence = '',
  source: CardFact['source'] = 'manual',
) {
  const value = raw.trim().slice(0, 160);
  const previous = card.fields[field];
  const prior = previous.value;
  const isUnknown = !value || uncertain.test(value);
  if (prior === value && previous.source === source && previous.evidence === evidence.slice(0, 160)) return;
  if (prior && ['companion', 'time', 'after'].includes(field)) {
    invalidate(card, prior, field);
    // 可选活动和配图依赖原目的地，即使名称中没有出现地点也不自动沿用。
    if (field === 'companion' || field === 'time') {
      card.image = 'none';
      card.methodTip = '';
    }
    if (field === 'after') {
      for (const item of card.options) invalidate(card, item.label);
      card.options = [];
      card.image = 'none';
      card.methodTip = '';
    }
  }
  card.revision = (card.revision ?? 0) + 1;
  card.fields[field] = {
    value: isUnknown ? '' : value,
    state: isUnknown ? 'unknown' : 'candidate',
    source,
    evidence: evidence.slice(0, 160),
    revision: card.revision,
    ...(prior ? { replaces: prior } : {}),
  };
}

export function removeOption(card: Card, id: string) {
  const item = card.options.find((option) => option.id === id);
  card.options = card.options.filter((option) => option.id !== id);
  if (item?.label.trim()) invalidate(card, item.label);
}
