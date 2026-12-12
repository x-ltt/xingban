import { localDay } from './dates';
import { cloneData } from './data';
import { cardFields, fieldLabels, uid, type Card, type CardFact, type CardField, type CardItem, type ImageName, type Method, type SceneKind } from './model';

const blankFact = (): CardFact => ({ value: '', state: 'unknown', source: 'blank', evidence: '' });
const templates = {
  change: { title: '安排变了', image: 'none', steps: [] },
  daily: { title: '出门前的小准备', image: 'bag', steps: ['水壶', '课本', '雨伞'] },
  express: { title: '我想说', image: 'none', steps: [] },
} as const;

export function cardItem(label = '', image: ImageName = 'none'): CardItem {
  return { id: uid(), label, image };
}

export function newCard(kind: SceneKind, date = new Date(), method?: Pick<Method, 'mode' | 'leadWith'>): Card {
  const id = uid();
  const template = templates[kind];
  return {
    id, seriesId: id, version: 1, kind, title: template.title, image: template.image,
    day: localDay(date), savedAt: date.toISOString(), original: '',
    fields: { before: blankFact(), after: blankFact(), companion: blankFact(), unchanged: blankFact(), time: blankFact(), reason: blankFact() },
    options: [], steps: template.steps.map(label => cardItem(label)),
    mode: method?.mode && method.mode !== 'any' ? method.mode : 'picture',
    leadWith: method?.leadWith ?? 'change', methodTip: '',
  };
}

export function copyForNewOccasion(card: Card, date = new Date()): Card {
  const next = newCard(card.kind, date, card);
  if (card.kind === 'daily') {
    next.title = card.title;
    next.steps = card.steps.map(step => cardItem(step.label, step.image));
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

const uncertain = /还没定|没(?:有)?(?:确定|定好|决定|想好|说好|安排好)|不确定|不知道|待定|不定|未知|待通知|另(?:行)?通知|等通知|再说|还不清楚|暂不|未定|未确定|还没想好/;
const timeOnly = /^(?:(?:明天|今天|后天|周[一二三四五六日天]|星期[一二三四五六日天])?(?:上午|下午|中午|晚上|早上|早晨|傍晚|明早|晚一点|早一点|清晨|今晚)?(?:[零一二两三四五六七八九十\d]{1,3}(?:[:：]\d{2}|点(?:半|[零一二三四五六七八九十\d]{1,3}分)?))?)$/;
const person = /(?:爸爸|妈妈|奶奶|爷爷|姥姥|姥爷|外婆|外公|哥哥|姐姐|叔叔|阿姨|老师|家长|照护者|朋友|姑姑|舅舅|姨妈|伯伯)$/;

function invalidate(card: Card, word: string, except?: CardField) {
  if (!word) return;
  const place = word.replace(/^(?:去|在)(?=..)/u,'');
  const references = (text:string) => text.includes(word) || (place.length >= 2 && text.includes(place));
  for (const key of cardFields) {
    if (key !== except && key !== 'before' && references(card.fields[key].value)) card.fields[key] = blankFact();
  }
  card.options = card.options.filter(item => !references(item.label));
  if (references(card.methodTip)) card.methodTip = '';
  if (references(card.title)) card.title = templates[card.kind].title;
}

export function setField(card: Card, field: CardField, raw: string, evidence = '', source: CardFact['source'] = 'manual') {
  const value = raw.trim().slice(0, 160);
  const previous = card.fields[field];
  const prior = previous.value;
  const isUnknown = !value || uncertain.test(value);
  if (prior === value && previous.source === source && previous.evidence === evidence.slice(0,160)) return;
  if (prior && ['companion','time','after'].includes(field)) {
    invalidate(card,prior,field);
    // 可选活动和配图依赖原目的地，即使名称中没有出现地点也不自动沿用。
    if (field === 'after') {
      for (const item of card.options) invalidate(card,item.label);
      card.options = [];
      card.image = 'none';
      card.methodTip = '';
    }
  }
  card.revision = (card.revision ?? 0) + 1;
  card.fields[field] = {
    value: isUnknown ? '' : value, state: isUnknown ? 'unknown' : 'candidate',
    source, evidence: evidence.slice(0, 160), revision: card.revision,
    ...(prior ? {replaces: prior} : {}),
  };
}

export function removeOption(card: Card, id: string) {
  const item = card.options.find(option => option.id === id);
  card.options = card.options.filter(option => option.id !== id);
  if (item?.label.trim()) invalidate(card,item.label);
}

export function changesFromText(card: Card, original: string, mode:'append'|'rewrite'='append'): string[] {
  const input = original.trim().slice(0,2000);
  if (!input) return [];
  if (input === card.original && card.revision) return ['这句话已整理过，保留当前编辑'];
  const changed = new Set<string>();
  const update = (key: CardField, value: string, evidence: string) => {
    if (card.fields[key].source === 'manual' && card.fields[key].value && value !== card.fields[key].value) {
      changed.add(fieldLabels[key]+'与手填内容不同，请重新确认');
      value = '';
    }
    setField(card, key, value, evidence, 'text');
    changed.add(fieldLabels[key]);
  };
  if (mode==='rewrite' && card.original !== input) {
    for (const key of cardFields) if(card.fields[key].source==='text') update(key,'','已重写');
    for(const option of [...card.options]) removeOption(card,option.id);
  }
  card.original=input;
  const clauses = input.match(/[^，,。；;！？!?\n]+[?？]?/gu)?.map(s=>s.trim()).filter(Boolean) ?? [];
  let conditional=false;
  let otherDay=false;
  for (const evidence of clauses) {
    const clause = evidence.replace(/^(?:不对|更正|说错了|改口|最新通知|通知|后来)[：:，, ]*/,'').trim();
    if (!clause) continue;
    if (/(?:整条|全部|所有).*(?:清空|空着)|(?:撤掉|撤销|取消|删除).*(?:整条|全部)安排/.test(clause)) {
      for(const key of cardFields)setField(card,key,'',evidence,'text');
      card.options=[]; card.methodTip='';card.image='none';card.title=templates.change.title;
      changed.add('已清空安排');
      continue;
    }
    if (/^(?:明天|后天|明早|明晚)/.test(clause) && card.day===localDay()) otherDay=true;
    if (/^今天/.test(clause)) otherDay=false;
    if(otherDay){
      changed.add('提到其他日期，请先修改卡片日期');
      continue;
    }
    const swap=/^(.{1,8})不来(?:接|陪)?(?:了)?(.{1,8})(?:来接|来陪|陪我)$/.exec(clause);
    if(swap && person.test(swap[1]) && person.test(swap[2])) {update('companion',swap[2],evidence);continue;}
    const hasWho = /谁|人陪|接送|来接|陪同|接我|来陪|陪我|接人|接孩子/.test(clause);
    const hasTime = /时间|几点|什么时候|何时|时刻/.test(clause);
    const questionable = /[？?]$|[吗呢]$|是不是|要不要|会不会|也许|可能|打算|好像|大概|似乎|听说|可否|看情况|只是建议|先保留|还没确认|先照/.test(clause);
    if (/^(如果|要是|假如|万一|只要|倘若)/.test(clause)) conditional=true;
    if (conditional || questionable) {
      changed.add('有未定的提议，未采用');
      if (/^(?:就|那么)|改|去/.test(clause)) conditional=false;
      continue;
    }
    if (/^(?:其它|其他|时间|地点|人物|接送人|陪同人|安排|位置)(?:也)?(?:照旧|不改|不变)$/.test(clause)) continue;
    if (/^原因.*(?:错了|先不写|不写|清掉|没核实|删掉|撤回)/.test(clause)) { update('reason','',evidence);continue; }
    if (uncertain.test(clause)) {
      if (card.fields.unchanged.value && clause.includes(card.fields.unchanged.value)) update('unchanged','',evidence);
      else if(hasWho || hasTime) {
        if (hasWho) update('companion','',evidence);
        if (hasTime) update('time','',evidence);
      } else if (/选项|可选/.test(clause)) { for(const o of [...card.options]) removeOption(card,o.id); changed.add('可选项'); }
      else if (/原因/.test(clause)) update('reason','',evidence);
      else update('after','',evidence);
      continue;
    }
    const plainTime=clause.replace(/^(?:先定在?|最后确认|预计|是|现在是|定在|改为|改成)/,'').replace(/(?:不变|去)$/,'');
    if(plainTime && timeOnly.test(plainTime)) {update('time',plainTime,evidence);continue;}
    if (/^(?:不是|不再是)/.test(clause)){
      const denied=clause.replace(/^不(?:再)?是/,'');
      for(const key of ['time','companion','after'] as const) {
        if(card.fields[key].value && denied.includes(card.fields[key].value)) update(key,'',evidence);
      }
      continue;
    }
    if (/^时间.*(?:写错|记错|取消)/.test(clause)){update('time','',evidence);continue;}
    const why=/^(?:是|确认)?(?:因为|原因(?:是|为|改成|改为|换成))(.+)$/.exec(clause);
    if(why){update('reason',why[1],evidence);continue;}
    const namedPerson=/^(?:接送人|陪同的人|陪同人|接我的人)(?:是|为|改成|改为|换成)(.+)$/.exec(clause);
    if(namedPerson){update('companion',namedPerson[1],evidence);continue;}
    const steady=/^(.+?)(?:仍然|依然|还是|保持)?(?:照旧|不变)$/.exec(clause);
    if(steady){update('unchanged',steady[1],evidence);continue;}
    if (/选项.*(?:删掉|清空|去掉|取消)|不放选项/.test(clause)) {
      for(const o of [...card.options]) removeOption(card,o.id);
      changed.add('可选项'); continue;
    }
    const replacement=/^(?:把|选项里的)?(.+?)(?:换成|改成|改为)(.+)$/.exec(clause);
    const optionIndex=card.options.findIndex(o=>o.label===replacement?.[1]);
    if(replacement && optionIndex>=0) {
      removeOption(card,card.options[optionIndex].id);
      card.options.splice(optionIndex,0,cardItem(replacement[2].slice(0,160)));
      changed.add('可选项');continue;
    }
    const revokeOption = /^(?:今天)?(?:不能再?|不能|不可以|不要|取消选项|去掉|撤掉|删掉|不选|取消了?)(.+?)(?:了)?$/.exec(clause);
    const removed=card.options.filter(o=>o.label && (revokeOption?.[1]===o.label || clause===o.label+'取消了' || clause===o.label+'不能选了'));
    if (removed.length) {
      for(const o of removed) removeOption(card,o.id);
      changed.add('可选项');
      continue;
    }
    const prior = card.fields.after.value.replace(/^[去在]/,'');
    const who = card.fields.companion.value;
    if (/(?:不再?|没法|不能|无法|没|别)(?:来)?(?:接|陪)|(?:接送|陪同)取消/.test(clause)) {
      if(!who || clause.includes(who) || !person.test(clause.split(/不|没|无法/)[0])) update('companion','',evidence);
      continue;
    }
    if (/不改|没有改|没改|不是改|别改|不换|没换|不推迟|不提前|取消变更|不去了|取消新安排|取消这次安排|不再去|不用去|不在.+了$/.test(clause)
        || (prior && clause.includes(prior) && /取消|不去|不开|闭园|闭馆|关门|暂停|关闭|去不了/.test(clause))) {
      update(hasTime || /点|[:：]\d|不推迟|不提前/.test(clause) ? 'time':'after','',evidence);
      continue;
    }
    const before = /^(?:本来|原来|原本|原计划|原定|之前打算)(.+)$/.exec(clause);
    const noLonger = /^(?:今天|明天)?\s*(?:取消|不去)(.+?)(?:了)?$/.exec(clause);
    const unavailable = /^(.+?)(?:今天|明天)?(?:闭园|闭馆|关门|关闭|不开|不开门|暂停开放|取消)了?$/.exec(clause);
    const companion = /^(?:今天|明天)?(?:先按|先让|最后是|还是|是)?(?:改由|换成|换|改成|和|跟|由|改为)?(.{1,18}?)(?:还会|还是|还|来|会|仍然|仍|继续|照常)?(?:陪(?:我|孩子|他|她)?|来接(?:我|孩子|他|她)?|接我|接孩子|陪同|接送)$/.exec(clause);
    const after = /(?:改到|改在|改成|改去|换成|换到|改为|换去|推迟到|提前到|改走|还是|现在去|接下来去|接下来是|现在在|地点是|地点为)(.+)$/.exec(clause);
    const time = /^(?:时间(?:改为|改成|换成|改到|是|为|先定在|定在)?|改时间[到为]?)(.+)$/.exec(clause);
    const unchanged = /^(?:保持不变的是|照旧的是|不变的是|仍然|仍旧)(.+)$/.exec(clause);
    const options = /^(?:还)?(?:可以选择|可以选|可选|能选|备选是|可以|(?:[两二三四]个)?选项(?:是|全换成|改成|换成))(.+)$/.exec(clause);
    const reason = /^(?:因为|原因是)(.+)$/.exec(clause);
    if (before) {
      const value = before[1].replace(/^是/,'').replace(/^(?:和|跟|由)([^去要]+)(?=要?去)/, (_match, name: string) => person.test(name) ? '' : _match);
      update('before', value.trim(), evidence);
    } else if (noLonger || unavailable) {
      update('before', noLonger?.[1] ?? unavailable![1], evidence);
    } else if (options) {
      const values = [...new Set(options[1].split(/、|或者|或是|或|和/).map(v=>v.trim().slice(0,160)).filter(Boolean))].slice(0,24);
      for(const o of [...card.options]) if(!values.includes(o.label)) removeOption(card,o.id);
      card.options = values.map(v=>card.options.find(o=>o.label===v) ?? cardItem(v));
      changed.add('可选项');
    } else if (companion && !/不|没|未/.test(companion[1])) {
      update('companion',companion[1].trim().replace(/^只有/,''),evidence);
    } else if (time || (after && timeOnly.test(after[1]))) {
      update('time',time?.[1] ?? after![1],evidence);
    } else if (/^是?去[^的哪].+/.test(clause) && !after) {
      update('after',clause.replace(/^是/,'').replace(/吧$/,''),evidence);
    } else if (after && !/不|没|是否|别/.test(clause.slice(0,after.index))) {
      const prefix = /^(?:改在|现在在)/.test(after[0])?'在':/^(?:改去|换去|现在去|接下来去)/.test(after[0])?'去':'';
      update('after', prefix && !after[1].startsWith(prefix) ? prefix + after[1] : after[1].replace(/吧$/,''), evidence);
    } else if (unchanged || /照旧$|不变$/.test(clause)) {
      update('unchanged',unchanged?.[1] ?? clause,evidence);
    } else if (reason || /^(?:今天|外面)?(?:下雨|下雪|刮大风)了?$/.test(clause)) {
      update('reason',reason?.[1] ?? clause.replace(/^今天/,''),evidence);
    }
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
  card.options = card.options.filter(item => item.label.trim());
  card.steps = card.steps.filter(item => item.label.trim());
  return card;
}

const valueOf = (card: Card, field: CardField) => {
  const fact = card.fields[field];
  return fact.state === 'confirmed' ? fact.value : '';
};

// 临时场景只随本次出示转交，不属于 Card、家庭资料、打印或备份。
export interface LocalScene {
  src: string;
  spots: {x:number;y:number;label:string}[];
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
  const cancelled = /闭园|闭馆|不开门|今天不开|暂停开放|取消|不去|关门|关闭/.test(card.fields.before.evidence);
  const beforeMessage = before && (!after && !cancelled ? '原来安排的是'+before+'。' : before.startsWith('去') ? `今天不${before}了。`
    : /闭园|闭馆|不开门|今天不开|暂停开放|关门|关闭/.test(card.fields.before.evidence) ? `${before}今天不开。`
      : `「${before}」的安排变了。`);
  const change = card.kind === 'change'
    ? [beforeMessage,
      time && after ? `${time}，${after}。` : after ? `${after}。` : time ? `时间改为${time}。` : '下一步还没定。']
    : [];
  const role = /(?:来接|接送|接我|接孩子)$/.test(card.fields.companion.evidence) ? '来接你' : '陪你';
  const keep = [companion && `${companion}${role}。`, unchanged && (/(不变|照旧)$/.test(unchanged) ? `${unchanged}。` : `${unchanged}不变。`)].filter(Boolean);
  const lines = (card.leadWith === 'unchanged' ? [...keep, ...change] : [...change, ...keep]).filter(Boolean);
  const mapItem = (item: CardItem) => ({ text: item.label, image: item.image });
  const choices = card.options.map(mapItem);
  const steps = card.steps.map(mapItem);
  return { title: card.title, day: card.day, lines, choices, steps, image: card.image,
    showPictures: card.mode !== 'text',
    speech: [card.title, ...lines, ...steps.map(step => step.text), ...choices.map(option => option.text)].join(' ') };
}

export function projectAdult(card: Card) {
  const response = card.methodTip || (card.leadWith === 'unchanged'
    ? '先说没有变化的事，再说今天的新安排。给孩子一点时间，可以不选。'
    : '先说哪里变了，再说没变的事。给孩子一点时间，可以不选。');
  return { day: card.day, lines: projectChild(card).lines, reason: valueOf(card, 'reason'), response };
}

export const handoffFields = ['message', 'choices', 'response', 'picture'] as const;
export type HandoffField = typeof handoffFields[number];
export const handoffLabels: Record<HandoffField, string> = {
  message: '这次允许转达的安排', choices: '本次可选项或步骤', response: '给接手人的回应提示', picture: '卡片图示',
};

export function projectHandoff(card: Card, selections: readonly HandoffField[]) {
  const child = projectChild(card);
  const adult = projectAdult(card);
  return {
    day: child.day,
    message: selections.includes('message') ? child.lines : [],
    choices: selections.includes('choices') ? [...child.choices, ...child.steps].map(item => item.text) : [],
    response: selections.includes('response') ? adult.response : '',
    image: selections.includes('picture') ? child.image : 'none' as const,
  };
}
