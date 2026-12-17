<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { useDemo } from '../stores/demo';
import { cardByCode, PLAN_ACTIVITY_ART } from '../data/courses';
import {
  DEMO_ASSESSMENT,
  type AssessmentFinding,
  type Child,
  type Goal,
  type ToolResult,
} from '../data/demo';
import { NINE_DOMAINS, TOOLS, toolById } from '../data/tools';
import { FAMILY_FINDING_PREFIX, familyObservationById } from '../data/familyObservations';
import { familyFindingAnswers } from '../lib/supportPlan';
import ReportShell from '../components/ReportShell.vue';
import Icon from '../ui/Icon.vue';
import type { DomainRow } from '../lib/charts';
import { viewFromSnapshot, viewAsDraft, type ReportView } from '../lib/reportView';

const store = useDemo();
const child = computed(() => store.child);
const plan = computed(() => store.plan);
const assessment = computed(() => store.assessment);
const formed = ref(false);
const formError = ref('');

const versions = computed(() =>
  [...store.reportsOfKind('R2')].reverse().map((r) => ({
    id: r.id,
    version: r.version,
    formedAt: r.formedAt,
    status: r.status,
  })),
);
const selectedId = ref(useRoute().query.view === 'latest' ? '' : (store.latestReport('R2')?.id ?? ''));

const domains = computed<DomainRow[]>(() =>
  NINE_DOMAINS.map((domain) => {
    const findings = store.assessment.findings.filter((finding) => finding.domain === domain);
    if (!findings.length) return { domain, status: 'gap' as const, summary: '', sources: [] };
    const allGap = findings.every((finding) => finding.status === 'gap');
    const hasGapOrPartial = findings.some((finding) => finding.status !== 'known');
    return {
      domain,
      status: allGap ? ('gap' as const) : hasGapOrPartial ? ('partial' as const) : ('known' as const),
      summary: findings.map((finding) => finding.statement).join(' '),
      sources: Array.from(new Set(findings.flatMap((finding) => finding.sources))),
    };
  }),
);

const appendix = computed<ReportView['appendix']>(() =>
  TOOLS.filter(
    (tool) =>
      store.assessment.toolResults.some((r) => r.toolId === tool.id) ||
      store.assessment.introOnlyTools.includes(tool.id) ||
      tool.id === 'T09' ||
      tool.id === 'X01',
  ).map((tool) => {
    const result = store.assessment.toolResults.find((r) => r.toolId === tool.id);
    const useNote = result
      ? result.note
      : store.assessment.introOnlyTools.includes(tool.id)
        ? '工具参考。'
        : tool.id === 'T09'
          ? '先约定目标的五级表现，再结合生活观察回顾。'
          : '来源为示例访谈与观察记录。';
    return {
      id: tool.id,
      name: tool.fullName,
      source: [tool.source, tool.version, tool.sourceUrl].filter(Boolean).join('；'),
      note: useNote + ' ' + tool.statusNote,
    };
  }),
);

const planFindings = computed(() => {
  if (plan.value.assessmentBasis) return plan.value.assessmentBasis.findings;
  const matchesPlan = (id: string, version?: number) =>
    id === plan.value.assessmentId && version === plan.value.assessmentVersion;
  if (matchesPlan(assessment.value.id, assessment.value.version)) return assessment.value.findings;

  const report = [...store.reportsOfKind('R1')]
    .reverse()
    .find((entry) => entry.refs.some((ref) => ref.kind === 'assessment' && matchesPlan(ref.id, ref.version)));
  if (Array.isArray(report?.payload.findings)) return report.payload.findings as AssessmentFinding[];
  return matchesPlan(DEMO_ASSESSMENT.id, DEMO_ASSESSMENT.version) ? DEMO_ASSESSMENT.findings : [];
});

// 报告阅读、保存、打印和下载均使用同一份视图。已保存报告只读自己的内容。
const view = computed<ReportView>(() => {
  const snapshot = selectedId.value ? store.reportById(selectedId.value) : null;
  if (snapshot?.kind === 'R2') return viewFromSnapshot(snapshot, child.value.code);
  return viewAsDraft({
    kind: 'R2',
    childCode: child.value.code,
    dataCutoff: store.assessment.dataCutoff,
    preparedBy: plan.value.assessmentBasis ? '家长填写与确认' : '家长与实施者共同整理（演示）',
    domains: domains.value,
    gaps: [
      ...store.assessment.gaps,
      '当前计划以家庭场景为主，有需要时可以和老师讨论学校场景。',
      '目标起点依据家庭生活观察。',
    ],
    appendix: appendix.value,
    refs: [
      { kind: 'planVersion', id: plan.value.id, version: plan.value.version },
      { kind: 'assessment', id: plan.value.assessmentId, version: plan.value.assessmentVersion },
      ...(plan.value.fromObservationId ? [{ kind: 'observation', id: plan.value.fromObservationId }] : []),
    ],
    body: {
      toolSelectionSnapshot: { tools: [...store.selectedTools], chosenAt: store.toolsChosenAt },
      childProfile: {
        nickname: child.value.nickname,
        age: child.value.age,
        strengths: child.value.strengths,
        interests: child.value.interests,
        communication: child.value.communication,
        sensory: child.value.sensory,
        familyConcern: child.value.familyConcern,
      },
      assessmentContext: {
        version: assessment.value.version,
        toolResults: assessment.value.toolResults.filter(
          (result) => result.status === 'valid' && result.values.length,
        ),
        familyForms: assessment.value.findings
          .filter((finding) => finding.status !== 'gap' && finding.id.startsWith(FAMILY_FINDING_PREFIX))
          .map((finding) => finding.id.slice(FAMILY_FINDING_PREFIX.length)),
      },
      planVersion: plan.value.version,
      formedAt: plan.value.formedAt,
      reason: plan.value.reason,
      fromReportId: plan.value.fromReportId,
      packingSteps: plan.value.packingSteps,
      goals: plan.value.goals.map((goal) => ({
        id: goal.id,
        state: goal.state,
        code: goal.code,
        title: goal.title,
        observable: goal.observable,
        baseline: goal.baseline,
        supports: goal.supports,
        wish: goal.wish,
        adultResponse: goal.adultResponse,
        observeHow: goal.observeHow,
        reviewPlan: goal.reviewPlan,
        activityCodes: goal.activityCodes,
        findingIds: goal.findingIds,
        gas: goal.gas,
      })),
      findings: planFindings.value,
      versions: store.planVersions.map((version) => ({
        version: version.version,
        formedAt: version.formedAt,
        reason: version.reason,
        fromReportId: version.fromReportId,
      })),
    },
  });
});

type ReportGoal = Pick<
  Goal,
  | 'code'
  | 'title'
  | 'observable'
  | 'baseline'
  | 'supports'
  | 'wish'
  | 'adultResponse'
  | 'observeHow'
  | 'reviewPlan'
  | 'activityCodes'
  | 'findingIds'
> &
  Partial<Pick<Goal, 'id' | 'state' | 'gas'>>;

const body = computed(
  () =>
    view.value.body as {
      childProfile?: Pick<
        Child,
        'nickname' | 'age' | 'strengths' | 'interests' | 'communication' | 'sensory' | 'familyConcern'
      >;
      assessmentContext?: { version: number; toolResults: ToolResult[]; familyForms?: string[] };
      planVersion?: number;
      formedAt?: string;
      reason?: string;
      packingSteps?: string[];
      goals?: ReportGoal[];
      findings?: AssessmentFinding[];
    },
);
const profile = computed(() => body.value.childProfile);
const profileNotes = computed(() =>
  (body.value.findings ?? []).filter(
    (finding) => finding.domain === '优势兴趣与偏好' && finding.status !== 'gap' && finding.statement.trim(),
  ),
);
const scoredTools = computed(() =>
  [...(body.value.assessmentContext?.toolResults ?? [])]
    .reverse()
    .sort((a, b) => b.filledAt.localeCompare(a.filledAt))
    .filter(
      (result, index, ordered) =>
        ordered.findIndex((candidate) => candidate.toolId === result.toolId) === index,
    )
    .map((result) => ({ ...result, name: toolById(result.toolId)?.name || result.version })),
);
const planRef = computed(() => view.value.refs.find((reference) => reference.kind === 'planVersion'));
const planNumber = computed(() => body.value.planVersion ?? planRef.value?.version);
const assessmentVersion = computed(
  () => view.value.refs.find((reference) => reference.kind === 'assessment')?.version,
);
const isCurrentPlan = computed(
  () => planRef.value?.id === plan.value.id && planNumber.value === plan.value.version,
);
const goalCards = computed(() =>
  (body.value.goals ?? []).map((goal) => {
    const liveGoal =
      isCurrentPlan.value && goal.state !== 'paused' && goal.state !== 'ended'
        ? plan.value.goals.find(
            (item) => item.state === 'active' && (goal.id ? item.id === goal.id : item.code === goal.code),
          )
        : undefined;
    const context = liveGoal ? { goalId: liveGoal.id, planVersion: String(plan.value.version) } : undefined;
    const activities = (goal.activityCodes ?? []).flatMap((code) => {
      const activity = cardByCode(code);
      return activity
        ? [
            {
              code,
              title: activity.title,
              to: {
                name: 'course-card',
                params: { code },
                query: liveGoal?.activityCodes.includes(code) ? context : undefined,
              },
            },
          ]
        : [];
    });
    const image = activities[0] ? PLAN_ACTIVITY_ART[activities[0].code] : undefined;
    return { goal, activities, image, observationTo: context && { name: 'record-new', query: context } };
  }),
);

const guide = [
  { key: 'supports', title: '提前准备', icon: 'plan' },
  { key: 'adultResponse', title: '当场怎么帮', icon: 'support' },
  { key: 'observeHow', title: '做完记什么', icon: 'record' },
] as const;

const basisFindings = computed(() => {
  const ids = new Set((body.value.goals ?? []).flatMap((goal) => goal.findingIds ?? []));
  return (body.value.findings ?? []).filter(
    (finding) => ids.has(finding.id) && finding.status !== 'gap' && finding.statement.trim(),
  );
});

function evidenceSentence(statement: string, observable: string) {
  const sentences = statement
    .split(/(?<=[。！？])|\r?\n/u)
    .map((part) => part.trim())
    .filter(Boolean);
  const step = observable.match(/第\s*\d+\s*步[（(]([^）)]+)[）)]/)?.[1];
  return (step && sentences.find((sentence) => sentence.includes(step))) || sentences[0];
}

function evidenceSource(finding: AssessmentFinding) {
  const form = finding.id.startsWith(FAMILY_FINDING_PREFIX)
    ? familyObservationById(finding.id.slice(FAMILY_FINDING_PREFIX.length))
    : undefined;
  if (form) return '家长观察 · ' + form.title;
  return [
    ...new Set(
      finding.sources
        .map((source) => {
          const project = source.match(/^X01\s+([^（(]+)/)?.[1].trim();
          if (project) return '童屿同行' + project;
          const tool = source.match(/^T\d{2}\b/)?.[0];
          return (tool && toolById(tool)?.name) || source.split('（', 1)[0].trim();
        })
        .filter(Boolean),
    ),
  ].join('、');
}

const basisGoals = computed(() =>
  (body.value.goals ?? [])
    .map((goal) => ({
      ...goal,
      evidence: basisFindings.value
        .filter((finding) => goal.findingIds?.includes(finding.id))
        .slice(0, 2)
        .map((finding) => ({
          id: finding.id,
          domain: finding.domain,
          source: evidenceSource(finding),
          sentence:
            familyFindingAnswers(finding).slice(0, 2).join('。') ||
            evidenceSentence(finding.statement, goal.observable ?? ''),
        })),
    }))
    .filter((goal) => goal.baseline || goal.wish || goal.evidence.length),
);
const assessmentTools = computed(() => {
  const sources = basisFindings.value.flatMap((finding) => finding.sources);
  const tools: { name: string; type: string }[] = [];
  if (sources.some((source) => /^X01\b/.test(source))) {
    tools.push({ name: '童屿同行基础访谈与情境观察', type: '访谈与观察' });
  }
  if (sources.some((source) => /^(?:星伴|童屿同行)自编辅助选择/.test(source))) {
    tools.push({ name: '童屿同行自编辅助选择', type: '兴趣偏好' });
  }
  const familyForms = new Set([
    ...(body.value.assessmentContext?.familyForms ?? []),
    ...basisFindings.value
      .filter((finding) => finding.id.startsWith(FAMILY_FINDING_PREFIX))
      .map((finding) => finding.id.slice(FAMILY_FINDING_PREFIX.length)),
  ]);
  for (const id of familyForms) {
    const form = familyObservationById(id);
    if (form) tools.push({ name: form.title, type: '家长观察' });
  }
  return tools.concat(scoredTools.value.map((tool) => ({ name: tool.name, type: '问卷' })));
});
const usesGoalScale = computed(() => (body.value.goals ?? []).some((goal) => goal.gas?.length));

function supportLines(text: string) {
  return text
    .split('；')
    .map((part) => part.trim())
    .filter(Boolean);
}

function jumpTo(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'start' });
}

function selectVersion(id: string) {
  selectedId.value = id;
}
function backToDraft() {
  selectedId.value = '';
}

function formVersion() {
  formError.value = '';
  const version = store.reportsOfKind('R2').length + 1;
  const source = view.value;
  const ok = store.addReport({
    id: 'R2-v' + version + '-' + Date.now(),
    kind: 'R2',
    version,
    childId: child.value.id,
    formedAt: new Date().toISOString().slice(0, 10),
    dataCutoff: source.dataCutoff,
    preparedBy: source.preparedBy,
    status: 'formed',
    refs: source.refs,
    payload: {
      domains: source.domains,
      gaps: source.gaps,
      appendix: source.appendix,
      ...source.body,
    },
  });
  if (!ok) {
    formError.value = '这版报告暂未保存成功，请再试一次。';
    return;
  }
  selectedId.value = store.latestReport('R2')?.id ?? '';
  formed.value = true;
  setTimeout(() => {
    formed.value = false;
  }, 3600);
}
</script>

<template>
  <ReportShell
    :view="view"
    title="个别化支持计划报告"
    :subtitle="
      (profile?.nickname || child.nickname) +
      (planNumber == null ? '' : ' · 支持计划第 ' + planNumber + ' 版')
    "
    concise-header
    :versions="versions"
    :selected-id="selectedId"
    @select="selectVersion"
  >
    <div class="r2-toolbar no-print">
      <button v-if="view.isDraft" type="button" @click="formVersion">保存这版报告</button>
      <button v-else type="button" @click="backToDraft">看当前计划</button>
      <p v-if="formed" class="r2-saved" role="status">已保存第 {{ view.version }} 版报告</p>
      <p v-if="formError" class="r2-error" role="alert">{{ formError }}</p>
      <button type="button" class="r2-guide-jump" aria-controls="r2-guide" @click="jumpTo('r2-guide')">
        在家怎么帮 <Icon name="arrow" :size="15" />
      </button>
    </div>

    <div class="r2-overview">
      <section class="r2-profile" aria-labelledby="r2-profile-title">
        <header class="r2-overview-heading">
          <h2 id="r2-profile-title"><Icon name="profile" :size="19" /> 孩子资料</h2>
          <span v-if="profile?.age" class="r2-age">{{ profile.age }} 岁</span>
        </header>
        <div v-if="profile" class="r2-overview-copy">
          <div v-if="profile.interests.length" class="r2-interests">
            <span class="r2-field-label">喜欢</span>
            <ul aria-label="孩子的兴趣">
              <li v-for="interest in profile.interests" :key="interest">{{ interest }}</li>
            </ul>
          </div>
          <dl class="r2-profile-fields">
            <div v-if="profile.strengths.length">
              <dt>优势</dt>
              <dd>{{ profile.strengths.join('、') }}</dd>
            </div>
            <div v-if="profile.communication">
              <dt>表达方式</dt>
              <dd>{{ profile.communication }}</dd>
            </div>
            <div v-if="profile.sensory">
              <dt>感官偏好</dt>
              <dd>{{ profile.sensory }}</dd>
            </div>
            <div v-if="profile.familyConcern && !basisGoals.some((goal) => goal.wish)">
              <dt>家里关心</dt>
              <dd>{{ profile.familyConcern }}</dd>
            </div>
          </dl>
        </div>
        <div v-else class="r2-overview-copy">
          <p class="r2-meta">档案代号 {{ view.childCode }}</p>
          <p v-for="note in profileNotes" :key="note.id" class="r2-profile-note">{{ note.statement }}</p>
        </div>
      </section>

      <section
        v-if="assessmentTools.length || assessmentVersion != null || usesGoalScale"
        class="r2-assessment"
        aria-labelledby="r2-assessment-title"
      >
        <header class="r2-overview-heading">
          <h2 id="r2-assessment-title"><Icon name="chart" :size="19" /> 评估工具</h2>
        </header>
        <div class="r2-overview-copy">
          <ul v-if="assessmentTools.length" class="r2-tool-list" aria-label="用过的评估工具">
            <li v-for="tool in assessmentTools" :key="tool.name">
              <strong>{{ tool.name }}</strong
              ><span>{{ tool.type }}</span>
            </li>
          </ul>
          <dl class="r2-assessment-fields">
            <div v-if="assessmentVersion != null">
              <dt>计划参考</dt>
              <dd>儿童综合评估第 {{ assessmentVersion }} 版</dd>
            </div>
            <div v-if="usesGoalScale">
              <dt>回顾方法</dt>
              <dd>目标达成评定法（GAS）</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>

    <section id="r2-guide" class="r2-guide" aria-labelledby="r2-guide-title" tabindex="-1">
      <header class="r2-guide-heading">
        <h2 id="r2-guide-title">在家怎么帮</h2>
        <nav v-if="goalCards.length > 1" class="r2-jump no-print" aria-label="直达支持目标">
          <button
            v-for="({ goal }, index) in goalCards"
            :key="goal.code"
            type="button"
            :aria-controls="'r2-goal-' + index"
            @click="jumpTo('r2-goal-' + index)"
          >
            {{ goal.title.split('：', 1)[0] }} <Icon name="arrow" :size="15" />
          </button>
        </nav>
      </header>
      <p v-if="!goalCards.length" class="r2-empty">这版还没有列出支持目标。</p>

      <article
        v-for="({ goal, activities, image, observationTo }, index) in goalCards"
        :id="'r2-goal-' + index"
        :key="goal.code"
        class="r2-goal"
        tabindex="-1"
        :aria-labelledby="'r2-goal-name-' + index"
      >
        <header class="r2-goal-heading" :class="{ 'with-scene': image }">
          <div>
            <h3 :id="'r2-goal-name-' + index">{{ goal.title }}</h3>
            <p v-if="goal.observable">{{ goal.observable }}</p>
            <p v-if="goal.state === 'paused' || goal.state === 'ended'" class="r2-goal-status">
              {{ goal.state === 'paused' ? '目标已暂停' : '目标已结束' }}
            </p>
          </div>
          <img
            v-if="image"
            :src="image"
            alt=""
            width="1536"
            height="1024"
            :loading="index === 0 ? 'eager' : 'lazy'"
          />
        </header>

        <div class="r2-steps">
          <template v-for="step in guide" :key="step.key">
            <section v-if="goal[step.key]" class="r2-step" :data-step="step.key">
              <h4><Icon :name="step.icon" :size="19" /> {{ step.title }}</h4>
              <p v-for="(line, lineIndex) in supportLines(goal[step.key])" :key="lineIndex">{{ line }}</p>
            </section>
          </template>
        </div>

        <p v-if="goal.reviewPlan" class="r2-review">
          <Icon name="chart" :size="18" />
          <span><strong>什么时候回顾</strong> {{ goal.reviewPlan }}</span>
        </p>

        <div v-if="activities.length || observationTo" class="r2-goal-actions no-print">
          <span v-if="activities.length" class="r2-activity-label">活动做法</span>
          <RouterLink
            v-for="activity in activities"
            :key="activity.code"
            :to="activity.to"
            class="r2-activity-link"
            data-pet-avoid
            ><Icon name="course" :size="17" /> {{ activity.title }} <Icon name="arrow" :size="15"
          /></RouterLink>
          <RouterLink v-if="observationTo" :to="observationTo" class="r2-record-link" data-pet-avoid>
            <Icon name="edit" :size="17" /> 记一次观察
          </RouterLink>
        </div>
      </article>
    </section>

    <div class="r2-context">
      <section v-if="body.packingSteps?.length" class="r2-routine" aria-labelledby="r2-routine-title">
        <h2 id="r2-routine-title"><Icon name="course" :size="19" /> 出门准备顺序</h2>
        <ol>
          <li v-for="(step, index) in body.packingSteps" :key="index">{{ step }}</li>
        </ol>
      </section>

      <section
        v-if="basisGoals.length || body.reason || assessmentVersion != null"
        class="r2-basis"
        aria-labelledby="r2-basis-title"
      >
        <h2 id="r2-basis-title"><Icon name="plan" :size="20" /> 计划形成依据</h2>
        <div v-if="body.reason || body.formedAt" class="r2-plan-summary">
          <p v-if="body.reason">{{ body.reason }}</p>
          <time v-if="body.formedAt" :datetime="body.formedAt" class="r2-meta">{{ body.formedAt }} 制定</time>
        </div>

        <div v-if="basisGoals.length" class="r2-origins">
          <article v-for="goal in basisGoals" :key="goal.code" class="r2-origin">
            <h3>{{ goal.title }}</h3>
            <dl v-if="goal.baseline || goal.wish" class="r2-origin-fields">
              <div v-if="goal.baseline" class="r2-origin-start">
                <dt><Icon name="record" :size="16" /> 起点</dt>
                <dd>{{ goal.baseline }}</dd>
              </div>
              <div v-if="goal.wish" class="r2-origin-wish">
                <dt><Icon name="support" :size="16" /> 孩子与家里的期待</dt>
                <dd>{{ goal.wish }}</dd>
              </div>
            </dl>
            <div v-if="goal.evidence.length" class="r2-evidence">
              <h4><Icon name="chart" :size="16" /> 评估依据</h4>
              <dl class="r2-evidence-list">
                <div v-for="record in goal.evidence" :key="record.id">
                  <dt>
                    <strong>{{ record.domain }}</strong
                    ><span v-if="record.source">{{ record.source }}</span>
                  </dt>
                  <dd>{{ record.sentence }}</dd>
                </div>
              </dl>
            </div>
          </article>
        </div>
      </section>

      <section v-if="scoredTools.length" class="r2-tool-results" aria-labelledby="r2-results-title">
        <h2 id="r2-results-title"><Icon name="chart" :size="19" /> 问卷结果</h2>
        <p class="r2-meta">评估记录第 {{ body.assessmentContext?.version }} 版 · 各工具最近一次结果</p>
        <article v-for="tool in scoredTools" :key="tool.id" class="r2-tool">
          <h3>{{ tool.name }}</h3>
          <p v-if="tool.filledAt || tool.informantType" class="r2-meta">
            {{ [tool.filledAt, tool.informantType].filter(Boolean).join(' · ') }}
          </p>
          <dl class="r2-results">
            <div v-for="result in tool.values" :key="result.label">
              <dt>{{ result.label }}</dt>
              <dd>{{ result.value }}{{ result.unit }}</dd>
            </div>
          </dl>
          <p v-if="tool.note" class="r2-meta">{{ tool.note }}</p>
        </article>
      </section>
    </div>

    <RouterLink :to="{ name: 'plan-versions' }" class="r2-version-link no-print">
      查阅计划更新记录 <Icon name="arrow" :size="16" />
    </RouterLink>
  </ReportShell>
</template>

<style scoped>
.r2-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  margin: -8px 0 17px;
}
.r2-toolbar button {
  min-height: 44px;
  font-size: var(--fs-sm);
}
.r2-toolbar p {
  margin: 0;
  font-size: var(--fs-sm);
}
.r2-saved {
  color: #4c674e;
}
.r2-error {
  color: #873d2e;
}
.r2-guide {
  display: grid;
  gap: 14px;
  scroll-margin-top: 84px;
}
.r2-guide:focus-visible {
  outline: 2px solid var(--primary-strong);
  outline-offset: 5px;
}
.r2-guide-heading {
  display: grid;
  gap: 7px;
}
.r2-guide h2,
.r2-overview h2,
.r2-context h2 {
  margin: 0;
  font-size: clamp(19px, 2.1vw, 23px);
  line-height: 1.35;
}
.r2-guide-jump {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
  padding: 4px 8px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  margin-inline-start: auto;
  border-color: transparent;
  background: transparent;
}
.r2-guide-jump svg {
  flex: none;
  transform: rotate(90deg);
}
.r2-jump {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.r2-jump button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  padding: 4px 8px;
  font-size: var(--fs-sm);
}
.r2-jump svg {
  flex: none;
}
.r2-empty {
  margin: 0;
  color: var(--fg-soft);
}
.r2-goal {
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
  overflow: hidden;
  scroll-margin-top: 83px;
}
.r2-goal:focus-visible {
  outline: 2px solid var(--primary-strong);
  outline-offset: 2px;
}
.r2-goal-heading {
  display: grid;
  position: relative;
  min-height: 88px;
  background: #f9edd6;
}
.r2-goal:nth-of-type(2) .r2-goal-heading {
  background: #f9ebe4;
}
.r2-goal:nth-of-type(3n) .r2-goal-heading {
  background: #eef0e4;
}
.r2-goal-heading.with-scene {
  grid-template-columns: minmax(0, 1fr) minmax(118px, 29%);
}
.r2-goal-heading > div {
  padding: 13px 15px;
  align-self: center;
}
.r2-goal-heading h3 {
  margin: 0;
  font-size: clamp(17px, 2vw, 20px);
  line-height: 1.37;
}
.r2-goal-heading p {
  margin: 4px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.r2-goal-heading img {
  position: absolute;
  top: 0;
  right: 0;
  width: max(118px, 29%);
  height: 100%;
  object-fit: cover;
  object-position: 47% 52%;
}
.r2-goal-heading .r2-goal-status {
  color: #805432;
  font-weight: 650;
}
.r2-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
  padding: 12px 13px 0;
}
.r2-step {
  padding: 9px 10px;
  border-radius: 9px;
  background: #f8f2e7;
  min-width: 0;
}
.r2-step[data-step='adultResponse'] {
  background: #f8e9dc;
}
.r2-step[data-step='observeHow'] {
  background: #eef1e7;
}
.r2-step h4 {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0 0 5px;
  font-size: var(--fs-body);
  line-height: 1.35;
}
.r2-step h4 svg,
.r2-review svg {
  flex: none;
  color: var(--primary-strong);
}
.r2-step p {
  margin: 0;
  color: var(--fg);
  font-size: var(--fs-sm);
  line-height: 1.6;
}
.r2-step p + p {
  margin-top: 3px;
}
.r2-review {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 10px 13px 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.r2-review svg {
  margin-top: 2px;
}
.r2-review strong {
  margin-inline-end: 4px;
  color: var(--fg);
}
.r2-goal-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
  margin: 8px 13px 12px;
}
.r2-activity-label {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.r2-activity-link,
.r2-record-link,
.r2-version-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
}
.r2-activity-link svg,
.r2-record-link svg {
  flex: none;
}
.r2-activity-link {
  padding: 3px 8px;
  border-radius: 8px;
  background: #faefdc;
}
.r2-record-link {
  padding: 3px 5px;
}
.r2-context {
  display: grid;
  gap: 24px;
  margin: 24px 0 4px;
}
.r2-overview {
  margin-bottom: 24px;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  overflow: hidden;
}
.r2-overview > section {
  display: grid;
  grid-template-columns: minmax(114px, 19%) minmax(0, 1fr);
  align-items: start;
  gap: 9px 16px;
  padding: clamp(12px, 1.6vw, 18px);
}
.r2-overview > section + section {
  border-top: 1px solid var(--border);
}
.r2-profile {
  background: #fff7e7;
}
.r2-assessment {
  background: #fdf3eb;
}
.r2-overview-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
.r2-overview h2 {
  font-size: clamp(17px, 1.6vw, 19px);
}
.r2-overview h2,
.r2-context h2 {
  display: flex;
  align-items: center;
  gap: 7px;
}
.r2-overview h2 svg,
.r2-context h2 svg {
  color: var(--primary-strong);
  flex: none;
}
.r2-overview h2 svg {
  box-sizing: content-box;
  padding: 5px;
  border-radius: 8px;
  background: #f7ead4;
}
.r2-assessment h2 svg {
  background: #f4e2d5;
}
.r2-age {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  padding-inline-start: 36px;
}
.r2-overview-copy {
  min-width: 0;
}
.r2-interests {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
}
.r2-interests ul {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.r2-interests li {
  padding: 2px 7px;
  border-radius: 6px;
  background: #f8f0e2;
  font-size: var(--fs-sm);
}
.r2-field-label,
.r2-profile-fields dt,
.r2-assessment-fields dt,
.r2-origin-fields dt {
  font-size: var(--fs-sm);
  font-weight: 700;
}
.r2-profile-fields {
  display: grid;
  gap: 4px;
  margin: 7px 0 0;
}
.r2-profile-fields > div {
  display: grid;
  grid-template-columns: 4.4em minmax(0, 1fr);
  align-items: baseline;
  gap: 4px 8px;
}
.r2-assessment-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 15px;
  margin: 9px 0 0;
}
.r2-assessment-fields > div {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
}
.r2-profile-fields:empty,
.r2-assessment-fields:empty {
  display: none;
}
.r2-profile-fields dd,
.r2-assessment-fields dd,
.r2-profile-note,
.r2-origin-fields dd {
  margin: 0;
  color: var(--fg);
  font-size: var(--fs-sm);
  line-height: 1.6;
}
.r2-origin-fields dd {
  margin-top: 2px;
}
.r2-tool-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: 4px 15px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.r2-tool-list li {
  display: grid;
  align-content: start;
  gap: 1px;
  padding: 2px 0;
  font-size: var(--fs-sm);
}
.r2-tool-list span {
  color: var(--fg-soft);
}
.r2-meta {
  margin: 3px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.r2-tool-results {
  padding-top: 14px;
  border-top: 1px solid var(--border);
}
.r2-tool {
  padding-top: 8px;
  margin-top: 8px;
  border-top: 1px solid var(--border);
}
.r2-tool h3 {
  margin: 0;
  font-size: var(--fs-body);
}
.r2-results {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 146px), 1fr));
  gap: 4px 12px;
  margin: 7px 0;
}
.r2-results > div {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 5px;
  font-size: var(--fs-sm);
}
.r2-results dd {
  margin: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.r2-basis {
  padding-top: 18px;
  border-top: 1px solid var(--border);
}
.r2-plan-summary {
  margin-top: 6px;
}
.r2-plan-summary p {
  margin: 0;
  font-size: var(--fs-sm);
  line-height: 1.6;
}
.r2-origins {
  margin-top: 10px;
}
.r2-origin {
  padding: 12px 0;
  border-top: 1px solid var(--border);
}
.r2-origin h3 {
  margin: 0;
  font-size: var(--fs-body);
  line-height: 1.4;
}
.r2-origin-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
  margin: 7px 0 0;
}
.r2-origin-fields > div {
  min-width: 0;
  padding: 7px 10px;
  border-radius: 9px;
}
.r2-origin-start {
  background: #fbf4e6;
}
.r2-origin-wish {
  background: #fbf1eb;
}
.r2-origin-fields dt,
.r2-evidence h4 {
  display: flex;
  align-items: center;
  gap: 6px;
}
.r2-origin-fields dt svg,
.r2-evidence h4 svg {
  flex: none;
  color: #8b5f33;
}
.r2-origin-wish dt svg {
  color: #88513e;
}
.r2-evidence {
  margin-top: 7px;
  padding: 8px 10px;
  background: #f8f5ee;
  border-radius: 9px;
}
.r2-evidence h4 {
  margin: 0 0 5px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
}
.r2-evidence-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 13px;
  margin: 0;
}
.r2-evidence-list dt {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 1px 6px;
  font-size: var(--fs-sm);
}
.r2-evidence-list dt span {
  color: var(--fg-soft);
}
.r2-evidence-list dd {
  margin: 2px 0 0;
  font-size: var(--fs-sm);
  line-height: 1.55;
}
.r2-routine {
  padding: 12px 14px;
  border-radius: var(--r-md);
  background: #f8eedb;
}
.r2-routine h2 {
  font-size: var(--fs-body);
}
.r2-routine ol {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 25px;
  margin: 7px 0 0;
  padding-left: 21px;
  font-size: var(--fs-sm);
}
.r2-version-link {
  margin-top: 7px;
}
@media (max-width: 680px) {
  .r2-steps {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  .r2-overview > section,
  .r2-origin-fields,
  .r2-evidence-list {
    grid-template-columns: minmax(0, 1fr);
  }
  .r2-age {
    padding-inline-start: 0;
  }
  .r2-overview {
    margin-bottom: 18px;
  }
  .r2-context {
    gap: 18px;
    margin-top: 18px;
  }
}
@media (max-width: 420px) {
  .r2-goal-heading.with-scene {
    grid-template-columns: minmax(0, 1fr) minmax(76px, 28%);
  }
  .r2-goal-heading img {
    width: max(76px, 28%);
  }
  .r2-goal-heading > div {
    padding: 10px;
  }
  .r2-jump {
    gap: 4px;
  }
  .r2-guide-jump {
    padding-inline: 3px;
  }
  .r2-steps {
    padding: 8px 9px 0;
  }
  .r2-review,
  .r2-goal-actions {
    margin-inline: 9px;
  }
}
@media print {
  .r2-goal {
    break-inside: avoid;
  }
  .r2-profile,
  .r2-assessment,
  .r2-tool,
  .r2-origin,
  .r2-routine {
    break-inside: avoid;
  }
  .r2-context h2,
  .r2-basis h3 {
    break-after: avoid;
  }
}
</style>
