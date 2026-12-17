import { refersToFact, correctionMarker, targets, tentative, undetermined as uncertain } from '../changeLanguage';
import { removeOption } from './cardFields';
import { type Revision, type Clause, revoked, timeOnly } from './revision';

export function checkProposal(revision: Revision, part: Clause) {
  const { card, input, changed, memory, update, addUnchanged, retainClock } = revision;
  const { evidence } = part;
  const clause = part.text;
  part.hasWho = /谁|人陪|接送人|来接|陪同|接我|来陪|陪我|接人|接孩子/.test(clause);
  part.hasTime = /时间|几点|什么时候|何时|时刻/.test(clause);
  const definiteRequest =
    /(?:改去|换去|改到|换到|改在|换在|改回|换回|最后敲定|最终敲定|敲定|(?:最后|最终)(?:定在|定去|定为|定下|定了|决定|确定|还是)|(?:还是|先|就|直接|老老实实|乖乖|安安静静|好好)(?:待|呆|留)在家|直接回家|待着|直接都在家|换成|改成|让.+陪|让.+接|(?:改|换).{1,6}(?:陪|接|带|送)).*?吧$|直接回家吧$/.test(
      clause,
    ) &&
    !/要不|要是|也许|可能|假如|不如|如果|不然/.test(clause);
  part.resolved =
    definiteRequest ||
    /^(?:最后还是|最终决定|最后敲定|最终敲定|还是改回|还是换回)/.test(clause) ||
    (clause.endsWith('吧') &&
      ['已经定了', '已经说好了', '已经确定了', '确定了', '说定了', '已经说定', '说好了', '已经确认', '确认了', '刚说好'].some((confirmation) =>
        input.includes(clause + '，' + confirmation),
      ));
  const questionable =
    !part.resolved &&
    !/^(?:今天|现在|上午|中午|下午|晚上)?(?:本来|原本|原来|原先|原)(?:今天|今晚|今早)?打算/.test(clause) &&
    (/先按(?!.*(?:改去|换去|改到|换到|改成|换成))|^看谁有空|才去/.test(clause) ||
      tentative.test(clause) ||
      (/或者/.test(clause) && !/选|可以/.test(clause)));
  if (/^(如果|要是|假如|万一|只要|倘若)/.test(clause)) memory.conditional = true;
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
  if (
    memory.conditional ||
    (questionable &&
      !revoked.test(clause) &&
      !uncertain.test(clause) &&
      !(/看情况|不一定|说不准|待定|得看|什么时候/.test(clause) && targets(clause).length)) ||
    (/^还没确认$/.test(clause) && /保留|先按/.test(input))
  ) {
    changed.add('有未定的提议，未采用');
    memory.tentativeFollowup = /顺便|之后|待得早|早结束|完后|结束了?|吃完|玩完|买完|做完|上完|看完|回来后/.test(clause);
    if (/^(?:就|那么)|改|去/.test(clause)) memory.conditional = false;
    return true;
  }
  if (
    /^(?:这个|那个|这些|那些)?(?:时间|地点|地方|上课的地方|接送人|陪同人|人物|人|安排|交通|去的地方|接的地方|(?:别的|其他|其余|其它)(?:一律|几项|各项|事项|内容|部分|几件事|方面)?|和|跟|、|与|及)+(?:都|也|全)?(?:不动|没变|不变|照常|照旧|没改|不改|不会再改了?|不再改了?)$/.test(
      clause,
    ) ||
    /^(?:今天)?(?:时间地点|时间|地点|地方)?(?:不会再改了?|不再改了?|不改了)$/.test(clause)
  )
    return true;
  const retained =
    /^(.+?)(?:这件事|这一项|这项|的时间)?(?:还是|都|也)?(?:没变|没有变化|(?:和|跟)(?:往常|平时|原来|原先|以前|之前)(?:一样|相同|一致))$/.exec(
      clause,
    );
  if (retained && card.fields.unchanged.value.includes(retained[1])) return true;
  if (
    retained &&
    !/^(?:一点|这|那)(?:个|点|样|些|件事|一项)?$/.test(retained[1]) &&
    !/^(?:回家路线|路线|出行路线|交通方式|随身物品|睡前安排|睡前安排一切|饭后日常|晚饭菜式|练琴后的常规环节)$/.test(
      retained[1],
    )
  ) {
    addUnchanged(retained[1], evidence);
      retainClock(clause, evidence);
    return true;
  }
  if (
    /^(?:(?:别的|其它|其他|其余)(?:一律|几项|各项|事项|内容|部分|几件事|方面)?|时间|地点|人物|接送人|接的人|陪的人|陪同人|安排|位置)(?:也)?(?:照旧|不改|不变)$/.test(
      clause,
    )
  )
    return true;
  if (/^原因.*(?:错了|先不写|不写|清掉|没核实|删掉|撤回)/.test(clause)) {
    update('reason', '', evidence);
    return true;
  }
  if (/别管|忽略|只是说|没决定是否|没说要|才去|先前又说/.test(clause)) return true;
  if (/哪[儿里]?[也都]不去(?:就)?(?:留|待|呆)在家里?/.test(clause)) {
    update('after', '在家里', evidence);
    return true;
  }
  if (/先.{0,8}(?:接|送|带|陪|去|回|等)上?再说$/.test(clause) && !targets(clause).length) {
    part.text = clause.replace(/再说$/, '');
  }
  return false;
}

export function resolveUnknowns(revision: Revision, part: Clause) {
  const { card, changed, memory, update } = revision;
  const { evidence } = part;
  const clause = part.text;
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
    } else if (memory.lastOpenTargets.length && !refersToFact(clause, card.fields.after.value)) {
      for (const key of memory.lastOpenTargets) update(key, '', evidence);
    } else if (/选项|可选/.test(clause)) {
      for (const o of [...card.options]) removeOption(card, o.id);
      changed.add('可选项');
    } else if (/原因/.test(clause)) update('reason', '', evidence);
    else if (
      !/^等.+(?:再说|再定)|人在商量|人还在商量|说不准|还得等|还没收到|再商量|等我再确认|^等.{0,5}回话|(?:得|再|先)?等.{0,10}(?:通知|消息|回话|回消息|来电|电话|回复|下班)|等我下班|看情况|(?:大夫|医生|老师|护士)说等/.test(
        clause,
      ) &&
      (!memory.tentativeFollowup || refersToFact(clause, card.fields.after.value))
    )
      update('after', '', evidence);
    return true;
  }
  return false;
}

export function resolveCorrection(revision: Revision, part: Clause) {
  const { card, memory, update, addUnchanged } = revision;
  const { evidence } = part;
  const clause = part.text;
  part.correcting = memory.pendingCorrection || correctionMarker(evidence);
  memory.pendingCorrection = false;
  const plainTime = clause
    .replace(/^(?:先定在?|最后确认|最后定在|最终定在|定在|定为|定到|敲定在|预计|是|现在是|改为|改成)/, '')
    .replace(/(?:(?<!(?<![看读买借写背拿翻还带听])书)(?<![网水氧餐茶清咖酒])吧|不变|去)$/, '');
  if (plainTime && timeOnly.test(plainTime)) {
    update('time', plainTime, evidence);
    return true;
  }
  if (/^(?:改到|换到|调到|推迟到|提前到|改成|改为)/.test(clause)) {
    const when = clause.replace(/^(?:改到|换到|调到|推迟到|提前到|改成|改为)/, '');
    if (when && timeOnly.test(when)) {
      update('time', when, evidence);
      return true;
    }
  }
  if (
    /(?:走不开|有事|有课|要上课|不能来|没空|不能去|去不了|来不了|不方便|不陪|走不动|动不了|不舒服|身体不适|受伤|腿疼|腰疼|膝盖疼|感冒|没赶上|堵着|堵在路上|堵在高速|扭了腰|值班)/.test(
      clause,
    ) &&
    card.fields.companion.value.split(/[和跟、]/).some((n) => n && clause.includes(n))
  ) {
    update('companion', '', evidence);
    return true;
  }
  if (/^刚才说(?!好|定)(?!.*(?:不算|删除|撤回|取消|作废))/.test(clause)) return true;
  if (/走不开|不动|^就在(?!家)/.test(clause)) return true;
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
    return true;
  }
  return false;
}

export function revokeFields(revision: Revision, part: Clause) {
  const { card, input, update } = revision;
  const { evidence } = part;
  const clause = part.text;
  // A retracted item is not automatically a previous plan. Avoid
  // presenting a quoted cancellation as a new 'before' fact.
  if (revoked.test(clause) && !/选项/.test(clause)) {
    if (
      /^(?:前头说的|前面说的|前面的|之前说的|之前的|刚才那些|其他方案|其余方案)/.test(clause) &&
      (card.fields.after.value || card.fields.time.value || card.fields.companion.value)
    ) {
      return true;
    }
    const parts = card.fields.unchanged.value.split(/和|、|以及|并且/);
    const left = parts.filter((t) => !refersToFact(clause, t));
    if (parts.length > 1 && left.length < parts.length && !targets(clause).length) {
      update('unchanged', left.join('和').replace(/都$/, ''), evidence);
      return true;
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
        return true;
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
      return true;
    }
  }
  if (/(?:作废|撤回|撤销|撤掉|删掉|划掉|不算了?|取消了?)$/.test(clause)) return true;
  if (/(?:那件事|这件事|那一项|这项|这条|这段|的安排|那段|的事)(?:取消了?|删掉|不算)$/.test(clause))
    return true;
  return false;
}
