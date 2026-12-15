import { emptyFamily, familySchema, type Card, type FamilyData, type LifeEvent } from './model';
import { z } from 'zod';
import { archive, workSchema } from './play/works';


const collections = ['cards', 'events', 'methods', 'plans', 'observations', 'reports', 'journal'] as const;

export function cloneData<T>(json: T): T {
  return JSON.parse(JSON.stringify(json)) as T;
}

export function sameData(left: unknown, right: unknown) {
  const stable = (value: unknown) => JSON.stringify(value, (_key, nested: unknown) => {
    if (!nested || typeof nested !== 'object' || Array.isArray(nested)) return nested;
    const fields = nested as Record<string, unknown>;
    return Object.fromEntries(Object.keys(fields).sort().map(key => [key, fields[key]]));
  });
  return stable(left) === stable(right);
}

export function parseFamily(raw: unknown): FamilyData {
  const familyWithWorks=familySchema.extend({keepsakes:z.array(workSchema).max(100).optional()});
  const valid = familyWithWorks.safeParse(raw);
  if (!valid.success) throw new Error('家庭资料结构不完整或版本暂不支持。原有资料未改动。');
  const data = valid.data;
  const eventIds = new Set(data.events.map(entry => entry.id));
  const cardIds = new Set(data.cards.map(entry => entry.id));
  const planIds = new Set(data.plans.map(entry => entry.id));
  const removed = new Set(data.deleted);
  const works=archive(data);
  if(new Set(works.map(w=>w.id)).size!==works.length || works.some(w=>removed.has(w.id)))
    throw Error('家庭作品的编号有冲突。');
  if(works.length && new TextEncoder().encode(JSON.stringify(data)).length>16_000_000)
    throw Error('作品与资料接近备份上限。请先导出加密备份，整理照片和录音后再试。');
  const dangling = data.events.some(entry => entry.cardId !== null && !cardIds.has(entry.cardId))
    || data.methods.some(entry => entry.familyId !== data.familyId || entry.childId !== data.childId
      || (entry.sourceEventId !== null && !eventIds.has(entry.sourceEventId)))
    || data.plans.some(entry => entry.childId !== data.childId)
    || data.observations.some(entry => entry.familyId !== data.familyId || entry.childId !== data.childId
      || !planIds.has(entry.planVersionId) || !eventIds.has(entry.eventId))
    || data.reports.some(entry => entry.eventIds.some(id => !eventIds.has(id))
      || entry.planVersionIds.some(id => !planIds.has(id)) || entry.cardIds.some(id => !cardIds.has(id)));
  const duplicateIds = collections.some(key => {
    const ids = data[key].map(entry => entry.id);
    return ids.length !== new Set(ids).size || ids.some(id => removed.has(id));
  });
  if (dangling || duplicateIds || data.observations.length !== new Set(data.observations.map(entry => entry.eventId)).size) {
    throw new Error('家庭资料的来源关联或编号有冲突。原有资料未改动。');
  }
  return data;
}

export function putCard(data: FamilyData, card: Card) {
  const sameId = data.cards.find(entry => entry.id === card.id);
  if (sameId) {
    if (!sameData(sameId, card)) throw new Error('这张卡已经保存。修改时请生成新版本。');
    return;
  }
  if (data.cards.some(entry => entry.seriesId === card.seriesId && entry.version >= card.version)) {
    throw new Error('已经有更新的卡片版本。请从最新版本继续修改。');
  }
  data.cards.push(cloneData(card));
}

export function putEvent(data: FamilyData, event: LifeEvent) {
  const previous = data.events.findIndex(entry => entry.id === event.id);
  if (previous === -1) data.events.push(cloneData(event));
  else data.events[previous] = cloneData(event);
}

export function removeEvent(data: FamilyData, id: string) {
  if (!data.events.some(entry => entry.id === id)) return;
  data.events = data.events.filter(entry => entry.id !== id);
  const observations = data.observations.filter(entry => entry.eventId === id);
  const reports = data.reports.filter(entry => entry.eventIds.includes(id));
  data.observations = data.observations.filter(entry => entry.eventId !== id);
  data.reports = data.reports.filter(entry => !entry.eventIds.includes(id));
  data.methods = data.methods.map(entry => entry.sourceEventId === id
    ? { ...entry, sourceEventId: null, status: 'unconfirmed', favorite: false } : entry);
  data.deleted = [...new Set([...data.deleted, id, ...observations.map(entry => entry.id), ...reports.map(entry => entry.id)])];
}

export interface ImportPreview {
  data: FamilyData;
  added: number;
  duplicates: number;
  conflicts: number;
  ownFamily: boolean;
}

export function mergeFamily(local: FamilyData | null, backup: FamilyData): ImportPreview {
  const empty = !local || (!archive(local).length && collections.every(key => local[key].length === 0)
    && !local.favoriteCourse && local.deleted.length === 0 && Object.values(local.profile).every(value => !value));
  if (!local || empty) return {
    data: cloneData(backup), added: collections.reduce((count, key) => count + backup[key].length, archive(backup).length),
    duplicates: 0, conflicts: 0, ownFamily: true,
  };
  const ownFamily = local.familyId === backup.familyId && local.childId === backup.childId;
  const target = cloneData(local);
  let added = 0;
  let duplicates = 0;
  let conflicts = ownFamily && sameData(local.profile, backup.profile) ? 0 : 1;
  const tombstones = new Set([...local.deleted, ...backup.deleted]);
  function merge<T extends { id: string }>(base: T[], incoming: T[]) {
    const byId = new Map(base.map(entry => [entry.id, entry]));
    for (const entry of incoming) {
      if (tombstones.has(entry.id)) continue;
      const prior = byId.get(entry.id);
      if (!prior) {
        added++;
        byId.set(entry.id, entry);
      } else if (sameData(prior, entry)) duplicates++;
      else conflicts++;
    }
    return [...byId.values()].filter(entry => !tombstones.has(entry.id));
  }
  if (ownFamily) {
    if(archive(local).length||archive(backup).length)
      Object.assign(target,{keepsakes:merge(archive(local),archive(backup))});
    target.journal = merge(local.journal, backup.journal);
    target.favoriteCourse ||= backup.favoriteCourse;
    target.cards = merge(local.cards, backup.cards);
    target.events = merge(local.events, backup.events);
    target.methods = merge(local.methods, backup.methods).map(entry => entry.sourceEventId && tombstones.has(entry.sourceEventId)
      ? { ...entry, sourceEventId: null, status: 'unconfirmed', favorite: false } : entry);
    target.plans = merge(local.plans, backup.plans);
    target.observations = merge(local.observations, backup.observations).filter(entry => !tombstones.has(entry.eventId));
    target.reports = merge(local.reports, backup.reports).filter(entry => entry.eventIds.every(id => !tombstones.has(id)));
    target.deleted = [...tombstones];
    try {
      parseFamily(target);
    } catch {
      conflicts++;
    }
  }
  return { data: conflicts ? local : target, added, duplicates, conflicts, ownFamily };
}

export function newPrivateFamily() {
  return emptyFamily();
}
