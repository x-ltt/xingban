import type { Method } from '../model';
import type { Trip } from './works';

export const fields = {
  when: '什么时候',
  who: '和谁',
  where: '去哪里',
  how: '怎么去',
  bring: '带什么',
  support: '怎样更舒服',
};
export type Field = keyof typeof fields;
export type Facts = Pick<Trip, Field>;
export const scenes = ['诊室', '车站', '观星台', '邮局', '家里', '公园', '小店', '海边'];
export const sceneStyles = [
  ['village', '200% 200%', 'left top'],
  ['village', '200% 200%', 'right top'],
  ['village', '200% 200%', 'left bottom'],
  ['village', '200% 200%', 'right bottom'],
  ['world-house', 'cover', 'center'],
  ['world-park', '100% 200%', 'top'],
  ['world-city', '100% 200%', 'bottom'],
  ['meadow', 'cover', 'center'],
].map(([file, size, position], n) => ({
  backgroundImage: 'url(/town/' + file + '.webp)',
  backgroundSize: n < 4 ? 'var(--atlas, ' + size + ')' : size,
  backgroundPosition: n < 4 ? 'var(--offset, ' + position + ')' : position,
  '--col': String(n % 2),
  '--row': String(Math.floor(n / 2)),
}));
export const samples = [
  ['去看医生', '先看门口', '想问问要等多久', '想让家人陪我进去'],
  ['去坐火车', '找站台', '看看车票', '想找个座位'],
  ['一起看星星', '看看天空', '找望远镜', '请帮我调一下'],
  ['去寄信', '选一张卡', '贴邮票', '一起投进信箱'],
  ['准备出门', '看看今天的安排', '选想带的东西', '看看门外'],
  ['逛公园', '看看路牌', '找树荫', '选一条小路'],
  ['去小店', '看看有什么', '选一样东西', '问问多少钱'],
  ['去海边', '看看海', '找一枚贝壳', '找个地方休息'],
];
export const neutral = scenes.length;
export const backgrounds = [...scenes, '只看文字'];
export function backdropFor(place: string) {
  // An unmatched place is not a visit to the beach. Only match explicit destinations.
  const patterns = [
    /医生|牙科|医院|门诊|诊所|卫生院/,
    /车站|高铁站|火车站|地铁站/,
    /观星|天文/,
    /邮局|信箱/,
    /家里|在家|家$|小屋/,
    /公园|游乐场/,
    /小店|超市|商场|书店|便利店/,
    /海边|沙滩/,
  ];
  const n = patterns.findIndex((x) => x.test(place));
  return n < 0 ? neutral : n;
}
const time =
  /(?:今[天晚早]|明[天晚早]|后天|星期[一二三四五六日天]|周[一二三四五六日天末]|下周|(?:\d+月)?\d+[日号])?(?:早上|上午|中午|下午|傍晚|晚上|放学后)?(?:[零一二三四五六七八九十两\d]{1,3}(?:点(?:半|[零一二三四五六七八九十\d]+分)?|[:：]\d{2}))?/;
const person =
  /(?:爸爸|妈妈|奶奶|姥姥|姥爷|外婆|外公|爷爷|姐姐|哥哥|叔叔|阿姨|弟弟|妹妹|家人|姑姑|同学|老师|小伙伴|自己)/g;
const transit =
  /(?:坐|乘坐|乘|搭|骑|换乘|开)?(?:地铁[\d一二三四五六七八九十]*号?线?|高铁|公交车?|巴士|出租车|火车|飞机|轮船|汽车|自行车|电动车|校车|大巴|车|单车)|打车|步行|走路/;

const revise = /^(?:改成|改为|改由|换成了|换成|改|而是|其实是|现在是)/;
const unknown =
  /待确认|不清楚|还在商量|再说|也许|可能|待定|不知道|不确定|没定|未定|没决定|不一定|说不准|或者|别告诉|[吗呢?]$/;
// Never reconstruct an affirmative trip from the tail of a negative clause.
// Handle scope before extracting any time, passenger or destination.
const cancelled = /撤销|取消|暂停|改天|作废|推迟|暂缓|延期|延后|终止|搁置|放弃|不用去了|另行通知|算了/;
const negated = /不|没|未|无[需须法]|别|勿|并非|拒绝|禁止/;
const destination =
  /(?:去|前往|到达?|回)(?!不了|了|哪|那里|那儿|过去)(.+?)(?=带上?|坐|乘|步行|然后|可以|需要|如果|先|$)/;
const item = /(?:携带|拿上|带上?|准备好)(?!我|孩子|他|她|小朋友|去)(.+?)(?=去|到|可以|需要|如果|$)/;
const help = /可以|需要|希望|想要|安静|求助|休息|耳罩|怕|帮忙|陪着|等一等|不舒服/;
const empty = (): Facts => ({ when: '', who: '', where: '', how: '', bring: '', support: '' });
const fieldKeys = Object.keys(fields) as Field[];

function findTime(text: string) {
  for (let i = 0; i < text.length; i++) {
    const match = time.exec(text.slice(i))?.[0];
    if (match) return match;
  }
}
export function inspectJourney(input: string) {
  const facts = empty();
  const sources: Partial<Record<Field, string>> = {};
  const flags = new Set<string>();
  const result = () => ({ facts, sources, warnings: [...flags] });
  const uncertain = (message: string) => {
    flags.add(message);
    return { ...result(), facts: empty(), sources: {} as Partial<Record<Field, string>> };
  };
  const clauses = input
    .replace(/[?？]/g, '?，')
    .replace(/(?:改(?:成|为|由|坐|去|乘|到|在)|换成|而是|其实是|现在是|然后)/g, (m) => '，' + m)
    .split(/[，。；,;！\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (/如果|假如|要是|的话|万一|除非|视情况|取决于/.test(input))
    return uncertain('这里有条件安排。等确定后，请只写实际要做的事。');
  let previous: Field | undefined,
    source = '';
  const set = (key: Field, v: string) => {
    facts[key] = v;
    if (v) sources[key] = source;
    else delete sources[key];
  };
  const clear = () => fieldKeys.forEach((k) => set(k, ''));
  let pendingDay = '',
    dayOrigin = '';
  let pickup = false;
  for (const raw of clauses) {
    source = raw;
    const correction = revise.test(raw);
    let text = raw.replace(revise, '').replace(/^(?:然后|现在|本来|原来|之前|原计划)/, '');
    if (!text) continue;
    if (unknown.test(text)) {
      flags.add('有还没确定的内容，先不放进步骤。');
      if (/去|到|地点|哪里|行程|安排|没定|别告诉/.test(text)) clear();
      if (transit.test(text) || /交通/.test(text)) set('how', '');
      if (text.match(person) || /谁/.test(text)) set('who', '');
      if (/时间|几点|上午|下午/.test(text)) set('when', '');
      if (item.test(text)) set('bring', '');
      previous = undefined;
      continue;
    }
    if (cancelled.test(text) || negated.test(text.replace(/不舒服|不着急|不着急走/g, ''))) {
      pendingDay = findTime(text) ?? facts.when;
      dayOrigin = findTime(text) ? raw : (sources.when ?? raw);
      flags.add('有取消或否定的内容，请核对留下的安排。');
      const excludedItem = text.match(item)?.[1];
      const excludedNames: string[] = text.match(person) ?? [];
      if (/^(?:就)?不出门了?$/.test(text) && facts.where.startsWith('在家')) {
        set('how', '');
        previous = undefined;
        continue;
      }
      if (cancelled.test(text)) {
        clear();
        pickup = false;
        previous = undefined;
        continue;
      }
      if (
        excludedNames.length &&
        facts.who &&
        excludedNames.every((name) => !facts.who.includes(name)) &&
        !correction
      ) {
        previous = undefined;
        continue;
      }
      if (/去|前往|出发|到达|回家|出门/.test(text) && !excludedItem) {
        clear();
        pickup = false;
      } else if (excludedItem) {
        const remaining = facts.bring.split(/[和、及]/).filter((x) => !excludedItem.includes(x));
        if (facts.bring) {
          const original = sources.bring;
          set('bring', remaining.join('、'));
          if (original && remaining.length) sources.bring = original;
        }
      } else if (excludedNames.length) {
        set(
          'who',
          facts.who
            .split('、')
            .filter((x) => !excludedNames.includes(x))
            .join('、'),
        );
      } else if (transit.test(text)) {
        set('how', '');
      } else if (help.test(text)) set('support', '');
      else clear();
      previous = undefined;
      continue;
    }
    if (/^(本来|原来|之前|原计划)/.test(raw)) {
      flags.add('原来的安排没有放进步骤，请核对新安排。');
      continue;
    }
    const timeStr = findTime(text);
    if (pendingDay && !facts.when && !timeStr && (correction || /在家|改去/.test(text))) {
      set('when', pendingDay);
      sources.when = dayOrigin;
    }
    pendingDay = '';
    if (timeStr) {
      const day = facts.when.match(/^(今天|明天|后天|周.|星期.)/)?.[0];
      if (facts.when && !correction && (facts.where || facts.who || facts.how) && timeStr !== facts.when)
        return uncertain('有几段时间，请分开准备每一段安排。');
      set(
        'when',
        day && /^(上午|下午|中午|早上|晚上|[\d一二三四五六七八九十两]+点)/.test(timeStr)
          ? day + timeStr
          : timeStr,
      );
      text = text.replace(timeStr, '');
    }
    if (!text) continue;
    if (/(?:去|到|前往).+(?:再去|再到|改去|然后去|接着去)/.test(text))
      return uncertain('有几处不同的地点。请一次准备一段安排。');
    const place =
      text.match(destination)?.[1]?.replace(/(?:玩一会儿?|去玩|集合|了)$/, '') ??
      text.match(/(?:待|留)?(在家(?:里)?[^，]*)/)?.[1];
    const bag = text.match(item)?.[1];
    const route = text.replace(place ?? '', '').replace(bag ?? '', '');
    const names = route.match(person);
    const vehicle = route.match(transit)?.[0];
    const isPickup = /(?:来接|接我|接孩子|接回)/.test(route);
    if (
      !correction &&
      ((place && facts.where && place !== facts.where) ||
        (isPickup && facts.where) ||
        (pickup && place) ||
        (place && /(再去|然后去|放学后|来接|接我)/.test(place)))
    )
      return uncertain('这里有多段行程。请把送去和接回、不同地点分开写。');
    if (isPickup) pickup = true;
    if (correction && place && names && !vehicle) set('how', '');
    if (names) {
      const named = route.match(/(?:^|跟|和|由|请)([\u4e00-\u9fa5]老师)/)?.[1];
      if (named && names.includes('老师')) names[names.indexOf('老师')] = named;
      const who = [...new Set(names)].join('、');
      if (!correction && facts.who && facts.who !== who)
        return uncertain('有不同的陪同人，请确认这一段和谁一起。');
      set('who', who);
    }
    if (vehicle) set('how', vehicle);
    if (place) set('where', place);
    if (bag) set('bring', bag);
    if (help.test(text) && !bag && !place) set('support', text);
    if (correction && !place && !vehicle && !names && !bag && !timeStr && !help.test(text) && previous)
      set(previous, text);
    previous = place ? 'where' : bag ? 'bring' : vehicle ? 'how' : names ? 'who' : undefined;
  }
  for (const k of fieldKeys)
    if (facts[k].length > 110) {
      set(k, '');
      flags.add('一项内容太长，请分成短句再填。');
    }
  return result();
}
export function extract(input: string): Facts {
  return inspectJourney(input).facts;
}
export const stepOrder: Field[] = ['when', 'who', 'bring', 'how', 'where', 'support'];
export function stepLine(key: Field, value: string): string {
  if (!value) return '';
  if (key === 'when') return '时间 · ' + value;
  if (key === 'who') return '一起 · ' + value;
  if (key === 'bring') return '带上 · ' + value;
  if (key === 'where' && !/^(在|留在|待在|去|回|到|前往)/.test(value)) return '去' + value;
  return value;
}
export function itinerary(f: Facts) {
  return stepOrder.map((key) => stepLine(key, f[key])).filter(Boolean);
}
export function spokenStep(step: string) {
  return step
    .replace(/^时间 · (.+)$/, '时间是$1。')
    .replace(/^一起 · (.+)$/, '和$1一起。')
    .replace(/^带上 · (.+)$/, '带上$1。');
}
export function suggestions(methods: Method[], facts: Facts, day: string) {
  const context = [facts.where, facts.how, facts.support, facts.bring].join(' ');
  return methods
    .flatMap((m) => {
      if (m.status !== 'active' || (m.expiresOn && m.expiresOn < day)) return [];
      const match = [m.scene, ...(m.aliases ?? [])]
        .map((s) => s.trim())
        .find((s) => s.length >= 2 && context.includes(s));
      return match ? [{ match, m }] : [];
    })
    .sort((a, b) => Number(b.m.favorite) - Number(a.m.favorite))
    .slice(0, 3);
}
