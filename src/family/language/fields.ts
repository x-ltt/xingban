import { fieldLabels } from '../model';
import { extractMentionedCompanion, failSafeInvalidatedFields, isCompanionName, refersToFact, targets } from '../changeLanguage';
import { removeOption, cardItem } from './cardFields';
import { type Revision, type Clause, revoked, timeOnly, readClock } from './revision';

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

function matchFields(revision: Revision, part: Clause) {
  const { card, priorOriginal, update } = revision;
  const { evidence } = part;
  const clause = part.text;
  const before =
    /^(?:(?:不过|但是|但|就是|至于)?(?:今天|今晚|今早|今儿|现在|这次)?(?:课后|放学后?|下课后?|午饭后|晚饭后)?(?:早上|上午|中午|下午|晚上|傍晚)?(?:[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)?)(?:本来|原来|原先|原本|原计划|原定|之前打算|之前定(?:的)?是|早先排(?:的)?(?:是)?|早先约(?:的|了)?|原先排(?:的)?(?:是)?|早上说的|昨天定好)(.+)$/.exec(
      clause,
    );
  if (/取消了?$/.test(clause) && (card.fields.after.value || /这|那|刚才|上面|前面/.test(clause))) return;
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
    readClock(clause);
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
  return {
    before, leadClock, noLonger, unavailable, companion, after, time,
    unchanged, options, reason, afterNow, noLongerVal, refersToActiveAfter, isSupersededIntermediate,
  };
}

type Matches = NonNullable<ReturnType<typeof matchFields>>;

function applyPriorPlan(revision: Revision, part: Clause, matches: Matches) {
  const { card, memory, update } = revision;
  const { evidence } = part;
  const clause = part.text;
  const { before, leadClock, noLonger, unavailable, afterNow, noLongerVal, refersToActiveAfter, isSupersededIntermediate } = matches;
  if (
    before &&
    !/说让|原本说让|原本想|还说到|本来想改|本来想换/.test(clause) &&
    (!card.fields.before.value || memory.beforeCorrection)
  ) {
    memory.beforeCorrection = false;
    const value = cleanBeforeValue(before[1]);
    const pureTimeOrCompanion =
      /^(?:先约的是|约的是)?[零一二两三四五六七八九十\d]{1,3}点/.test(value) ||
      (/(?:作废|没抢到|约满|撤回|不算)/.test(clause) &&
        /[零一二两三四五六七八九十\d]点/.test(value) &&
        !/家|馆|园|院|校|场|店|市|区|中心|教室|超市|广场|诊所|医院|学校|社区|训练|课/.test(value)) ||
      (/来接|接|陪|送|带/.test(value) && !/家|馆|园|院|校|场|店|市|区|中心|教室|超市|广场|诊所|医院|学校|社区|训练|课/.test(value)) ||
      (isCompanionName(value.replace(/(?:一起去|一块去|请假了?|有事|没空|不去|不来|陪着?|带着?|领着?|接|送).*$/, '')) &&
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
      update('before', part.prior, evidence);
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
  } else {
    return false;
  }
  return true;
}

function applyChoiceOrTime(revision: Revision, part: Clause, matches: Matches) {
  const { card, changed, update } = revision;
  const { evidence } = part;
  const clause = part.text;
  const { companion, after, time, options } = matches;
  if (options) {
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
  } else if (companion && !/不|没|未/.test(companion[1]) && isCompanionName(companion[1].trim().replace(/^只有/, ''))) {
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
  } else {
    return false;
  }
  return true;
}

function applyNewDestination(revision: Revision, part: Clause, matches: Matches) {
  const { card, update } = revision;
  const { evidence } = part;
  const clause = part.text;
  const { after } = matches;
  if (
    after &&
    !/不|没|是否|别/.test(clause.slice(0, after.index)) &&
    !/不(?!(?:出门|出去))|没|别/.test(after[1]) &&
    !/人|谁|接送|陪同|陪着/.test(clause.slice(0, after.index)) &&
    !isCompanionName(after[1].trim()) &&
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
  } else {
    return false;
  }
  return true;
}

function applyRemainder(revision: Revision, part: Clause, matches: Matches) {
  const { card, changed, clauseUpdated, update, addUnchanged } = revision;
  const { evidence, correcting } = part;
  const clause = part.text;
  const { unchanged, reason } = matches;
  if (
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
      return true;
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
    if (carryMatch && !validCarry) return true;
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
  return true;
}

export function applyFields(revision: Revision, part: Clause) {
  const fields = matchFields(revision, part);
  if (!fields) return;
  if (applyPriorPlan(revision, part, fields)) return;
  if (applyChoiceOrTime(revision, part, fields)) return;
  if (applyNewDestination(revision, part, fields)) return;
  applyRemainder(revision, part, fields);
}
