import { type CardField } from '../model';
import { extractMentionedCompanion, isCompanionName, refersToFact, parseAssertion } from '../changeLanguage';
import { type Revision, type Clause, timeOnly } from './revision';

export function resolveExceptions(revision: Revision, part: Clause) {
  const { card, update } = revision;
  const { evidence } = part;
  const clause = part.text;
  if (
    card.fields.after.value &&
    /(?:去|到|在)(?:那儿|那里|这儿|这里|那边)/.test(clause) &&
    !/^(?:直接|就|再|先)?(?:去|到|在)(?:那儿|那里|这儿|这里|那边)$/.test(clause) &&
    !/^(?:改成|换成|改为)/.test(clause)
  ) {
    const clockHere = parseAssertion(clause).time;
    if (clockHere) update('time', clockHere, evidence);
    return true;
  }
  if (/(?:在路上堵着|堵在路上|堵在高速)/.test(clause)) {
    if (
      card.fields.companion.value &&
      card.fields.companion.value.split(/[和跟、]/).some((n) => n && clause.includes(n))
    ) {
      update('companion', '', evidence);
    }
    return true;
  }
  const staysWithChild = /^(?:今天|现在)?([^\s，,。]{1,6}?)先(?:在.+)?陪着?$/.exec(clause);
  if (staysWithChild && isCompanionName(staysWithChild[1])) {
    update('companion', staysWithChild[1], evidence);
    return true;
  }
  const staysHomeRest =
    /^(?:让)?([^\s，,。]{1,6}?)(?:就|先)?(?:留)?在家(?:里)?(?:歇着|休息|呆着|待着)(?:吧|了)?$/.exec(clause);
  if (
    staysHomeRest &&
    isCompanionName(staysHomeRest[1]) &&
    ((card.fields.companion.value && card.fields.companion.value !== staysHomeRest[1]) ||
      (card.fields.after.value && !/家/.test(card.fields.after.value)))
  ) {
    return true;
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
      return true;
    }
  }
  return false;
}

export function applyAssertion(revision: Revision, part: Clause) {
  const { card, update, addUnchanged } = revision;
  const { evidence } = part;
  const clause = part.text;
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
      return true;
    }
  }
  return false;
}

export function assignNamedFields(revision: Revision, part: Clause) {
  const { card, update } = revision;
  const { evidence, hasWho } = part;
  const clause = part.text;
  const assignment =
    /^(?:今天|现在|改成|换成|改由|换|改|还是|最后|改为|仍由|由)?(?:由|让|请)?(.{1,10}?)(?:来)?(?:负责)?(?:接放学|接你|来接你|接孩子放学|接送|来接我|陪着|陪同去|接我放学|接)(?:了)?$/.exec(
      clause,
    );
  if (assignment && isCompanionName(assignment[1]) && !/没|原|不|本来|之前/.test(assignment[1])) {
    update('companion', assignment[1], evidence);
    return true;
  }
  const pickup =
    /^(?:今天|现在|接下来|最后|最终)?(?:换成|改成|现在由|改由|换了|改为|换|由|是|让)?(.{1,12}?)(?:来接|接我|接孩子|接送|接我们|陪我|陪同|陪着我|陪)(?:了|吧)?$/.exec(
      clause,
    );
  if (pickup && isCompanionName(pickup[1]) && !/本来|原|之前|不|没|还是|仍|先|只|还/.test(pickup[1])) {
    update('companion', pickup[1], evidence);
    return true;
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
    return true;
  }
  if (/^(?:不是|不再是)/.test(clause)) {
    const denied = clause.replace(/^不(?:再)?是/, '');
    for (const key of ['time', 'companion', 'after'] as const) {
      if (card.fields[key].value && denied.includes(card.fields[key].value)) update(key, '', evidence);
    }
    return true;
  }
  if (/^时间.*(?:写错|记错|取消|不卡|不限|另算)/.test(clause)) {
    update('time', '', evidence);
    return true;
  }
  const why = /^(?:是|确认)?(?:因为|原因(?:是|为|改成|改为|换成))(.+)$/.exec(clause);
  if (why) {
    update('reason', why[1], evidence);
    return true;
  }
  const namedPerson = /^(?:接送人|陪同的人|陪同人|接我的人)(?:是|为|改成|改为|换成)(.+)$/.exec(clause);
  if (namedPerson) {
    update('companion', namedPerson[1], evidence);
    return true;
  }
  return false;
}

export function retainDetails(revision: Revision, part: Clause) {
  const { card, update, addUnchanged, retainClock } = revision;
  const { evidence } = part;
  const clause = part.text;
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
      retainClock(clause, evidence);
    return true;
  }
  return false;
}
