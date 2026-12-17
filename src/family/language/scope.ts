import { cardFields } from '../model';
import { localDay } from '../dates';
import { extractMentionedCompanion, isCompanionName, refersToFact, parseAssertion, correctionMarker, nextDay, targets } from '../changeLanguage';
import { setField, templates } from './cardFields';
import { type Revision, type Clause } from './revision';

export function resolveReferences(revision: Revision, part: Clause) {
  const { card, changed, recentPlaces, memory, update, addUnchanged } = revision;
  const { evidence } = part;
  let clause = part.text;
  if (/^(?:最后|最终|重新)?(?:定死|敲实|敲定(?:好|妥当)?)$/.test(clause)) {
    memory.pendingCorrection = false;
    return true;
  }
  if (/(?:原来|原先|本来|先前).*(?:记错|写错|说错|搞错|搞混)/.test(clause)) {
    memory.beforeCorrection = true;
    return true;
  }
  if (!clause) {
    memory.pendingCorrection = correctionMarker(evidence);
    return true;
  }
  const mentioned = extractMentionedCompanion(clause);
  if (
    mentioned &&
    !/(?:来不了|没空|不能来|去不了|有事|有课|生病|发烧|加班|不来|不接|不陪|走不动|动不了|不舒服|身体不适|受伤|腿疼|腰疼|膝盖疼|感冒|没赶上|堵着|堵在路上|堵在高速|扭了腰|值班)/.test(
      clause,
    )
  ) {
    memory.lastPerson = mentioned;
    memory.lastPersonDisqualified = false;
  } else if (
    mentioned &&
    /(?:来不了|没空|不能来|去不了|有事|有课|生病|发烧|加班|不来|不接|不陪|走不动|动不了|不舒服|身体不适|受伤|腿疼|腰疼|膝盖疼|感冒|没赶上|堵着|堵在路上|堵在高速|扭了腰|值班)/.test(
      clause,
    )
  ) {
    if (memory.lastPerson === mentioned) memory.lastPersonDisqualified = true;
  }
  const selfReport =
    /^(?:刚才|刚刚|刚)?([^\s，,。]{1,6}?)(?:主动|特意|刚才|刚刚|刚)?(?:说|表示|回复说|回话说|答应说)(?:他|她)(.{2,})$/.exec(
      clause,
    );
  if (selfReport && isCompanionName(selfReport[1])) {
    clause = selfReport[1] + selfReport[2];
    part.text = clause;
  }
  if (
    memory.lastPerson &&
    !memory.lastPersonDisqualified &&
    /(?:^|确定|还是|改由|让|由|说|点(?:一刻|三刻|半)?)(?:他|她)(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?)?(?:开车|骑车|打车|坐公交|坐地铁|坐车|步行|直接)?(?:来|去|带|接|陪|送)/.test(
      clause,
    )
  ) {
    clause = clause.replace(/(?:他|她)/, memory.lastPerson);
    part.text = clause;
  }
  const orderedPlace = /^(?:刚|刚刚)?(?:订好|订了|约好|约在|改订|找到|选了|定在)(.{2,12}?)(?:吧|了)?$/.exec(clause);
  if (orderedPlace && !/不|没|谁|几点|时间/.test(orderedPlace[1])) {
    recentPlaces.push(orderedPlace[1]);
  }
  if (memory.unchangedPrefix) {
    memory.unchangedPrefix = false;
    if (!/(?:改|换|取消|不去|删|撤|不来|没空|待定|未定)/.test(clause)) {
      const prefixTime = /^([零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|[零一二两三四五六七八九十\d]{1,3}分?)?|\d{1,2}[:：]\d{2})/.exec(clause);
      if (prefixTime && !card.fields.time.value) {
        update('unchanged', prefixTime[1], evidence);
        return true;
      }
      const prefixFacts = parseAssertion(clause);
      if (prefixFacts.after || prefixFacts.time) {
        addUnchanged(prefixFacts.after || prefixFacts.time || clause, evidence);
        return true;
      }
      const cleanedPrefixTail = clause.replace(/^继续/, '').trim();
      if (cleanedPrefixTail) {
        addUnchanged(cleanedPrefixTail, evidence);
        return true;
      }
    }
  }
  if (/^.{0,8}?(?:跟|和)(?:平时|平常|以前|之前|往常|原来|原先)(?:一样|相同)$/.test(clause)) {
    memory.unchangedPrefix = true;
    return true;
  }
  if (/(?:整条|全部|所有).*(?:清空|空着)|(?:撤掉|撤销|取消|删除).*(?:整条|全部)安排/.test(clause)) {
    for (const key of cardFields) setField(card, key, '', evidence, 'text');
    card.options = [];
    card.methodTip = '';
    card.image = 'none';
    card.title = templates.change.title;
    changed.add('已清空安排');
    return true;
  }
  return false;
}

export function checkDay(revision: Revision, part: Clause) {
  const { card, changed, memory, update } = revision;
  const { evidence } = part;
  let clause = part.text;
  const movedToToday =
    /把(?:明天|后天|下周[一二三四五六日天]?|这周[一二三四五六日天]|周[一二三四五六日天])?(?:去|在)?(.+?)(?:的事|的安排|的行程)?(?:提前到|调到|改到|挪到|改在|换到)(?:了)?今天(.*)$/.exec(
      clause,
    );
  if (movedToToday) {
    memory.otherDay = false;
    const targetPlace = movedToToday[1].replace(/^(?:去|在)/, '').trim();
    if (targetPlace) update('after', '去' + targetPlace, evidence);
    const todayClock =
      /(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/.exec(
        movedToToday[2],
      );
    if (todayClock) update('time', todayClock[0], evidence);
    return true;
  }
  const futureDayWord =
    /(?:(?:以后|今后|往后)?(?:每|每个|逢)(?:周|星期|礼拜)[一二三四五六日天]|下个月|下月|下个星期|下星期|明天|后天|明早|明晚|明儿|第二天|下周[一二三四五六日天]?|明日|(?<!别的|其他|其它)改天|(?<!别的|其他|其它)改日|(?:至于|另外)?(?:这|本|下)周末|(?:至于|另外|改天|改日)(?:这|本|下)?(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天])|(?:(?:改|调|挪|放|推迟|延后|改期|改约|约|留)到|(?:改|重)?(?:抢|订|约|买|挂)了)(?:了)?(?:这|本|下)?(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]|周末))/;
  if (nextDay.test(clause) && card.day === localDay()) memory.otherDay = true;
  if (/(?:^|(?:那|不过|但是|但|至于|其实|反正|只是))今天/.test(clause) && !futureDayWord.test(clause)) {
    memory.otherDay = false;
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
      memory.otherDay = true;
      return true;
    }
    clause = clause
      .replace(
        /(?:也)?(?:改到|改约到?|约到|放到|挪到|留到|留给|推迟到|延后到|改期到|调到)(?:了)?(?:明天|后天|下周[一二三四五六日天]?|下星期|下个月|第二天|(?:这|本)?(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]|周末)).*$/,
        '',
      )
      .trim();
    part.text = clause;
    memory.otherDay = false;
    if (!clause) {
      changed.add('提到其他日期，请先修改卡片日期');
      return true;
    }
  }
  if (memory.otherDay) {
    changed.add('提到其他日期，请先修改卡片日期');
    return true;
  }
  return false;
}

export function checkCompanion(revision: Revision, part: Clause) {
  const { card, changed, memory, update } = revision;
  const { evidence } = part;
  const clause = part.text;
  const clauseOpenTargets = targets(clause);
  if (clauseOpenTargets.length && !/^(?:改|换)/.test(clause)) {
    memory.lastOpenTargets = clauseOpenTargets;
  }
  if (
    /(?:没|没有|不排|不再排|不安排|不再安排|不另排|不用排|不另外安排|没安排)(?:.{0,5}(?:别的|其他|其它|另外|新|多余|别).{0,3}(?:安排|去处|活动|地方|事|行程|外出)|(?:任何|别的|其他|其它|另外)?(?:外出活动|外出安排|外出行程|外出))|(?:安排|计划|行程)(?:全部|全都|都)(?:作废|取消|清空)|不另行安排|不另外安排|^(?:今天)?(?:别的|其他|其它)改天$/.test(
      clause,
    )
  ) {
    for (const key of ['after', 'companion', 'time'] as const) {
      if (card.fields[key].value) update(key, '', evidence);
    }
    return true;
  }
  if (/^(?:换|改)(?:成|由)?我(?:来)?(?:带|接|送|陪)/.test(clause)) {
    memory.firstPerson = true;
    update('companion', '', evidence);
    return true;
  }
  if (memory.firstPerson && /^我是/.test(clause) && isCompanionName(clause.slice(2))) {
    update('companion', clause.slice(2), evidence);
    memory.firstPerson = false;
    return true;
  }
  if (/(?:条件|得看|如果|要是|只有|才能|未必|不一定|可能|还没确定|再确认|才会)/.test(clause)) {
    for (const key of ['after', 'companion', 'time', 'unchanged'] as const) {
      if (refersToFact(clause, card.fields[key].value)) update(key, '', evidence);
    }
  }
  if (/^(?:算了|作罢|算啦|不去了|不去啦)$/.test(clause)) {
    update('after', '', evidence);
    return true;
  }
  if (/(?:接|陪|带|送).{0,8}(?:的人|人选|的是|的事|的人选|的也).*(?:换了|改了|定了|说好了)$/.test(clause)) {
    memory.personPending = true;
    if (/改了|换了/.test(clause)) update('companion', '', evidence);
    return true;
  }
  const newPerson = /^(?:今天|现在)?(?:改成|换成|换|改由|由|是)?(.{1,6}?)(?:来|接|陪)?了?$/.exec(clause);
  if (memory.personPending && newPerson && isCompanionName(newPerson[1])) {
    update('companion', newPerson[1], evidence);
    memory.personPending = false;
    return true;
  }
  const swap = /^(.{1,8})不来(?:接|陪)?(?:了)?(.{1,8})(?:来接|来陪|陪我)$/.exec(clause);
  if (swap && isCompanionName(swap[1]) && isCompanionName(swap[2])) {
    update('companion', swap[2], evidence);
    return true;
  }
  if (/^(?:原来|本来|起初)?(?:想说|听说|猜|提议)|(?:要是|若是|假如|如果|有空|等到).+就/.test(clause)) {
    changed.add('提议或条件尚未确定');
    return true;
  }
  return false;
}

export function applyExplicitInstructions(revision: Revision, part: Clause) {
  const { card, changed, update } = revision;
  const { evidence } = part;
  const clause = part.text;
  if (/保留$/.test(clause) && !/^(?:改|换|取消)/.test(clause)) {
    const retainedFacts = parseAssertion(clause.replace(/(?:这段|这一项|这句|这部分)?保留$/, ''));
    if (retainedFacts.companion) update('companion', retainedFacts.companion, evidence);
    if (retainedFacts.after && !card.fields.after.value) update('after', retainedFacts.after, evidence);
    if (retainedFacts.time && !card.fields.time.value) update('time', retainedFacts.time, evidence);
    return true;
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
    return true;
  }
  const keepClockOnly =
    /^((?:早上|上午|中午|下午|晚上)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|[零一二两三四五六七八九十\d]{1,3}分?)?)(?:这个)?(?:出门)?(?:时间段?|钟点)?(?:先)?留着$/.exec(
      clause,
    );
  if (keepClockOnly) {
    update('time', keepClockOnly[1], evidence);
    return true;
  }
  if (/^(?:临睡前|睡觉前|睡前|晚饭后|午饭后|早上|上午|中午|下午|晚上)?(?:跟|和)(?:平时|平常|以前|之前|往常|原来)一样.+/.test(clause)) {
    const tail = clause
      .replace(/^(?:临睡前|睡觉前|睡前|晚饭后|午饭后|早上|上午|中午|下午|晚上)?(?:跟|和)(?:平时|平常|以前|之前|往常|原来)一样/, '')
      .trim();
    if (!/^(?:没改|不变|照旧|照常|没有改动|一点没改|进行|准备)$/.test(tail)) {
      update('unchanged', tail, evidence);
    }
    return true;
  }
  if (
    /^(?:睡觉前|睡前|今天|之前|刚才)?(?:这|那)(?:件事|项|条|段)(?:照常|不变|照旧)$/.test(clause) ||
    (/^还是.+(?:做|弄)$/.test(clause) && card.fields.unchanged.value)
  )
    return true;
  if (/^(?:还是|依旧|照旧)?(?:老样子|和原来一样|老规矩|老地方|老时间)$/.test(clause)) return true;
  const instruction = /^(?:先|现在|就)?(?:只写|只放|只保留)(.+?)(?:吧|就好)?$/.exec(clause);
  if (instruction && !/是否|如果|可能|待定|不确定/.test(clause)) {
    const requested = parseAssertion(instruction[1]);
    if (requested.time) update('time', requested.time, evidence);
    if (requested.companion) update('companion', requested.companion, evidence);
    if (requested.after) update('after', requested.after, evidence);
    if (requested.after || requested.time || requested.companion) return true;
  }
  if (/^(?:暂时|暂且|先)(?:按|写|当作|算作)/.test(clause) && !/确定|定了/.test(clause)) {
    changed.add('临时提议未采用，请核对');
    return true;
  }
  if (/还是(?:要|需要|应该).+的$/.test(clause)) return true;
  if (
    card.fields.after.value &&
    (/^(?:吃完|回来|之后|然后|回家后|结束后|玩完|买完|看完|上完|学完|练完|剪完|逛完|做完|喝完|游完)(?:再|还要|顺便)|^(?:顺便|顺带)(?!提醒|说下|提一下)/.test(
      clause,
    ) ||
      /(?:顺便|顺带|又顺便|刚又顺便|还多加了|加了一项)/.test(clause)) &&
    !/(?:提醒|说下|提一下|改成|换成|改去|换去|改到|换到)/.test(clause)
  ) {
    changed.add('还有后续安排，请单独核对');
    return true;
  }
  return false;
}
