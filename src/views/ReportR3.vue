<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/**
 * R3 阶段回顾与支持调整报告。
 *
 * R04：只统计"明确完成"的行；帮助方式不代替完成结果。
 * R05：可比条件纳入成人回应；未填不等于已知一致；本期互相相同 ≠ 与起点相同。
 * R06：正文、图表、打印、JSON 全部读同一个 view。
 */
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { useDemo } from '../stores/demo';
import { NINE_DOMAINS, TOOLS } from '../data/tools';
import { COURSE_UNITS } from '../data/courses';
import {
  DEMO_ASSESSMENT,
  DEMO_CHILD,
  DEMO_PLAN_V1,
  EXPERIENCE_LABEL,
  SUPPORT_LABEL,
  OUTCOME_LABEL,
  isCompleted,
  isIndependentComplete,
  type Child,
} from '../data/demo';
import { REVIEW_EXAMPLE_CUTOFF, REVIEW_EXAMPLE_OBSERVATIONS } from '../data/reviewExample';
import ReportShell from '../components/ReportShell.vue';
import CoverageChart from '../components/CoverageChart.vue';
import ReviewStepChart from '../components/ReviewStepChart.vue';
import ReviewReportOverview from '../components/ReviewReportOverview.vue';
import { assessComparability, compareToBaseline, type DomainRow } from '../lib/charts';
import { viewFromSnapshot, viewAsDraft, type ReportView } from '../lib/reportView';
import {
  deriveReviewHighlights,
  reviewContextKey,
  type ReviewEvidence,
  type ReviewHighlights,
} from '../lib/reviewHighlights';
import { buildReviewChartSeries } from '../lib/reviewChartSeries';
import type { TownObservation } from '../data/town';

type ReviewProfile = Pick<
  Child,
  'nickname' | 'age' | 'interests' | 'strengths' | 'communication' | 'sensory'
>;

const store = useDemo();
const route = useRoute();
const defaultToExample = computed(
  () =>
    route.query.example === undefined &&
    route.query.latest !== '1' &&
    store.child.id === DEMO_CHILD.id &&
    store.plan.version === DEMO_PLAN_V1.version &&
    store.observations.length === 0 &&
    store.town.observations.length === 0 &&
    !store.latestReport('R3'),
);
const isExample = computed(() => route.query.example === '1' || defaultToExample.value);
const child = computed(() => (isExample.value ? DEMO_CHILD : store.child));
const plan = computed(() => (isExample.value ? DEMO_PLAN_V1 : store.plan));
const assessment = computed(() => (isExample.value ? DEMO_ASSESSMENT : store.assessment));
const observations = computed(() => (isExample.value ? REVIEW_EXAMPLE_OBSERVATIONS : store.observations));
const townObservations = computed(() => (isExample.value ? [] : store.town.observations));
const exampleQuery = computed(() => ({ ...route.query, example: '1' }));
const reportQuery = computed(() => ({ ...route.query, example: '0' }));
const formed = ref(false);
const formError = ref('');

const versions = computed(() =>
  [...store.reportsOfKind('R3')].reverse().map((r) => ({
    id: r.id,
    version: r.version,
    formedAt: r.formedAt,
    status: r.status,
  })),
);
const latestReport = store.latestReport('R3');
const previousTown = (latestReport?.payload.townObservations ?? []) as TownObservation[];
const hasNewTownObservation = store.town.observations.some(
  (o) => !previousTown.some((prior) => prior.id === o.id),
);
const previousLife = (latestReport?.payload.evidenceSnapshot ?? latestReport?.payload.observations ?? []) as {
  id: string;
  savedAt?: string;
}[];
const previousLifeById = new Map(previousLife.map((o) => [o.id, o]));
const lifeObservationsChanged =
  store.observations.length !== previousLife.length ||
  store.observations.some((o) => {
    const previous = previousLifeById.get(o.id);
    return !previous || (previous.savedAt !== undefined && previous.savedAt !== o.savedAt);
  });
const openLatest = route.query.latest === '1' || hasNewTownObservation || lifeObservationsChanged;
const selectedId = ref<string>(openLatest ? '' : (latestReport?.id ?? ''));
watch(
  () => route.query.latest,
  (latest) => {
    if (latest === '1') selectedId.value = '';
  },
);

const goals = computed(() => plan.value.goals);

/** 每个目标的回顾数据（草稿来源） */
const goalReviews = computed(() =>
  goals.value.map((g) => {
    const obs = observations.value
      .filter(
        (o) => o.goalId === g.id && o.planId === plan.value.planId && o.planVersion === plan.value.version,
      )
      .sort((a, b) => a.observedAt.localeCompare(b.observedAt));

    const happened = obs.flatMap((o) => o.steps.filter((s) => s.opportunity === 'happened'));
    // R04：完成只数明确完成；帮助方式不参与
    const completed = obs.flatMap((o) => o.steps.filter((s) => isCompleted(s)));
    const independent = obs.flatMap((o) => o.steps.filter((s) => isIndependentComplete(s)));
    const notCompleted = obs.flatMap((o) =>
      o.steps.filter((s) => s.opportunity === 'happened' && s.outcome === 'not-completed'),
    );
    const paused = obs.flatMap((o) =>
      o.steps.filter((s) => s.opportunity === 'happened' && s.outcome === 'paused'),
    );

    // R05：本期记录之间的可比性
    const keys = obs.map((o) => o.conditionsKey);
    const cmp =
      new Set(obs.map(reviewContextKey)).size > 1
        ? {
            comparable: false,
            reason: '活动或步骤版本不同，分开展示。',
            differingFields: ['活动或步骤定义'],
            unknownFields: [],
          }
        : assessComparability(keys);

    /**
     * 复核 05 · 6：本期条件一致 ≠ 可与起点对照。
     * 起点条件目前没有记录（评估资料里没有支持条件），因此 baselineType 恒为 unknown；
     * 只要起点不可对照，就不能声称"可评分"。
     * 保留三值联合类型，是为了将来真正记录起点条件后无需改判断逻辑。
     */
    const baselineType: 'unknown' | 'matched' | 'differed' = 'unknown';
    const baselineCmp = compareToBaseline(keys[keys.length - 1] || '', null);

    // 只有"本期条件一致" 且 "起点条件已知且一致" 才允许有限对照
    const canCompareToBaseline = cmp.comparable && (baselineType as string) === 'matched';
    const scorable = obs.length >= 2 && cmp.comparable && canCompareToBaseline && !!g.gas;

    return {
      goal: g,
      obsCount: obs.length,
      happenedCount: happened.length,
      completedCount: completed.length,
      independentCount: independent.length,
      notCompletedCount: notCompleted.length,
      pausedCount: paused.length,
      cmp,
      baselineCmp,
      baselineType,
      canCompareToBaseline,
      latest: obs[obs.length - 1] || null,
      observations: obs,
      /** 严格：本期一致 + 起点已知且一致 + 有五级定义，才算"可与起点对照" */
      scorable,
      reason: !obs.length
        ? '生活里有机会试一试时，可以为这个目标记一次观察。'
        : !g.gas
          ? '这个目标可以结合生活观察回顾。'
          : !cmp.comparable
            ? cmp.reason
            : !canCompareToBaseline
              ? '本期记录的条件一致。起点的支持条件未记录，本次回顾聚焦这段时间的观察。'
              : '',
    };
  }),
);

/**
 * 九维状态（R15）。
 *
 * 规则：状态只由该领域**实际取得的评估资料**决定，不能因为换了一个报告页面就升级。
 * - 领域内 findings 全为 gap → 仍为 gap
 * - 有 partial → partial
 * - 全部 known → known
 * 本期观察只作为"本期行为记录"补充说明，不提升资料覆盖状态，
 * 因为一条观察不等于补齐了该领域的评估资料。
 */
const domainRows = computed<DomainRow[]>(() =>
  NINE_DOMAINS.map((domain) => {
    const fs = assessment.value.findings.filter((f) => f.domain === domain);
    const relatedObs = observations.value.filter((o) => {
      const g = goals.value.find((goal) => goal.id === o.goalId);
      if (!g) return false;
      return fs.some((f) => g.findingIds.includes(f.id));
    });

    // 没有该领域的评估资料：状态是缺口，观察只列为补充
    if (!fs.length) {
      return {
        domain,
        status: 'gap' as const,
        summary: relatedObs.length ? `相关生活观察 ${relatedObs.length} 条。` : '',
        sources: relatedObs.length ? ['本阶段生活观察'] : [],
      };
    }

    const allGap = fs.every((f) => f.status === 'gap');
    const anyPartial = fs.some((f) => f.status === 'partial' || f.status === 'gap');

    // 全缺口：即使有观察，也仍是缺口
    if (allGap) {
      return {
        domain,
        status: 'gap' as const,
        summary:
          fs.map((f) => f.statement).join(' ') +
          (relatedObs.length ? ` 相关生活观察 ${relatedObs.length} 条。` : ''),
        sources: Array.from(new Set(fs.flatMap((f) => f.sources))),
      };
    }

    return {
      domain,
      status: anyPartial ? ('partial' as const) : ('known' as const),
      summary: fs.map((f) => f.statement).join(' '),
      sources: Array.from(new Set(fs.flatMap((f) => f.sources))),
    };
  }),
);

/** 附录（R15）：保留真实工具名、来源书目与"未施测"状态，不用一句状态覆盖来源 */
const appendix = computed(() => {
  const targets = assessment.value.toolResults;
  return targets.map((tr) => {
    const tool = TOOLS.find((t) => t.id === tr.toolId);
    return {
      id: tr.toolId,
      name: tool ? `${tool.code} ${tool.name}（${tr.version}）` : tr.version,
      source: tool
        ? `来源：${tool.source}${tool.sourceUrl ? ' · ' + tool.sourceUrl : ''}`
        : '来源：见工具选型表',
      note: tr.status === 'valid' && tr.values.length ? tr.note : '参考资料。',
    };
  });
});

/** 统一 view */
const view = computed<ReportView>(() => {
  const profile = child.value;
  const snap = !isExample.value && selectedId.value ? store.reportById(selectedId.value) : null;
  if (snap) return viewFromSnapshot(snap, profile.code);
  const reportBody = {
    simulated: isExample.value,
    childProfile: {
      nickname: profile.nickname,
      age: profile.age,
      interests: [...profile.interests],
      strengths: [...profile.strengths],
      communication: profile.communication,
      sensory: profile.sensory,
    } satisfies ReviewProfile,
    toolSelectionSnapshot: isExample.value
      ? undefined
      : { tools: [...store.selectedTools], chosenAt: store.toolsChosenAt },
    planVersion: plan.value.version,
    totalObservations: observations.value.length,
    townObservations: [...townObservations.value]
      .sort((a, b) => b.observedAt.localeCompare(a.observedAt))
      .map((o) => ({ ...o })),
    goalReviews: goalReviews.value.map((g) => ({
      goalId: g.goal.id,
      goalCode: g.goal.code,
      goalTitle: g.goal.title,
      obsCount: g.obsCount,
      happenedCount: g.happenedCount,
      completedCount: g.completedCount,
      independentCount: g.independentCount,
      notCompletedCount: g.notCompletedCount,
      pausedCount: g.pausedCount,
      scorable: g.scorable,
      reason: g.reason,
      comparability: g.cmp,
      baseline: g.baselineCmp,
      baselineType: g.baselineType,
      canCompareToBaseline: g.canCompareToBaseline,
      gas: g.goal.gas,
      latest: g.latest
        ? {
            observedAt: g.latest.observedAt,
            scene: g.latest.scene,
            observer: g.latest.observer,
            childExperience: g.latest.childExperience,
            experienceSource: g.latest.experienceSource,
            childExpression: g.latest.childExpression,
            steps: g.latest.steps,
          }
        : null,
    })),
    observations: observations.value.map((o) => ({
      id: o.id,
      observedAt: o.observedAt,
      goalId: o.goalId,
      scene: o.scene,
      goalCode: isExample.value
        ? goals.value.find((g) => g.id === o.goalId)?.code
        : store.goalById(o.goalId, o.planVersion)?.code,
      familyBurden: o.familyBurden,
      rushed: o.rushed,
      completed: o.steps.filter((s) => isCompleted(s)).length,
      independent: o.steps.filter((s) => isIndependentComplete(s)).length,
      notCompleted: o.steps.filter((s) => s.opportunity === 'happened' && s.outcome === 'not-completed')
        .length,
      paused: o.steps.filter((s) => s.opportunity === 'happened' && s.outcome === 'paused').length,
    })),
    /**
     * 证据快照（复核 06 · 3）。
     * 报告形成时把本报告实际采用的观察证据整份冻结下来：
     * 来源 id、goal/activity/planVersion、场景、备注与逐步内容。
     * 之后修改或新增观察都不会改变这份快照，调整预览只消费它。
     */
    evidenceSnapshot: observations.value.map((o) => ({
      id: o.id,
      childId: o.childId,
      planId: o.planId,
      goalId: o.goalId,
      activityCode: o.activityCode,
      planVersion: o.planVersion,
      observedAt: o.observedAt,
      savedAt: o.savedAt,
      scene: o.scene,
      note: o.note,
      materials: o.materials,
      visualSupport: o.visualSupport,
      adultResponse: o.adultResponse,
      rushed: o.rushed,
      conditionsKey: o.conditionsKey,
      childExpression: o.childExpression,
      childExperience: o.childExperience,
      experienceSource: o.experienceSource,
      steps: o.steps.map((s) => ({ ...s })),
    })),
  };
  return viewAsDraft({
    kind: 'R3',
    childCode: profile.code,
    dataCutoff: isExample.value ? REVIEW_EXAMPLE_CUTOFF : new Date().toISOString().slice(0, 10),
    preparedBy: isExample.value ? '星伴 · 模拟观察' : '家长（演示）整理',
    domains: domainRows.value,
    gaps: isExample.value ? [] : ['本期回顾依据为生活观察与小城现场记录。'],
    appendix: appendix.value,
    refs: [
      { kind: 'planVersion', id: plan.value.id, version: plan.value.version },
      ...observations.value.map((o) => ({
        kind: isExample.value ? 'simulated-observation' : 'observation',
        id: o.id,
      })),
      ...townObservations.value.map((o) => ({ kind: 'town-observation', id: o.id })),
    ],
    body: {
      ...reportBody,
      highlights: deriveReviewHighlights(reportBody),
    },
  });
});

const body = computed(
  () =>
    view.value.body as {
      childProfile?: ReviewProfile;
      highlights?: ReviewHighlights;
      evidenceSnapshot?: ReviewEvidence[];
      planVersion: number;
      totalObservations: number;
      townObservations?: TownObservation[];
      goalReviews: {
        goalId?: string;
        goalCode: string;
        goalTitle: string;
        obsCount: number;
        happenedCount: number;
        completedCount: number;
        independentCount: number;
        notCompletedCount: number;
        pausedCount: number;
        scorable: boolean;
        reason: string;
        baselineType: 'unknown' | 'matched' | 'differed';
        canCompareToBaseline: boolean;
        comparability: {
          comparable: boolean;
          reason: string;
          unknownFields: string[];
          differingFields: string[];
        };
        baseline: { status: string; note: string };
        gas: { level: number; text: string }[] | null;
        latest: {
          observedAt: string;
          scene: string;
          observer: string;
          childExperience: string;
          experienceSource: string;
          childExpression: string;
          steps: {
            stepIndex: number;
            stepLabel: string;
            opportunity: string;
            outcome: string;
            support: string | null;
            supportNote: string;
          }[];
        } | null;
      }[];
      observations: {
        id: string;
        observedAt: string;
        goalId: string;
        goalCode?: string;
        scene: string;
        familyBurden: string;
        rushed: boolean | null;
        completed: number;
        independent: number;
        notCompleted: number;
        paused: number;
      }[];
    },
);

const highlights = computed(() => body.value.highlights ?? deriveReviewHighlights(body.value));
const sentenceSegmenter =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-CN', { granularity: 'sentence' }) : undefined;
const takeawayItems = computed(() =>
  [
    { title: '用得顺手的支持', disclosure: '查看观察依据', ...highlights.value.support },
    { title: '下次可以怎么调', disclosure: '展开调整说明', ...highlights.value.adjustment },
  ].map((item) => {
    const firstSentence = sentenceSegmenter?.segment(item.text).containing(0)?.segment ?? item.text;
    return { ...item, lead: firstSentence.trim(), detail: item.text.slice(firstSentence.length).trim() };
  }),
);
const stepCharts = computed(() => {
  const report = body.value;
  const titlesByGoal = new Map(report.goalReviews.map((goal) => [goal.goalId, goal.goalTitle]));
  const titlesByCode = new Map(report.goalReviews.map((goal) => [goal.goalCode, goal.goalTitle]));
  const codesByGoal = new Map(
    report.observations.filter((o) => o.goalCode).map((o) => [o.goalId, o.goalCode!]),
  );
  return buildReviewChartSeries(report.evidenceSnapshot ?? [], report.planVersion).map((series) => {
    const goalCode = codesByGoal.get(series.goalId);
    const goalTitle =
      titlesByGoal.get(series.goalId) || (goalCode ? (titlesByCode.get(goalCode) ?? goalCode) : '');
    const activityTitle =
      COURSE_UNITS.find((unit) => unit.code === series.activityCode)?.title ?? series.activityCode;
    return {
      ...series,
      title: [goalTitle, activityTitle].filter(Boolean).join(' · '),
    };
  });
});
const recentObservations = computed(() => {
  const evidenceById = new Map(body.value.evidenceSnapshot?.map((o) => [o.id, o]));
  return [...body.value.observations]
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt))
    .map((o) => ({ ...o, note: evidenceById.get(o.id)?.note }));
});

function selectVersion(id: string) {
  selectedId.value = id;
}
function backToDraft() {
  selectedId.value = '';
}

function formVersion() {
  if (isExample.value) return;
  formError.value = '';
  const version = (store.reportsOfKind('R3').length || 0) + 1;
  const src = view.value;
  const ok = store.addReport({
    id: 'R3-v' + version + '-' + Date.now(),
    kind: 'R3',
    version,
    childId: child.value.id,
    formedAt: new Date().toISOString().slice(0, 10),
    dataCutoff: src.dataCutoff,
    preparedBy: '家长（演示）整理',
    status: 'formed',
    refs: src.refs,
    payload: {
      domains: src.domains,
      gaps: src.gaps,
      appendix: src.appendix,
      ...src.body,
    },
  });
  if (!ok) {
    formError.value = store.saveState.error || '本地保存失败，没有形成版本。';
    return;
  }
  const newest = store.reportsOfKind('R3')[store.reportsOfKind('R3').length - 1];
  selectedId.value = newest.id;
  formed.value = true;
  setTimeout(() => {
    formed.value = false;
  }, 3600);
}
</script>

<template>
  <BackButton :to="{ name: 'records' }" class="report-back">生活记录</BackButton>
  <ReportShell
    :view="view"
    title="阶段回顾与支持调整报告"
    :subtitle="
      (body.childProfile?.nickname || view.childCode) +
      (body.planVersion == null ? '' : ' · 支持计划第 ' + body.planVersion + ' 版')
    "
    :data-label="isExample ? '模拟观察' : undefined"
    concise-header
    :versions="isExample ? undefined : versions"
    :selected-id="selectedId"
    @select="selectVersion"
  >
    <div class="no-print row review-actions">
      <BackButton v-if="isExample" :to="{ path: route.path, query: reportQuery }">返回我的回顾</BackButton>
      <template v-else>
        <button v-if="!view.isDraft" type="button" class="small" @click="backToDraft">
          切回整理中的最新内容
        </button>
        <button v-else type="button" class="primary small" @click="formVersion">形成 R3 版本</button>
        <RouterLink to="/records/adjust" class="btn small">看调整预览</RouterLink>
        <RouterLink :to="{ path: route.path, query: exampleQuery }" class="btn small"
          >查看模拟报告</RouterLink
        >
      </template>
    </div>

    <p v-if="formed && !isExample" class="alert ok no-print">
      已形成 R3 v{{ view.version }}。之后新增观察不会改写这份快照。
    </p>
    <div v-if="formError && !isExample" class="alert danger no-print">{{ formError }} 没有形成版本。</div>

    <ReviewReportOverview
      :profile="body.childProfile"
      :child-code="view.childCode"
      :observation-count="body.totalObservations"
      :simulated="isExample"
      :town-count="body.townObservations?.length ?? 0"
      :goal-count="body.goalReviews.length"
    />

    <section class="sec" aria-labelledby="review-takeaways-heading">
      <h2 id="review-takeaways-heading">本期回顾</h2>
      <div v-if="body.totalObservations || body.townObservations?.length" class="review-quick-read">
        <div v-for="item in takeawayItems" :key="item.title" class="review-takeaway">
          <h3>{{ item.title }}</h3>
          <p>{{ item.lead }}</p>
          <details v-if="item.detail || item.evidence" class="review-inline-details">
            <summary>{{ item.disclosure }}</summary>
            <p v-if="item.detail">{{ item.detail }}</p>
            <p v-if="item.evidence" class="review-evidence-caption">{{ item.evidence }}</p>
          </details>
        </div>
      </div>
      <div class="review-changes">
        <h3 v-if="body.totalObservations || body.townObservations?.length">这段时间的变化</h3>
        <div v-if="stepCharts.length" class="review-step-charts">
          <ReviewStepChart
            v-for="chart in stepCharts"
            :key="chart.key"
            :title="chart.title"
            :records="chart.records"
            :total-count="chart.totalCount"
            :comparable="chart.comparable"
            :simulated="isExample"
          />
        </div>
        <template v-else>
          <p>{{ highlights.change.text }}</p>
          <p v-if="highlights.change.evidence" class="review-evidence-caption">
            {{ highlights.change.evidence }}
          </p>
        </template>
      </div>
    </section>

    <section class="sec" aria-labelledby="review-observations-heading">
      <h2 id="review-observations-heading">{{ isExample ? '模拟观察记录' : '生活观察记录' }}</h2>
      <ul v-if="recentObservations.length" class="review-observations">
        <li v-for="o in recentObservations" :key="o.id">
          <div class="review-observation-time">
            <time>{{ o.observedAt }}</time>
            <span v-if="isExample">模拟观察</span>
          </div>
          <div class="review-observation-copy">
            <h3>
              {{ o.scene || '生活观察'
              }}<span v-if="o.goalCode" class="review-evidence-caption"> · {{ o.goalCode }}</span>
            </h3>
            <p v-if="o.note">{{ isExample ? o.note.replace(/^模拟观察。/, '') : o.note }}</p>
            <details class="review-inline-details">
              <summary>
                完成 {{ o.completed }} 步<span v-if="o.notCompleted"> · 未做完 {{ o.notCompleted }} 步</span
                ><span v-if="o.paused"> · 暂停 {{ o.paused }} 步</span> · 记录细项
              </summary>
              <p class="review-evidence-caption">
                无额外提示 {{ o.independent }} 步<span v-if="o.familyBurden !== 'unknown'">
                  · 家庭负担
                  {{
                    o.familyBurden === 'none' ? '无' : o.familyBurden === 'light' ? '有一点' : '明显'
                  }}</span
                >
              </p>
            </details>
          </div>
        </li>
      </ul>
      <p v-else class="small muted">在生活记录里保存观察后，具体经过会汇总在这里。</p>
      <template v-if="body.townObservations?.length">
        <h3>小城现场记录</h3>
        <ul class="town-evidence">
          <li v-for="o in body.townObservations" :key="o.id">
            <strong>{{ o.observedAt }} · {{ o.title }}</strong>
            <p v-if="o.destination || o.contact" class="small">
              {{ [o.destination, o.contact].filter(Boolean).join(' · ') }}
            </p>
            <p v-if="o.phrase" class="small">当时用的卡片「{{ o.phrase }}」</p>
            <p class="small">{{ o.support }} · {{ o.note }}</p>
          </li>
        </ul>
      </template>
    </section>

    <section class="sec">
      <h2>逐个目标回顾</h2>
      <div v-for="gr in body.goalReviews" :key="gr.goalCode" class="goal-review">
        <div class="row between" style="align-items: flex-start">
          <div>
            <h3 style="font-size: var(--fs-h3)">{{ gr.goalCode }} · {{ gr.goalTitle }}</h3>
            <p v-if="gr.obsCount" class="review-evidence-caption">
              {{ gr.obsCount }} 条观察 · 明确完成 {{ gr.completedCount }} 步<span v-if="gr.independentCount">
                · 无额外提示 {{ gr.independentCount }} 步</span
              ><span v-if="gr.pausedCount"> · 暂停 {{ gr.pausedCount }} 步</span>
            </p>
            <p v-else class="review-evidence-caption">生活里有合适的机会时，可以记一次观察。</p>
          </div>
          <span v-if="gr.scorable" class="badge ok">可与起点对照</span>
        </div>

        <details v-if="gr.obsCount" class="review-inline-details goal-breakdown">
          <summary>查看逐步记录与对照条件</summary>
          <p class="review-evidence-caption">
            出现机会 {{ gr.happenedCount }} 次 · 未做完 {{ gr.notCompletedCount }} 步
          </p>
          <p v-if="gr.reason" class="small muted">{{ gr.reason }}</p>

          <!-- R05：可比性明确展示 -->
          <div class="cmp-block" :class="gr.comparability.comparable ? 'cmp-ok' : 'cmp-warn'">
            <strong class="small">条件可比性</strong>
            <p class="small" style="margin: 2px 0 0">{{ gr.comparability.reason }}</p>
            <ul v-if="gr.comparability.unknownFields.length" class="plain" style="margin: 6px 0 0">
              <li v-for="f in gr.comparability.unknownFields" :key="f" class="small">
                本期未记录的条件：{{ f }}
              </li>
            </ul>
            <ul v-if="gr.comparability.differingFields.length" class="plain" style="margin: 6px 0 0">
              <li v-for="d in gr.comparability.differingFields" :key="d" class="small">{{ d }}</li>
            </ul>
          </div>

          <!-- 与评估起点对照 -->
          <div class="cmp-block" :class="gr.baseline.status === 'matches-baseline' ? 'cmp-ok' : 'cmp-warn'">
            <strong class="small">与评估起点的对照</strong>
            <p class="small" style="margin: 2px 0 0">{{ gr.baseline.note }}</p>
          </div>

          <!-- 只显示计数与观察原文，不自动从一次观察推等级 -->
          <div v-if="gr.latest" class="latest-obs">
            <h4 class="small" style="font-weight: 600">最近一条观察（原文）</h4>
            <p class="small muted" style="margin: 2px 0">
              {{ gr.latest.observedAt }} · {{ gr.latest.scene }} · 记录人 {{ gr.latest.observer }}
            </p>
            <table class="data" style="margin-top: 6px">
              <thead>
                <tr>
                  <th>步骤</th>
                  <th>机会</th>
                  <th>结果</th>
                  <th>帮助方式</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="s in gr.latest.steps" :key="s.stepIndex">
                  <td class="small">{{ s.stepIndex + 1 }}. {{ s.stepLabel }}</td>
                  <td class="small">
                    {{
                      s.opportunity === 'happened'
                        ? '发生了'
                        : s.opportunity === 'no-opportunity'
                          ? '没发生机会'
                          : '未观察'
                    }}
                  </td>
                  <td class="small">
                    <span v-if="s.opportunity !== 'happened'" class="muted">—</span>
                    <template v-else>{{ OUTCOME_LABEL[s.outcome as keyof typeof OUTCOME_LABEL] }}</template>
                  </td>
                  <td class="small">
                    <span v-if="s.opportunity === 'happened' && s.support">
                      {{ SUPPORT_LABEL[s.support as keyof typeof SUPPORT_LABEL] }}
                      <span v-if="s.support === 'mixed'" class="muted">（{{ s.supportNote }}）</span>
                    </span>
                    <span v-else class="muted">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <p class="small" style="margin: 6px 0 0">
              孩子体验：{{ EXPERIENCE_LABEL[gr.latest.childExperience as keyof typeof EXPERIENCE_LABEL] }}
              <span class="muted"
                >（{{
                  gr.latest.experienceSource === 'child'
                    ? '孩子自己说'
                    : gr.latest.experienceSource === 'adult'
                      ? '成人转述'
                      : '观察推测'
                }}）</span
              >
            </p>
            <p v-if="gr.latest.childExpression" class="small" style="margin: 2px 0 0">
              孩子表达：{{ gr.latest.childExpression }}
            </p>
          </div>
        </details>
      </div>
    </section>

    <details class="sec review-reference">
      <summary>九个领域的评估资料</summary>
      <CoverageChart :rows="view.domains" />
    </details>

    <details v-if="view.gaps.length" class="sec">
      <summary>报告形成时的资料说明</summary>
      <ul class="plain">
        <li v-for="g in view.gaps" :key="g" class="small">{{ g }}</li>
      </ul>
    </details>

    <details class="sec">
      <summary>来源与工具附录</summary>
      <table class="data">
        <thead>
          <tr>
            <th>工具</th>
            <th>来源/状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in view.appendix" :key="a.id">
            <td class="small">{{ a.name }}</td>
            <td class="small">
              {{ a.source }}<br /><span class="muted">{{ a.note }}</span>
            </td>
          </tr>
          <tr v-if="!view.appendix.length">
            <td colspan="2" class="small muted">本版本没有登记附录。</td>
          </tr>
        </tbody>
      </table>
    </details>
  </ReportShell>
</template>

<style scoped>
.report-back {
  margin-bottom: 5px;
}
.review-actions {
  gap: 8px;
  margin-bottom: 12px;
}
.review-actions .btn {
  text-decoration: none;
}
.review-quick-read {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 245px), 1fr));
  gap: 1px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--border);
}
.review-takeaway {
  min-width: 0;
  padding: 14px 16px;
  background: var(--card);
  break-inside: avoid;
}
.review-takeaway:first-child {
  border-radius: var(--r-sm) 0 0 var(--r-sm);
}
.review-takeaway:last-child {
  border-radius: 0 var(--r-sm) var(--r-sm) 0;
  background: var(--bg-sunk);
}
.review-quick-read + .review-changes {
  margin-top: var(--sp-5);
}
.review-changes > h3 {
  margin: 0 0 var(--sp-2);
}
.review-changes > p {
  margin: 0;
}
.review-step-charts {
  display: grid;
  min-width: 0;
  gap: 16px;
}
.review-step-charts > * + * {
  padding-top: 16px;
  border-top: 1px solid var(--border);
}
.review-observations > li + li {
  border-top: 1px solid var(--border);
}
.review-takeaway h3,
.review-observation-copy h3,
.review-changes h3 {
  font-size: var(--fs-body);
}
.review-takeaway h3,
.review-observation-copy h3 {
  margin: 0;
}
.review-takeaway p,
.review-observation-copy p {
  margin: 4px 0 0;
  overflow-wrap: anywhere;
}
.review-inline-details {
  margin-top: 2px;
}
.review-inline-details > summary {
  width: fit-content;
  max-width: 100%;
  min-height: 36px;
  padding-block: 6px;
  cursor: pointer;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  overflow-wrap: anywhere;
}
.review-inline-details > p {
  margin: 4px 0 0;
}
.review-evidence-caption {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.review-observations {
  list-style: none;
  padding: 0;
  margin: 0;
}
.review-observations > li {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: 4px 14px;
  padding: 12px 0;
  break-inside: avoid;
}
.review-observation-time {
  display: flex;
  flex-direction: column;
  gap: 2px 10px;
}
.review-observation-time time {
  color: var(--fg);
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.review-observation-time span {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
@media (max-width: 750px) {
  .review-quick-read {
    grid-template-columns: minmax(0, 1fr);
  }
  .review-takeaway:first-child {
    border-radius: var(--r-sm) var(--r-sm) 0 0;
  }
  .review-takeaway:last-child {
    border-radius: 0 0 var(--r-sm) var(--r-sm);
  }
  .review-observations > li {
    grid-template-columns: minmax(0, 1fr);
  }
  .review-observation-time {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: baseline;
  }
}
.town-evidence {
  padding-left: 1.4em;
  overflow-wrap: anywhere;
}
.town-evidence li {
  padding-block: 6px;
  break-inside: avoid;
}
.town-evidence p {
  margin: 4px 0;
  white-space: pre-wrap;
}
.goal-review {
  padding-block: 10px;
}
.goal-review + .goal-review {
  border-top: 1px solid var(--border);
}
.goal-review h3 {
  margin: 0;
}
.goal-review .review-evidence-caption {
  margin: 3px 0 0;
}
.review-reference[open] > summary {
  margin-bottom: var(--sp-3);
}
.latest-obs {
  background: var(--bg-sunk);
  border-radius: var(--r-sm);
  padding: var(--sp-3);
  margin-top: var(--sp-3);
}
.cmp-block {
  border-radius: var(--r-sm);
  padding: var(--sp-3);
  margin: 10px 0;
  border: 1px solid var(--border);
}
.cmp-ok {
  background: var(--ok-tint);
  border-color: var(--ok-line);
}
.cmp-warn {
  background: var(--warn-tint);
  border-color: var(--warn-line);
}
</style>
