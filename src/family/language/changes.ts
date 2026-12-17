import { cardFields, type Card } from '../model';
import { setField, removeOption } from './cardFields';
import { beginRevision, type Revision, type Clause } from './revision';
import { resolveReferences, checkDay, checkCompanion, applyExplicitInstructions } from './scope';
import { checkProposal, resolveUnknowns, resolveCorrection, revokeFields } from './certainty';
import { resolveExceptions, applyAssertion, assignNamedFields, retainDetails } from './assertion';
import { editOptions, withdrawPlan, confirmStableDetails, resolveDestination } from './destination';
import { applyFields } from './fields';

// First matching rule wins. In particular, resolve hypotheticals and withdrawals
// before interpreting a destination or a person as a new plan.
const rules: ReadonlyArray<(revision: Revision, part: Clause) => boolean> = [
  resolveReferences, checkDay, checkCompanion, applyExplicitInstructions,
  checkProposal, resolveUnknowns, resolveCorrection, revokeFields,
  resolveExceptions, applyAssertion, assignNamedFields, retainDetails,
  editOptions, withdrawPlan, confirmStableDetails, resolveDestination,
];

function splitClauses(input: string) {
  return (
    input
      .replace(/(?<=有事|加班|生病|有课|没赶上(?:公交车|地铁|班车|车)?|赶不上|请假了?)(?=(?:换由|改由|换成|改成|又让|改让|让|由))/g, '，')
      .replace(/(?<=不(?:去|看|吃|玩|练|逛|买|学|坐|上|回|留|打|骑).{0,10}?了|取消了?)(?=(?:改去|换去|改到|换到|改在|换在|改成|换成))/g, '，')
      .replace(/(?<=(?:原来|原本|原定|原计划|本来)[^，,。；;]{2,14}?)(?<!想|打算|准备)(?=(?:改去|换去|改到|换到|改在|换在|改成|换成))/g, '，')
      .replace(/(?<=定死|敲死|敲实|敲定|老规矩|老样子办|老办法|如下)[：:](?!\d)/g, '，')
      .match(/[^，,。；;…！？!?\n]+[?？]?/gu)
      ?.map((s) => s.trim())
      .filter(Boolean) ?? []
  );
}

function finishRevision(revision: Revision) {
  const { card, input, priorOriginal, memory, update, changed } = revision;
  if (!card.fields.after.value && !card.fields.unchanged.value && card.fields.time.value && /(?:本来|原本|原定|原计划|之前打算)/.test(card.fields.time.evidence)) {
    update('time', '', '原计划已取消，原时间待核对');
  }
  if (memory.pendingCorrection) {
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

export function changesFromText(
  card: Card,
  original: string,
  mode: 'append' | 'rewrite' = 'append',
): string[] {
  const input = original.trim().slice(0, 2000);
  if (!input) return [];
  if (input === card.original && card.revision) return ['这句话已整理过，保留当前编辑'];
  const revision = beginRevision(card, input);
  const { update, clauseUpdated } = revision;
  if (mode === 'rewrite' && card.original !== input) {
    for (const key of cardFields) if (card.fields[key].source === 'text') update(key, '', '已重写');
    for (const option of [...card.options]) removeOption(card, option.id);
  }
  card.original = input;
  for (const evidence of splitClauses(input)) {
    clauseUpdated.clear();
    const text = evidence
      .replace(/^(?:不对|更正|说错了|改口|最新通知|通知|后来)[：:，, ]*/, '')
      .replace(/^(?:今天)?(?:这边|这里)?(?:也有调整|有变动|更新)[：:]\s*/, '')
      .trim();
    const part: Clause = { evidence, text, hasWho: false, hasTime: false, resolved: false, correcting: false, prior: '' };
    if (!rules.some(rule => rule(revision, part))) applyFields(revision, part);
  }
  return finishRevision(revision);
}
