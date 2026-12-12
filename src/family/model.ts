import { z } from 'zod';

const id = z.string().min(1).max(80);
const shortText = z.string().max(160);
const text = z.string().max(2000);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timestamp = z.string().datetime();
const positiveVersion = z.number().int().positive();

export const kinds = ['change', 'daily', 'express'] as const;
export const kindLabels = { change: '安排变化', daily: '日常准备', express: '随时表达' };
export const images = {
  none: { label: '只看文字', url: '' },
  home: { label: '在家', url: '/town/home-activity-pictures.png' },
  bag: { label: '书包', url: '/town/bag.webp' },
  rain: { label: '下雨', url: '/town/rain.webp' },
  library: { label: '图书馆', url: '/town/library-queue.png' },
  quiet: { label: '安静的地方', url: '/town/quiet.webp' },
  school: { label: '学校', url: '/town/school.webp' },
  city: { label: '在外面', url: '/town/city.webp' },
} as const;
export const imageNames = ['none', 'home', 'bag', 'rain', 'library', 'quiet', 'school', 'city'] as const;
export const presentationModes = ['text', 'picture', 'voice', 'any'] as const;
export const expressionOptions = {
  help: '可以帮帮我吗？',
  pause: '我想停一下。',
  change: '我想换一个。',
  quiet: '我想去安静的地方。',
  no: '我不想这样做。',
  continue: '我想继续。',
} as const;
export type Expression = keyof typeof expressionOptions;
export type SceneKind = typeof kinds[number];
export type ImageName = keyof typeof images;

export const cardFields = ['before', 'after', 'companion', 'unchanged', 'time', 'reason'] as const;
export const fieldLabels = {
  before: '原来的安排', after: '接下来的安排', companion: '陪同的人',
  unchanged: '保持不变的事', time: '时间', reason: '原因',
};
export type CardField = typeof cardFields[number];
const fieldSchema = z.object({
  value: shortText,
  state: z.enum(['unknown', 'candidate', 'confirmed']),
  source: z.enum(['blank', 'manual', 'text']),
  evidence: shortText, revision: positiveVersion.optional(), replaces: shortText.optional(),
}).strict();
const stepSchema = z.object({ id, label: shortText, image: z.enum(imageNames) }).strict();
const cardSchema = z.object({
  id, seriesId: id, version: positiveVersion, kind: z.enum(kinds), title: shortText,
  day, savedAt: timestamp, original: text, revision: positiveVersion.optional(),
  fields: z.object({
    before: fieldSchema, after: fieldSchema, companion: fieldSchema,
    unchanged: fieldSchema, time: fieldSchema, reason: fieldSchema,
  }).strict(),
  options: z.array(stepSchema).max(24), steps: z.array(stepSchema).max(24),
  image: z.enum(imageNames), mode: z.enum(presentationModes),
  methodTip: shortText, leadWith: z.enum(['change', 'unchanged']),
}).strict();

export const factFields = ['expression', 'behavior', 'response', 'inference', 'result', 'opportunity', 'outcome', 'support', 'rushed'] as const;
export const factLabels = {
  expression: '孩子的表达', behavior: '看到的动作', response: '大人的回应',
  inference: '成人推测', result: '后来发生的事', opportunity: '发生机会',
  outcome: '步骤结果', support: '帮助方式', rushed: '时间压力',
};
export const factSources = ['孩子原话', '成人观察', '成人自述', '成人推测', '观察描述', '儿童屏幕表达', '人工确认'] as const;
const factSchema = z.object({
  subject: shortText, field: z.enum(factFields), value: text.min(1),
  source: z.enum(factSources), evidence: text,
}).strict();

const eventSchema = z.object({
  id, cardId: id.nullable(), day, scene: shortText, kind: z.enum(kinds),
  note: text, question: shortText, facts: z.array(factSchema).max(120),
  savedAt: timestamp, noteSource: z.enum(['life', 'island']),
}).strict();
const methodSchema = z.object({
  id, familyId: id, childId: id, title: shortText.min(1), cue: shortText.min(1),
  kind: z.enum([...kinds, 'any']), scene: shortText, mode: z.enum(presentationModes),
  materials: z.array(shortText).max(20), conflictKey: shortText, confirmedAt: timestamp,
  status: z.enum(['active', 'disabled', 'unconfirmed']), expiresOn: day.nullable(),
  aliases: z.array(shortText).max(12).optional(), favorite: z.boolean(), sourceEventId: id.nullable(), leadWith: z.enum(['change', 'unchanged']),
}).strict();

const opportunities = ['unknown', 'no-opportunity', 'happened'] as const;
const outcomes = ['unknown', 'completed', 'not-completed', 'paused'] as const;
const support = ['none', 'gesture', 'verbal', 'model', 'joint', 'mixed'] as const;
const observationStepSchema = z.object({
  stepId: id, label: shortText, opportunity: z.enum(opportunities), outcome: z.enum(outcomes),
  support: z.enum(support).nullable(), supportNote: shortText,
}).strict();
const conditionSchema = z.object({
  materials: shortText, scene: shortText, visualSupport: shortText, adultResponse: shortText,
  rushed: z.boolean().nullable(), stepsVersion: z.string().max(5000),
}).strict();
const planSchema = z.object({
  id, planId: id, goalId: id, version: positiveVersion, childId: id,
  title: shortText.min(1), observable: shortText.min(1), adultResponse: shortText,
  activity: shortText.min(1), steps: z.array(stepSchema).min(1).max(24), savedAt: timestamp,
}).strict();
const observationSchema = z.object({
  id, eventId: id, familyId: id, childId: id, planVersionId: id,
  planId: id, goalId: id, version: positiveVersion, activity: shortText,
  day, conditions: conditionSchema, steps: z.array(observationStepSchema).min(1).max(24),
  savedAt: timestamp,
}).strict();
const reportSchema = z.object({
  id, type: z.enum(['R1', 'R2', 'R3']), version: positiveVersion, day, savedAt: timestamp,
  title: shortText, summary: z.array(text).max(5000),
  eventIds: z.array(id), planVersionIds: z.array(id), cardIds: z.array(id),
}).strict();
const profileSchema = z.object({ alias: shortText, wayToCommunicate: shortText, preferredSupport: shortText }).strict();

// Private assessments and parent reflections never enter the child or handoff projection.
const journalSchema = z.object({
  id, day, topic: z.enum(['assessment', 'parent', 'reading']), source: shortText, title: shortText,
  lines: z.array(text.min(1)).min(1).max(100),
}).strict();
export type JournalItem = z.infer<typeof journalSchema>;

export const familySchema = z.object({
  schema: z.literal(1), familyId: id, childId: id, profile: profileSchema,
  cards: z.array(cardSchema), events: z.array(eventSchema), methods: z.array(methodSchema),
  plans: z.array(planSchema), observations: z.array(observationSchema), reports: z.array(reportSchema),
  journal: z.array(journalSchema).default([]), favoriteCourse: shortText.default(''),
  deleted: z.array(id),
}).strict();

export type Card = z.infer<typeof cardSchema>;
export type CardFact = z.infer<typeof fieldSchema>;
export type CardItem = z.infer<typeof stepSchema>;
export type Fact = z.infer<typeof factSchema>;
export type LifeEvent = z.infer<typeof eventSchema>;
export type Method = z.infer<typeof methodSchema>;
export type Plan = z.infer<typeof planSchema>;
export type FormalObservation = z.infer<typeof observationSchema>;
export type ObservationStep = z.infer<typeof observationStepSchema>;
export type Report = z.infer<typeof reportSchema>;
export type FamilyData = z.infer<typeof familySchema>;
export type Profile = z.infer<typeof profileSchema>;

export function uid() {
  return globalThis.crypto.randomUUID();
}

export function emptyFamily(): FamilyData {
  return {
    schema: 1, familyId: uid(), childId: uid(),
    profile: { alias: '', wayToCommunicate: '', preferredSupport: '' },
    cards: [], events: [], methods: [], plans: [], observations: [], reports: [], journal: [], favoriteCourse: '', deleted: [],
  };
}

export function lastVersions<T>(entries: readonly T[], group: (entry: T) => string, version: (entry: T) => number) {
  const results = new Map<string, T>();
  for (const entry of entries) {
    const previous = results.get(group(entry));
    if (!previous || version(entry) > version(previous)) results.set(group(entry), entry);
  }
  return [...results.values()];
}
