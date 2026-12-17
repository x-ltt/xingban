import { fieldLabels, type Card, type CardField } from '../model';
import { isCompanionName, undetermined as uncertain } from '../changeLanguage';
import { setField } from './cardFields';

export const timeOnly =
  /^(?:(?:明天|今天|后天|周[一二三四五六日天]|星期[一二三四五六日天])?(?:上午|下午|中午|晚上|早上|早晨|傍晚|明早|晚一点|早一点|清晨|今晚)?(?:[零一二两三四五六七八九十\d]{1,3}(?:[:：]\d{2}|点(?:半|[零一二三四五六七八九十\d]{1,3}分)?))?)$/;
export const revoked =
  /撤了|删了|删除|别放|别加|不放进|别显示|别提|先不放|不显示|不能停|无法去|不方便去|不让进|关了|进不去|不用跑|不用再|不必去|不要去|清空|撤回|作废|取消|删去|删掉|别写|暂时去掉|去掉|先不写|撤掉|不算|先不填|划掉|不确定了|不行了|不去了|不再去|不参加|不用去|不来了/;

export function readClock(clause: string) {
  return /(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/.exec(clause);
}

// A revision lasts one call. The evidence for each clause stays verbatim as its working text is resolved.
export function beginRevision(card: Card, input: string) {
  const memory = {
    tentativeFollowup: false,
    conditional: false,
    otherDay: false,
    pendingCorrection: false,
    personPending: false,
    firstPerson: false,
    unchangedPrefix: false,
    lastPerson: '',
    lastPersonDisqualified: false,
    beforeCorrection: false,
    lastOpenTargets: [] as CardField[],
    unchangedUpdatedThisTurn: false,
  };
  const priorOriginal = card.original;
  const changed = new Set<string>();
  const recentPlaces: string[] = [];
  const clauseUpdated = new Set<CardField>();
  const update = (key: CardField, value: string, evidence: string) => {
    const prevAfterValue = key === 'after' ? card.fields.after.value : '';
    const prevAfterEvidence = key === 'after' ? card.fields.after.evidence : '';
    const prevAfterReplaces = key === 'after' ? card.fields.after.replaces : '';
    if (card.fields[key].source === 'manual' && card.fields[key].value && value !== card.fields[key].value) {
      changed.add(fieldLabels[key] + '与手填内容不同，请重新确认');
      value = '';
    }
    setField(card, key, value, evidence, 'text');
    changed.add(fieldLabels[key]);
    clauseUpdated.add(key);
    if (
      key === 'after' &&
      prevAfterValue &&
      prevAfterEvidence.startsWith('目的地未变：') &&
      !card.fields.before.value &&
      value !== prevAfterValue
    ) {
      setField(card, 'before', prevAfterValue, prevAfterEvidence.slice('目的地未变：'.length) || evidence, 'text');
    }
    if (key === 'companion' && value && card.fields.unchanged.value && isCompanionName(card.fields.unchanged.value) && card.fields.unchanged.value !== value) {
      setField(card, 'unchanged', '', evidence, 'text');
    }
    if (
      key === 'after' &&
      value &&
      /^(?:在)?家(?:里)?(?:$|休息|待着|歇着|拼|玩|画|看|吃)|^回(?:自己)?家/.test(value) &&
      !/^(?:在)?家|^回(?:自己)?家/.test(prevAfterValue) &&
      card.fields.time.value &&
      !clauseUpdated.has('time') &&
      !(card.fields.time.evidence && input.includes(card.fields.time.evidence)) &&
      !/(?:时间|几点).*(?:不变|没变|照旧|照常)|还是.*点/.test(input) &&
      (/(?:本来|原本|原定|原计划|之前打算)/.test(card.fields.time.evidence) ||
        (prevAfterValue && prevAfterEvidence && card.fields.time.evidence === prevAfterEvidence) ||
        !!prevAfterReplaces ||
        !!card.fields.before.value)
    ) {
      setField(card, 'time', '', evidence, 'text');
    }
    if (key === 'after' && value) {
      if (!uncertain.test(value)) {
        recentPlaces.push(value);
        memory.lastOpenTargets = [];
      }
      memory.tentativeFollowup = false;
    }
    if (key === 'unchanged' && !value) {
      memory.unchangedUpdatedThisTurn = false;
    }
  };
  const addUnchanged = (val: string, evidence: string) => {
    const cleanVal = val.trim();
    if (!cleanVal) return;
    const existing = card.fields.unchanged.value;
    if (existing && existing.includes(cleanVal)) return;
    if (memory.unchangedUpdatedThisTurn && existing && !cleanVal.includes(existing)) {
      update('unchanged', `${existing}；${cleanVal}`, evidence);
      return;
    }
    update('unchanged', cleanVal, evidence);
    memory.unchangedUpdatedThisTurn = true;
  };
  function retainClock(clause: string, evidence: string) {
    if (card.fields.time.value) return;
    const time = readClock(clause);
    if (time) update('time', time[0], evidence);
  }
  return { input, priorOriginal, card, memory, changed, clauseUpdated, recentPlaces, update, addUnchanged, retainClock };
}

export type Revision = ReturnType<typeof beginRevision>;
export interface Clause {
  readonly evidence: string;
  text: string;
  hasWho: boolean;
  hasTime: boolean;
  resolved: boolean;
  correcting: boolean;
  prior: string;
}
