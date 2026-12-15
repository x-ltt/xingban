import {
  extractMentionedCompanion,
  failSafeInvalidatedFields,
  isCompanionName,
  refersToFact,
  parseAssertion,
  correctionMarker,
  decision,
  nextDay,
  stableDetail,
  targets,
  tentative,
  undetermined as uncertain,
} from './changeLanguage';
import { localDay } from './dates';
import { cloneData } from './data';
import {
  cardFields,
  fieldLabels,
  uid,
  type Card,
  type CardFact,
  type CardField,
  type CardItem,
  type ImageName,
  type Method,
  type SceneKind,
} from './model';

const blankFact = (): CardFact => ({ value: '', state: 'unknown', source: 'blank', evidence: '' });

function cleanBeforeValue(raw: string): string {
  let value = raw
    .trim()
    .replace(
      /(?:刚才作废了?|作废了?|取消了?|不算了?|不算数了?|不去了?|改掉以后|停业装修了?|停课了?|今天休息不去了?|停了?)$/,
      '',
    )
    .trim();
  for (let pass = 0; pass < 3; pass += 1) {
    const prev = value;
    value = value
      .replace(/^(?:今天|今晚|今早|昨天|昨日|明天|后天|周[一二三四五六日天]|星期[一二三四五六日天])/, '')
      .replace(/^(?:清晨|清早|早上|上午|中午|下午|晚上|傍晚|吃过早饭|吃过午饭|吃过晚饭|早饭后|午饭后|晚饭后)/, '')
      .replace(/^(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/, '')
      .replace(
        /^(?:计划|打算|准备|安排|预约好|预约了|预约的|预约|约好|约了|约的|约|定好|定了|定的|定|说好|说了|说的|说|排好|排了|排的|排|要|想|是|的)+/,
        '',
      )
      .replace(
        /^(?:和|跟|由|让|请|叫)([^去到在做上看吃买玩回]+?)(?:说好|答应|一直)?(?:要|来|去|开车|骑车|打车|坐公交|坐地铁|坐车|步行)?(?:清晨|清早|早上|上午|中午|下午|晚上|傍晚)?(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?)?(?:接|带|陪着?|领着?|送)?(?:我们|咱们|咱|我|你|他|她|孩子|娃)?(?=(?:去|到|在|做|上|看|吃|买|玩|抽|拍|剪|打|逛|学|练|回))/,
        (_match, name: string) => (isCompanionName(name) ? '' : _match),
      )
      .replace(
        /^(.{1,6}?)(?:说好|答应|一直)?(?:清晨|清早|早上|上午|中午|下午|晚上|傍晚)?(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?)?(?:说好|答应|一直)?(?:要|来|去|开车|骑车|打车|坐公交|坐地铁|坐车|步行)?(?:陪着?|带着?|领着?|接|送)?(?:我们|咱们|咱|我|你|他|她|孩子|娃)?(?=(?:去|到|在|做|上|看|吃|买|玩|抽|拍|剪|打|逛|学|练|回))/,
        (_match, name: string) => (isCompanionName(name) ? '' : _match),
      )
      .replace(/^(?:带|陪|领|牵)(?:我们|咱们|咱|我|你|他|她|孩子|娃)(?=去|到|在|做|上|看|吃|回)/, '')
      .replace(/^(?:去|来)?接(?:我们|咱们|咱|你|我|他|她|孩子)(?:然后|接着|再)?/, '')
      .trim();
    if (value === prev) break;
  }
  const destHead = /(?:然后|接着|再)?((?:去|到|在|回|上|做)[^\s，,。]{2,})$/.exec(value);
  if (destHead) {
    const prefixPart = value.slice(0, destHead.index);
    if (prefixPart && (/[零一二两三四五六七八九十\d]点/.test(prefixPart) || !!extractMentionedCompanion(prefixPart))) {
      value = destHead[1].trim();
    }
  }
  return value;
}
const templates = {
  change: { title: '安排变了', image: 'none', steps: [] },
  daily: { title: '出门前的小准备', image: 'bag', steps: ['水壶', '课本', '雨伞'] },
  express: { title: '我想说', image: 'none', steps: [] },
} as const;

export function cardItem(label = '', image: ImageName = 'none'): CardItem {
  return { id: uid(), label, image };
}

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

const timeOnly =
  /^(?:(?:明天|今天|后天|周[一二三四五六日天]|星期[一二三四五六日天])?(?:上午|下午|中午|晚上|早上|早晨|傍晚|明早|晚一点|早一点|清晨|今晚)?(?:[零一二两三四五六七八九十\d]{1,3}(?:[:：]\d{2}|点(?:半|[零一二三四五六七八九十\d]{1,3}分)?))?)$/;
const person = { test: (s: string) => isCompanionName(s) };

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

export function changesFromText(
  card: Card,
  original: string,
  mode: 'append' | 'rewrite' = 'append',
): string[] {
  const input = original.trim().slice(0, 2000);
  if (!input) return [];
  if (input === card.original && card.revision) return ['这句话已整理过，保留当前编辑'];
  const priorOriginal = card.original;
  const changed = new Set<string>();
  const recentPlaces: string[] = [];
  let clauseUpdated = new Set<CardField>();
  let tentativeFollowup = false;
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
    if (key === 'companion' && value && card.fields.unchanged.value && person.test(card.fields.unchanged.value) && card.fields.unchanged.value !== value) {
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
        lastOpenTargets = [];
      }
      tentativeFollowup = false;
    }
    if (key === 'unchanged' && !value) {
      unchangedUpdatedThisTurn = false;
    }
  };
  if (mode === 'rewrite' && card.original !== input) {
    for (const key of cardFields) if (card.fields[key].source === 'text') update(key, '', '已重写');
    for (const option of [...card.options]) removeOption(card, option.id);
  }
  card.original = input;
  const clauses =
    input
      .replace(/(?<=有事|加班|生病|有课|没赶上(?:公交车|地铁|班车|车)?|赶不上|请假了?)(?=(?:换由|改由|换成|改成|又让|改让|让|由))/g, '，')
      .replace(/(?<=不(?:去|看|吃|玩|练|逛|买|学|坐|上|回|留|打|骑).{0,10}?了|取消了?)(?=(?:改去|换去|改到|换到|改在|换在|改成|换成))/g, '，')
      .replace(/(?<=(?:原来|原本|原定|原计划|本来)[^，,。；;]{2,14}?)(?<!想|打算|准备)(?=(?:改去|换去|改到|换到|改在|换在|改成|换成))/g, '，')
      .replace(/(?<=定死|敲死|敲实|敲定|老规矩|老样子办|老办法|如下)[：:](?!\d)/g, '，')
      .match(/[^，,。；;…！？!?\n]+[?？]?/gu)
      ?.map((s) => s.trim())
      .filter(Boolean) ?? [];
  let conditional = false;
  let otherDay = false;
  let pendingCorrection = false;
  let personPending = false;
  let firstPerson = false;
  let unchangedPrefix = false;
  let lastPerson = '';
  let lastPersonDisqualified = false;
  let beforeCorrection = false;
  let lastOpenTargets: CardField[] = [];
  let unchangedUpdatedThisTurn = false;
  const addUnchanged = (val: string, evidence: string) => {
    const cleanVal = val.trim();
    if (!cleanVal) return;
    const existing = card.fields.unchanged.value;
    if (existing && existing.includes(cleanVal)) return;
    if (unchangedUpdatedThisTurn && existing && !cleanVal.includes(existing)) {
      update('unchanged', `${existing}；${cleanVal}`, evidence);
      return;
    }
    update('unchanged', cleanVal, evidence);
    unchangedUpdatedThisTurn = true;
  };
  for (const evidence of clauses) {
    clauseUpdated = new Set<CardField>();
    let clause = evidence
      .replace(/^(?:不对|更正|说错了|改口|最新通知|通知|后来)[：:，, ]*/, '')
      .replace(/^(?:今天)?(?:这边|这里)?(?:也有调整|有变动|更新)[：:]\s*/, '')
      .trim();
    if (/^(?:最后|最终|重新)?(?:定死|敲实|敲定(?:好|妥当)?)$/.test(clause)) {
      pendingCorrection = false;
      continue;
    }
    if (/(?:原来|原先|本来|先前).*(?:记错|写错|说错|搞错|搞混)/.test(clause)) {
      beforeCorrection = true;
      continue;
    }
    if (!clause) {
      pendingCorrection = correctionMarker(evidence);
      continue;
    }
    const mentioned = extractMentionedCompanion(clause);
    if (
      mentioned &&
      !/(?:来不了|没空|不能来|去不了|有事|有课|生病|发烧|加班|不来|不接|不陪|走不动|动不了|不舒服|身体不适|受伤|腿疼|腰疼|膝盖疼|感冒|没赶上|堵着|堵在路上|堵在高速|扭了腰|值班)/.test(
        clause,
      )
    ) {
      lastPerson = mentioned;
      lastPersonDisqualified = false;
    } else if (
      mentioned &&
      /(?:来不了|没空|不能来|去不了|有事|有课|生病|发烧|加班|不来|不接|不陪|走不动|动不了|不舒服|身体不适|受伤|腿疼|腰疼|膝盖疼|感冒|没赶上|堵着|堵在路上|堵在高速|扭了腰|值班)/.test(
        clause,
      )
    ) {
      if (lastPerson === mentioned) lastPersonDisqualified = true;
    }
    const selfReport =
      /^(?:刚才|刚刚|刚)?([^\s，,。]{1,6}?)(?:主动|特意|刚才|刚刚|刚)?(?:说|表示|回复说|回话说|答应说)(?:他|她)(.{2,})$/.exec(
        clause,
      );
    if (selfReport && isCompanionName(selfReport[1])) {
      clause = selfReport[1] + selfReport[2];
    }
    if (
      lastPerson &&
      !lastPersonDisqualified &&
      /(?:^|确定|还是|改由|让|由|说|点(?:一刻|三刻|半)?)(?:他|她)(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?)?(?:开车|骑车|打车|坐公交|坐地铁|坐车|步行|直接)?(?:来|去|带|接|陪|送)/.test(
        clause,
      )
    ) {
      clause = clause.replace(/(?:他|她)/, lastPerson);
    }
    const orderedPlace = /^(?:刚|刚刚)?(?:订好|订了|约好|约在|改订|找到|选了|定在)(.{2,12}?)(?:吧|了)?$/.exec(clause);
    if (orderedPlace && !/不|没|谁|几点|时间/.test(orderedPlace[1])) {
      recentPlaces.push(orderedPlace[1]);
    }
    if (unchangedPrefix) {
      unchangedPrefix = false;
      if (!/(?:改|换|取消|不去|删|撤|不来|没空|待定|未定)/.test(clause)) {
        const prefixTime = /^([零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|[零一二两三四五六七八九十\d]{1,3}分?)?|\d{1,2}[:：]\d{2})/.exec(clause);
        if (prefixTime && !card.fields.time.value) {
          update('unchanged', prefixTime[1], evidence);
          continue;
        }
        const prefixFacts = parseAssertion(clause);
        if (prefixFacts.after || prefixFacts.time) {
          addUnchanged(prefixFacts.after || prefixFacts.time || clause, evidence);
          continue;
        }
        const cleanedPrefixTail = clause.replace(/^继续/, '').trim();
        if (cleanedPrefixTail) {
          addUnchanged(cleanedPrefixTail, evidence);
          continue;
        }
      }
    }
    if (/^.{0,8}?(?:跟|和)(?:平时|平常|以前|之前|往常|原来|原先)(?:一样|相同)$/.test(clause)) {
      unchangedPrefix = true;
      continue;
    }
    if (/(?:整条|全部|所有).*(?:清空|空着)|(?:撤掉|撤销|取消|删除).*(?:整条|全部)安排/.test(clause)) {
      for (const key of cardFields) setField(card, key, '', evidence, 'text');
      card.options = [];
      card.methodTip = '';
      card.image = 'none';
      card.title = templates.change.title;
      changed.add('已清空安排');
      continue;
    }
    const movedToToday =
      /把(?:明天|后天|下周[一二三四五六日天]?|这周[一二三四五六日天]|周[一二三四五六日天])?(?:去|在)?(.+?)(?:的事|的安排|的行程)?(?:提前到|调到|改到|挪到|改在|换到)(?:了)?今天(.*)$/.exec(
        clause,
      );
    if (movedToToday) {
      otherDay = false;
      const targetPlace = movedToToday[1].replace(/^(?:去|在)/, '').trim();
      if (targetPlace) update('after', '去' + targetPlace, evidence);
      const todayClock =
        /(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/.exec(
          movedToToday[2],
        );
      if (todayClock) update('time', todayClock[0], evidence);
      continue;
    }
    const futureDayWord =
      /(?:(?:以后|今后|往后)?(?:每|每个|逢)(?:周|星期|礼拜)[一二三四五六日天]|下个月|下月|下个星期|下星期|明天|后天|明早|明晚|明儿|第二天|下周[一二三四五六日天]?|明日|(?<!别的|其他|其它)改天|(?<!别的|其他|其它)改日|(?:至于|另外)?(?:这|本|下)周末|(?:至于|另外|改天|改日)(?:这|本|下)?(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天])|(?:(?:改|调|挪|放|推迟|延后|改期|改约|约|留)到|(?:改|重)?(?:抢|订|约|买|挂)了)(?:了)?(?:这|本|下)?(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]|周末))/;
    if (nextDay.test(clause) && card.day === localDay()) otherDay = true;
    if (/(?:^|(?:那|不过|但是|但|至于|其实|反正|只是))今天/.test(clause) && !futureDayWord.test(clause)) {
      otherDay = false;
    }
    if (card.day === localDay() && futureDayWord.test(clause)) {
      const movedToOtherDay =
        /^(.+?)(?:也)?(?:改到|改约到?|约到|放到|挪到|留到|留给|推迟到|延后到|改期到|调到|算作)(?:了)?(?:明天|后天|下周[一二三四五六日天]?|下星期|下个月|第二天|(?:这|本)?(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]|周末))/.exec(
          clause,
        ) ??
        /^(.+?)是(?:明天|后天|下周|下星期|下个月|第二天|(?:这|本)?(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]|周末))(?:早上|上午|中午|下午|晚上|的(?:安排|事|计划|行程))?(?:了|的)?$/.exec(
          clause,
        );
      if (!/今天/.test(clause)) {
        if (movedToOtherDay) {
          const movedItem = movedToOtherDay[1];
          const movedCore = movedItem.replace(/[票事课班馆]$/, '');
          const movedMatchesBefore =
            !!card.fields.before.value &&
            (refersToFact(movedItem, card.fields.before.value) ||
              (movedCore.length >= 2 && card.fields.before.value.includes(movedCore)));
          let clearedAfter = false;
          for (const key of ['after', 'companion', 'time'] as const) {
            const val = card.fields[key].value;
            if (
              val &&
              (refersToFact(movedItem, val) ||
                (movedCore.length >= 2 && (refersToFact(movedCore, val) || val.includes(movedCore))))
            ) {
              update(key, '', evidence);
              if (key === 'after') clearedAfter = true;
            }
          }
          if (clearedAfter || movedMatchesBefore) {
            const futureTail = clause.slice(movedToOtherDay[0].length);
            const activeTime = card.fields.time.value.replace(/^(?:早上|上午|中午|下午|晚上|傍晚)/, '');
            if (activeTime && futureTail.includes(activeTime)) update('time', '', evidence);
            if (card.fields.companion.value && futureTail.includes(card.fields.companion.value))
              update('companion', '', evidence);
          }
          changed.add('提到其他日期，已保留今天安排');
        } else {
          changed.add('提到其他日期，请先修改卡片日期');
        }
        otherDay = true;
        continue;
      }
      clause = clause
        .replace(
          /(?:也)?(?:改到|改约到?|约到|放到|挪到|留到|留给|推迟到|延后到|改期到|调到)(?:了)?(?:明天|后天|下周[一二三四五六日天]?|下星期|下个月|第二天|(?:这|本)?(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]|周末)).*$/,
          '',
        )
        .trim();
      otherDay = false;
      if (!clause) {
        changed.add('提到其他日期，请先修改卡片日期');
        continue;
      }
    }
    if (otherDay) {
      changed.add('提到其他日期，请先修改卡片日期');
      continue;
    }
    const clauseOpenTargets = targets(clause);
    if (clauseOpenTargets.length && !/^(?:改|换)/.test(clause)) {
      lastOpenTargets = clauseOpenTargets;
    }
    if (
      /(?:没|没有|不排|不再排|不安排|不再安排|不另排|不用排|不另外安排|没安排)(?:.{0,5}(?:别的|其他|其它|另外|新|多余|别).{0,3}(?:安排|去处|活动|地方|事|行程|外出)|(?:任何|别的|其他|其它|另外)?(?:外出活动|外出安排|外出行程|外出))|(?:安排|计划|行程)(?:全部|全都|都)(?:作废|取消|清空)|不另行安排|不另外安排|^(?:今天)?(?:别的|其他|其它)改天$/.test(
        clause,
      )
    ) {
      for (const key of ['after', 'companion', 'time'] as const) {
        if (card.fields[key].value) update(key, '', evidence);
      }
      continue;
    }
    if (/^(?:换|改)(?:成|由)?我(?:来)?(?:带|接|送|陪)/.test(clause)) {
      firstPerson = true;
      update('companion', '', evidence);
      continue;
    }
    if (firstPerson && /^我是/.test(clause) && person.test(clause.slice(2))) {
      update('companion', clause.slice(2), evidence);
      firstPerson = false;
      continue;
    }
    if (/(?:条件|得看|如果|要是|只有|才能|未必|不一定|可能|还没确定|再确认|才会)/.test(clause)) {
      for (const key of ['after', 'companion', 'time', 'unchanged'] as const) {
        if (refersToFact(clause, card.fields[key].value)) update(key, '', evidence);
      }
    }
    if (/^(?:算了|作罢|算啦|不去了|不去啦)$/.test(clause)) {
      update('after', '', evidence);
      continue;
    }
    if (/(?:接|陪|带|送).{0,8}(?:的人|人选|的是|的事|的人选|的也).*(?:换了|改了|定了|说好了)$/.test(clause)) {
      personPending = true;
      if (/改了|换了/.test(clause)) update('companion', '', evidence);
      continue;
    }
    const newPerson = /^(?:今天|现在)?(?:改成|换成|换|改由|由|是)?(.{1,6}?)(?:来|接|陪)?了?$/.exec(clause);
    if (personPending && newPerson && person.test(newPerson[1])) {
      update('companion', newPerson[1], evidence);
      personPending = false;
      continue;
    }
    const swap = /^(.{1,8})不来(?:接|陪)?(?:了)?(.{1,8})(?:来接|来陪|陪我)$/.exec(clause);
    if (swap && person.test(swap[1]) && person.test(swap[2])) {
      update('companion', swap[2], evidence);
      continue;
    }
    if (/^(?:原来|本来|起初)?(?:想说|听说|猜|提议)|(?:要是|若是|假如|如果|有空|等到).+就/.test(clause)) {
      changed.add('提议或条件尚未确定');
      continue;
    }
    if (/保留$/.test(clause) && !/^(?:改|换|取消)/.test(clause)) {
      const retainedFacts = parseAssertion(clause.replace(/(?:这段|这一项|这句|这部分)?保留$/, ''));
      if (retainedFacts.companion) update('companion', retainedFacts.companion, evidence);
      if (retainedFacts.after && !card.fields.after.value) update('after', retainedFacts.after, evidence);
      if (retainedFacts.time && !card.fields.time.value) update('time', retainedFacts.time, evidence);
      continue;
    }
    const keepOnly = /^(?:今天)?只保留(.+)$/.exec(clause);
    if (keepOnly) {
      for (const rawItem of keepOnly[1].split(/、|和|以及/).map((s) => s.trim()).filter(Boolean)) {
        if (card.options.some((o) => o.label === rawItem)) continue;
        const bareCompanion = rawItem.replace(/(?:送|接|陪|带)$/, '');
        if (isCompanionName(bareCompanion)) {
          update('companion', bareCompanion, evidence);
        } else if (/^(?:去|到|在)/.test(rawItem) || /(?:室|馆|园|院|校|场|店|中心|站|书房|超市|广场|家)$/.test(rawItem)) {
          if (!card.fields.after.value) {
            update('after', /^(?:去|到|在)/.test(rawItem) ? rawItem : '去' + rawItem, evidence);
          }
        } else if (!card.fields.unchanged.value) {
          update('unchanged', rawItem, evidence);
        }
      }
      continue;
    }
    const keepClockOnly =
      /^((?:早上|上午|中午|下午|晚上)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?)(?:这个)?(?:出门)?(?:时间段?|钟点)?(?:先)?留着$/.exec(
        clause,
      );
    if (keepClockOnly) {
      update('time', keepClockOnly[1], evidence);
      continue;
    }
    if (/^(?:临睡前|睡觉前|睡前|晚饭后|午饭后|早上|上午|中午|下午|晚上)?(?:跟|和)(?:平时|平常|以前|之前|往常|原来)一样.+/.test(clause)) {
      const tail = clause
        .replace(/^(?:临睡前|睡觉前|睡前|晚饭后|午饭后|早上|上午|中午|下午|晚上)?(?:跟|和)(?:平时|平常|以前|之前|往常|原来)一样/, '')
        .trim();
      if (!/^(?:没改|不变|照旧|照常|没有改动|一点没改|进行|准备)$/.test(tail)) {
        update('unchanged', tail, evidence);
      }
      continue;
    }
    if (
      /^(?:睡觉前|睡前|今天|之前|刚才)?(?:这|那)(?:件事|项|条|段)(?:照常|不变|照旧)$/.test(clause) ||
      (/^还是.+(?:做|弄)$/.test(clause) && card.fields.unchanged.value)
    )
      continue;
    if (/^(?:还是|依旧|照旧)?(?:老样子|和原来一样|老规矩|老地方|老时间)$/.test(clause)) continue;
    const instruction = /^(?:先|现在|就)?(?:只写|只放|只保留)(.+?)(?:吧|就好)?$/.exec(clause);
    if (instruction && !/是否|如果|可能|待定|不确定/.test(clause)) {
      const requested = parseAssertion(instruction[1]);
      if (requested.time) update('time', requested.time, evidence);
      if (requested.companion) update('companion', requested.companion, evidence);
      if (requested.after) update('after', requested.after, evidence);
      if (requested.after || requested.time || requested.companion) continue;
    }
    if (/^(?:暂时|暂且|先)(?:按|写|当作|算作)/.test(clause) && !/确定|定了/.test(clause)) {
      changed.add('临时提议未采用，请核对');
      continue;
    }
    if (/还是(?:要|需要|应该).+的$/.test(clause)) continue;
    if (
      card.fields.after.value &&
      (/^(?:吃完|回来|之后|然后|回家后|结束后|玩完|买完|看完|上完|学完|练完|剪完|逛完|做完|喝完|游完)(?:再|还要|顺便)|^(?:顺便|顺带)(?!提醒|说下|提一下)/.test(
        clause,
      ) ||
        /(?:顺便|顺带|又顺便|刚又顺便|还多加了|加了一项)/.test(clause)) &&
      !/(?:提醒|说下|提一下|改成|换成|改去|换去|改到|换到)/.test(clause)
    ) {
      changed.add('还有后续安排，请单独核对');
      continue;
    }
    const hasWho = /谁|人陪|接送人|来接|陪同|接我|来陪|陪我|接人|接孩子/.test(clause);
    const hasTime = /时间|几点|什么时候|何时|时刻/.test(clause);
    const definiteRequest =
      /(?:改去|换去|改到|换到|改在|换在|改回|换回|最后敲定|最终敲定|敲定|(?:最后|最终)(?:定在|定去|定为|定下|定了|决定|确定|还是)|(?:还是|先|就|直接|老老实实|乖乖|安安静静|好好)(?:待|呆|留)在家|直接回家|待着|直接都在家|换成|改成|让.+陪|让.+接|(?:改|换).{1,6}(?:陪|接|带|送)).*?吧$|直接回家吧$/.test(
        clause,
      ) &&
      !/要不|要是|也许|可能|假如|不如|如果|不然/.test(clause);
    const resolved =
      definiteRequest ||
      /^(?:最后还是|最终决定|最后敲定|最终敲定|还是改回|还是换回)/.test(clause) ||
      (clause.endsWith('吧') &&
        ['已经定了', '已经说好了', '已经确定了', '确定了', '说定了', '已经说定', '说好了', '已经确认', '确认了', '刚说好'].some((confirmation) =>
          input.includes(clause + '，' + confirmation),
        ));
    const questionable =
      !resolved &&
      !/^(?:今天|现在|上午|中午|下午|晚上)?(?:本来|原本|原来|原先|原)(?:今天|今晚|今早)?打算/.test(clause) &&
      (/先按(?!.*(?:改去|换去|改到|换到|改成|换成))|^看谁有空|才去/.test(clause) ||
        tentative.test(clause) ||
        (/或者/.test(clause) && !/选|可以/.test(clause)));
    if (/^(如果|要是|假如|万一|只要|倘若)/.test(clause)) conditional = true;
    if (
      questionable &&
      card.fields.companion.value &&
      /(?:陪|接|带|送).{0,4}吧$/.test(clause) &&
      !clause.includes(card.fields.companion.value)
    ) {
      update('companion', '', evidence);
    }
    const proposedMove = /^(.{2,12})(?:去|到|在).+吧$/.exec(clause);
    if (questionable && proposedMove && card.fields.after.value.includes(proposedMove[1])) {
      update('after', '', evidence);
      changed.add('同一活动的地点有变化，请手动核对');
    }
    const revoked =
      /撤了|删了|删除|别放|别加|不放进|别显示|别提|先不放|不显示|不能停|无法去|不方便去|不让进|关了|进不去|不用跑|不用再|不必去|不要去|清空|撤回|作废|取消|删去|删掉|别写|暂时去掉|去掉|先不写|撤掉|不算|先不填|划掉|不确定了|不行了|不去了|不再去|不参加|不用去|不来了/;
    if (
      conditional ||
      (questionable &&
        !revoked.test(clause) &&
        !uncertain.test(clause) &&
        !(/看情况|不一定|说不准|待定|得看|什么时候/.test(clause) && targets(clause).length)) ||
      (/^还没确认$/.test(clause) && /保留|先按/.test(input))
    ) {
      changed.add('有未定的提议，未采用');
      tentativeFollowup = /顺便|之后|待得早|早结束|完后|结束了?|吃完|玩完|买完|做完|上完|看完|回来后/.test(clause);
      if (/^(?:就|那么)|改|去/.test(clause)) conditional = false;
      continue;
    }
    if (
      /^(?:这个|那个|这些|那些)?(?:时间|地点|地方|上课的地方|接送人|陪同人|人物|人|安排|交通|去的地方|接的地方|(?:别的|其他|其余|其它)(?:一律|几项|各项|事项|内容|部分|几件事|方面)?|和|跟|、|与|及)+(?:都|也|全)?(?:不动|没变|不变|照常|照旧|没改|不改|不会再改了?|不再改了?)$/.test(
        clause,
      ) ||
      /^(?:今天)?(?:时间地点|时间|地点|地方)?(?:不会再改了?|不再改了?|不改了)$/.test(clause)
    )
      continue;
    const retained =
      /^(.+?)(?:这件事|这一项|这项|的时间)?(?:还是|都|也)?(?:没变|没有变化|(?:和|跟)(?:往常|平时|原来|原先|以前|之前)(?:一样|相同|一致))$/.exec(
        clause,
      );
    if (retained && card.fields.unchanged.value.includes(retained[1])) continue;
    if (
      retained &&
      !/^(?:一点|这|那)(?:个|点|样|些|件事|一项)?$/.test(retained[1]) &&
      !/^(?:回家路线|路线|出行路线|交通方式|随身物品|睡前安排|睡前安排一切|饭后日常|晚饭菜式|练琴后的常规环节)$/.test(
        retained[1],
      )
    ) {
      addUnchanged(retained[1], evidence);
      if (!card.fields.time.value) {
        const keepClock =
          /(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/.exec(
            clause,
          );
        if (keepClock) update('time', keepClock[0], evidence);
      }
      continue;
    }
    if (
      /^(?:(?:别的|其它|其他|其余)(?:一律|几项|各项|事项|内容|部分|几件事|方面)?|时间|地点|人物|接送人|接的人|陪的人|陪同人|安排|位置)(?:也)?(?:照旧|不改|不变)$/.test(
        clause,
      )
    )
      continue;
    if (/^原因.*(?:错了|先不写|不写|清掉|没核实|删掉|撤回)/.test(clause)) {
      update('reason', '', evidence);
      continue;
    }
    if (/别管|忽略|只是说|没决定是否|没说要|才去|先前又说/.test(clause)) continue;
    if (/哪[儿里]?[也都]不去(?:就)?(?:留|待|呆)在家里?/.test(clause)) {
      update('after', '在家里', evidence);
      continue;
    }
    if (/先.{0,8}(?:接|送|带|陪|去|回|等)上?再说$/.test(clause) && !targets(clause).length) {
      clause = clause.replace(/再说$/, '');
    }
    if (
      uncertain.test(clause) ||
      /空着|留空|暂不填|先不填|待确认/.test(clause) ||
      (/去哪|哪里|哪儿|谁接|等.{0,5}回话/.test(clause) && !/(?:哪儿|哪里)[也都]不[去跑走逛]/.test(clause)) ||
      (/看情况|不一定|说不准|待定|得看|什么时候/.test(clause) && targets(clause).length > 0)
    ) {
      const timeCore = card.fields.time.value.replace(/^(?:早上|上午|中午|下午|晚上|傍晚)/, '');
      const companionCore = card.fields.companion.value;
      if (card.fields.unchanged.value && clause.includes(card.fields.unchanged.value))
        update('unchanged', '', evidence);
      else if (timeCore && clause.includes(timeCore) && !targets(clause).length)
        update('time', '', evidence);
      else if (companionCore && clause.includes(companionCore) && !targets(clause).length)
        update('companion', '', evidence);
      else if (
        /(?:一切|全部|全都|所有|整体|全盘).*(?:待定|未定|不确定|说不准|重排|另定|待确认)|^(?:一切|全部|全都)(?:待定|未定|不确定|重排)$/.test(
          clause,
        )
      ) {
        for (const key of ['after', 'companion', 'time'] as const) update(key, '', evidence);
      } else if (targets(clause).length) {
        for (const key of targets(clause)) update(key, '', evidence);
      } else if (lastOpenTargets.length && !refersToFact(clause, card.fields.after.value)) {
        for (const key of lastOpenTargets) update(key, '', evidence);
      } else if (/选项|可选/.test(clause)) {
        for (const o of [...card.options]) removeOption(card, o.id);
        changed.add('可选项');
      } else if (/原因/.test(clause)) update('reason', '', evidence);
      else if (
        !/^等.+(?:再说|再定)|人在商量|人还在商量|说不准|还得等|还没收到|再商量|等我再确认|^等.{0,5}回话|(?:得|再|先)?等.{0,10}(?:通知|消息|回话|回消息|来电|电话|回复|下班)|等我下班|看情况|(?:大夫|医生|老师|护士)说等/.test(
          clause,
        ) &&
        (!tentativeFollowup || refersToFact(clause, card.fields.after.value))
      )
        update('after', '', evidence);
      continue;
    }
    const correcting = pendingCorrection || correctionMarker(evidence);
    pendingCorrection = false;
    const plainTime = clause
      .replace(/^(?:先定在?|最后确认|最后定在|最终定在|定在|定为|定到|敲定在|预计|是|现在是|改为|改成)/, '')
      .replace(/(?:(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧|不变|去)$/, '');
    if (plainTime && timeOnly.test(plainTime)) {
      update('time', plainTime, evidence);
      continue;
    }
    if (/^(?:改到|换到|调到|推迟到|提前到|改成|改为)/.test(clause)) {
      const when = clause.replace(/^(?:改到|换到|调到|推迟到|提前到|改成|改为)/, '');
      if (when && timeOnly.test(when)) {
        update('time', when, evidence);
        continue;
      }
    }
    if (
      /(?:走不开|有事|有课|要上课|不能来|没空|不能去|去不了|来不了|不方便|不陪|走不动|动不了|不舒服|身体不适|受伤|腿疼|腰疼|膝盖疼|感冒|没赶上|堵着|堵在路上|堵在高速|扭了腰|值班)/.test(
        clause,
      ) &&
      card.fields.companion.value.split(/[和跟、]/).some((n) => n && clause.includes(n))
    ) {
      update('companion', '', evidence);
      continue;
    }
    if (/^刚才说(?!好|定)(?!.*(?:不算|删除|撤回|取消|作废))/.test(clause)) continue;
    if (/走不开|不动|^就在(?!家)/.test(clause)) continue;
    if (
      (/没改|没换|不改|不换|没有改|不变了/.test(clause) ||
        /(?:地点|去处|地方)(?:肯定)?(?:不去改了|不改了)/.test(clause)) &&
      !/^不(?:改|换)/.test(clause)
    ) {
      const preserveHead = /^(.+?)(?:这件事|这件|这事|的安排|时间)?(?:这一点|这点|一点)?(?:没改|没换|不改|不换|没有改)$/.exec(clause);
      if (preserveHead && preserveHead[1] && !/^(?:和以前一样|跟平时一样|和往常一样|这|那|其他|其余|其它|上午|下午)/.test(preserveHead[1])) {
        const cleanHead = preserveHead[1].replace(/^(?:今天|晚上|早上|上午|中午|下午)/, '').trim();
        if (cleanHead && !/^(?:点儿|时间点|人|人也)$/.test(cleanHead)) addUnchanged(cleanHead, evidence);
      }
      continue;
    }
    // A retracted item is not automatically a previous plan. Avoid
    // presenting a quoted cancellation as a new 'before' fact.
    if (revoked.test(clause) && !/选项/.test(clause)) {
      if (
        /^(?:前头说的|前面说的|前面的|之前说的|之前的|刚才那些|其他方案|其余方案)/.test(clause) &&
        (card.fields.after.value || card.fields.time.value || card.fields.companion.value)
      ) {
        continue;
      }
      const parts = card.fields.unchanged.value.split(/和|、|以及|并且/);
      const left = parts.filter((t) => !refersToFact(clause, t));
      if (parts.length > 1 && left.length < parts.length && !targets(clause).length) {
        update('unchanged', left.join('和').replace(/都$/, ''), evidence);
        continue;
      }
      const affected = targets(clause);
      for (const key of ['after', 'companion', 'time', 'unchanged'] as const) {
        const prior = card.fields[key].value.replace(/^[去在]/, '').replace(/(?:这一项|这项|那一项|那项)$/, '');
        const priorCore =
          key === 'time'
            ? prior.replace(/^(?:早上|上午|中午|下午|晚上|傍晚|清早|清晨|今晚|今早)/, '')
            : prior.replace(/(?:休息|待着|歇着|散步|吃饭|上课|买菜|购物|游泳|打球)$/, '');
        const splitRevoked = clause.split(revoked);
        const terms = (splitRevoked[0].trim() || splitRevoked.slice(1).join('').trim())
          .replace(/^(?:今天|今晚|明天|现在)?(?:早上|上午|中午|下午|晚上)?(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|[零一二两三四五六七八九十\d]{1,3}分?)?)?的?/, '')
          .replace(/^(?:不用跑|不用再去|不必去|不要去)/, '')
          .replace(/(?:不用再?|不必|不要|别)(?:带|拿|装|放|穿|背).*$/, '')
          .replace(/(?:彻底|全部|都|先|也|一下|干脆)$/, '')
          .replace(/了$/, '')
          .replace(/刚才|说的|那句|那个|先|写的|前面|说过|今天|现在/g, '')
          .replace(/^(?:把|关于|后面)/, '')
          .replace(/(?:这条|那条|这项|那项|这个|那个|这句|那句)(?:补充|安排|说明|提醒|事项|内容|话)?$/, '')
          .replace(/(?:的安排|那一趟|的事|这件事|那段|那部分|那一项|那项|这条|这项|集合点|碰头点|汇合点|接送点|等候点|这个改动|改动|变动|调整)$/, '');
        const cleanTerms = terms
          .replace(/^.{1,6}?(?:陪着?|带着?|接|送)?(?:去|在|到)/, '')
          .replace(/^(?:改去|换去|改在|去|在|到)/, '');
        if (
          prior &&
          (refersToFact(clause, prior) ||
            (priorCore.length >= 2 && clause.includes(priorCore)) ||
            (terms.length >= 2 && (prior.includes(terms) || terms.includes(prior))) ||
            (cleanTerms.length >= 2 && (prior.includes(cleanTerms) || cleanTerms.includes(prior))) ||
            (terms.length >= 2 &&
              ((!/^(?:这|那|刚|昨|今|明|早|上|中|下|晚)/.test(terms) && prior.endsWith(terms.slice(0, 2))) ||
                (terms.length >= 3 && prior.endsWith(terms.slice(0, 3)))))) &&
          !affected.includes(key)
        )
          affected.push(key);
      }
      if (
        card.fields.before.value &&
        /(?:不去|不上|不来|取消).*(?:那句|那条|那个|那事|这件事)?(?:撤回|作废|撤销|不算)/.test(clause)
      ) {
        const beforeCore = card.fields.before.value.replace(/^[去在]/, '');
        if (clause.includes(beforeCore) || (beforeCore.length >= 2 && clause.includes(beforeCore.slice(-2)))) {
          update('before', '', evidence);
          if (card.fields.after.value) update('after', '', evidence);
          continue;
        }
      }
      if (affected.length) {
        const revokedAfterEvidence = affected.includes('after') ? card.fields.after.evidence : '';
        for (const key of affected) update(key, '', evidence);
        if (
          revokedAfterEvidence &&
          card.fields.time.value &&
          card.fields.time.evidence === revokedAfterEvidence &&
          !/(?:时间|几点).*(?:不变|没变|照旧|照常)|还是.*点/.test(input)
        ) {
          update('time', '', evidence);
        }
        continue;
      }
    }
    if (/(?:作废|撤回|撤销|撤掉|删掉|划掉|不算了?|取消了?)$/.test(clause)) continue;
    if (/(?:那件事|这件事|那一项|这项|这条|这段|的安排|那段|的事)(?:取消了?|删掉|不算)$/.test(clause))
      continue;
    if (
      card.fields.after.value &&
      /(?:去|到|在)(?:那儿|那里|这儿|这里|那边)/.test(clause) &&
      !/^(?:直接|就|再|先)?(?:去|到|在)(?:那儿|那里|这儿|这里|那边)$/.test(clause) &&
      !/^(?:改成|换成|改为)/.test(clause)
    ) {
      const clockHere = parseAssertion(clause).time;
      if (clockHere) update('time', clockHere, evidence);
      continue;
    }
    if (/(?:在路上堵着|堵在路上|堵在高速)/.test(clause)) {
      if (
        card.fields.companion.value &&
        card.fields.companion.value.split(/[和跟、]/).some((n) => n && clause.includes(n))
      ) {
        update('companion', '', evidence);
      }
      continue;
    }
    const staysWithChild = /^(?:今天|现在)?([^\s，,。]{1,6}?)先(?:在.+)?陪着?$/.exec(clause);
    if (staysWithChild && isCompanionName(staysWithChild[1])) {
      update('companion', staysWithChild[1], evidence);
      continue;
    }
    const staysHomeRest =
      /^(?:让)?([^\s，,。]{1,6}?)(?:就|先)?(?:留)?在家(?:里)?(?:歇着|休息|呆着|待着)(?:吧|了)?$/.exec(clause);
    if (
      staysHomeRest &&
      isCompanionName(staysHomeRest[1]) &&
      ((card.fields.companion.value && card.fields.companion.value !== staysHomeRest[1]) ||
        (card.fields.after.value && !/家/.test(card.fields.after.value)))
    ) {
      continue;
    }
    if (card.fields.after.value || card.fields.before.value) {
      const meetSpot =
        /^(?:接(?:孩子|人|娃)的)?(?:碰头点|集合点|汇合点|见面点|集合见面的位置|会合的地点)(?:就|还|仍|依然)?(?:定在|固定在|在|是)(.+)$/.exec(clause) ??
        /^(?:咱们|我们|待会儿|一会儿)?(?:就)?在(.+?)(?:碰头|集合|汇合|等(?:外婆|外公|妈妈|爸爸|爷爷|奶奶|阿姨|叔叔|姑姑|舅舅|老师)?)$/.exec(
          clause,
        );
      if (meetSpot) {
        const spot = meetSpot[1].replace(/^(?:学校|医院)?(?:那个|这个)/, '').trim();
        if (spot && !card.fields.unchanged.value && !/^(?:那个|这个|那儿|这儿|门口|传达室门口|花坛边)$/.test(spot)) {
          update('unchanged', spot, evidence);
        }
        continue;
      }
    }
    const resumePlaceMatch =
      !card.fields.after.value &&
      !!card.fields.before.value &&
      /^(?:不过|但是|但)?(.{2,10}?)(?:还是|依然)?照(?:常|旧)(.+)$/.exec(clause);
    const resumePlace =
      resumePlaceMatch &&
      !/^(?:今天|今晚|今早|现在|我们|咱们|孩子|这里|这边|那|这)$/.test(resumePlaceMatch[1]) &&
      !/^去/.test(resumePlaceMatch[2]) &&
      (/(?:去|接|送|陪|带)/.test(resumePlaceMatch[2]) || isCompanionName(resumePlaceMatch[2]))
        ? resumePlaceMatch
        : null;
    const resumeHabit =
      !card.fields.after.value &&
      !/在.+等$/.test(clause) &&
      /^(?:今天|现在)?(?:早上|上午|中午|下午|晚上|傍晚)?(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?)?(?:还是|依然|仍旧)?(?:照常|照旧|沿用.{0,8}?)(?=去)/.test(
        clause,
      );
    const resumeDirect =
      !card.fields.after.value &&
      !/在.+等$/.test(clause) &&
      (resumeHabit ||
        (!!card.fields.before.value ? /^(?:还是|照旧|照常)/.test(clause) : /^还是(?:去|在|到|回)/.test(clause)));
    const assertionClause = resumePlace
      ? resumePlace[2].replace(/去$/, '') + '去' + resumePlace[1]
      : resumeHabit
        ? clause.replace(/(?:还是|依然|仍旧|照常|照旧|沿用.{0,8}?)+/, '')
        : resumeDirect
          ? clause.replace(/^(?:照旧|照常|还是)+/, '')
          : clause;
    if (
      !/^(?:把|选项)|不变$|照旧$|照常$/.test(clause) &&
      (!/^(?:还是|(?:早上|上午|中午|下午|晚上|睡前)还是)/.test(clause) ||
        /^还是(?:由|让|请)/.test(clause) ||
        resumeDirect ||
        !!resumePlace)
    ) {
      const facts = parseAssertion(assertionClause);
      const keys = Object.keys(facts) as CardField[];
      if (keys.length) {
        const activeDest = card.fields.after.value;
        const skipGateOverwrite =
          !!activeDest &&
          !/门|口|楼下|等$/.test(activeDest) &&
          !!facts.after &&
          /^(?:就|直接|准时)?(?:在|到).*(?:学校|校门|校门口|幼儿园|托管班|门|门口|楼下|小区门口|单元门口|院门口|地铁口|公交站|车站)(?:等|碰头|见面|见|集合)?$/.test(facts.after) &&
          (/(?:接|接你|接我|接孩子|来接|等你|等我|等|碰头|见面|见|集合)$/.test(clause) || /^[零一二两三四五六七八九十\d:：分点]+(?:就|直接|准时)?到/.test(clause));
        const skipTransportOverwrite =
          !!activeDest &&
          !!facts.after &&
          /^(?:直接|先|就)?(?:坐|乘|骑|开|打)?(?:公交|地铁|公交车|电瓶车|电动车|自行车|单车|出租车|网约车|车|走路|步行)(?:去|过去|走)?$/.test(
            facts.after,
          );
        const skipSequenceOverwrite =
          !!activeDest &&
          !!facts.after &&
          /^先.+再/.test(clause) &&
          !/(?:改|换|去|到|在|回)/.test(clause);
        const coreAfter = facts.after
          ? facts.after
              .replace(/^(?:去|到|在|逛|看|买|玩|学|练)/, '')
              .replace(/(?:就行|就好|吧|了)$/, '')
          : '';
        const skipCoReferentOverwrite =
          !!activeDest &&
          !!facts.after &&
          !!facts.companion &&
          !/(?:改去|换去|改到|换到|改成|换成)/.test(clause) &&
          /(?:就行|就好)$/.test(clause) &&
          coreAfter.length >= 2 &&
          activeDest.includes(coreAfter);
        const skipClothingOverwrite =
          !!facts.after &&
          (!!activeDest ? /^穿/.test(facts.after) : /(?:^|先)穿上?.*(?:袜|外套|鞋|帽|衣|裤)/.test(facts.after));
        for (const key of keys) {
          if (
            key === 'after' &&
            (skipGateOverwrite || skipTransportOverwrite || skipSequenceOverwrite || skipCoReferentOverwrite || skipClothingOverwrite)
          ) {
            continue;
          }
          if (key === 'unchanged') {
            addUnchanged(facts[key]!, evidence);
          } else {
            update(key, facts[key]!, evidence);
          }
        }
        continue;
      }
    }
    const assignment =
      /^(?:今天|现在|改成|换成|改由|换|改|还是|最后|改为|仍由|由)?(?:由|让|请)?(.{1,10}?)(?:来)?(?:负责)?(?:接放学|接你|来接你|接孩子放学|接送|来接我|陪着|陪同去|接我放学|接)(?:了)?$/.exec(
        clause,
      );
    if (assignment && person.test(assignment[1]) && !/没|原|不|本来|之前/.test(assignment[1])) {
      update('companion', assignment[1], evidence);
      continue;
    }
    const pickup =
      /^(?:今天|现在|接下来|最后|最终)?(?:换成|改成|现在由|改由|换了|改为|换|由|是|让)?(.{1,12}?)(?:来接|接我|接孩子|接送|接我们|陪我|陪同|陪着我|陪)(?:了|吧)?$/.exec(
        clause,
      );
    if (pickup && person.test(pickup[1]) && !/本来|原|之前|不|没|还是|仍|先|只|还/.test(pickup[1])) {
      update('companion', pickup[1], evidence);
      continue;
    }
    const whoNow = card.fields.companion.value;
    if (
      whoNow &&
      (clause.includes(whoNow) || hasWho) &&
      /来不了|没空|不能来|没法来|临时有事|改不了|去不了|接不了|不能接|不来|有事不能|不接|不陪|无法来|走不动|动不了|不舒服|身体不适|受伤|腿疼|腰疼|膝盖疼|感冒|没赶上|堵着|堵在路上|堵在高速|扭了腰|值班/.test(
        clause,
      )
    ) {
      update('companion', '', evidence);
      continue;
    }
    if (/^(?:不是|不再是)/.test(clause)) {
      const denied = clause.replace(/^不(?:再)?是/, '');
      for (const key of ['time', 'companion', 'after'] as const) {
        if (card.fields[key].value && denied.includes(card.fields[key].value)) update(key, '', evidence);
      }
      continue;
    }
    if (/^时间.*(?:写错|记错|取消|不卡|不限|另算)/.test(clause)) {
      update('time', '', evidence);
      continue;
    }
    const why = /^(?:是|确认)?(?:因为|原因(?:是|为|改成|改为|换成))(.+)$/.exec(clause);
    if (why) {
      update('reason', why[1], evidence);
      continue;
    }
    const namedPerson = /^(?:接送人|陪同的人|陪同人|接我的人)(?:是|为|改成|改为|换成)(.+)$/.exec(clause);
    if (namedPerson) {
      update('companion', namedPerson[1], evidence);
      continue;
    }
    const steady = /^(.+?)(?:仍然|依然|还是|保持)?(?:照旧|照常|不变|保持原样|维持原样|按原样)(?:一直.+)?$/.exec(clause);
    if (steady) {
      const cleanSteady = steady[1]
        .replace(/^(?:不过|但是|但|对了|对|嗯|没错)?/, '')
        .replace(/(?:这一项|这项|那一项|那项|照旧|照常|保持原样|维持原样|按原样)+$/, '')
        .replace(/(?:一直|都|也|全)+$/, '')
        .trim();
      const steadyParts = cleanSteady.split(/和|、|以及/).map((s) => s.trim()).filter(Boolean);
      const isKnownSlotPart = (p: string) =>
        (!!card.fields.after.value && refersToFact(p, card.fields.after.value)) ||
        (!!card.fields.time.value && (p.includes(card.fields.time.value) || card.fields.time.value.includes(p))) ||
        (!!card.fields.companion.value &&
          (p.includes(card.fields.companion.value) || card.fields.companion.value.includes(p))) ||
        isCompanionName(p) ||
        timeOnly.test(p);
      const isCombinedReconfirm =
        (!!card.fields.unchanged.value &&
          steadyParts.length > 1 &&
          steadyParts.some((p) => refersToFact(p, card.fields.after.value)) &&
          steadyParts.some((p) => refersToFact(p, card.fields.unchanged.value))) ||
        (steadyParts.length > 1 && steadyParts.every(isKnownSlotPart)) ||
        (!!extractMentionedCompanion(cleanSteady) && /[零一二两三四五六七八九十\d]点/.test(cleanSteady));
      if (
        cleanSteady &&
        isCompanionName(cleanSteady)
      ) {
        update('companion', cleanSteady, evidence);
      } else if (
        cleanSteady &&
        !isCombinedReconfirm &&
        !/^(?:时间|地点|地方|会合的地点|集合的位置|见面位置|人|人物|安排|和|跟|、|与|及)+$/.test(cleanSteady) &&
        !/^(?:和以前一样|跟平时一样|依然按平时的来|按平时的来|进行|准备|上午|下午|晚上|早上|中午|早上的安排|上午的安排|中午的安排|下午的安排|晚上的安排|今天的安排|(?:别的|其他|其余|其它)(?:一律|几项|各项|事项|内容|部分|几件事|方面)?|其他安排|时间|这点|这个|这件事|这项|老样子|照旧|照常|没变|不变|一样|这样|那样|这些|那些|它|规矩|规则|习惯|睡前习惯|生活习惯|安排|地点|接人的安排|这个安排|那个安排|路线|方式|还是|仍然|依然|原有的?时间点|原来的?时间点|原先那个点|时间和陪同|时间和陪护人?|今儿上午陪他的人)$/.test(
          cleanSteady,
        ) &&
        !(
          card.fields.unchanged.value &&
          /(?:的安排|这个安排|那个安排|这个规矩|那个规矩|这点|这一点)$/.test(cleanSteady)
        )
      ) {
        addUnchanged(cleanSteady, evidence);
      }
      if (!card.fields.time.value) {
        const keepClock =
          /(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/.exec(
            clause,
          );
        if (keepClock) update('time', keepClock[0], evidence);
      }
      continue;
    }
    if (/选项.*(?:删掉|清空|去掉|取消)|不放选项/.test(clause)) {
      for (const o of [...card.options]) removeOption(card, o.id);
      changed.add('可选项');
      continue;
    }
    const replacement = /^(?:把|选项里的)?(.+?)(?:换成|改成|改为)(.+)$/.exec(clause);
    const optionIndex = card.options.findIndex((o) => o.label === replacement?.[1]);
    if (replacement && optionIndex >= 0) {
      removeOption(card, card.options[optionIndex].id);
      card.options.splice(optionIndex, 0, cardItem(replacement[2].slice(0, 160)));
      changed.add('可选项');
      continue;
    }
    const revokeOption =
      /^(?:今天)?(?:不能再?|不能|不可以|不要|取消选项|去掉|撤掉|删掉|不选|取消了?)(.+?)(?:了)?$/.exec(clause);
    const removed = card.options.filter(
      (o) =>
        o.label &&
        (revokeOption?.[1] === o.label || clause === o.label + '取消了' || clause === o.label + '不能选了'),
    );
    if (removed.length) {
      for (const o of removed) removeOption(card, o.id);
      changed.add('可选项');
      continue;
    }
    const prior = card.fields.after.value.replace(/^[去在]/, '');
    const who = card.fields.companion.value;
    if (/(?:不再?|没法|不能|无法|没|别)(?:来)?(?:接|陪)|(?:接送|陪同)取消/.test(clause)) {
      if (!who || clause.includes(who) || !person.test(clause.split(/不|没|无法/)[0]))
        update('companion', '', evidence);
      continue;
    }
    const withdrawnPlace = /^(.+?)(?:今天|现在)?(?:临时有事|临时取消|临时)?(?:不去了|去不了|不再去)$/.exec(clause);
    const withdrawnMatchPrior =
      !!withdrawnPlace && !!prior && withdrawnPlace[1].length >= 2 && prior.includes(withdrawnPlace[1]);
    if (
      withdrawnPlace &&
      prior &&
      !refersToFact(clause, prior) &&
      !withdrawnMatchPrior &&
      !/^(?:我|我们|今天|这次|现在|先|暂时|决定|那就|还是|就|也|确定|最后|都|那里|那儿|那个地方)+$/.test(
        withdrawnPlace[1],
      )
    )
      continue;
    const revertClock =
      hasTime &&
      /(?:照原先|照原来|按原先|按原来|改回|调回|恢复到?)/.test(clause) &&
      /(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/.exec(
        clause,
      );
    if (revertClock) {
      update('time', revertClock[0], evidence);
      continue;
    }
    if (
      (/不改|没有改|没改|不是改|别改|不换|没换|不推迟|不提前|取消变更|不去了|取消新安排|取消这次安排|不再去|不用去/.test(
        clause,
      ) &&
        !/^(?:今天|现在|上午|中午|下午|晚上)?(?:[零一二两三四五六七八九十\d]{1,3}点)?(?:不去|不在).+了$/.test(clause) &&
        !(
          !prior &&
          /^(?:今天|现在|上午|中午|下午|晚上)?(?:[零一二两三四五六七八九十\d]{1,3}点)?[^不我咱你他她，,]{2,12}?(?:取消)?(?:不去了?|去不了|不再去)$/.test(
            clause,
          )
        )) ||
      (prior &&
        (clause.includes(prior) || refersToFact(clause, prior) || withdrawnMatchPrior) &&
        /取消|不去|不开|闭园|闭馆|关门|暂停|关闭|去不了|不在.+了/.test(clause))
    ) {
      const isTimeCancel = hasTime || /点|[:：]\d|不推迟|不提前/.test(clause);
      if (
        !isTimeCancel &&
        !card.fields.before.value &&
        !card.fields.after.replaces &&
        !/[改换]|先说|刚说|先定|刚定|先约/.test(card.fields.after.evidence) &&
        !/删|撤|清空|不算|留空|待定/.test(clause)
      ) {
        update('before', prior, evidence);
      }
      update(isTimeCancel ? 'time' : 'after', '', evidence);
      continue;
    }
    const stable = stableDetail(clause, resolved || correcting);
    if (stable && person.test(stable)) {
      update('companion', stable, evidence);
      continue;
    }
    const fixedPerson =
      stable && /^(.+?)(?:开车|骑车|走路)?(?:带着?|送(?:过去|去)?|接|陪着?|领着?|来做|来|去)(?:我|你|他|她|孩子)?(?:去|来|过去|过来|一起去|一起)?$/.exec(stable);
    if (fixedPerson && person.test(fixedPerson[1])) {
      update('companion', fixedPerson[1], evidence);
      continue;
    }
    if (stable) {
      const stableParsed = parseAssertion(stable);
      if (stableParsed.companion) {
        update('companion', stableParsed.companion, evidence);
        continue;
      }
      if (/^地点(?:不变|没变)?还是/.test(clause) && !card.fields.after.value) {
        update('after', /^(?:去|到|在|回)/.test(stable) ? stable : '去' + stable, evidence);
        continue;
      }
    }
    if (stable && /^(?:直接|先)?回家$/.test(stable)) {
      update('after', stable, evidence);
      continue;
    }
    if (stable && /^一起|一块/.test(stable) && !hasWho) {
      if (card.fields.after.value && /^(?:一起|一块儿?)?(?:坐|乘|搭|骑|开|打)/.test(stable)) {
        addUnchanged(stable, evidence);
      } else {
        update('after', stable, evidence);
      }
      continue;
    }
    if (stable && /点/.test(stable) && parseAssertion(stable).time) {
      update('time', parseAssertion(stable).time!, evidence);
      continue;
    }
    if (stable && !hasWho && !/陪$/.test(clause) && !revoked.test(clause) && !extractMentionedCompanion(stable)) {
      const emptyStatusTail = /^(?:和以前一样|跟平时一样|依然按平时的来|按平时的来|进行|准备|上午的安排|下午的安排|其他|其余|其它|其他安排|时间)$/;
      if (timeOnly.test(stable)) update('time', stable, evidence);
      else if (!emptyStatusTail.test(stable)) addUnchanged(stable, evidence);
      continue;
    }
    const place =
      /^(?:今天|现在|这次|放学后|最后|改为|改成|改到)?(?:到|在)(.+?)(?:见面|集合|等我|等你|等候|碰头|接人|见|等|上车|下车)(?:了)?$/.exec(
        clause,
      );
    if (place) {
      if (
        card.fields.after.value &&
        /(?:门口|门|楼下|地铁口|公交站|车站|传达室|花坛|保安亭)$/.test(place[1])
      ) {
        const spotClock = parseAssertion(clause).time;
        if (spotClock) update('time', spotClock, evidence);
        continue;
      }
      update('after', clause.replace(/^(?:今天|现在|这次|放学后|最后|改为|改成)/, ''), evidence);
      continue;
    }
    if (/^(?:直接|就|再|先)?(?:去|到|在)(?:那儿|那里|这儿|这里|那边)$/.test(clause)) {
      const targetPlace = recentPlaces.at(-1);
      if (targetPlace) {
        update('after', /^(?:去|到|在)/.test(targetPlace) ? targetPlace : '去' + targetPlace, evidence);
      } else {
        changed.add('地点指代不清，请手动核对');
        update('after', '', evidence);
      }
      continue;
    }
    const amended = decision(clause);
    if (amended && !hasWho && !/^(原|本来)/.test(clause)) {
      update('after', amended, evidence);
      continue;
    }
    if (
      /(?:先|就|还是|干脆|索性|只好|直接|老老实实|乖乖)(?:留|待|呆)在家里?(?:(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧|了)?$/.test(clause) &&
      !hasWho &&
      !/^(?:原|本来|不|没|别)/.test(clause)
    ) {
      update('after', '在家', evidence);
      continue;
    }
    const before =
      /^(?:(?:不过|但是|但|就是|至于)?(?:今天|今晚|今早|今儿|现在|这次)?(?:课后|放学后?|下课后?|午饭后|晚饭后)?(?:早上|上午|中午|下午|晚上|傍晚)?(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)?)(?:本来|原来|原先|原本|原计划|原定|之前打算|之前定(?:的)?是|早先排(?:的)?(?:是)?|早先约(?:的|了)?|原先排(?:的)?(?:是)?|早上说的|昨天定好)(.+)$/.exec(
        clause,
      );
    if (/取消了?$/.test(clause) && (card.fields.after.value || /这|那|刚才|上面|前面/.test(clause))) continue;
    const inlineReason = /因为(.+?)(?:取消|不去|改|换|推迟|请假)/.exec(clause);
    if (inlineReason && !card.fields.reason.value && !inlineReason[0].includes('请假') && !isCompanionName(inlineReason[1].trim())) {
      update('reason', inlineReason[1].trim(), evidence);
    }
    const strippedClause = clause
      .replace(/^(?:今天|今早|今儿|今晚|现在|这次)?(?:晚点|早点|稍后|一会儿|等会儿)?(?:早上|上午|中午|下午|晚上|傍晚|晚饭后|午饭后|放学后?|下课后?)?/, '')
      .replace(/^(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/, '')
      .replace(/^的/, '')
      .trim();
    const leadClock =
      /(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/.exec(
        clause,
      );
    const noLonger =
      /^(?:取消|不去|不在|不留在|不坐|不上|不学|不练|不看|不吃|不玩|不逛|不拍|不打|不骑|不买|不剪|不画|不参加|不回)(.+?)(?:了)?$/.exec(
        strippedClause,
      );
    const unavailable =
      /^(.+?)(?:今天|今早|今儿|今晚|明天)?(?:因为.+)?(?:闭园|闭馆|关门|关闭|(?<![排抽走避离分打腾挪解])不开|不开门|暂停开放|停课一次|停一次|停了|停掉|(?<![赶进跑走跟对看配用])不上了?|(?<![赶进跑走跟对看配用])不上啦|先不去|取消不去了?|就不去了?|(?<![进赶来跑去回吃住装放穿])不去了?|不去啦|取消)了?$/.exec(
        strippedClause,
      );
    const companion =
      /^(?:今天|明天)?(?:先按|先让|最后是|还是|是)?(?:改由|换成|换|改成|和|跟|由|改为)?(.{1,18}?)(?:还会|还是|还|来|会|仍然|仍|继续|照常)?(?:陪(?:我|孩子|他|她|着)?去?|来接(?:我|孩子|他|她)?|接我|接孩子|陪同|接送)$/.exec(
        clause,
      );
    const after =
      /(?:改成了|换成了|改为了|调成了|改回|换回|改到|改在|改成|改带去|换带去|改送去|换送去|改陪去|换陪去|改去|换成|换到|改为|换去|推迟到|提前到|改走|最后还是|还是|现在去|接下来去|接下来是|现在在|地点是|地点为)(.+)$/.exec(
        clause,
      );
    const time = /^(?:时间(?:改为|改成|换成|改到|是|为|先定在|定在|[:：])|改时间[到为]?)(.+)$/.exec(clause);
    const unchanged = /^(?:不过|但是|但)?(?:保持不变的是|照旧的是|不变的是|仍然|仍旧)(.+)$/.exec(clause);
    const options =
      /^(?:还)?(?:可以选择|可以选|可选|能选|备选是|可以|(?:[两二三四]个)?选项(?:是|全换成|改成|换成))(.+)$/.exec(
        clause,
      );
    const reason = /^(?:因为|原因是)(.+)$/.exec(clause);
    const afterNow = card.fields.after.value;
    const noLongerVal = (noLonger?.[1] ?? unavailable?.[1] ?? '').replace(/^的/, '').replace(/^(?:这|那)/, '').trim();
    const refersToActiveAfter =
      !!afterNow &&
      !!noLongerVal &&
      (refersToFact(clause, afterNow) || (noLongerVal.length >= 2 && afterNow.includes(noLongerVal)));
    const isSupersededIntermediate =
      !!card.fields.before.value &&
      !!noLongerVal &&
      (card.fields.after.replaces?.includes(noLongerVal) ||
        (priorOriginal.includes(noLongerVal) && !card.fields.before.value.includes(noLongerVal)));
    if (
      before &&
      !/说让|原本说让|原本想|还说到|本来想改|本来想换/.test(clause) &&
      (!card.fields.before.value || beforeCorrection)
    ) {
      beforeCorrection = false;
      const value = cleanBeforeValue(before[1]);
      const pureTimeOrCompanion =
        /^(?:先约的是|约的是)?[零一二两三四五六七八九十\d]{1,3}点/.test(value) ||
        (/(?:作废|没抢到|约满|撤回|不算)/.test(clause) &&
          /[零一二两三四五六七八九十\d]点/.test(value) &&
          !/家|馆|园|院|校|场|店|市|区|中心|教室|超市|广场|诊所|医院|学校|社区|训练|课/.test(value)) ||
        (/来接|接|陪|送|带/.test(value) && !/家|馆|园|院|校|场|店|市|区|中心|教室|超市|广场|诊所|医院|学校|社区|训练|课/.test(value)) ||
        (person.test(value.replace(/(?:一起去|一块去|请假了?|有事|没空|不去|不来|陪着?|带着?|领着?|接|送).*$/, '')) &&
          !/家|馆|园|院|校|场|店|市|区|中心|教室|超市|广场|诊所|医院|学校|社区|训练|课/.test(value));
      if (value && !pureTimeOrCompanion) {
        if (card.fields.after.value && /(?:碰头|集合|汇合|等)$/.test(value)) {
          update('unchanged', value, evidence);
        } else {
          update('before', value, evidence);
          if (leadClock && !card.fields.time.value) update('time', leadClock[0], evidence);
        }
      }
    } else if (refersToActiveAfter && (noLonger || unavailable)) {
      if (
        !card.fields.before.value &&
        !card.fields.after.replaces &&
        !/[改换]|先说|刚说|先定|刚定|先约/.test(card.fields.after.evidence) &&
        !/删|撤|清空|不算|留空|待定/.test(clause)
      ) {
        update('before', prior, evidence);
      }
      update('after', '', evidence);
    } else if ((noLonger || unavailable) && !/^把/.test(clause) && !isSupersededIntermediate) {
      const sameOriginalPlace =
        card.fields.before.value &&
        (refersToFact(noLongerVal, card.fields.before.value) ||
          refersToFact(card.fields.before.value, noLongerVal));
      const isMeetingPointOnly =
        !!card.fields.after.value && /(?:等|碰头|见面|集合|汇合)$/.test(noLongerVal);
      if (isMeetingPointOnly) {
        if (card.fields.unchanged.value && refersToFact(noLongerVal, card.fields.unchanged.value)) {
          update('unchanged', '', evidence);
        }
      } else if (
        (!card.fields.before.value || (sameOriginalPlace && noLongerVal.length < card.fields.before.value.length)) &&
        noLongerVal.length >= 2 &&
        !/^(?:直接|暂时|全部|彻底|先|都|一下|算了|掉了?|去|来|回|把|他|她|雨太大|下雨|下大雨|太晒|太热|太冷|太闷|堵车|太堵|停电|停水|生病|发烧|有事|加班|请假|没空|太晚|来不及|人太多|太吵)$/.test(
          noLongerVal,
        )
      ) {
        update('before', noLongerVal, evidence);
      } else if (
        card.fields.before.value &&
        afterNow &&
        noLongerVal.length >= 2 &&
        afterNow.includes(noLongerVal.slice(-2))
      ) {
        update('after', '', evidence);
      }
      if (leadClock && !card.fields.time.value && noLonger) update('time', leadClock[0], evidence);
    } else if (options) {
      const values = [
        ...new Set(
          options[1]
            .split(/、|或者|或是|或|和/)
            .map((v) => v.trim().slice(0, 160))
            .filter(Boolean),
        ),
      ].slice(0, 24);
      for (const o of [...card.options]) if (!values.includes(o.label)) removeOption(card, o.id);
      card.options = values.map((v) => card.options.find((o) => o.label === v) ?? cardItem(v));
      changed.add('可选项');
    } else if (companion && !/不|没|未/.test(companion[1]) && person.test(companion[1].trim().replace(/^只有/, ''))) {
      update('companion', companion[1].trim().replace(/^只有/, ''), evidence);
    } else if (
      time ||
      (after &&
        (timeOnly.test(after[1]) ||
          (/^(?:改到|换到|调到|推迟到|提前到)/.test(after[0]) &&
            /^((?:早上|上午|中午|下午|晚上|傍晚|清晨)?[零一二两三四五六七八九十\d]{1,3}(?:[:：]\d{2}|点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?))(?:进去|去|来|开始|出发|出门|接|到|再|过去|上课|开场)?$/.test(
              after[1].trim(),
            ))))
    ) {
      const movedTime = /^(?:改到|换到|调到|推迟到|提前到)/.test(after?.[0] ?? '')
        ? /^((?:早上|上午|中午|下午|晚上|傍晚|清晨)?[零一二两三四五六七八九十\d]{1,3}(?:[:：]\d{2}|点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?))(?:进去|去|来|开始|出发|出门|接|到|再|过去|上课|开场)?$/.exec(
            after![1].trim(),
          )?.[1]
        : '';
      update('time', movedTime || (time?.[1] ?? after![1]), evidence);
    } else if (
      /^是?去[^的哪].+/.test(clause) &&
      !after &&
      !revoked.test(clause) &&
      !/去不去|不去|得看|看.+情况|再决定|不一定/.test(clause)
    ) {
      update('after', clause.replace(/^是/, '').replace(/(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧$/, ''), evidence);
    } else if (
      after &&
      !/不|没|是否|别/.test(clause.slice(0, after.index)) &&
      !/不(?!(?:出门|出去))|没|别/.test(after[1]) &&
      !/人|谁|接送|陪同|陪着/.test(clause.slice(0, after.index)) &&
      !person.test(after[1].trim()) &&
      !/(?:陪着?|带着?|领着?|接送|来接|陪去|带去|送去)$/.test(after[1].trim()) &&
      !revoked.test(clause) &&
      !/(?:先不写|不写了|取消|删掉|去掉)/.test(after[1])
    ) {
      const afterClockPrefix =
        /^((?:早上|上午|中午|下午|晚上|傍晚|清晨)?[零一二两三四五六七八九十\d]{1,3}(?:[:：]\d{2}|点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?))/.exec(
          after[1].trim(),
        );
      if (afterClockPrefix) {
        update('time', afterClockPrefix[1], evidence);
        const restAfter = after[1]
          .trim()
          .slice(afterClockPrefix[0].length)
          .replace(/^(?:直接|准时|再|一起|就|先|改|换)+/, '')
          .trim();
        if (/^(?:去|到|在|回).{2,}/.test(restAfter) && !revoked.test(restAfter)) {
          update('after', restAfter.replace(/(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧$/, ''), evidence);
        }
      } else if (/^老样子/.test(after[1].trim())) {
        const steadyClock =
          /((?:早上|上午|中午|下午|晚上|傍晚|清晨)?[零一二两三四五六七八九十\d]{1,3}(?:[:：]\d{2}|点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?))/.exec(
            after[1],
          );
        if (steadyClock) update('time', steadyClock[1], evidence);
      } else {
        if (!card.fields.before.value && /^(?:改成|换成|改为)/.test(after[0])) {
          const rawBefore = clause
            .slice(0, after.index)
            .replace(/^(?:今天|现在|这次)?(?:早上|上午|中午|下午|晚上)?的?/, '')
            .trim();
          if (
            rawBefore.length >= 2 &&
            !/^(?:地点|时间|安排|计划|活动|去处|这|那|他|她|我|我们|咱们)$/.test(rawBefore) &&
            !isCompanionName(rawBefore)
          ) {
            update('before', rawBefore, evidence);
          }
        }
        const prefix = /^(?:改在|现在在)/.test(after[0])
          ? '在'
          : /^(?:改去|换去|现在去|接下来去|改带去|换带去|改送去|换送去|改陪去|换陪去)/.test(after[0])
            ? '去'
            : /^(?:改回|换回)/.test(after[0])
              ? '回'
              : '';
        update(
          'after',
          prefix && !after[1].startsWith(prefix) ? prefix + after[1] : after[1].replace(/(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧$/, ''),
          evidence,
        );
      }
    } else if (
      unchanged ||
      /(?:照旧|照常|不变|都保持)$/.test(clause) ||
      (!card.fields.unchanged.value &&
        /(?:别漏了|记得拎上|还是拿上|手里还是攥着|顺便带着|兜里装好|照样(?:挂好|带着?|背着?|拿着?|装好)|按惯例(?:带上|带着?)|还得带着?|也按惯例带上|也照日常带着|照旧拎着|照旧带着|你先装着|你先背上|出门(?:还)?带着|挂好|^(?:记得)?带好(?=.{1,10}$))/.test(
          clause,
        ))
    ) {
      const clockKeep =
        /^((?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:半|[零一二两三四五六七八九十\d]{1,3}分?)?)/.exec(
          clause,
        );
      if (clockKeep && !card.fields.time.value) update('time', clockKeep[1], evidence);
      const bringKeep = /^(?:记得)?(带好.+)$/.exec(clause);
      if (bringKeep && !isCompanionName(bringKeep[1])) {
        addUnchanged(bringKeep[1], evidence);
        continue;
      }
      const carryMatch =
        /(?:别漏了|记得拎上|还是拿上|手里还是攥着|顺便带着|兜里装好|照样(?:挂好|带着?|背着?|拿着?|装好)|按惯例(?:带上|带着?)|(?:耳朵上|脖子上)?挂好|出门(?:还)?带着)(?:那个|那只|那条|那盒|那双|那块|那件|那顶)?(.+)$/.exec(
          clause,
        ) ?? /^(.+?)(?:还得带着?|也按惯例带上|也照日常带着|照旧拎着|照旧带着|你先装着|你先背上)$/.exec(clause);
      const rawCarry = carryMatch
        ? carryMatch[1]
            .replace(/^(?:装.+的|书包里那个|口袋里那[块个只]?|随身用的|书包里那[盒个只条块]?)/, '')
            .trim()
        : '';
      const validCarry =
        rawCarry && !/^(?:不放|不换|没拿出来|没换|不变|走|去)$/.test(rawCarry) ? rawCarry : '';
      if (carryMatch && !validCarry) continue;
      const rawUnchanged = (
        validCarry ||
        (unchanged?.[1] ?? clause)
          .replace(/^(?:不过|但是|但|对了|对|嗯|没错)?/, '')
          .replace(/(?:这一项|这项|那一项|那项|这件事|这件|这事|的安排)?(?:还是|也|都)?(?:照旧|照常|不变|都保持|没有改动|一点没改)+$/, '')
      ).trim();
      const emptyStatusTail =
        /^(?:和以前一样|跟平时一样|依然按平时的来|按平时的来|进行|准备|上午|下午|晚上|早上|中午|早上的安排|上午的安排|中午的安排|下午的安排|晚上的安排|今天的安排|(?:别的|其他|其余|其它)(?:一律|几项|各项|事项|内容|部分|几件事|方面)?|其他安排|时间|这点|这个|这件事|这项|老样子|照旧|照常|没变|不变|一样|这样|那样|这些|那些|它|规矩|规则|习惯|睡前习惯|生活习惯|安排|地点|会合的地点|集合的位置|见面位置|接人的安排|这个安排|那个安排|路线|方式|还是|仍然|依然|原有的?时间点|原来的?时间点|原先那个点|时间和陪同|时间和陪护人?|今儿上午陪他的人|.*复用.{0,6}(?:习惯|安排|规矩|办法|做法).*)$/;
      if (
        rawUnchanged &&
        !emptyStatusTail.test(rawUnchanged) &&
        !(
          card.fields.unchanged.value &&
          (/(?:就行|的安排|这个安排|那个安排|这个规矩|那个规矩|这点|这一点)$/.test(rawUnchanged) ||
            /^(?:到.+也|装.+带|帽子戴)/.test(rawUnchanged))
        )
      ) {
        addUnchanged(rawUnchanged, evidence);
      }
    } else if (reason || /^(?:今天|外面)?(?:下雨|下雪|刮大风)了?$/.test(clause)) {
      update('reason', reason?.[1] ?? clause.replace(/^今天/, '').replace(/了$/, ''), evidence);
    } else if (
      correcting &&
      clause.length > 1 &&
      !/^(?:确认|定了|确定了|通知|更正|不对|说错了)$/.test(clause)
    ) {
      const affected = targets(clause);
      for (const key of affected.length ? affected : ['after' as const]) update(key, '', evidence);
      changed.add('未能核实更正内容「' + evidence + '」，请手动补充或保留未知');
    } else {
      const gateFields = failSafeInvalidatedFields(
        clause,
        {
          companion: card.fields.companion.value,
          after: card.fields.after.value,
          time: card.fields.time.value,
          unchanged: card.fields.unchanged.value,
        },
        clauseUpdated,
      );
      for (const key of gateFields) {
        update(key, '', evidence);
        changed.add(`${fieldLabels[key]}可能有变动，已清空待核对`);
      }
    }
  }
  if (!card.fields.after.value && !card.fields.unchanged.value && card.fields.time.value && /(?:本来|原本|原定|原计划|之前打算)/.test(card.fields.time.evidence)) {
    update('time', '', '原计划已取消，原时间待核对');
  }
  if (pendingCorrection) {
    for (const key of ['after', 'companion', 'time'] as const) update(key, '', '更正待核对');
    changed.add('更正内容待核对');
  }
  if (
    card.fields.before.value &&
    !card.fields.after.value &&
    !card.fields.after.replaces &&
    (card.fields.time.value || card.fields.companion.value) &&
    ((!!card.fields.time.value && !!card.fields.time.replaces) ||
      (!!card.fields.companion.value && !!card.fields.companion.replaces) ||
      /(?:改[到为成由让请]|换[成到为由]|调[到成]|延后|推迟|提前)/.test(input + ' ' + priorOriginal)) &&
    !/(?:取消|不去|不上|不玩|不参加|不走|闭馆|闭园|关门|不开门|停课|停了|作废|不算|待定|未定|不确定|去哪|哪里|哪儿|看情况|再定|还没定|商量|改期|改到明|挪到明|推迟到明|别的改天|不另|没有别|不排)/.test(
      input + ' ' + priorOriginal,
    )
  ) {
    update('after', card.fields.before.value, '目的地未变：' + (card.fields.before.evidence || ''));
    setField(card, 'before', '', '目的地未变，仅变更时间或陪同人', 'text');
  }
  return [...changed];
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
