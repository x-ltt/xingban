// Keep uncertainty and later corrections separate from the activity itself.
import type { CardField } from './model';

export const nextDay =
  /^(?:从|等到|到|说的是|再说|那是|说起|至于|另存.*给|留给|留到|改的是)?(?:(?:以后|今后|往后)?(?:每|每个|逢)(?:周|星期|礼拜)[一二三四五六日天]|(?:以后|今后|往后)(?:固定|模板)|下个月|下月|下个星期|下星期|明天|后天|明早|明晚|明儿|第二天|下周|昨天|上次|昨日|明日|改天|改日|这周末|本周末|下周末|这星期[一二三四五六日天]|下星期[一二三四五六日天]|(?:至于|另外|改天|改日)(?:这|本|下)?(?:周末|周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]))/;
export const tentative =
  /[？?]$|[吗呢]$|是不是|要不要|会不会|也许|可能|打算|好像|大概(?!\s*(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点)|似乎|听说|可否|看情况|只是建议|先保留|先照|说不定|或许|考虑|没准|要不|不一定|要是|假如|如果|万一|的话|(?:去|在).+还是(?:去|在).+|去不去|来不来|上不上|开不开|得看|看.{1,4}情况|看状态|要看|看.{1,10}怎么样|怎么样$|干嘛|干啥|做啥|随性|随便|看(?:你|他|她|孩子|宝宝|天气|心情|精神|到时候)|再决定|先不算|(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧$|再看(?:天色|天气|情况|状态|情绪|表现|体力|精神|要不要|去不去|吧|$)|再拍板|拍板|醒得早|醒得好|心情好|状态好|精神好|闹脾气|早的话|晚的话|看.{0,4}(?:天气|预报|天色|状态|情绪|情况)|提议/;
export const undetermined =
  /还没定|没(?:有)?(?:确定|定好|决定|想好|说好|安排好|确认|敲定)|不确定|不知道|待定|不定|未知|待通知|另(?:行)?通知|等通知|等.{1,6}通知|到底.+还是.+|再说|还不清楚|暂不|未定|未确定|还没想好|说不准|没想好|再定|未确认|还没定下|还不一定|等消息|没说准|没定|还不知|没定下来|说不好|未敲定|不清楚|还在商量|再商量|还得等|等会儿定|不一定|得等|还没发|没决定|等我再|另行安排|暂时不定|再通知|另行商量|没通知|之后再|未说|取消了再|还没想|再确认|商量中|再决定|另算|时间另算|看.{1,4}情况|看状态|要看.{1,12}怎么样|看.{1,10}怎么样|干嘛|干啥|做啥|随性|随便/;

export function stableDetail(clause: string, resolved: boolean) {
  if (resolved || /^(?:最后|决定|改)/.test(clause)) return '';
  return (
    /^(?:今天|现在|我们)?(?:早上|上午|中午|下午|晚上|睡前)?(?:地点|时间|交通方式|接送地点|等候地点|见面地点|接人的地方|接头地点|方式|集合地点|见面的地方)?(?:不变|没变)?(?:依旧|照样|依然|仍旧|仍然|照常|照旧|还是|仍|还(?=在.+等))(.+)$/
      .exec(clause)?.[1]
      ?.replace(/^是/, '') ?? ''
  );
}

// A correction may concern only one part of a plan. Never use an unknown
// pickup person to erase a confirmed meeting place (or vice versa).
export function targets(clause: string): CardField[] {
  const result: CardField[] = [];
  if (
    /谁|人陪|接送人|接的人|来接|陪同|陪我|接我|接人|接孩子|接送的|谁去接|人和时间|由哪|陪伴|换人|带你|陪你|接你|接送|来的人|领你|陪着去的人|带着去的人|陪他去的人/.test(
      clause,
    )
  )
    result.push('companion');
  if (/时间|不定点|钟点|点儿|几点(?!下班|散会|回来|到家|结束|能回|能赶)|什么时候|何时|时刻|出发点钟/.test(clause)) result.push('time');
  if (/去哪|在哪|地址|场地|地点|目的地|哪里|哪儿|去处|活动|行程/.test(clause)) result.push('after');
  return result;
}

export function decision(clause: string) {
  const match =
    /^(?:今天|这次|我们)?(?:早上|上午|中午|下午|晚上)?(?:现在|最终|最后|临时|已经|后来)?(?:又|还是|就)?(?:决定了?|明确|选择|确定了?|索性|干脆|直接|只好|确认|定下|改成了?|改为了?|换成了?)?(?:安安静静|好好|乖乖|老老实实)?(?:先)?(?:留|待|呆)?(在.+|去.+|回家.*|不出门.*|不出去了)$/.exec(
      clause,
    );
  if (!match || (match[0] === match[1] && !/^(?:在家|回家|不出门)/.test(clause))) return '';
  return match[1].replace(/(?:(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧|了)$/, '');
}

export function correctionMarker(evidence: string) {
  return /^(?:最后|最终|后来|更正|不对|改口|说错了|最新通知|临时决定|现在决定|改主意|取消|撤销|撤回|作废|改为|改成|换成)/.test(
    evidence,
  );
}

// Decompose a single assertion into independent facts before replacing any one
// of them. Never call this on an unconfirmed proposal, a condition or a denial.
const clock =
  /(?:早上|中午|上午|下午|晚上|傍晚|清早|凌晨)?(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?|\d{1,2}[:：]\d{2})/g;
export const kin =
  /(?:爸爸|妈妈|爸妈|父母|父亲|母亲|爷爷|奶奶|舅妈|姨姥姥|姑妈|大姑|小姑|大舅|小舅|舅父|姨夫|外祖父|外祖母|伯母|叔公|姥爷|姥姥|阿爸|阿妈|爸|妈|外公|外婆|叔叔|阿姨|姨妈|姨父|伯伯|大伯|二伯|小叔|大叔|舅舅|姑姑|姑父|小姨|大姨|哥哥|姐姐|弟弟|妹妹|表哥|表姐|表弟|表妹|表叔|表婶|表姨|表舅|表姑|表姐夫|表妹夫|姐夫|妹夫|嫂子|弟妹|堂哥|堂姐|堂弟|堂妹|干妈|干爸|干爹|阿公|阿婆|婶婶|伯父|老师|班主任|助教|保育员|教练|医生|大夫|护工|保姆|司机|家长|照护者|朋友)$/;
const kinExact =
  /^(?:爸爸|妈妈|爸妈|父母|父亲|母亲|爷爷|奶奶|舅妈|姨姥姥|姑妈|大姑|小姑|大舅|小舅|舅父|姨夫|外祖父|外祖母|伯母|叔公|姥爷|姥姥|阿爸|阿妈|爸|妈|外公|外婆|叔叔|阿姨|姨妈|姨父|伯伯|大伯|二伯|小叔|大叔|舅舅|姑姑|姑父|小姨|大姨|哥哥|姐姐|弟弟|妹妹|表哥|表姐|表弟|表妹|表叔|表婶|表姨|表舅|表姑|表姐夫|表妹夫|姐夫|妹夫|嫂子|弟妹|堂哥|堂姐|堂弟|堂妹|干妈|干爸|干爹|阿公|阿婆|婶婶|伯父|老师|班主任|助教|保育员|教练|医生|大夫|护工|保姆|司机|家长|照护者|朋友)$/;
const titledPerson =
  /^(?:[张王李赵刘陈杨黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文]|托管|康复|特教|钢琴|游泳|美术|体育|语文|数学|英语|生活)?(?:老师|教练|阿姨|叔叔|医生|大夫|师傅|姐姐|哥哥)$/;
const subject =
  /^(?:那|那么|那就|另外|反正|而且|并且|况且|还有)?(?:今天|现在|今晚|这次|这趟|这一趟|这回|刚才|刚刚|刚|下午|上午|早上|晚上|中午)?(?:放学后?|下课后?|午睡起来|睡醒后?|出门|临时|最后|最终)?(?:也|又|再|改口)?(?:决定|确定|敲定|定下来|定好|落定|拍板|已经|刚说好|刚才说好|说好|改回|换回|定成|改定为|改成|换成|换了|改由|换由|改到|换到|改为|还是|依旧|仍然|仍旧|照旧|照常|先让|就|让|由|请|换|是|改|先){0,3}(?:今天|现在)?(?:由|和|跟|让你|叫你|让|请|叫|托给|是|只有)?/;

export function isCompanionName(raw: string): boolean {
  const name = raw.trim();
  if (!name || /找|去|原|以前|不要|没|不是|还没|之前|不再|哪里|哪儿|什么|谁|怎么/.test(name)) return false;
  const parts = name.split(/和|跟|、/);
  return parts.every((t) => {
    const clean = t.trim();
    return !!clean && clean.length <= 6 && (kinExact.test(clean) || titledPerson.test(clean));
  });
}

function companionName(s: string) {
  const name = s
    .replace(/^(?:等会儿|一会儿|依然|仍然|仍旧|照旧|照常|顺便(?:叫上|喊上)?|叫上|保姆|周[一二三四五六日天]|星期[一二三四五六日天])+/, '')
    .replace(/^(?:上午|下午|中午|早上|晚上)?(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?)?/, '')
    .replace(/^(?:最后|最终)?(?:定的是|确定是|决定由|确定由)/, '')
    .replace(/^(?:就|也|再|还是|干脆|决定|改|换)*(?:让你|叫你|托给)/, '')
    .replace(subject, '')
    .replace(/(?:开车|骑电动车|骑自行车|骑单车|骑电瓶车|开电瓶车|骑车|走路|打车|坐公交|坐地铁|坐车|步行|直接|亲自|自己|一个人|下班后?|回来|提前|顺路|顺道|请假|今天|现在|照样|照旧|照常|全程|肯定|确实|改成|换成|代课|顶上|替上|接手|接替|代班|就|只)+$/, '')
    .replace(/(?:开车|骑电动车|骑自行车|骑单车|骑电瓶车|开电瓶车|骑车|走路|打车|坐公交|坐地铁|坐车|步行|直接|亲自|自己|一个人|下班后?|回来|提前|顺路|顺道|请假|今天|现在|照样|照旧|照常|全程|肯定|确实|改成|换成|代课|顶上|替上|接手|接替|代班|就|只)?(?:还是|仍然|依然|照旧|还会|仍|还|会|一起|一块儿?|负责|负责来|来接|去接|过去接|过来接|送去|来|过来|将|负责接送|陪着去|带着去|陪他去|带他去|陪她去|带她去)+$/, '')
    .replace(/(?:开车|骑电动车|骑自行车|骑单车|骑电瓶车|开电瓶车|骑车|走路|打车|坐公交|坐地铁|坐车|步行|直接|亲自|自己|一个人|下班后?|回来|提前|顺路|顺道|请假|今天|现在|照样|照旧|照常|全程|肯定|确实|改成|换成|代课|顶上|替上|接手|接替|代班|就|只)+$/, '');
  return isCompanionName(name) ? name : '';
}

export function extractCompanionName(s: string): string {
  return companionName(s);
}

// Resolve an explicit reference to a previous fact. A conditional repeat
// of a place is not confirmation. A new proposal alone does not revoke it.
export function refersToFact(clause: string, value: string) {
  const core = value.replace(/^(?:去|在|到)(?=..)/, '');
  return (
    !!core &&
    (clause.includes(core) ||
      core.split(/和|、|以及|并且/).some((part) => {
        const item = part.replace(/^(?:回来|回家后|然后|接着)/, '').replace(/都$/, '');
        return item.length >= 2 && clause.includes(item);
      }))
  );
}

export function parseAssertion(raw: string): Partial<Record<CardField, string>> {
  const facts: Partial<Record<CardField, string>> = {};
  if (
    /^(?:原来|原定|原本|原计划|本来|之前|因为|原因|可选|选项|可以|时间是周)|^(?:(?:不过|但是|但|就是)?(?:今天|现在|这次)?(?:课后|放学后?|下课后?)?(?:早上|上午|中午|下午|晚上|傍晚)?(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)?)(?:原来|原定|原本|原计划|本来)|不去|不改|别|不来|取消|没去|闭馆|闭园|还没|改不了|不对|没空|有事|来不及|不行|不算|未必|延后再说|不确定|不再|不陪|不接|来不了|走不开|只能等|不用|不必|不赶|不排|另算|什么时候|几点|干嘛|干啥|随性|随便|作废|撤销|别写|别放|不放|撤回|先撤|撤了|撤掉|去掉|删掉|先删|划掉/.test(
      raw,
    ) ||
    /不(?!(?:变|错|动|管|过|仅|但|光|单|出门|出去|提前|推迟|往后推|用提前))/.test(raw)
  )
    return facts;
  let s = raw.replace(/(?:呀|啊|哦|啦|呢|哈|(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧|了)$/, '');
  s = s
    .replace(
      /^(?:那|那么|那就|另外|反正)?(?:今天|现在|下午|今晚|这次|一会儿)?(?:放学后?)?(?:你|孩子|咱们|我们)?(?:这边|这里|那头|那边)?(?:最终|刚刚|刚|最后|其实)?(?:说好了|定下来|确定了|定了|定|决定了|确认了|确定|肯定|确实是?|确实|要|只安排|只留|只|就(?!是))+(?=去|在|回|是|改|换)/,
      '',
    )
    .replace(/^(?:不过|但是|但|可是|只是|就是|然后|那|那么|那就|另外|反正|而且|并且)?(?:今天|现在|等会儿|一会儿)?(?:早上|上午|中午|下午|晚上)?(?=其实|还是)/, '')
    .replace(/^(?:不过|但是|但|可是|只是|就是|然后|那|那么|那就|另外|反正|而且|并且)?(?:今天|现在|等会儿|一会儿)?(?:其实是|还是|其实)?/, '')
    .replace(
      /^(?:今天|现在|这次)?(?:(?:最终|最后|后来)(?:还是|(?:决定|确定|敲定|定下来|定好|落定|拍板|改口|确认)(?:了)?(?:还是|就|改为|改成|换成)?)|(?:决定|确定|敲定|定下来|定好|落定|拍板|改口|确认)(?:了)?(?:还是|就|改为|改成|换成)?)/,
      '',
    )
    .replace(/^(?:大约|大概|约莫|差不多)/, '')
    .replace(/^(?:你|孩子|咱们|我们)(?:这边|这里|那头|那边)/, '')
    .replace(/^(?:改为|改成|还是|最后|这次|现在)(?:让|由|请)(?=.{1,6}(?:接|送|陪|带))/, '')
    .replace(/^(?:他|她|我们)(?:带|领|陪)你(?=去|到|在)/, '')
    .replace(/^不管.+都(?=去|到|在)/, '');
  const meal =
    /^(?:今天|现在)?((?:吃过|吃完)(?:早|中|午|晚)饭|(?:早饭|早餐|午饭|午餐|晚饭|晚餐|午睡|下课)(?:之前|之后|前|后)|傍晚|晚上|清早)(?=.{1,})/.exec(
      s,
    );
  if (meal && /^(?:原来|本来|原定)/.test(s.slice(meal[0].length))) return { time: meal[1] };
  if (meal && !s.match(clock) && !/本来|原来|原定|照旧|照常|不变|还是/.test(s)) {
    const remaining = s.slice(meal[0].length);
    const parsed = parseAssertion(remaining.replace(/^(?:只|就|要)(?=去|在)/, ''));
    if (Object.keys(parsed).length) return { time: meal[1], ...parsed };
  }
  const direct =
    /^(?:今天|一会儿|等会儿|这次|放学后?|下午|晚上|现在|刚刚)?(?:今天|放学后?)?(?:是|由|换成|换|让|改由|请)?(.{1,8}?)(?:一个人|自己|来|去|要|还是会|会|直接|负责|打车|坐公交|坐地铁|坐车|步行|提前|顺路|肯定|确实)?(?:接(?:了)?|陪|带|送|领|牵)(?:你|我|他|她|孩子|我们|娃)?(?:就)?(?:直接|一起)?(去.+|回家.*|到.+)?$/.exec(
      s,
    );
  if (direct && !/点|:|：/.test(direct[1]) && companionName(direct[1])) {
    return { companion: companionName(direct[1]), ...(direct[2] ? { after: direct[2] } : {}) };
  }
  // A time next to a verb is not part of the person's name or of the place.
  const times = s.match(clock);
  const stable = /^(.{0,10}?)(还是|依旧|仍然|依然|照常|照样|照旧|仍旧|仍是)(.+)$/.exec(s);
  const titleRegex =
    /^(?:今天|这次|最后|现在|但|不过|只是|就是|是)?(?:来接.{0,5}的|接.{0,7}的人|接人的|陪.{0,7}的人|陪着?去?的人|带着?去?的人|陪他去?的人|陪.{0,5}的|来接的|接送人|陪同人|陪同的|陪护的|陪读的|接人|接送|带.{0,5}的人|负责人|接孩子的|接我的|接你的|接的)(?:这事)?(?:也|又|再|已经|刚刚)?(?:改口(?:让|由|换|成)?|换回|改回|调成|调为|调由|改为|改成|换成|换了|换|交给|一直是|依然|仍旧|还是|是|由|让|改由)(.{1,14}?)(?:去接|来接|过去接|过来接|去|来|接|送|陪着?|带着?|领着?)?了?$/;
  const swapRoleRegex =
    /^(?:今天|现在|下午|晚上)?(?:接放学|接孩子|放学接送|接送|接人|送去|陪着去|陪去)(?:改|换|改为|改成|换成|改由|换由|改口让|让|由)(.{1,8}?)(?:去|来|接|送|陪|带)?了?$/;
  if (times && !/(?:不变|照旧)$/.test(s)) {
    const time = times.at(-1)!;
    const beforeTime = s.slice(0, s.lastIndexOf(time));
    const isDegreeBit = time === '一点' && /[性早晚快慢大小多少好轻重远近长短久松宽静由便]$/.test(beforeTime);
    const rest = s.slice(s.lastIndexOf(time) + time.length);
    if (!isDegreeBit && /^(?:还是|依旧|仍然|照旧)?(?:要)?(?:出门|出发|动身|走)(?:了)?$/.test(rest)) {
      return { ...facts, time };
    }
    const changeToTime =
      /(?:改成|改到|改为|改在|换在|换成|换到|换为|调到|调整到|推迟到|提前到|改约到?|约在|定在|定为)$/.test(beforeTime);
    const startsWithCompanion =
      /^(?:爸爸|妈妈|爸妈|爷爷|奶奶|外公|外婆|姥姥|姥爷|叔叔|阿姨|姑姑|舅舅|小姨|大姨|表姐|表哥|哥哥|姐姐|[\u4e00-\u9fa5](?:老师|教练|阿姨|叔叔|医生|大夫))/.test(
        rest,
      );
    if (
      !isDegreeBit &&
      (!stable?.[1] ||
        !!companionName(stable[1]) ||
        /^(?:今天|今晚|今早|上午|下午|中午|晚上|傍晚)$/.test(stable[1]) ||
        /时间|咱们|我们|出发|放学|出门|走|接|点/.test(stable[1]) ||
        /改|换|调|定/.test(stable[3]))
    ) {
      if (
        !rest ||
        /^(?:肯定|确实)?(?:再|才|就|准时|要|直接)?(?:出发|出门|从家走|从.{1,6}(?:走|出发|出门)|动身|走|放学|接|送|放|来|到|去|在|过去|过来|进去|离开|集合|见|开|结束|上课|下课|由|回|跟|碰头|要出门|开始|准时|左右|前后|视频|通话|看|吃|玩|逛|买|做|画|练|学|上|继续沿用|沿用)|^(?:的)?(?:那|这|下)?(?:一)?(?:场|班|趟|档|号|节|组)(?:次)?(?:了|的)?$|^的|(?:改|换)(?:去|到|在|回|成|为|带|送|陪)/.test(
          rest,
        ) ||
        kin.test(rest) ||
        startsWithCompanion ||
        /接|陪|带|送|领|牵|等/.test(rest) ||
        changeToTime
      ) {
        facts.time = time;
        if (!facts.companion) {
          const beforeCompanion = companionName(beforeTime);
          if (beforeCompanion) facts.companion = beforeCompanion;
        }
        if (/^(?:来接|陪|接|送|领|牵|带).{0,5}的(?:人)?是/.test(rest)) return { ...facts, ...parseAssertion(rest) };
        s =
          (changeToTime || /^(?:在|到|于)$/.test(beforeTime)) && (/^(?:由|让|请|和|跟)/.test(rest) || startsWithCompanion)
            ? rest.replace(/^的/, '')
            : s.slice(0, s.indexOf(times[0])) + rest.replace(/^的/, '');
        s = s
          .replace(/出发|出门|准时|放学后?/g, '')
          .replace(/^(?:再)?过去(?=.{2,})/, '去')
          .replace(/^(?:最终|最后)?(?:是|时间是|确定是|定为)(?=去|在)/, '');
        if (
          !rest ||
          /^(?:再|才|就|准时)?(?:到|到家|开始|结束|到达|到校|碰头|汇合|会合|开场|走|放学|出门|出发|过去|过来|进去|上课|开课|集合|见面|离开|回去|准时)(?:了|的)?$|^(?:的)?(?:那|这|下)?(?:一)?(?:场|班|趟|档|号|节|组)(?:次)?(?:了|的)?$/.test(
            rest,
          ) ||
          (changeToTime && !/^(?:改|换|直接|再|先|就|准时)?(?:去|到|在|回)/.test(rest) && !/陪|带|接|送|领|牵/.test(s))
        ) {
          const titleAfter = titleRegex.exec(s);
          if (titleAfter && companionName(titleAfter[1])) {
            facts.companion = companionName(titleAfter[1]);
            return facts;
          }
          if (!/陪|带|接|送|领|牵/.test(s)) return facts;
        }
      }
    }
  }
  const title = titleRegex.exec(s);
  if (title && companionName(title[1])) return { ...facts, companion: companionName(title[1]) };
  const swapRole = swapRoleRegex.exec(s);
  if (swapRole && companionName(swapRole[1])) return { ...facts, companion: companionName(swapRole[1]) };
  const meet =
    /^(?:改成|换成|改由)?(.{1,10}?)(?:在|到|去)(.+?)(?:来接|接你|接我|接孩子|等你|等我|陪着?|陪你|陪我|陪他|陪她|陪孩子|接|等)(?:呆着|待着|歇着|玩)?$/.exec(
      s,
    );
  const actor = meet && companionName(meet[1].replace(/今天|现在|下午|早上/, ''));
  if (meet && actor) {
    if (
      /(?:来接|接你|接我|接孩子|接)$/.test(s) &&
      /(?:学校|校门|校门口|门口|大门口|东门|西门|南门|北门|幼儿园|托管班|楼下|地铁口|公交站)$/.test(meet[2])
    ) {
      return { ...facts, companion: actor };
    }
    return { ...facts, companion: actor, after: '在' + meet[2] };
  }
  const waiting = /^(?:今天|放学后?|下课后?)?(?:在|到)(.+?)等(.{1,6}?)(?:来接|接你|来|接)$/.exec(s);
  if (waiting && companionName(waiting[2]))
    return { ...facts, after: '在' + waiting[1] + '等', companion: companionName(waiting[2]) };
  const personal =
    /^(?:今天|现在|一会儿|下午|晚上)?(?:放学后?|下课后?)?(?:我|我们|咱们|咱俩|家里人)(?:带|陪|领|送)(?:你|他|她|孩子|你们)(去.+|到.+|在.+)/.exec(
      s,
    );
  if (personal) return { ...facts, after: personal[1] };
  const pickup =
    /^(.{1,20}?)(?:直接|亲自|自己|一个人|下班后?|回来|开车|骑电动车|骑自行车|骑单车|骑电瓶车|开电瓶车|骑车|走路|打车|坐公交|坐地铁|坐车|步行|提前|顺路|顺道|全程|肯定|确实|改|换|就|先|再|只)*(?:(?:在(?:大?门口|校门口|馆门口|地铁口|东门|西门|南门|北门))|(?:先?(?:去|到)(?:学校|校门口|门口|大门口|托管班|教室|幼儿园)))?(?:过来接|过来带|过去接|接过去|去接|来接|接上|接送|(?<!直)接|带着?|送|陪着?|领着?|牵着?|顶上|替上|接手|接替|代班|和我们一起|跟我们一[起块]儿?|一[起块]儿?)(?:你|我|孩子|我们|他|她|小朋友|娃)?(?:一起|过去|放学|到家)?(.*)$/.exec(
      s,
    );
  if (pickup) {
    const name =
      companionName(pickup[1]) ||
      (/改让|又让|改由|换成|改请|换由|改找|改叫|换让|换/.test(pickup[1])
        ? companionName(pickup[1].replace(/^.{1,16}?(?=(?:改让|又让|改由|换成|改请|换由|改找|改叫|换让|换))/, ''))
        : '');
    if (name) {
      facts.companion = name;
      s = pickup[2];
      if (!s || /^(?:去|了|的|着|同|来|走)$/.test(s)) return facts;
    }
  }
  const directPlaceWithCompanion = /^(?:改成|换成|改由|由|让|还是|就)?([^\s，,。]{1,6}?)(在.+|去.+|到.+)$/.exec(s);
  if (!facts.companion && directPlaceWithCompanion && companionName(directPlaceWithCompanion[1])) {
    facts.companion = companionName(directPlaceWithCompanion[1]);
    s = directPlaceWithCompanion[2];
  }
  const withPerson =
    /^(?:今天|现在|这次|今晚)?(?:上午|下午|放学后?|下课后?)?(?:改成|换成|换了|改为|决定)?(?:和|跟|由)(.{1,12}?)(?:一起|一块儿?)?(去.*|在.+|到.+)$/.exec(
      s,
    );
  if (withPerson && companionName(withPerson[1])) {
    facts.companion = companionName(withPerson[1]);
    s = withPerson[2];
  }
  const replacement = /^(?:今天|现在|刚刚|刚)?(?:临时)?(?:改成|换成|改由|换由)(.+)$/.exec(s);
  if (replacement) {
    const bareReplacement = replacement[1].replace(/(?:去|来|接|陪|带|送)$/, '');
    if (companionName(bareReplacement)) return { ...facts, companion: companionName(bareReplacement) };
  }
  const personSwap = /^(?:今天|现在)?(.{1,6}?)(?:换成了?|改成了?|换为|改为)(.{1,6}?)$/.exec(s);
  if (personSwap && companionName(personSwap[1]) && companionName(personSwap[2]))
    return { ...facts, companion: companionName(personSwap[2]) };
  const rawClean = raw.replace(/(?:呀|啊|哦|啦|呢|哈|(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧|了)$/, '');
  const finalPerson = /^(?:最后|最终|刚刚)?(?:敲定|定下|决定|确定|确认|定的是|就由|就让)(.+?)了?$/.exec(rawClean);
  if (finalPerson && companionName(finalPerson[1]))
    return { ...facts, companion: companionName(finalPerson[1]) };
  if (
    !facts.companion &&
    !s.includes('去') &&
    isCompanionName(s) &&
    /^(?:最后|最终|刚刚|还是|改由|换成|改成|定下|敲定|决定|确定|确认)/.test(rawClean)
  ) {
    return { ...facts, companion: s };
  }
  if (
    stable &&
    !facts.companion &&
    !facts.time &&
    !/^(?:最后|最终|决定)/.test(raw) &&
    !/(?:决定|改去|换去|改到|换到|改在|改成|换成|改口|后来|最后|最终)/.test(raw) &&
    !/[吧]$/.test(raw)
  ) {
    if (!stable[1] || /^(?:今天|我们|现在|交通方式|见面地点|集合地点|地点|地方|地点不变|地方不变|去处|时间|陪护人?|陪同的人?|今儿上午陪他的人)$/.test(stable[1]))
      return facts;
    if (/^(?:要|需要|应该).+的$/.test(stable[3])) return facts;
    const tail = stable[3].replace(/^是/, '');
    if (companionName(stable[1])) {
      facts.companion = companionName(stable[1]);
      return facts;
    }
    if (companionName(tail)) facts.companion = companionName(tail);
    else if (
      !/^(?:其他|其余|其它)/.test(stable[1]) &&
      !/\d点|[零一二两三四五六七八九十\d]点/.test(stable[1] + tail) &&
      !/(?:陪|接|送|带(?:着)?(?:你|我|他|她|孩子|娃|我们|你们|大家)).*(?:去|在|到)|复用.{0,6}(?:习惯|安排|规矩|办法|做法)/.test(stable[1] + tail)
    ) {
      facts.unchanged = /^(?:照常|照旧)$/.test(stable[2]) ? stable[1] + stable[2] + tail : stable[1] + tail;
    }
    return facts;
  }
  const destination = /^(.{1,14}?)(?:咱们|我们)?(?:照去|一定去|肯定去|照常去|确定去)$/.exec(s);
  if (destination && !/不|没/.test(s)) return { ...facts, after: '去' + destination[1] };
  if (
    /^(?:另|此前|听说|建议|之前|当时|原|本来|先前|刚才说|计划|说要)|无论|才去|才会|等到|再看|如果|等通知|谁|留着|照旧|不动|一样|跟以前/.test(
      s,
    )
  )
    return facts;
  if (/^就在(?!家)|^刚才|^老地方|^一会|^等会/.test(s)) return facts;
  const prefix =
    /^(?:接上|接完|接到|接了|放学后?)?(?:后|之后)?(?:今天|现在|今晚|这次|我们|我|咱们|咱俩|咱|你|他|她|孩子)?(?:自己)?(?:只有)?(?:临时|刚刚)?(?:最后|最终)?(?:确定|确认|决定|确定了|肯定|确实是?|确实|应该|打算改为|商量好)?(?:早上|中午|上午|下午|晚上|全天)?(?:放学后?|下课后?|出门|接下来|临时)?(?:照原计划|按原计划|按原来)?(?:先|一起|就|直接|再|只有|只|要)?/;
  let action = s
    .replace(prefix, '')
    .replace(/^(?:是|接完要|接完|接了先|接了直接)(?=去|回家|在)/, '')
    .replace(/^(?:带|陪|领|送|牵)(?:你|他|她|孩子|娃)?(?:直接|先|再)?(?=去|到|在|回)/, '')
    .replace(/^(?:留|待|呆)(?=在)/, '');
  action = action.replace(
    /^.*?(?:改口说?|后来(?:还是)?决定|最后(?:还是)?决定|最终(?:还是)?决定|还是决定)(?:现在|直接|先|就)*(?=(?:去|在|到|回|改|换))/,
    '',
  );
  if (/^到点|^到时|^到时候/.test(action)) return facts;
  action = action.replace(/^(?:改|换)(?=坐|乘|骑|走路)/, '').replace(/^先(?=去|回家)/, '');
  const swap =
    /(?:改成了|换成了|改为了|调成了|改回|换回|改成|换成|改到|换到|改为|调整到|调到|定的是|定在|定为|确定为|换为|改在|改带(?:你|我|他|她|孩子|你们)回|换带(?:你|我|他|她|孩子|你们)回|改带(?:你|我|他|她|孩子|你们)在|换带(?:你|我|他|她|孩子|你们)在|改陪(?:你|我|他|她|孩子|你们)在|改带你们去|换带你们去|改带(?:你|我|他|她|孩子)去|换带(?:你|我|他|她|孩子)去|改送(?:你|我|他|她|孩子)去|改陪(?:你|我|他|她|孩子)去|改带去|换带去|改送去|换送去|改陪去|换陪去|改去|换去|改玩|改吃)(.+)$/.exec(
      action,
    );
  if (swap && !/时间|选项|改天|改日|改不了|接送|陪同|指的是/.test(action) && !action.startsWith('把')) {
    const verb = swap[0].slice(0, -swap[1].length);
    action = (/[在去吃玩回]$/.test(verb) && !/^(?:去|到|在|吃|玩|回)/.test(swap[1]) ? verb.at(-1)! : '') + swap[1];
  }
  action = action.replace(/^了/, '').replace(/^(?:直接|改|换)(?=(?:去|到|在|回))/, '');
  if (/^(?:去|到|在)(?:那儿|那边|那里|这儿|这里)$/.test(action)) return facts;
  if (/^回(?:自己|咱|我们)?家$/.test(action)) facts.after = action;
  if (/^(?:跟|和).+(?:视频|通话|打电话|聊天)$/.test(action)) facts.after = action;
  if (
    /^(?:视频|打电话|通话|去|回家|回.{0,3}家|在|吃|玩|看|逛|到|坐|做|走路|拼|练习|画|读|搭|骑|散步|留在|待在|参加|上课|参观|乘|买|取|学|洗|穿|坐车|打球|跑步|游泳).+/.test(
      action,
    ) ||
    (swap && action.length > 1)
  ) {
    if (
      !/^(?:在|去|到)?走$/.test(action) &&
      !/^看.{0,4}(?:你|他|她|孩子|宝宝|情况|天气|天气预报|预报|朋友圈|新闻|微信|消息|通知|状态|心情|精神|时间|安排|到时候)/.test(
        action,
      ) &&
      !/不|没|接|陪|哪|另外|错了|或者|还是|取消|临时有事|才|待定|几点|什么|怎么样|精神|状态|干嘛|干啥/.test(action) &&
      !/^(?:去|来|过去)?(?:带|送|领|接|陪)(?:着)?(?:他|她|你|我|孩子|娃|我们)?$/.test(action) &&
      (!kin.test(action) || /^(视频|打电话|通话)/.test(action))
    ) {
      const cleanAfter = action.replace(/^(?:留|待)(?=在)/, '').replace(/(?:(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧|了)$/, '');
      const carrySplit = /^(.+?)而且(?:要)?带着(.+)$/.exec(cleanAfter);
      if (carrySplit) {
        facts.after = carrySplit[1].trim();
        facts.unchanged = carrySplit[2].trim();
      } else {
        facts.after = cleanAfter;
      }
    }
  }
  return facts;
}

const preserveClausePattern = /(?:没变|没有变化|不变|没动|不动|照旧|照常|没改|不改|没换|不换|仍然|依然|仍旧|保留|照去|一样|不用提前|没往后推|不往后推|都保持)$/;
const broadInvalidationPolarity =
  /(?:不|没|别|无|取消|撤销|撤回|作废|划掉|删|去掉|黄了|耽搁|推掉|有事|忙(?!完)|加班|有课|生病|发烧|堵车|抽不出|腾不出|走不开|来不了|去不了|改不了|接不了|赶不上|待定|未定|暂缓|延后|推迟|另找|另约|换|改|算了|作罢|关门|闭馆|闭园|停开|停课|不开|暂停|不确定|说不准|再定|再看|商量)/;
const personStatusPolarity =
  /(?:不来|不接|不陪|不带|不送|不去|不再|不用(?:陪|接|带|送)|不用过来|不过来|没空|没时间|没法|没办法|没赶上|没回来|不舒服|不便|不方便|不在|别让|别叫|顺路不了|换了|取消|撤|作废|有事|忙(?!完)|加班|有课|生病|发烧|堵车|堵着|堵在路上|堵在高速|抽不出|腾不出|走不开|来不了|去不了|改不了|接不了|赶不过来|赶不上|腰闪了|扭了腰|调班|请假|开会|出差|值班|待定|未定|暂缓|延后|换人|换成|改由|改让|算了|作罢|不确定|说不准|再定|商量)/;

/**
 * 非对称安全优先失效门控（Fail-Safe Invalidation Gate）：
 * 只要新子句对已有槽位表现出否定、变动、不可用或未定极性，且正向抽取未产生明确新值，
 * 宁可保守清空过期槽位并提示成人核对，也绝不让旧事实残留到儿童视图、朗读或交接卡。
 */
export function failSafeInvalidatedFields(
  clause: string,
  current: Record<'companion' | 'after' | 'time' | 'unchanged', string>,
  alreadyUpdated: ReadonlySet<CardField>,
): ('companion' | 'after' | 'time' | 'unchanged')[] {
  if (!clause || preserveClausePattern.test(clause)) return [];
  const invalidated = new Set<'companion' | 'after' | 'time' | 'unchanged'>();
  const explicitTargets = targets(clause);

  const companionVal = current.companion.trim();
  if (companionVal && !alreadyUpdated.has('companion')) {
    const companionParts = companionVal.split(/[和跟、]/).filter((p) => p.trim().length > 0);
    const mentionsCompanion =
      companionParts.some((name) => clause.includes(name)) ||
      explicitTargets.includes('companion') ||
      (/(?:^|[，, ]|听说|说|通知|表示|因为)(?:他|她|那位|那个人|对方)/.test(clause) && personStatusPolarity.test(clause));
    const quoteByCompanion = companionParts.some(
      (name) =>
        new RegExp(`^(?:刚才|刚刚|刚)?${name}(?:刚才|刚刚|刚)?(?:说|觉得|看|不想让你|担心|怕|打完电话|发消息)`).test(
          clause,
        ) &&
        !/(?:来不了|去不了|没空|有事|加班|请假|生病|不舒服|开会|出差|值班|堵着|堵在|腰|腿|没赶上|赶不上|顺路不了|换了|撤回|取消|不来|不接|不陪)/.test(
          clause,
        ),
    );
    if (mentionsCompanion && !quoteByCompanion && personStatusPolarity.test(clause)) {
      invalidated.add('companion');
    }
  }

  const afterVal = current.after.trim();
  if (
    afterVal &&
    !alreadyUpdated.has('after') &&
    !/(?:不变|没变|没动|不动|照旧|照常|没改|不改|只去|还是去|都保持)/.test(clause) &&
    !/^(?:今天|今天也)?(?:哪儿|哪里)[也都]不[去跑走逛]$/.test(clause)
  ) {
    const mentionsAfter =
      refersToFact(clause, afterVal) ||
      explicitTargets.includes('after') ||
      /^(?:先)?(?:不去了|不去啦|取消了?|改地方|换地方|改期|改天|延后|作罢|算了)$/.test(clause);
    if (mentionsAfter && broadInvalidationPolarity.test(clause)) {
      invalidated.add('after');
    }
  }

  const timeVal = current.time.trim();
  const timeCore = timeVal.replace(/^(?:早上|上午|中午|下午|晚上|傍晚|清早|清晨|今晚|今早)/, '');
  if (timeVal && !alreadyUpdated.has('time') && !/(?:不变|没变|没动|不动|照旧|照常|没改|不改|不用提前|没往后推|都保持)/.test(clause)) {
    const mentionsTime =
      clause.includes(timeVal) ||
      (timeCore.length >= 2 && clause.includes(timeCore)) ||
      explicitTargets.includes('time') ||
      /(?:不推迟|不提前|几点|什么时候|时间)/.test(clause);
    if (mentionsTime && broadInvalidationPolarity.test(clause)) {
      invalidated.add('time');
    }
  }

  const unchangedVal = current.unchanged.trim();
  if (unchangedVal && !alreadyUpdated.has('unchanged') && !/(?:不变|没变|没动|不动|照旧|照常|没改|不改|都保持)/.test(clause)) {
    if (refersToFact(clause, unchangedVal) && broadInvalidationPolarity.test(clause)) {
      invalidated.add('unchanged');
    }
  }

  return [...invalidated];
}

export function extractMentionedCompanion(clause: string): string {
  const cleaned = clause
    .replace(/^(?:今天|现在|一会儿|刚刚|那|你|我们)?(?:放学后?|下课后?)?(?:找一下|找|叫|问问|问一下|问|联系|通知|让|由|请|是|换|改)?/, '')
    .trim();
  if (isCompanionName(cleaned)) return cleaned;
  const parts = clause.match(/[\u4e00-\u9fa5]{1,6}/g) ?? [];
  for (const part of parts) {
    for (let len = Math.min(5, part.length); len >= 2; len--) {
      for (let i = 0; i <= part.length - len; i++) {
        const sub = part.slice(i, i + len);
        if (isCompanionName(sub)) return sub;
      }
    }
  }
  return '';
}
