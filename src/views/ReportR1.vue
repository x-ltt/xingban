<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { useDemo } from '../stores/demo';
import { KINDL_TOOL_ID, NINE_DOMAINS, TOOLS, hasAssessmentResult } from '../data/tools';
import type { ToolResult } from '../data/demo';
import { FAMILY_FINDING_PREFIX, familyObservationById } from '../data/familyObservations';
import ReportShell from '../components/ReportShell.vue';
import RecentStatusCard from '../components/RecentStatusCard.vue';
import Icon from '../ui/Icon.vue';
import type { DomainRow } from '../lib/charts';
import { hasNewStatus, type RecentStatus } from '../lib/recentStatus';
import { viewFromSnapshot, viewAsDraft, type ReportView } from '../lib/reportView';

const store = useDemo();
const route = useRoute();
const assessment = computed(() => store.assessment);
const child = computed(() => store.child);
const formed = ref(false);
const formError = ref('');

const versions = computed(() =>
  [...store.reportsOfKind('R1')].reverse().map((r) => ({
    id: r.id,
    version: r.version,
    formedAt: r.formedAt,
    status: r.status,
  })),
);

const lastSaved = store.latestReport('R1');
const lastAssessmentVersion = lastSaved?.refs.find((ref) => ref.kind === 'assessment')?.version;
const showLatest =
  route.query.view === 'latest' ||
  (lastAssessmentVersion !== undefined && lastAssessmentVersion < assessment.value.version) ||
  (lastSaved && hasNewStatus(store.recentChildStatus, lastSaved.payload.recentStatus));
const selectedId = ref(showLatest ? '' : (lastSaved?.id ?? ''));
watch(
  () => route.query.view,
  (version) => {
    if (version === 'latest') selectedId.value = '';
  },
);

const domainRows = computed<DomainRow[]>(() =>
  NINE_DOMAINS.map((domain) => {
    const findings = assessment.value.findings.filter((f) => f.domain === domain);
    if (!findings.length) return { domain, status: 'gap' as const, summary: '', sources: [] };
    const allGap = findings.every((finding) => finding.status === 'gap');
    const somePartial = findings.some((finding) => finding.status !== 'known');
    return {
      domain,
      status: allGap ? ('gap' as const) : somePartial ? ('partial' as const) : ('known' as const),
      summary: findings.map((finding) => finding.statement).join(' '),
      sources: Array.from(new Set(findings.flatMap((finding) => finding.sources))),
    };
  }),
);

const appendix = computed(() =>
  TOOLS.filter(
    (tool) =>
      assessment.value.toolResults.some((result) => result.toolId === tool.id) ||
      assessment.value.introOnlyTools.includes(tool.id),
  ).map((tool) => ({
    id: tool.id,
    name: tool.fullName,
    source: tool.source,
    note: tool.statusNote,
    url: tool.sourceUrl,
  })),
);

const view = computed<ReportView>(() => {
  const snap = selectedId.value ? store.reportById(selectedId.value) : null;
  if (snap) return viewFromSnapshot(snap, child.value.code);
  const recentStatus = store.recentChildStatus;
  const recentRefs = [...new Set(recentStatus.words.flatMap((word) => word.observationIds))].map((id) => ({
    kind: 'observation',
    id,
  }));
  const lastObservedAt = recentStatus.latestObservedAt ?? '';
  const dataCutoff =
    lastObservedAt > assessment.value.dataCutoff ? lastObservedAt : assessment.value.dataCutoff;
  return viewAsDraft({
    kind: 'R1',
    childCode: child.value.code,
    dataCutoff,
    preparedBy: '家长或主要照护者整理',
    domains: domainRows.value,
    gaps: assessment.value.gaps,
    appendix: appendix.value,
    refs: [{ kind: 'assessment', id: assessment.value.id, version: assessment.value.version }, ...recentRefs],
    body: {
      toolSelectionSnapshot: { tools: [...store.selectedTools], chosenAt: store.toolsChosenAt },
      strengths: child.value.strengths,
      interests: child.value.interests,
      familyConcern: child.value.familyConcern,
      findings: assessment.value.findings,
      toolResults: assessment.value.toolResults.filter(hasAssessmentResult),
      recentStatus,
      summary: {
        known: domainRows.value.filter((domain) => domain.status === 'known').length,
        partial: domainRows.value.filter((domain) => domain.status === 'partial').length,
        gap: domainRows.value.filter((domain) => domain.status === 'gap').length,
      },
    },
  });
});

// 正文与打印、下载读同一份数据，旧报告没有近况快照时不补当前记录。
const body = computed(
  () =>
    view.value.body as {
      strengths?: string[];
      interests?: string[];
      familyConcern?: string;
      findings?: typeof assessment.value.findings;
      toolResults?: typeof assessment.value.toolResults;
      recentStatus?: RecentStatus;
    },
);

const toolResults = computed(() => [...(body.value.toolResults ?? [])].filter(hasAssessmentResult).reverse());
const questionnaires = computed(() => toolResults.value.filter((result) => result.origin !== 'entered'));
const enteredResults = computed(() => toolResults.value.filter((result) => result.origin === 'entered'));
const shownSources = computed(() =>
  view.value.appendix.filter((item) => toolResults.value.some((result) => result.toolId === item.id)),
);
const dataLabel = computed(() =>
  (body.value.findings ?? []).some((finding) => finding.id.startsWith(FAMILY_FINDING_PREFIX)) ||
  toolResults.value.some((result) => result.toolId === KINDL_TOOL_ID || result.origin === 'entered')
    ? '体验档案 · 含家长填写结果'
    : undefined,
);

const familyNotes = computed(() =>
  (body.value.findings ?? []).flatMap((finding) => {
    if (
      !finding.id.startsWith(FAMILY_FINDING_PREFIX) ||
      finding.status === 'gap' ||
      !finding.statement.trim()
    )
      return [];
    const form = familyObservationById(finding.id.slice(FAMILY_FINDING_PREFIX.length));
    if (!form) return [];
    const lines = finding.statement.split('\n').filter((line) => line.trim());
    const answers = form.questions.flatMap((question) => {
      const answer = question.options.find((option) => lines.includes(question.label + ' ' + option));
      return answer ? [{ label: question.shortLabel, answer }] : [];
    });
    return [{ ...finding, form, answers: answers.length === lines.length ? answers : [] }];
  }),
);

const recordedDomains = computed(() =>
  view.value.domains.flatMap((row) => {
    const findings = (body.value.findings ?? []).filter(
      (finding) =>
        finding.domain === row.domain &&
        finding.status !== 'gap' &&
        finding.statement.trim() &&
        !familyNotes.value.some((note) => note.id === finding.id),
    );
    if (findings.length) return [{ ...row, findings }];
    if (!body.value.findings?.length && row.status !== 'gap' && row.summary.trim()) {
      return [
        {
          ...row,
          findings: [
            {
              id: row.domain,
              domain: row.domain,
              status: row.status,
              statement: row.summary,
              sources: row.sources,
            },
          ],
        },
      ];
    }
    return [];
  }),
);

function isKindlChart(result: ToolResult) {
  return (
    result.toolId === KINDL_TOOL_ID &&
    result.values.length > 1 &&
    result.values.every(
      ({ value, unit }) =>
        unit === '分（0–100）' && value.trim() && Number(value) >= 0 && Number(value) <= 100,
    )
  );
}

function formVersion() {
  const draft = view.value;
  if (draft.fromSnapshot) return;
  formError.value = '';
  const version = store.reportsOfKind('R1').length + 1;
  const ok = store.addReport({
    id: 'R1-v' + version + '-' + Date.now(),
    kind: 'R1',
    version,
    childId: child.value.id,
    formedAt: draft.formedAt,
    dataCutoff: draft.dataCutoff,
    preparedBy: draft.preparedBy,
    status: 'formed',
    refs: draft.refs,
    payload: {
      domains: draft.domains,
      gaps: draft.gaps,
      appendix: draft.appendix,
      ...draft.body,
    },
  });
  if (!ok) {
    formError.value = '这版报告没保存成功，可以再试一次。';
    return;
  }
  selectedId.value = store.latestReport('R1')?.id ?? '';
  formed.value = true;
  setTimeout(() => {
    formed.value = false;
  }, 3600);
}
</script>

<template>
  <BackButton :to="{ name: 'child-profile' }" class="report-back">孩子档案</BackButton>
  <ReportShell
    class="assessment-report"
    :view="view"
    title="儿童综合评估报告"
    :subtitle="child.nickname + ' · ' + child.age + ' 岁'"
    :data-label="dataLabel"
    :versions="versions"
    :selected-id="selectedId"
    concise-header
    @select="selectedId = $event"
  >
    <div class="report-versions no-print">
      <button v-if="view.fromSnapshot" type="button" @click="selectedId = ''">查看最新评估</button>
      <button v-else type="button" class="primary" @click="formVersion" data-pet-avoid>保存这版报告</button>
      <p v-if="formed" class="small" role="status">已保存第 {{ view.version }} 版。</p>
      <p v-if="formError" class="alert danger" role="alert">{{ formError }}</p>
    </div>

    <section
      v-if="body.strengths?.length || body.interests?.length || body.familyConcern"
      class="assessment-overview"
      aria-label="孩子的优势和家里的关注"
    >
      <div v-if="body.strengths?.length || body.interests?.length" class="report-strengths">
        <h2><Icon name="star" :size="19" /> 优势和兴趣</h2>
        <ul v-if="body.strengths?.length">
          <li v-for="item in body.strengths" :key="item">{{ item }}</li>
        </ul>
        <div v-if="body.interests?.length" class="report-interests">
          <span v-for="item in body.interests" :key="item">{{ item }}</span>
        </div>
      </div>
      <div v-if="body.familyConcern" class="report-focus">
        <h2><Icon name="support" :size="19" /> 家里现在最关心</h2>
        <p>{{ body.familyConcern }}</p>
        <RouterLink :to="{ name: 'plan' }" class="no-print report-link"
          >查看支持计划 <Icon name="arrow" :size="16"
        /></RouterLink>
      </div>
    </section>

    <section v-if="questionnaires.length" class="r1-area" aria-labelledby="r1-scores">
      <h2 id="r1-scores">已经填写的问卷</h2>
      <article v-for="result in questionnaires" :key="result.id" class="score-card">
        <header class="score-title">
          <h3>{{ TOOLS.find((tool) => tool.id === result.toolId)?.name || result.version }}</h3>
          <p class="small muted">
            {{
              [result.ageForm, result.informantType, result.recallWindow, result.filledAt]
                .filter(Boolean)
                .join(' · ')
            }}
          </p>
        </header>
        <figure v-if="isKindlChart(result)" class="score-figure">
          <figcaption>各方面的生活体验 <span>0–100 分</span></figcaption>
          <dl class="score-chart">
            <div
              v-for="(value, index) in result.values"
              :key="value.label"
              :class="{ 'total-score': index === 0 }"
            >
              <dt>{{ value.label }}</dt>
              <dd>
                <div class="score-track" aria-hidden="true">
                  <span :style="{ width: value.value + '%' }"></span>
                </div>
                <span class="score-value">{{ value.value }}</span>
              </dd>
            </div>
          </dl>
        </figure>
        <dl v-else class="score-values">
          <div v-for="(value, index) in result.values" :key="index">
            <dt>{{ value.label }}</dt>
            <dd>{{ value.value }}{{ value.unit }}</dd>
          </div>
        </dl>
        <p v-if="result.note" class="small score-note">{{ result.note }}</p>
      </article>
    </section>

    <section v-if="familyNotes.length" class="r1-area" aria-labelledby="r1-family-notes">
      <div class="r1-section-title">
        <h2 id="r1-family-notes">日常观察和支持建议</h2>
        <RouterLink :to="{ name: 'tools', hash: '#library-observations' }" class="no-print report-link"
          >再记一次观察 <Icon name="edit" :size="16"
        /></RouterLink>
      </div>
      <div class="scene-grid">
        <article v-for="note in familyNotes" :key="note.id" class="scene-note">
          <header>
            <h3>{{ note.form.title }}</h3>
            <p class="small muted">{{ note.sources.join(' · ') }}</p>
          </header>
          <dl v-if="note.answers.length" class="scene-answers">
            <div v-for="item in note.answers" :key="item.label">
              <dt>{{ item.label }}</dt>
              <dd>{{ item.answer }}</dd>
            </div>
          </dl>
          <p v-else class="observation-text">{{ note.statement }}</p>
          <div class="scene-next">
            <h4>下次可以试试</h4>
            <p>{{ note.form.nextStep }}</p>
            <RouterLink :to="note.form.activity.path" class="no-print report-link">
              {{ note.form.activity.title }} <Icon name="arrow" :size="15" />
            </RouterLink>
          </div>
        </article>
      </div>
    </section>

    <section v-if="enteredResults.length" class="r1-area" aria-labelledby="r1-entered">
      <h2 id="r1-entered">已有评估结果</h2>
      <article v-for="result in enteredResults" :key="result.id" class="score-card entered-card">
        <header class="score-title">
          <h3>{{ TOOLS.find((tool) => tool.id === result.toolId)?.name || result.version }}</h3>
          <p class="small muted">{{ [result.sourceFile, result.filledAt].filter(Boolean).join(' · ') }}</p>
        </header>
        <p v-if="result.note" class="observation-text entered-note">{{ result.note }}</p>
        <dl v-if="result.values.length" class="score-values">
          <div v-for="(value, index) in result.values" :key="index">
            <dt>{{ value.label }}</dt>
            <dd>
              {{ value.value }} <span v-if="value.unit">{{ value.unit }}</span>
            </dd>
          </div>
        </dl>
      </article>
    </section>

    <RecentStatusCard
      v-if="body.recentStatus?.words.length"
      :status="body.recentStatus"
      :archived="view.fromSnapshot"
      class="report-recent"
    />

    <section v-if="recordedDomains.length" class="r1-area" aria-labelledby="r1-observations">
      <div class="r1-section-title">
        <h2 id="r1-observations">档案里的其他观察</h2>
        <RouterLink to="/records/new" class="no-print report-link"
          >记一次观察 <Icon name="edit" :size="16"
        /></RouterLink>
      </div>
      <div class="r1-domain-grid">
        <article v-for="domain in recordedDomains" :key="domain.domain" class="domain-record">
          <h3>{{ domain.domain }}</h3>
          <div v-for="finding in domain.findings" :key="finding.id" class="domain-note">
            <p>{{ finding.statement }}</p>
            <p v-if="finding.sources.length" class="domain-sources">{{ finding.sources.join(' · ') }}</p>
          </div>
        </article>
      </div>
    </section>

    <section v-if="shownSources.length" class="r1-area report-sources" aria-labelledby="r1-sources">
      <h2 id="r1-sources">本报告用到的量表</h2>
      <ul>
        <li v-for="item in shownSources" :key="item.id">
          <strong>{{ item.name }}</strong>
          <a v-if="item.url" :href="item.url" target="_blank" rel="noopener noreferrer"
            >查看题本或资料 <Icon name="external" :size="15"
          /></a>
          <span v-else class="small muted">{{ item.source }}</span>
        </li>
      </ul>
    </section>
  </ReportShell>
</template>

<style scoped>
.assessment-report {
  max-width: 1000px;
}
.report-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
  font-size: var(--fs-sm);
}
.report-back {
  margin-bottom: 5px;
}
.report-link svg {
  flex: none;
}
.report-versions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px 10px;
  margin: 0 0 13px;
}
.report-versions p {
  margin: 0;
}
.report-versions .alert {
  flex: 1 0 100%;
}
.assessment-overview {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
  margin-bottom: 14px;
}
.report-strengths,
.report-focus {
  min-width: 0;
  padding: clamp(12px, 1.9vw, 16px);
  border: 1px solid #eee0c9;
  border-radius: var(--r-md);
  background: #faf0df;
}
.report-focus {
  border-color: #ecddd1;
  background: #faefe7;
}
.assessment-overview h2 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--fs-h3);
}
.assessment-overview h2 svg {
  flex: none;
  color: #845c3c;
}
.report-strengths ul {
  margin: 7px 0 0;
  padding-inline-start: 1.2em;
}
.report-strengths li,
.report-focus p {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.report-focus p {
  margin: 7px 0 0;
}
.report-interests {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  margin-top: 8px;
}
.report-interests span {
  padding: 3px 7px;
  border-radius: 6px;
  background: #f3e4c7;
  color: #654a2e;
  font-size: var(--fs-sm);
}
.report-recent {
  margin: 24px 0 0;
}
.r1-area {
  margin: 24px 0 0;
}
.r1-area h2 {
  margin: 0 0 8px;
  font-size: var(--fs-h2);
}
.r1-section-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 8px;
}
.r1-section-title h2 {
  margin: 0;
}
.score-card,
.domain-record {
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
  break-inside: avoid;
}
.score-card + .score-card {
  margin-top: 9px;
}
.score-card h3,
.domain-record h3 {
  margin: 0;
  font-size: var(--fs-h3);
}
.score-card p {
  margin: 4px 0;
}
.score-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  column-gap: 9px;
}
.score-figure {
  margin: 12px 0 7px;
}
.score-figure figcaption {
  display: flex;
  gap: 8px;
  justify-content: space-between;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.score-chart {
  margin: 7px 0 0;
  font-variant-numeric: tabular-nums;
}
.score-chart > div {
  display: grid;
  grid-template-columns: minmax(90px, 0.24fr) minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  padding: 5px 8px;
}
.score-chart .total-score {
  border-radius: 8px;
  background: #f7ecd6;
  font-weight: 700;
}
.score-chart dd {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin: 0;
}
.score-track {
  flex: 1;
  height: 8px;
  border-radius: 8px;
  background: #f1e8da;
}
.score-track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #a8744e;
}
.total-score .score-track span {
  background: #805430;
}
.score-value {
  min-width: 3.5ch;
  text-align: end;
  font-weight: 650;
}
.score-note {
  color: var(--fg-soft);
}
.score-values {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 128px), 1fr));
  gap: 7px;
  margin: 10px 0 2px;
}
.score-values > div {
  padding: 6px 9px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--bg-sunk);
  overflow-wrap: anywhere;
}
.score-values dt {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.score-values dd {
  margin: 1px 0 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.score-values dd span {
  font-weight: 400;
  font-size: var(--fs-sm);
}
.entered-card {
  background: #fcf6eb;
}
.entered-card .entered-note {
  margin-top: 8px;
}
.scene-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 222px), 1fr));
  gap: 11px;
}
.scene-note {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 14px;
  border: 1px solid #e9dac6;
  border-radius: var(--r-md);
  background: #fbf4e6;
  break-inside: avoid;
}
.scene-note:nth-child(2) {
  background: #fbf0ea;
}
.scene-note:nth-child(3) {
  background: #f2f2e7;
}
.scene-note h3 {
  margin: 0;
  font-size: var(--fs-h3);
}
.scene-note header p {
  margin: 3px 0 0;
}
.scene-answers {
  margin: 9px 0 12px;
}
.scene-answers > div {
  padding: 5px 0;
  border-top: 1px solid #e8ddcf;
}
.scene-answers dt {
  font-size: var(--fs-sm);
  color: var(--fg-soft);
}
.scene-answers dd {
  margin: 1px 0 0;
  font-weight: 650;
}
.scene-next {
  margin-top: auto;
  padding-top: 9px;
  border-top: 1px solid #e8ddcf;
}
.scene-next h4 {
  margin: 0 0 3px;
  font-size: var(--fs-sm);
}
.scene-next p {
  margin: 0;
}
.scene-next .report-link {
  width: fit-content;
}
.observation-text {
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.r1-domain-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}
.domain-record {
  background: #fff9ef;
}
.domain-note {
  margin-top: 5px;
  font-size: var(--fs-sm);
}
.domain-note + .domain-note {
  padding-top: 7px;
  border-top: 1px solid var(--border);
}
.domain-note p {
  margin: 4px 0 0;
  color: var(--fg-soft);
  white-space: pre-line;
}
.domain-note .domain-sources {
  color: #745d4a;
  font-size: var(--fs-xs);
}
.report-sources ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.report-sources li {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px 10px;
  padding: 3px 0;
  border-top: 1px solid var(--border);
  font-size: var(--fs-sm);
}
.report-sources a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
}
@media (max-width: 590px) {
  .assessment-overview,
  .r1-domain-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .score-chart > div {
    grid-template-columns: minmax(80px, auto) minmax(0, 1fr);
    gap: 6px;
  }
  .score-chart dd {
    gap: 6px;
  }
}
@media print {
  .report-strengths,
  .report-focus,
  .domain-record {
    background: transparent;
    break-inside: avoid;
  }
  .report-link {
    min-height: 0;
  }
  .report-sources a {
    min-height: 0;
  }
  .score-track,
  .score-track span {
    print-color-adjust: exact;
  }
}
</style>
