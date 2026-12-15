import { z } from 'zod';
import {knownPrompt} from '../voiceLines';
import type { FamilyData } from '../model';

// Keep media validation outside the standalone text-extraction bundle.
function defineWork() {
  const line = z.string().trim().max(120);
  const coordinate = z.number().min(0).max(100);
  const index = z.number().int().min(0).max(11);
  const sticker = z.string().max(240000).regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/);
  const picture = z.string().max(1200000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/);
  const spot = z.object({ x: coordinate, y: coordinate, label: line.min(1), cut: sticker.optional() }).strict();
  const photo = z.object({ src: z.union([z.literal('/town/bag.webp'),picture]), spots: z.array(spot).min(1).max(4) }).strict();

  const piece = z.object({
    toy: index, x: coordinate, y: coordinate, facing: z.boolean()
  }).strict();
  const island = z.object({
    pieces: z.array(piece).max(32), likes: z.array(index).max(12),
    hour: z.enum(['白天','傍晚','夜晚','随时间']), season: z.enum(['春','夏','秋','冬']),
    sky: z.enum(['晴天','下雨','下雪']), soft: z.boolean(), still: z.boolean(), large: z.boolean()
  }).strict();
  const story = z.object({
    lead: index, place: index, thing: index, sky: island.shape.sky, event: z.enum(['找不到了','想一起玩','想歇一会']),
    path: z.array(z.number().int().min(0).max(1)).max(3)
  }).strict();
  const trip = z.object({
    when: line, who: line, where: line, how: line, bring: line, support: line,
    steps: z.array(line.min(1)).min(1).max(10), backdrop: index.max(8)
  }).strict();
  const workSchema = z.object({
    id: z.string().uuid(), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    title: line.min(1), note: z.string().max(240).optional(), reply: z.string().max(240).optional(),
    prompt: line.refine(knownPrompt).optional(),
    art: picture.optional(), voice: z.string().max(1800000).regex(/^data:audio\/(ogg|webm|mp4|wav|mpeg);base64,[A-Za-z0-9+/]+=*$/).optional(),
    photo: photo.optional(), trip: trip.optional(), island: island.optional(), story: story.optional()
  }).strict().refine(w=>!!(w.art||w.voice||w.note||w.trip||w.island||w.story)
    && (!w.prompt || !!w.voice && !(w.note||w.art||w.story||w.trip||w.island||w.reply))
    && (!w.photo||!!w.trip) && (!w.story||w.story.place<8)
    && [w.story,w.island,w.trip].filter(Boolean).length<=1,'作品不完整');
  return workSchema;
}
export const workSchema=/* @__PURE__ */defineWork();
export type Work = z.infer<typeof workSchema>;
export type Island = NonNullable<Work['island']>;
export type Story = NonNullable<Work['story']>;
export type Trip = NonNullable<Work['trip']>;
export type Photo = NonNullable<Work['photo']>;
export function makeWork(title:string, content:Partial<Work>):Work {
  const d = new Date();
  return { ...content, title, id: crypto.randomUUID(), day: new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10) };
}
export const archive = (family?:FamilyData|null) => (family as (FamilyData & {keepsakes?:Work[]})|null)?.keepsakes ?? [];
export function keep(family:FamilyData, item:Work) {
  const current = archive(family);
  const prior=current.find(w=>w.id===item.id);
  if(prior){
    if(JSON.stringify(prior)!==JSON.stringify(workSchema.parse(item)))throw Error('同编号作品内容不同，请另存新作品。');
    return;
  }
  if(current.length>=100)throw Error('作品夹已满，请先备份并整理作品。');
  const validated=workSchema.safeParse(item);
  if(!validated.success)throw Error('内容太长或格式不支持，原来的作品还在。');
  Object.assign(family,{keepsakes:[...current,validated.data]});
}
export function forget(family:FamilyData, id:string) {
  if(!archive(family).some(w=>w.id===id))return;
  Object.assign(family,{keepsakes:archive(family).filter(w=>w.id!==id)});
  family.deleted.push(id);
}
