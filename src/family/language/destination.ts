import { extractMentionedCompanion, isCompanionName, refersToFact, parseAssertion, decision, stableDetail } from '../changeLanguage';
import { removeOption, cardItem } from './cardFields';
import { type Revision, type Clause, revoked, timeOnly } from './revision';

export function editOptions(revision: Revision, part: Clause) {
  const { card, changed } = revision;
  const clause = part.text;
  if (/选项.*(?:删掉|清空|去掉|取消)|不放选项/.test(clause)) {
    for (const o of [...card.options]) removeOption(card, o.id);
    changed.add('可选项');
    return true;
  }
  const replacement = /^(?:把|选项里的)?(.+?)(?:换成|改成|改为)(.+)$/.exec(clause);
  const optionIndex = card.options.findIndex((o) => o.label === replacement?.[1]);
  if (replacement && optionIndex >= 0) {
    removeOption(card, card.options[optionIndex].id);
    card.options.splice(optionIndex, 0, cardItem(replacement[2].slice(0, 160)));
    changed.add('可选项');
    return true;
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
    return true;
  }
  return false;
}

export function withdrawPlan(revision: Revision, part: Clause) {
  const { card, update } = revision;
  const { evidence, hasTime } = part;
  const clause = part.text;
  const prior = card.fields.after.value.replace(/^[去在]/, '');
  part.prior = prior;
  const who = card.fields.companion.value;
  if (/(?:不再?|没法|不能|无法|没|别)(?:来)?(?:接|陪)|(?:接送|陪同)取消/.test(clause)) {
    if (!who || clause.includes(who) || !isCompanionName(clause.split(/不|没|无法/)[0]))
      update('companion', '', evidence);
    return true;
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
    return true;
  const revertClock =
    hasTime &&
    /(?:照原先|照原来|按原先|按原来|改回|调回|恢复到?)/.test(clause) &&
    /(?:(?:早上|上午|中午|下午|晚上|傍晚)?[零一二两三四五六七八九十\d]{1,3}点(?:一刻|三刻|半|整|钟|[零一二两三四五六七八九十\d]{1,3}分?)?)/.exec(
      clause,
    );
  if (revertClock) {
    update('time', revertClock[0], evidence);
    return true;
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
    return true;
  }
  return false;
}

export function confirmStableDetails(revision: Revision, part: Clause) {
  const { card, update, addUnchanged } = revision;
  const { evidence, hasWho, resolved, correcting } = part;
  const clause = part.text;
  const stable = stableDetail(clause, resolved || correcting);
  if (stable && isCompanionName(stable)) {
    update('companion', stable, evidence);
    return true;
  }
  const fixedPerson =
    stable && /^(.+?)(?:开车|骑车|走路)?(?:带着?|送(?:过去|去)?|接|陪着?|领着?|来做|来|去)(?:我|你|他|她|孩子)?(?:去|来|过去|过来|一起去|一起)?$/.exec(stable);
  if (fixedPerson && isCompanionName(fixedPerson[1])) {
    update('companion', fixedPerson[1], evidence);
    return true;
  }
  if (stable) {
    const stableParsed = parseAssertion(stable);
    if (stableParsed.companion) {
      update('companion', stableParsed.companion, evidence);
      return true;
    }
    if (/^地点(?:不变|没变)?还是/.test(clause) && !card.fields.after.value) {
      update('after', /^(?:去|到|在|回)/.test(stable) ? stable : '去' + stable, evidence);
      return true;
    }
  }
  if (stable && /^(?:直接|先)?回家$/.test(stable)) {
    update('after', stable, evidence);
    return true;
  }
  if (stable && /^一起|一块/.test(stable) && !hasWho) {
    if (card.fields.after.value && /^(?:一起|一块儿?)?(?:坐|乘|搭|骑|开|打)/.test(stable)) {
      addUnchanged(stable, evidence);
    } else {
      update('after', stable, evidence);
    }
    return true;
  }
  if (stable && /点/.test(stable) && parseAssertion(stable).time) {
    update('time', parseAssertion(stable).time!, evidence);
    return true;
  }
  if (stable && !hasWho && !/陪$/.test(clause) && !revoked.test(clause) && !extractMentionedCompanion(stable)) {
    const emptyStatusTail = /^(?:和以前一样|跟平时一样|依然按平时的来|按平时的来|进行|准备|上午的安排|下午的安排|其他|其余|其它|其他安排|时间)$/;
    if (timeOnly.test(stable)) update('time', stable, evidence);
    else if (!emptyStatusTail.test(stable)) addUnchanged(stable, evidence);
    return true;
  }
  return false;
}

export function resolveDestination(revision: Revision, part: Clause) {
  const { card, changed, recentPlaces, update } = revision;
  const { evidence, hasWho } = part;
  const clause = part.text;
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
      return true;
    }
    update('after', clause.replace(/^(?:今天|现在|这次|放学后|最后|改为|改成)/, ''), evidence);
    return true;
  }
  if (/^(?:直接|就|再|先)?(?:去|到|在)(?:那儿|那里|这儿|这里|那边)$/.test(clause)) {
    const targetPlace = recentPlaces.at(-1);
    if (targetPlace) {
      update('after', /^(?:去|到|在)/.test(targetPlace) ? targetPlace : '去' + targetPlace, evidence);
    } else {
      changed.add('地点指代不清，请手动核对');
      update('after', '', evidence);
    }
    return true;
  }
  const amended = decision(clause);
  if (amended && !hasWho && !/^(原|本来)/.test(clause)) {
    update('after', amended, evidence);
    return true;
  }
  if (
    /(?:先|就|还是|干脆|索性|只好|直接|老老实实|乖乖)(?:留|待|呆)在家里?(?:(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧|了)?$/.test(clause) &&
    !hasWho &&
    !/^(?:原|本来|不|没|别)/.test(clause)
  ) {
    update('after', '在家', evidence);
    return true;
  }
  return false;
}
