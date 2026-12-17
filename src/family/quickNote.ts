import { collectNoteFacts } from './language/noteFacts';
import type { Fact } from './model';
import { actionWeights } from './actionWeights';
import {
  actionFeatures,
  uncertainSupport,
  child,
  childName,
  conditionalPlan,
  unrealized,
  nonFactual,
  doubt,
  inference,
  notWitnessed,
  plain,
  segments,
  speculative,
  stripTime,
} from './noteLanguage';
import {
  attempted,
  acrossClauses,
  continuesStep,
  maskObject,
  complete,
  freeObject,
  helpType,
  incomplete,
  noChance,
  paused,
  stepMatches,
  together,
} from './noteSteps';
import { childSpeech, trailingSpeaker, otherActor, thirdParty } from './language/speech';

const correction = /^(?:我(?:刚才)?|刚才)?(?:不对|说错了|记错了|更正|纠正|其实是|应该是|改口说)/;

function scoreAction(text: string, hasSteps: boolean, continuation: boolean) {
  const x = actionFeatures(text, hasSteps, continuation);
  return 1 / (1 + Math.exp(-x.reduce((sum, v, i) => sum + v * actionWeights[i], 0)));
}

export function extractNote(original: string, labels: readonly string[] = []): Fact[] {
  return draftNote(original, labels).map((f) =>
    f.source === '孩子原话' ? { ...f, value: f.value.replace(/^[“「"：:]+|[”」"。！!？?]+$/g, '').trim() } : f,
  );
}
export function draftNote(original: string, labels: readonly string[] = []): Fact[] {
  return analyzeNote(original, labels, true);
}

// The optional model can only propose verbatim actions. It has no path to a
// child quotation, completion, opportunity or support level.
export function analyzeNote(original: string, labels: readonly string[], useModel: boolean): Fact[] {
  const facts = collectNoteFacts(original);
  let last = '';
  let anchor = 0;
  let childContext = false;
  let adultContext = false;
  let conditionalScope = false;
  let age = 0;
  let pending: { value: string; start: number } | undefined;
  const parts = segments(original);
  for (const [index, part] of parts.entries()) {
    let { text } = part;
    const isCorrection = correction.exec(text);
    if (isCorrection) {
      facts.correct();
      pending = undefined;
      text = text.slice(isCorrection[0].length).replace(/^[：:\s]+/, '');
      if (!text) continue;
    }
    let t = stripTime(text);
    const raw = plain(t);
    const previous = !part.boundary && index > 0 ? plain(parts[index - 1].text) : '';
    const nextClause = parts[index + 1] && !parts[index + 1].boundary ? plain(parts[index + 1].text) : '';
    const followsSpeech =
      /^(?:又|再|才|小声|轻声|跟我|然后|接着|大声|低声|突然|转头|还)*(?:说|喊|问|讲|答|嚷|告诉我|补充|嘟囔).{0,6}◇/.test(
        nextClause,
      );
    const priorChild = childContext && !part.boundary,
      priorAdult = adultContext && !part.boundary;
    childContext = child.test(t);
    adultContext = /^我/.test(t);
    const { changes, start, add, observed } = facts.clause(part);
    function recordChildAction(value: string) {
      add('孩子', 'behavior', value, '成人观察');
      childContext = true;
    }
    if (part.boundary) {
      conditionalScope = false;
      pending = undefined;
    }
    if (++age > 3 || (part.boundary && age > 1)) last = '';
    if (part.incomplete || !raw) continue;
    // Never let an unobserved event supply a step to a subsequent speaker.
    if (notWitnessed.test(raw) || doubt.test(raw)) pending = undefined;
    const explicitGuess = inference.exec(t);
    const spokenPrefix = raw.split(/说|问|喊|答|讲|告诉|补了|嚷/, 1)[0];
    const reported =
      child.test(t) && !conditionalPlan(spokenPrefix) && !nonFactual.test(spokenPrefix) && spokenPrefix !== raw;
    const promised = /^我(?:答应|同意|承诺|说|答复|回答|告诉)/.test(raw);
    if (!explicitGuess && !reported && !promised && conditionalPlan(raw)) conditionalScope = true;
    if (/^(?:别把|别记|别算|不要把|不要算|还没决定|只是设想|只是想法|先别|假定|假设|假如|尚未决定)/.test(raw))
      continue;
    if (!conditionalScope && !thirdParty.test(raw) && raw.startsWith('◇')) {
      const next = parts[index + 1];
      const linked = raw === '◇' && next && !next.boundary && /^(?:这|那|是)/.test(next.text);
      const attributedText = linked ? t + next.text : t;
      const words = trailingSpeaker(attributedText);
      if (words) {
        add('孩子', 'expression', words, '孩子原话', start, undefined, linked ? next.end : part.end);
        childContext = true;
        continue;
      }
      if (/^◇(?:这|那)?(?:句话)?(?:是)?我.*(?:问|说|回应|讲|喊|回答)的$/.test(raw) && !nonFactual.test(raw)) {
        add('成人', 'response', t, '成人自述');
        continue;
      }
    }
    if (
      conditionalScope ||
      thirdParty.test(raw) ||
      /(?:电视|电影|视频|故事|绘本|动画|广播|录音|书|屏幕)(?:上|里|中).*(?:看|听|他|她|孩子|小朋友)/.test(raw) ||
      /^(?:我说的|我刚才说的|我的原话|我说错|我记错)/.test(raw)
    ) {
      childContext = false;
      adultContext = false;
      continue;
    }
    const matches = stepMatches(labels, raw);
    // Keep the direct object and verb linked across short clauses without
    // inferring success or independence from a hint or object mention.
    const unknownHelp = uncertainSupport.test(raw) && /帮|提示|提醒|示范|演示|手势|协助/.test(raw);
    if (unknownHelp && !/(?:已经|完成|做好|做完|收好|好了|完了)/.test(raw)) continue;
    if (
      !matches.length &&
      previous &&
      !notWitnessed.test(previous) &&
      !doubt.test(previous) &&
      !inference.test(previous) &&
      !thirdParty.test(previous) &&
      !previous.includes('◇')
    ) {
      const linked = labels.filter((label) => acrossClauses(label, previous, raw));
      if (linked.length === 1) {
        last = linked[0];
        anchor = parts[index - 1].start;
        age = 1;
      }
    }
    // A unique full object plus an explicit attempt can introduce a topic.
    // It is never enough to infer that a step was completed.
    if (
      !matches.length &&
      labels.length === 1 &&
      attempted.test(raw) &&
      labels[0].length >= 3 &&
      raw.includes(labels[0].slice(1))
    ) {
      last = labels[0];
      anchor = part.start;
      age = 0;
    }
    const named = matches.length === 1 ? matches[0] : '';
    if (matches.length > 1) {
      last = '';
      pending = undefined;
    }
    if (named) {
      last = named;
      anchor = part.start;
      age = 0;
    }
    const guess = explicitGuess;
    if (
      !guess &&
      /^(?:是不是|会不会|可能是|也许是|难道)/.test(t) &&
      /^我(?:也|还)?(?:说不准|不确定|在猜|猜的|不敢肯定)/.test(nextClause)
    ) {
      add('成人', 'inference', t.replace(/[?？]$/, ''), '成人推测');
      continue;
    }
    if (guess) {
      add('成人', 'inference', guess[1].replace(/[？?。！!]$/, ''), '成人推测');
      childContext = false;
      continue;
    }
    if (speculative.test(raw) && !child.test(raw) && !promised && !/^(?:照|学)着/.test(raw)) continue;
    const said = childSpeech(t, priorChild);
    if (said) {
      if (said.movement) add('孩子', 'behavior', said.movement, '成人观察');
      add('孩子', 'expression', said.words, '孩子原话', start, said.quoted ? undefined : 'nonliteral');
      childContext = true;
      continue;
    }
    if (noChance.test(raw) && !doubt.test(raw) && !speculative.test(raw) && !notWitnessed.test(raw)) {
      const name =
        named ||
        (last && !!previous && labels.length === 1 && !facts.get(last, 'outcome') ? last : '情境');
      if (name !== '情境') facts.retract(name);
      observed(name, 'opportunity', 'no-opportunity', name === last ? anchor : start);
      pending = undefined;
      continue;
    }
    if (
      (speculative.test(raw) && !promised && !/示范以后|演示以后/.test(raw)) ||
      (unrealized.test(raw) && !/还没(?:有)?(?:做|完成|装|放|拿|穿|戴|洗|收|系|扣|合|拧|贴)/.test(raw)) ||
      doubt.test(raw) ||
      notWitnessed.test(raw) ||
      /没开始|还没试|想让|不是|没有自己|没自己|不能说|不属于|并非|没动手|还未开始|不算|本以为|看上去|似的|仿佛|^听|^据/.test(
        raw,
      )
    )
      continue;
    if (unknownHelp) continue;
    const sign = /^(?:孩子|他|她|小朋友|宝宝)(?:指向|指了指|指了|递出|递了|举起|拿出了?)(.{1,40})$/.exec(t);
    if (sign && /卡|休息|暂停|帮忙|不要|拒绝|继续|安静/.test(sign[1])) {
      add('孩子', 'expression', sign[1], '成人观察', start, 'nonliteral');
      continue;
    }
    if (/不赶时间|没(?:有)?赶时间/.test(raw)) observed('情境', 'rushed', 'false');
    else if (/赶时间|赶车了|赶公交|赶地铁/.test(raw)) observed('情境', 'rushed', 'true');

    const witnessed =
      /^我(?:只|刚|刚才|亲眼|最后|后来)?(?:看见|看着|看到|发现|观察到|核实|确认)(?:了)?(?=他|她|孩子|小朋友|宝宝|儿子|女儿)/.test(
        raw,
      ) ||
      (!!named && /^我(?:亲眼|只)?(?:看到|看见|核实|确认|观察到)/.test(raw));
    if (witnessed) t = t.replace(/^我.*?(?:看见|看着|看到|发现|观察到|核实|确认)了?/, '');
    const literal = plain(t);
    const body = maskObject(named, literal);
    if (
      last &&
      /^(?:全程|整个过程|都是|这步|这一步|全是|她|他|孩子)*自己(?:来|做|完成)的$/.test(body) &&
      facts.get(last, 'outcome')?.value === 'completed' &&
      !facts.get(last, 'support')
    ) {
      observed(last, 'support', 'none', anchor);
      continue;
    }
    if (
      !labels.length &&
      !body.includes('◇') &&
      followsSpeech &&
      !/没|不确定|没有|未曾|否认|听说|别人|电视|老师|亲戚|姐姐|妹妹|爸爸|妈妈|转述|好像|其实|可能|估计|应该|自己说|觉得|不想|希望|打算|想要|害怕|生气|开心|看起来|但愿|以为|紧张|难受|没回答|没说|没讲话|没开口|不出声|不说话|不肯说|没出声|叫了.{0,3}遍|说话|开口|我说|我问/.test(
        body,
      )
    ) {
      const actor = childName.exec(body);
      if (
        actor &&
        actor.index <= 8 &&
        !/我|让|问|叫|跟|对|听|看见/.test(body.slice(0, actor.index)) &&
        /了|着|看|挥|摇|站在|坐在|躲在|拿|跑|走|推|拉|低头|抬头|伸出|伸手|转身|点头|靠在|递|举|张开|扯|抱|推|捂/.test(
          body.slice(actor.index + actor[0].length),
        )
      ) {
        recordChildAction(t);
        continue;
      }
    }
    const prompt =
      labels.length &&
      /^我.*(?:说|喊|提醒|提示|告诉)/.test(body) &&
      /[“「『"‘'][^”」』"’']*(?:记得|别忘|请|先要|该把)/.test(t);
    const executedAfterHelp = child.test(body) && /听到(?:了)?提醒|听完提醒|看完示范|示范以后|演示以后/.test(body);
    const actionAfterHelp =
      child.test(body) &&
      /(?:听到|听了|听完|看完|看了|按照|按|照着|照)(?:了|我的|我)?(?:口头|手势)?(?:提示|提醒|示范|演示|手势)/.test(
        body,
      );
    const help =
      prompt || (labels.length && /我.*(?:说了声|说了句|叮嘱|嘱咐|提醒|提示)/.test(body) && body.includes('◇'))
        ? 'verbal'
        : child.test(body) && !actionAfterHelp && !/(?:我|大人)(?:给|帮|做|指|提醒|示范|演示)/.test(body)
          ? undefined
          : helpType(body);
    if (actionAfterHelp && help && last) observed(last, 'support', help, anchor);
    if (
      help &&
      !executedAfterHelp &&
      !actionAfterHelp &&
      matches.length < 2 &&
      (labels.length || !/^我/.test(body) || !/指给.{1,3}看/.test(body))
    ) {
      const quotedTarget = !named && body.includes('◇') ? stepMatches(labels, t) : [];
      if (quotedTarget.length === 1) {
        last = quotedTarget[0];
        anchor = part.start;
        age = 0;
      }
      if (named || last) observed(named || last, 'support', help, named ? start : anchor);
      else pending = { value: help, start };
      continue;
    }
    if (pending && named) {
      observed(named, 'support', pending.value, pending.start);
      pending = undefined;
    }
    const joint = together.test(body) && !/(?:没|不|别|未)(?:有|曾)?(?:跟|和|同)?.{0,5}一起/.test(body);
    const adult = /^我/.test(body) || (priorAdult && /^就把/.test(body));
    const adultQuote =
      /^我(?:先|就|又|还|马上|轻声|也)?(?:说|问|解释|回答|答|回应|回|告诉|安慰|跟.{1,4}说|对.{1,4}说)/.test(body);
    if (adult && (!joint || !labels.length) && !witnessed) {
      if (
        !changes &&
        !/写错|写成|记成|改成|说反|记反|记错|说错|回想|记录成|原本|^我正在|^我正[^好]|说不清|不知道|不记得|没记/.test(
          body,
        ) &&
        !/说不上|记不得|说不清|不记得|没法确定/.test(body) &&
        !/^(?:我(?:没|未|不|要|想|会|准备|打算|希望|正在想|只看到|只听到|记得|看到|看见|发现|猜|听到|听见|以为|在想|刚才记|说的|说错|忘记|忘了|担心|根本没))/.test(
          body,
        ) &&
        (adultQuote ||
          promised ||
          /我(?:就|也)?没再(?:接话|出声|追问)/.test(body) ||
          /^我(?:先停|先等|把|收起)|^就把/.test(body) ||
          (useModel && scoreAction(t, !!labels.length, false) >= 0.45))
      ) {
        add('成人', 'response', t, '成人自述');
      }
      continue;
    }
    if (
      (!joint &&
        /我(?:已经|早就|刚才|刚刚|先|就|自己|帮|把|亲自|替|给|放|戴|拿|装|做|穿|完成|洗|收|叠|开|关)/.test(body) &&
        !child.test(body)) ||
      body.includes('◇') ||
      matches.length > 1 ||
      (!joint && otherActor.test(body) && !child.test(body))
    )
      continue;
    const elliptical =
      /^(?:(?:他|她|孩子|小朋友|宝宝|最后|然后|这一步|也|还是|都|又|就|全|自己|先|一个人|独自|独立|才|已经|跟着|照着|继续|中途|我俩|我们|一起|合着|合力|是|后来|还|没|有|终于|确实|结果|在|但|再|动作|途中|当时|接着|却|不小心|刚))*?(?:试|完成|做|弄|暂停|停下|停住|停了|结束|好[了的]|完[了的])/.test(
        body,
      );
    const repeatedAttempt =
      /(?:了|过)(?:好几|多|三|两|几|好些|一|四|五|六|七|八|九|十|\d+)(?:次|回|遍)|好一阵|试了|折腾了|动手/.test(
        literal,
      ) && !/没试|没有试|没动手|没机会|走了|看了|听了|说了/.test(literal);
    const explicit = attempted.test(literal) || (!!last && repeatedAttempt);
    const shortPause = last && !part.boundary && /停下|中途停|暂停|先停/.test(body);
    const continuedTask =
      last &&
      age <= 3 &&
      !part.boundary &&
      continuesStep(last, body) &&
      /(?:完|好|净|干|开|住|稳|牢|紧|对|进|正|掉|平|齐|上|下|满|成|过去)(?:了|的|$)/.test(body) &&
      !/把.+(?:别的|另外)/.test(body);
    const previousOutcome = last ? facts.get(last, 'outcome') : undefined;
    const canContinue =
      /^(?:[他她]|儿子|女儿|孩子|这一步|这步|接下来|现在|手上|手里|中途|刚刚|这项|当时|后来|然后|就|先|都|还是|终于|结果|最后|也|但|又|可|才|已经|还|全|继续|刚|做着|只|自己|这次|跟着|照着|照样子)*(?:.{0,4}暂停|先?停下|先?停住|没.{1,3}(?:上|好|完|成|出去|进去|开|过去|稳|住)|试|动手|开始|照着|跟着|照样子)/.test(
        body,
      );
    const scoped =
      last &&
      (!part.boundary || changes) &&
      !/^当前|^当场|^这次暂停/.test(text) &&
      (elliptical ||
        continuedTask ||
        (shortPause && !previousOutcome) ||
        (age === 1 && anchor === parts[index - 1]?.start && continuesStep(last, body)) ||
        (continuesStep(last, body) && /完|完成|暂停|停下|好了|学着|照着|照样子|自己|跟着|就/.test(body)) ||
        (!previousOutcome && /暂停|停下来|中途停|一半|停一停/.test(body)) ||
        (!previousOutcome &&
          (canContinue || /(?:没|未能).{1,2}(?:上|过|好|完|住|牢|开|紧|稳|到|成)[去来]?$/.test(body))) ||
        (joint && /完成|做完|做好/.test(body)) ||
        (explicit && anchor === part.start) ||
        /动作.*(?:停下|暂停)/.test(body) ||
        body.includes(last[0]) ||
        (/^(?:他|她|孩子|小朋友|又|就|全|还是|也|都|没|已经|最后|照着|跟着|才|后来|我俩|我们|一起|是|合着|合力|中途)*.{1,2}(?:好|完|紧|住|上|开|对|下)(?:了|的)?$/.test(
          body,
        ) &&
          !body.includes('把')));
    const target = named || (scoped ? last : '') || (!labels.length ? freeObject(body) : '');
    const contextStart = named || !last ? start : anchor;
    if (target && explicit && !previousOutcome) age = 0;
    if (explicit) {
      const following =
        !target &&
        labels.length === 1 &&
        !parts[index + 1]?.boundary &&
        parts[index + 1] &&
        stepMatches(labels, plain(parts[index + 1].text)).length === 1 &&
        incomplete(parts[index + 1].text, labels[0]);
      if (following) {
        observed(labels[0], 'opportunity', 'happened', start, parts[index + 1].end);
      } else observed(target || '情境', 'opportunity', 'happened', contextStart);
    }
    if (/^(?:别|先别|不要|并非|不算|没有|没|不是|只是想|尚未|只说)/.test(body) && paused.test(body)) continue;
    if (paused.test(body) && !/(?:没有|没|未|不想|不|说要|想|要求|要|准备)(?:再|先)?(?:停|暂停)/.test(body)) {
      if (target && (named || !previousOutcome || !/^先停/.test(body)) && !/^先暂停$/.test(body)) {
        observed(!named && /^后来暂停/.test(text) ? '情境' : target, 'opportunity', 'happened', contextStart);
        observed(target, 'outcome', 'paused', contextStart);
        facts.clearIndependence(target);
      } else if (/当前暂停|这次暂停|当场暂停/.test(text)) observed('情境', 'opportunity', 'happened');
      continue;
    }
    const isChild = child.test(body);
    const continued =
      priorChild && !isChild && /^(?:又|还|把|看|手|脚|头|只是|接着|转身|伸|拉|指|点|摇)/.test(body);
    const concrete =
      /^(?:他|她|孩子|小朋友)(?:.+着.+着$|转身|径直|默默|往.+走|向.+走|捂住|张开|抬头|拉住|指了指|摇了摇头|点了点头|帮我|把.+(?:推开|推到|举起|递给|挪开|藏在))/.test(
        body,
      );
    if (
      (isChild || continued) &&
      !/(?:应该|认为|觉得|喜欢|不愿|好像|害怕|也许|可能|想要|想去|想让|希望|看起来|说|讲|喊|告诉|不想|不肯|不高兴|没|未|准备|拒绝|猜|估计|需要|叫了.{0,3}遍|也许|似的|正在想)/.test(
        body,
      ) &&
      (concrete ||
        (!target &&
          !explicit &&
          (/^(?:他|她|孩子|儿子|女儿|小朋友|宝宝|小家伙)(?:伸出|伸手|望着|看着|盯着|扭头|转过身|用手|用两只手|拉着|抓住|攥着|扶着|把.+递|摸了|朝.+挥|搂着|牵着|靠着|用.+遮|回头看|抱住)/.test(
            body,
          ) ||
            (useModel && scoreAction(t, !!labels.length, continued) >= 0.45))))
    ) {
      recordChildAction(t);
      continue;
    }
    const predicate = body
      .replace(
        /(?:听到|听了|听完|看完|看了|按照|按|照着|照)(?:了|我的|我)?(?:口头|手势)?(?:提示|提醒|示范|演示|手势)|学着(?=把|.{1,6}(?:完|开|好|掉|紧|成))/g,
        '',
      )
      .replace(/听到(?:了)?提醒|听完提醒|看完示范|学着(?:我|大人)的样子|示范以后|演示以后/g, '');
    if (
      !target ||
      (!joint && otherActor.test(body)) ||
      /(?:[他她]|孩子)说|问|喊|告诉|听到|听见|刚要|准备|试图|本来|原来想|帮[他她]|替[他她]|打算|想要|可以|学会|学着|能够|已经会|催|练习|需要|愿意|可能|让.{1,4}去/.test(
        predicate,
      )
    )
      continue;
    if (
      /(?:由|是)(?:别人|其他人|同伴|同学)|(?:没(?:有)?|不)是|(?:[他她]的|孩子的).*(?:爸|妈)|[他她]人|代劳|(?:看见|看到|听说|听见).*别人|未必|快完成|差点|好像|不会|说过|让[他她]自己|请[他她]|要[他她]|要求|提醒|希望|想象|以为|假设|才算|就可以|就能|教[他她]|能自己|该|昨晚说|明明没/.test(
        predicate,
      )
    )
      continue;
    if (!joint && /(?:是|由|让)(?:[\u4e00-\u9fff]{1,4})(?:帮忙|代替|代为|替他|替她)/.test(body)) continue;
    if (
      /还要|差不多|几乎|想去|要去|想做|算不算|快要|是否|该不该|要不要|只是想|看样子|像是|大约|我以为|不算|没确认|才会|不知|弄不清|没有证据|听别人说|快好了|正准备|要让|没法判断|没法确认|让人帮|由我|是我自己|叫他|让她试|打算|想试|不代表|别算|别记|不记得|接下来要|只差|打算|本来|原计划/.test(
        body,
      )
    )
      continue;
    if (
      repeatedAttempt &&
      !incomplete(body, target) &&
      !/(?:最后|终于|成功|才|总算|就|还是|独立|自己).*(?:完成|做好|好了|完了|来了|下来了)/.test(predicate)
    )
      continue;
    if (incomplete(body, target)) {
      observed(target, 'outcome', 'not-completed', contextStart);
      facts.clearIndependence(target);
    } else if (complete(predicate, target) || (literal.includes(target + '了') && complete(literal, target))) {
      observed(target, 'opportunity', 'happened', contextStart);
      observed(target, 'outcome', 'completed', contextStart);
      if (joint) observed(target, 'support', 'joint', contextStart);
      else if (/自己|一个人|独自|独立|没有(?:任何|额外)?提示/.test(body) && !facts.get(target, 'support'))
        observed(target, 'support', 'none', contextStart);
    }
  }
  return facts.values();
}

export function quickNoteQuestion(facts: readonly Fact[]): string {
  if (facts.some((fact) => fact.field === 'outcome' || fact.field === 'result')) return '';
  if (facts.some((fact) => fact.field === 'expression')) return '后来发生了什么？记不清时可以留空。';
  return '这次最想记下哪个事实？也可以只保留原话。';
}
