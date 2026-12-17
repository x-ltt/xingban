<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/**
 * 调整预览。
 *
 * R13 要求：
 * 1) 依据必须来自实际保存的报告或观察，可以显示记录编号/日期；
 *    没有证据时如实写"待确认的调整示例"，不称事实、不称已个别化推荐。
 * 2) 一份预览固定 id、fromPlanVersion 与依据；成功后禁止重复提交同一份预览；
 *    旧预览不因当前计划版本变化而自动换成新来源。
 * 3) 只有真正改变了计划结构的动作才显示"已应用"；未接通的动作标清不可应用。
 * 4) 面向家长不显示 split-packing-step 这类内部代码标签。
 */
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import Panel from '../ui/Panel.vue';
import type { AdjustmentAction, PlanAdjustment, ObservationStepRecord, ReportSnapshot } from '../data/demo';

const store = useDemo();
const appliedVersion = ref<number | null>(null);
const errorMsg = ref('');
/** 本次预览固定下来的依据（进入页面时定格，不随页面重算漂移） */
const previewBaseVersion = ref(store.currentPlanVersion);
const previewId = ref('adj-preview-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7));
/** 已成功提交过的预览 id，用于阻止重复提交同一份预览 */
const submittedIds = ref<string[]>([]);

const observations = computed(() =>
  [...store.observations].sort((a, b) => (a.observedAt < b.observedAt ? 1 : -1)),
);

/** 证据条目（来自 R3 冻结快照 或 直接冻结的观察） */
interface EvidenceEntry {
  id: string;
  goalId: string;
  activityCode: string;
  planVersion: number;
  observedAt: string;
  scene: string;
  note: string;
  steps: ObservationStepRecord[];
  /** 来源：报告冻结快照 or 直接观察 */
  from: 'report' | 'observation';
}

/**
 * 复核 06 · 3：进入预览时冻结依据。
 *
 * 有 R3 时，**只**使用该报告 body 里保存的 evidenceSnapshot ——
 * 不按 refs id 从当前可编辑记录查回（那样后来修改 A 会污染旧报告依据）。
 * 旧格式报告没有 evidenceSnapshot 时，标记为资料不足，不从实时记录补写。
 *
 * 没有 R3 时，冻结进入时的真实观察集合。
 */
const frozenR3 = ref<ReportSnapshot | null>(store.latestReport('R3'));
const frozenDirectObs = ref<EvidenceEntry[]>([]);

/** 从报告快照里取出冻结的证据 */
function evidenceFromReport(r: ReportSnapshot | null): EvidenceEntry[] {
  if (!r) return [];
  const snap = (r.payload as { evidenceSnapshot?: unknown })?.evidenceSnapshot;
  if (!Array.isArray(snap)) return []; // 旧格式：没有证据快照
  return (snap as Record<string, unknown>[]).map((e) => ({
    id: String(e.id || ''),
    goalId: String(e.goalId || ''),
    activityCode: String(e.activityCode || ''),
    planVersion: Number(e.planVersion) || 0,
    observedAt: String(e.observedAt || ''),
    scene: String(e.scene || ''),
    note: String(e.note || ''),
    steps: Array.isArray(e.steps) ? (e.steps as ObservationStepRecord[]) : [],
    from: 'report' as const,
  }));
}

/** 从当前观察冻结（仅在没有 R3 时使用） */
function evidenceFromObservations(): EvidenceEntry[] {
  return observations.value.map((o) => ({
    id: o.id,
    goalId: o.goalId,
    activityCode: o.activityCode,
    planVersion: o.planVersion,
    observedAt: o.observedAt,
    scene: o.scene,
    note: o.note,
    steps: o.steps.map((s) => ({ ...s })),
    from: 'observation' as const,
  }));
}

function refreeze() {
  frozenR3.value = store.latestReport('R3');
  frozenDirectObs.value = frozenR3.value ? [] : evidenceFromObservations();
}
refreeze();

/** 当前可用的冻结证据集合 */
const frozenEvidence = computed<EvidenceEntry[]>(() =>
  frozenR3.value ? evidenceFromReport(frozenR3.value) : frozenDirectObs.value,
);

/** 旧格式 R3（没有证据快照）标记 */
const r3LacksEvidence = computed(() => !!frozenR3.value && evidenceFromReport(frozenR3.value).length === 0);

/**
 * 依据摘要。
 */
const evidenceSummary = computed(() => {
  if (frozenR3.value) {
    return `回顾报告 ${frozenR3.value.id}（R3 v${frozenR3.value.version}，${frozenR3.value.formedAt}）`;
  }
  if (frozenDirectObs.value.length) {
    const o = frozenDirectObs.value[0];
    return `已保存观察 ${o.id}（${o.observedAt}，${o.scene}，目标 ${goalLabel(o.goalId)}）`;
  }
  return '';
});

function goalLabel(id: string) {
  const g = store.goalById(id);
  return g ? g.code : '—';
}

/**
 * 拆小这一步对应的目标/活动/版本（复核 06 · 4）。
 * 三个条件都要匹配，才把这个动作的证据算作"有资料支持"。
 */
const RELEVANT_GOAL = 'goal-g01';
const RELEVANT_ACTIVITY = 'C02-A01';

/** 与该动作匹配的冻结证据（按目标 + 活动 + 预览来源版本） */
const step2Evidence = computed<EvidenceEntry[]>(() =>
  frozenEvidence.value.filter(
    (e) =>
      e.goalId === RELEVANT_GOAL &&
      e.activityCode === RELEVANT_ACTIVITY &&
      e.planVersion === previewBaseVersion.value,
  ),
);

/** 该动作是否有匹配证据（决定标签与依据文案） */
const step2HasEvidence = computed(() => step2Evidence.value.length > 0);

const step2Fact = computed(() => {
  const facts: string[] = [];
  for (const o of step2Evidence.value) {
    const s2 = o.steps.find((s) => s.stepIndex === 1);
    if (!s2) continue;
    if (s2.opportunity === 'happened') {
      const outcome =
        s2.outcome === 'completed'
          ? '完成'
          : s2.outcome === 'not-completed'
            ? '没做完'
            : s2.outcome === 'paused'
              ? '中途暂停'
              : '结果未记录';
      facts.push(
        `${o.observedAt}（${o.id}）第 2 步「${s2.stepLabel}」：${outcome}` +
          `${s2.supportNote ? '，' + s2.supportNote : ''}` +
          `${o.note ? ' · 备注：' + o.note : ''}`,
      );
    } else if (s2.opportunity === 'no-opportunity') {
      facts.push(`${o.observedAt}（${o.id}）第 2 步没有出现机会`);
    }
  }
  return facts;
});

interface Candidate {
  id: string;
  action: AdjustmentAction;
  /** 面向家长的动作名称，不出现内部代码 */
  label: string;
  detail: string;
  /** 依据：有真实资料时写实，没有时写待确认 */
  evidence: string;
  /** 这一项是否真的会改变计划结构 */
  implemented: boolean;
  /** 未接通时的说明 */
  notImplementedNote?: string;
  cardLabel?: string;
  recommended: boolean;
}

const CANDIDATES = computed<Candidate[]>(() => {
  const fact = step2Fact.value;
  // 复核 06 · 4：标签与依据都由"是否真有匹配证据"决定，两者不矛盾
  const splitEvidence = step2HasEvidence.value
    ? `依据 ${step2HasEvidence.value ? (frozenR3.value ? `冻结报告 ${frozenR3.value.id}` : '冻结观察') : ''}` +
      `中与本项匹配的记录（目标 G01 · 活动 C02-A01 · 计划 V${previewBaseVersion.value}）：` +
      fact.join('；')
    : r3LacksEvidence.value
      ? `引用的 R3 ${frozenR3.value?.id} 是旧格式，没有保存证据快照，因此无法确认该项依据。` +
        '本项为待确认的调整示例，不从当前记录补写旧报告的依据。'
      : frozenEvidence.value.length
        ? `现有冻结证据里没有目标 G01 · 活动 C02-A01 · 计划 V${previewBaseVersion.value} 的记录，` +
          '因此本项为待确认的调整示例，不拿其他目标或版本顶替。'
        : '目前没有已保存的观察或回顾报告，本项为待确认的调整示例，不是基于资料的建议。';

  return [
    {
      id: 'split-packing-step',
      action: 'split-packing-step',
      label: '把「放进包」这一步拆小',
      detail: `应用后在下一版计划中，出门准备改为：先扶稳包口 → 放进一件物品 → 再放下一件 → 一起检查。`,
      evidence: splitEvidence,
      implemented: true,
      recommended: step2HasEvidence.value,
    },
    {
      id: 'add-card',
      action: 'add-card',
      cardLabel: '停一下',
      label: '在支持条件里增加「停一下」卡',
      detail: '应用后写入目标 G01 的支持条件，说明清单上增加一张「停一下」卡。',
      evidence: step2HasEvidence.value
        ? `依据 ${evidenceSummary.value}；支持条件目前写的是「${store.goalById('goal-g01')?.supports || '未填'}」。`
        : '目前没有与该目标、活动与版本匹配的冻结证据，本项为待确认的调整示例。',
      implemented: true,
      recommended: false,
    },
    {
      id: 'reduce-frequency',
      action: 'reduce-frequency',
      label: '把活动频次从每周 3 次降到 2 次',
      detail: '可以和家人商量适合自己的节奏。',
      evidence: '以孩子和照护者的感受为参考。',
      implemented: false,
      notImplementedNote: '本项尚未接通，暂时不能应用。',
      recommended: false,
    },
  ];
});

const selected = ref<string[]>([]);

function toggle(id: string) {
  const c = CANDIDATES.value.find((x) => x.id === id);
  if (!c?.implemented) return;
  selected.value = selected.value.includes(id)
    ? selected.value.filter((x) => x !== id)
    : [...selected.value, id];
}

const chosen = computed(() => CANDIDATES.value.filter((c) => selected.value.includes(c.id) && c.implemented));

/** 这份预览是否已经提交过 */
const alreadyApplied = computed(() => submittedIds.value.includes(previewId.value));

/** 预览是否已过期：当前计划版本已经不是建立预览时的版本 */
const stalePreview = computed(() => store.currentPlanVersion !== previewBaseVersion.value);

const canApply = computed(
  () => chosen.value.length > 0 && !alreadyApplied.value && !stalePreview.value && !store.hasUnsavedFailure,
);

function apply() {
  errorMsg.value = '';
  appliedVersion.value = null;
  if (!canApply.value) return;

  const adj: PlanAdjustment = {
    // 固定 id：同一份预览重复提交会被 store 识别为已应用
    id: previewId.value,
    fromPlanVersion: previewBaseVersion.value,
    toPlanVersion: 0,
    rationale:
      '根据' +
      (evidenceSummary.value || '待确认的调整示例') +
      '调整：' +
      chosen.value.map((c) => c.label).join('；'),
    changes: chosen.value.map((c) => ({
      action: c.action,
      what: c.label,
      detail: c.detail,
      evidence: c.evidence,
      cardLabel: c.cardLabel,
    })),
    // 复核 05 · 4：有 R3 时引用该报告的冻结内容；
    // 没有 R3 时引用具体观察，但必须走 observation 校验，不能当成 reportId 去查报告。
    basedOnReportId: frozenR3.value?.id || '',
    basedOnObservationId: frozenR3.value
      ? ''
      : step2Evidence.value[0]?.id || frozenDirectObs.value[0]?.id || '',
    appliedAt: new Date().toISOString(),
    applied: false,
  };

  const result = store.applyAdjustment(adj);
  if (result.ok && result.plan) {
    appliedVersion.value = result.plan.version;
    submittedIds.value = [...submittedIds.value, previewId.value];
  } else {
    errorMsg.value = result.reason || '调整没有生效。';
  }
}

/** 开始一份新预览（使用当前版本与新的 id，并重新冻结引用） */
function newPreview() {
  previewBaseVersion.value = store.currentPlanVersion;
  previewId.value = 'adj-preview-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  selected.value = [];
  appliedVersion.value = null;
  errorMsg.value = '';
  // 重新冻结：此刻的 R3 与观察集合
  frozenR3.value = store.latestReport('R3');
  refreeze();
}
</script>

<template>
  <div class="page-head">
    <h1>调整预览</h1>
  </div>

  <div v-if="store.hasUnsavedFailure" class="alert danger">
    <strong>本地保存当前失败，调整不会生效。</strong>
    {{ store.saveState.error }}
    <div class="row" style="margin-top: 8px">
      <button type="button" class="small" @click="store.retrySave()">重试保存</button>
      <RouterLink to="/settings" class="btn small" style="text-decoration: none">去导出草稿</RouterLink>
    </div>
  </div>

  <div v-if="appliedVersion" class="alert ok">
    已应用调整，形成 <strong>V{{ appliedVersion }}</strong
    >。
    <RouterLink to="/plan/versions" style="margin-left: 8px">看版本历史 →</RouterLink>
    <p class="small" style="margin: 6px 0 0">
      这份预览已经提交过，不能重复提交。需要再次调整时，请点"基于当前版本重新预览"。
    </p>
  </div>

  <div v-if="errorMsg" class="alert warn">{{ errorMsg }}</div>

  <div v-if="stalePreview" class="alert warn">
    <strong>这份预览已经过期。</strong>
    它基于计划 V{{ previewBaseVersion }}，而当前计划已是 V{{ store.currentPlanVersion }}。
    为了避免把旧预览套到新版本上，请重新预览。
    <div class="row" style="margin-top: 8px">
      <button type="button" class="small" @click="newPreview">基于当前版本重新预览</button>
    </div>
  </div>

  <details class="panel adjustment-evidence">
    <summary>预览依据 · 计划 V{{ previewBaseVersion }}</summary>
    <p v-if="frozenR3" class="small">
      回顾报告 <strong>{{ frozenR3.id }}</strong
      >（v{{ frozenR3.version }}，{{ frozenR3.formedAt }}）
    </p>
    <p v-else-if="frozenDirectObs.length" class="small">
      引用的观察记录：<strong>{{ frozenDirectObs[0].id }}</strong
      >（{{ frozenDirectObs[0].observedAt }}，{{ frozenDirectObs[0].scene }}）
      <span v-if="frozenDirectObs.length > 1">等 {{ frozenDirectObs.length }} 条</span>
    </p>
    <p v-if="!step2HasEvidence" class="small muted">可以结合孩子的实际表现看看下面的示例。</p>
    <div v-if="!alreadyApplied && !stalePreview" class="row" style="margin-top: 10px">
      <button type="button" class="small" @click="newPreview">基于当前版本重新生成预览</button>
    </div>
  </details>

  <Panel title="选下次想试的做法" description="勾选后可生成下一版支持计划。">
    <ul class="adj-list">
      <li
        v-for="c in CANDIDATES.filter((item) => item.implemented)"
        :key="c.id"
        :class="{ chosen: selected.includes(c.id) }"
      >
        <label class="adj-head">
          <input
            type="checkbox"
            :checked="selected.includes(c.id)"
            :disabled="!c.implemented || alreadyApplied || stalePreview"
            @change="toggle(c.id)"
          />
          <span>
            <strong>{{ c.label }}</strong>
            <span v-if="c.recommended" class="badge ok" style="margin-left: 6px">有资料支持</span>
            <span v-else class="badge" style="margin-left: 6px">待确认</span>
          </span>
        </label>
        <p class="adjustment-description">{{ c.detail }}</p>
        <details class="adjustment-evidence">
          <summary>看这项做法的依据</summary>
          <p class="muted">{{ c.evidence }}</p>
        </details>
        <p v-if="c.notImplementedNote" class="small" style="margin: 4px 0 0; color: var(--warn)">
          {{ c.notImplementedNote }}
        </p>
      </li>
    </ul>

    <div class="row" style="margin-top: 16px">
      <button type="button" class="primary" :disabled="!canApply" @click="apply">
        {{ alreadyApplied ? '这份预览已应用过' : '应用这些调整，生成下一版' }}
      </button>
      <BackButton to="/records/report-r3">回顾报告</BackButton>
      <RouterLink to="/plan/versions" class="btn" style="text-decoration: none">看版本历史</RouterLink>
    </div>
  </Panel>

  <Panel
    v-if="store.adjustments.filter((a) => a.applied).length"
    title="已应用的调整"
    description="保留依据与改动记录，可追溯。"
  >
    <div v-for="a in store.adjustments.filter((x) => x.applied)" :key="a.id" class="applied-item">
      <div class="row between">
        <strong class="small">V{{ a.fromPlanVersion }} → V{{ a.toPlanVersion }}</strong>
        <span class="small muted">{{ a.appliedAt.slice(0, 16).replace('T', ' ') }}</span>
      </div>
      <p class="small" style="margin: 4px 0 0">{{ a.rationale }}</p>
      <p class="small muted" style="margin: 2px 0 0">依据：{{ a.basedOnReportId }}</p>
    </div>
  </Panel>
</template>

<style scoped>
.adj-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--sp-3);
}
.adj-list > li {
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  padding: var(--sp-3);
  background: var(--card);
}
.adj-list > li.chosen {
  border-color: var(--primary);
  background: var(--primary-tint);
}
.adj-list > li.disabled {
  opacity: 0.72;
  background: var(--bg-sunk);
}
.adj-head {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  min-height: 44px;
  cursor: pointer;
  margin: 0;
}
.adj-list > li.disabled .adj-head {
  cursor: not-allowed;
}
.adj-head input {
  width: auto;
  min-height: 0;
}
.adjustment-description {
  margin-bottom: var(--sp-1);
}
.adjustment-evidence summary {
  width: fit-content;
  min-height: 44px;
  padding-block: var(--sp-2);
  color: var(--primary-strong);
  cursor: pointer;
}
.adjustment-evidence.panel summary {
  font-weight: 600;
}
.applied-item {
  border-bottom: 1px solid var(--border);
  padding: var(--sp-3) 0;
}
.applied-item:last-child {
  border-bottom: none;
}
</style>
