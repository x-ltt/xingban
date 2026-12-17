<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import RecordsReviewPreview from '../components/RecordsReviewPreview.vue';
import { cardByCode, CHILD_COURSE_CARDS } from '../data/courses';
import {
  EXPERIENCE_LABEL,
  OUTCOME_LABEL,
  SUPPORT_LABEL,
  isCompleted,
  isIndependentComplete,
  type Observation,
} from '../data/demo';
import { RECORD_EXAMPLES } from '../data/recordExamples';
import Icon from '../ui/Icon.vue';

const store = useDemo();
const goalFilter = ref('');
const showAllTimeline = ref(false);
const goals = computed(() => store.plan.goals);
const sceneLabels: Record<string, string> = { G01: '出门准备', G02: '一起轮流', G03: '求助或暂停' };
const quickScenes = computed(() =>
  goals.value
    .filter((goal) => goal.state === 'active')
    .flatMap((goal) => {
      const activity = (goal.activityCodes ?? []).find((code) =>
        CHILD_COURSE_CARDS.some((card) => card.code === code),
      );
      return activity ? [{ id: goal.id, title: sceneLabels[goal.code] ?? goal.title, activity }] : [];
    })
    .slice(0, 3),
);
const observations = computed(() =>
  [...store.observations]
    .sort(
      (a, b) => b.observedAt.localeCompare(a.observedAt) || (b.savedAt ?? '').localeCompare(a.savedAt ?? ''),
    )
    .filter((observation) => !goalFilter.value || observation.goalId === goalFilter.value),
);
const examples = computed(() =>
  store.observations.length
    ? []
    : RECORD_EXAMPLES.filter((example) => !goalFilter.value || example.goalId === goalFilter.value),
);
const townObservations = computed(() =>
  [...store.town.observations].reverse().sort((a, b) => b.observedAt.localeCompare(a.observedAt)),
);

const previewFields = [
  { key: 'happened', label: '发生了什么' },
  { key: 'support', label: '当时怎么帮' },
  { key: 'expression', label: '孩子的表达与感受' },
] as const;
const experienceSources = { child: '孩子自己说', adult: '成人转述', observation: '观察推测' };

function observationGoal(observation: Observation) {
  return store.goalById(observation.goalId, observation.planVersion) ?? store.goalById(observation.goalId);
}

function observationTitle(observation: Observation) {
  return (
    observation.scene?.trim() ||
    cardByCode(observation.activityCode)?.title ||
    observationGoal(observation)?.title ||
    '生活观察'
  );
}

function observationPreview(observation: Observation) {
  const attempts = observation.steps.filter((step) => step.opportunity === 'happened');
  const outcomes = attempts
    .filter((step) => step.outcome !== 'unknown')
    .slice(0, 2)
    .map((step) => step.stepLabel + ' · ' + OUTCOME_LABEL[step.outcome]);
  const supports = attempts.flatMap((step) =>
    step.support
      ? [step.support === 'mixed' ? step.supportNote?.trim() || '多种支持' : SUPPORT_LABEL[step.support]]
      : [],
  );
  const recordedSupport = [
    ...new Set(
      [observation.adultResponse, observation.visualSupport].map((value) => value?.trim()).filter(Boolean),
    ),
  ];
  const source = experienceSources[observation.experienceSource];
  const expression =
    observation.childExpression?.trim() ||
    (observation.childExperience !== 'unknown' ? EXPERIENCE_LABEL[observation.childExperience] : '');
  return {
    happened: observation.note?.trim() || outcomes.join('，') || observationTitle(observation),
    support: (recordedSupport.length ? recordedSupport : [...new Set(supports)]).slice(0, 2).join('，'),
    expression: expression ? [expression, source].filter(Boolean).join(' · ') : '',
  };
}

const visibleObservations = computed(() =>
  observations.value.map((observation) => {
    const preview = observationPreview(observation);
    return {
      observation,
      fields: previewFields.flatMap((field) =>
        preview[field.key] ? [{ label: field.label, text: preview[field.key] }] : [],
      ),
    };
  }),
);

function stepsSummary(observation: Observation) {
  const completed = observation.steps.filter(isCompleted).length;
  const independent = observation.steps.filter(isIndependentComplete).length;
  return '完成 ' + completed + ' 项，其中 ' + independent + ' 项无需额外成人提示';
}

const reportLinks = {
  R1: { name: '评估报告', to: '/child-profile/report-r1' },
  R2: { name: '支持计划报告', to: '/plan/report-r2' },
  R3: { name: '成长回顾报告', to: '/records/report-r3' },
};

type TimelineItem = { key: string; at: string; kind: string; title: string; detail?: string; to: string };
const timeline = computed(() => {
  const items: TimelineItem[] = [];
  for (const observation of store.observations) {
    items.push({
      key: 'observation-' + observation.id,
      at: observation.observedAt,
      kind: 'observation',
      title: observationTitle(observation),
      detail: observation.steps.some((step) => step.opportunity === 'happened' && step.outcome !== 'unknown')
        ? stepsSummary(observation)
        : undefined,
      to: '/records/' + observation.id,
    });
  }
  for (const observation of townObservations.value) {
    items.push({
      key: 'town-' + observation.id,
      at: observation.observedAt,
      kind: 'town',
      title: observation.title,
      detail: observation.support,
      to: '/plan/child-support',
    });
  }
  for (const version of store.planVersions) {
    items.push({
      key: 'plan-' + version.version,
      at: version.formedAt,
      kind: 'plan',
      title: '支持计划 · 第 ' + version.version + ' 版',
      detail: version.reason,
      to: '/plan/versions',
    });
  }
  for (const report of store.reports) {
    const reportRoute = reportLinks[report.kind];
    items.push({
      key: 'report-' + report.kind + '-' + report.version,
      at: report.formedAt,
      kind: 'report',
      title: reportRoute.name + ' · 第 ' + report.version + ' 版',
      detail:
        report.status === 'draft' ? '草稿' : report.status === 'superseded' ? '已有后续版本' : undefined,
      to: reportRoute.to,
    });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
});
const timelineLimit = 5;
const visibleTimeline = computed(() =>
  showAllTimeline.value ? timeline.value : timeline.value.slice(0, timelineLimit),
);
</script>

<template>
  <div class="records-page">
    <header class="records-heading">
      <h1>生活记录与成长回顾</h1>
    </header>

    <div class="records-actions">
      <section class="record-start-card" aria-labelledby="record-start-title">
        <div class="record-start-copy">
          <h2 id="record-start-title">记一次生活观察</h2>
          <p>挑一个场景，就能带着对应的目标和活动开始记。</p>
          <div v-if="quickScenes.length" class="record-quick-scenes" role="group" aria-label="常用记录场景">
            <RouterLink
              v-for="scene in quickScenes"
              :key="scene.id"
              :to="{
                name: 'record-new',
                query: { goalId: scene.id, activity: scene.activity, planVersion: store.plan.version },
              }"
              data-pet-avoid
              >{{ scene.title }}</RouterLink
            >
          </div>
          <RouterLink to="/records/new" class="record-start-button" data-pet-avoid>
            {{ quickScenes.length ? '记录其他场景' : '开始记录' }} <Icon name="arrow" :size="17" />
          </RouterLink>
        </div>
        <div class="record-start-art">
          <img src="/records/family-journal.webp" width="1448" height="1086" alt="" fetchpriority="high" />
        </div>
      </section>

      <RecordsReviewPreview />
    </div>

    <div class="records-content">
      <section class="record-observations" aria-labelledby="record-history-title">
        <div class="record-section-heading">
          <h2 id="record-history-title">
            观察记录 <span v-if="observations.length">{{ observations.length }} 条</span>
          </h2>
          <div v-if="goals.length" class="record-filter">
            <label for="record-goal">按目标筛选</label>
            <select id="record-goal" v-model="goalFilter" data-pet-avoid>
              <option value="">全部目标</option>
              <option v-for="goal in goals" :key="goal.id" :value="goal.id">
                {{ goal.code }} · {{ goal.title }}
              </option>
            </select>
          </div>
        </div>

        <ul v-if="examples.length" class="record-list record-examples" aria-label="生活观察示例">
          <li v-for="example in examples" :key="example.id" class="record-item record-example">
            <div class="record-overview">
              <div class="record-summary">
                <p class="record-meta">
                  {{ example.timeLabel }} <span>· {{ example.goal }}</span>
                </p>
                <h3>{{ example.title }}</h3>
              </div>
              <span class="record-example-mark">示例记录</span>
            </div>
            <dl class="record-preview">
              <div v-for="field in previewFields" :key="field.key">
                <dt>{{ field.label }}</dt>
                <dd>{{ example[field.key] }}</dd>
              </div>
            </dl>
          </li>
        </ul>

        <div v-else-if="!observations.length" class="record-empty">
          <p>{{ goalFilter ? '这个目标还没有观察记录。' : '记下第一件小事后，就能在这里回看。' }}</p>
          <button
            v-if="goalFilter"
            type="button"
            class="ghost record-text-link"
            data-pet-avoid
            @click="goalFilter = ''"
          >
            查看全部目标
          </button>
          <RouterLink v-else to="/records/new" class="record-text-link" data-pet-avoid
            >记一条观察 <Icon name="arrow" :size="16"
          /></RouterLink>
        </div>

        <ul v-else class="record-list">
          <li
            v-for="({ observation, fields }, index) in visibleObservations"
            :key="observation.id"
            class="record-item"
          >
            <div class="record-overview">
              <div class="record-summary">
                <p class="record-meta">
                  <time :datetime="observation.observedAt">{{ observation.observedAt }}</time>
                  <span v-if="observation.observer">· 记录人 {{ observation.observer }}</span>
                </p>
                <h3>{{ observationTitle(observation) }}</h3>
                <p v-if="observationGoal(observation)" class="record-goal">
                  {{ observationGoal(observation)?.title }}
                </p>
              </div>
              <RouterLink
                :to="'/records/' + observation.id"
                class="record-text-link record-open-link"
                :aria-label="'打开「' + observationTitle(observation) + '」记录'"
                data-pet-avoid
              >
                打开记录 <Icon name="arrow" :size="16" />
              </RouterLink>
            </div>

            <dl class="record-preview" :class="{ 'record-preview--compact': index > 0 }">
              <div v-for="field in fields" :key="field.label">
                <dt>{{ field.label }}</dt>
                <dd>{{ field.text }}</dd>
              </div>
            </dl>

            <details class="record-details">
              <summary data-pet-avoid>完整步骤与记录细节</summary>
              <table class="record-step-table">
                <colgroup>
                  <col class="record-step-name" />
                  <col />
                  <col />
                  <col class="record-step-support" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">步骤</th>
                    <th scope="col">机会</th>
                    <th scope="col">结果</th>
                    <th scope="col">实际帮助</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="step in observation.steps" :key="step.stepIndex">
                    <td>{{ step.stepIndex + 1 }}. {{ step.stepLabel }}</td>
                    <td>
                      {{
                        step.opportunity === 'happened'
                          ? '发生了'
                          : step.opportunity === 'no-opportunity'
                            ? '没发生机会'
                            : '未观察'
                      }}
                    </td>
                    <td>{{ step.opportunity === 'happened' ? OUTCOME_LABEL[step.outcome] : '—' }}</td>
                    <td>
                      <template v-if="step.opportunity === 'happened' && step.support">
                        {{
                          step.support === 'mixed'
                            ? step.supportNote || '多种支持'
                            : SUPPORT_LABEL[step.support]
                        }}
                      </template>
                      <span v-else>—</span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <dl class="record-notes">
                <div>
                  <dt>孩子体验</dt>
                  <dd>
                    {{ EXPERIENCE_LABEL[observation.childExperience] }}
                    <span class="record-meta"> · {{ experienceSources[observation.experienceSource] }}</span>
                    <span v-if="observation.childExpression"> · {{ observation.childExpression }}</span>
                  </dd>
                </div>
                <div v-if="observation.familyBurden !== 'unknown'">
                  <dt>家庭负担</dt>
                  <dd>
                    {{
                      observation.familyBurden === 'none'
                        ? '没有额外负担'
                        : observation.familyBurden === 'light'
                          ? '有一点'
                          : '负担明显'
                    }}
                    <span v-if="observation.burdenNote"> · {{ observation.burdenNote }}</span>
                  </dd>
                </div>
              </dl>
              <p v-if="observation.rushed" class="record-rushed">
                当时赶时间，回顾时可和从容时的情境分开看。
              </p>
            </details>
          </li>
        </ul>
      </section>

      <div class="records-secondary">
        <section v-if="!goalFilter" class="record-town" aria-labelledby="record-town-title">
          <div class="record-section-heading">
            <h2 id="record-town-title">小城现场记录</h2>
            <RouterLink to="/plan/child-support" class="record-text-link" data-pet-avoid>
              记录小城实际使用 <Icon name="arrow" :size="16" />
            </RouterLink>
          </div>
          <ul v-if="townObservations.length" class="record-list">
            <li
              v-for="observation in townObservations"
              :key="observation.id"
              class="record-item record-town-item"
            >
              <time class="record-meta" :datetime="observation.observedAt">{{ observation.observedAt }}</time>
              <h3>{{ observation.title }}</h3>
              <p v-if="observation.destination || observation.contact" class="record-meta">
                {{ [observation.destination, observation.contact].filter(Boolean).join(' · ') }}
              </p>
              <p v-if="observation.phrase" class="record-snippet">当时用的卡片「{{ observation.phrase }}」</p>
              <p class="record-town-note">
                {{ [observation.support, observation.note].filter(Boolean).join(' · ') }}
              </p>
            </li>
          </ul>
          <p v-else class="record-town-empty">比如体育课换了场地，可以记下孩子出示了哪张卡、请了谁帮忙。</p>
        </section>

        <section class="record-timeline" aria-labelledby="record-timeline-title">
          <h2 id="record-timeline-title">成长时间线</h2>
          <p v-if="!timeline.length" class="record-timeline-empty">
            保存观察、计划或报告后，会按日期出现在这里。
          </p>
          <ol v-else id="record-timeline-entries" class="record-timeline-list">
            <li v-for="item in visibleTimeline" :key="item.key" :data-kind="item.kind">
              <time class="record-meta" :datetime="item.at">{{ item.at }}</time>
              <RouterLink :to="item.to" class="record-timeline-link" data-pet-avoid>
                <span>{{ item.title }}</span
                ><Icon name="arrow" :size="15" />
              </RouterLink>
              <p v-if="item.detail">{{ item.detail }}</p>
            </li>
          </ol>
          <button
            v-if="timeline.length > timelineLimit"
            type="button"
            class="ghost record-text-link record-timeline-more"
            :aria-expanded="showAllTimeline"
            aria-controls="record-timeline-entries"
            data-pet-avoid
            @click="showAllTimeline = !showAllTimeline"
          >
            {{ showAllTimeline ? '收起较早记录' : '查看较早记录' }}
          </button>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.records-page {
  max-width: 1100px;
  margin-inline: auto;
}
.records-heading {
  margin-bottom: 16px;
}
.records-heading h1 {
  color: var(--primary-strong);
  font-size: clamp(25px, 3vw, 37px);
  line-height: 1.3;
}
.records-actions {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(260px, 1fr);
  gap: 16px;
}
.record-start-card {
  display: grid;
  grid-template-columns: minmax(0, 1.52fr) minmax(113px, 1fr);
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: #fdf2e2;
}
.record-start-copy {
  display: grid;
  align-content: center;
  justify-items: start;
  min-width: 0;
  padding: clamp(13px, 2.5vw, 24px);
}
.record-start-copy h2 {
  color: var(--primary-strong);
  font-size: clamp(21px, 2.7vw, 28px);
  line-height: 1.35;
  text-wrap: balance;
}
.record-start-copy p {
  margin: 6px 0 9px;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.record-quick-scenes {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 6px;
}
.record-quick-scenes a {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 4px 9px;
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  background: var(--card);
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
  overflow-wrap: anywhere;
}
.record-quick-scenes a:hover {
  background: var(--primary-fill);
  text-decoration: none;
}
.record-start-button {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  min-height: 41px;
  margin-top: 3px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 690;
  text-underline-offset: 4px;
}
.record-start-art {
  position: relative;
  min-width: 0;
  overflow: hidden;
  border-radius: 11px;
  margin: 7px 7px 7px 0;
}
.record-start-art img {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 50%;
}
.record-text-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 42px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
  text-decoration: none;
  text-underline-offset: 4px;
}
.record-text-link:hover {
  text-decoration: underline;
}
.record-text-link svg,
.record-start-button svg {
  flex-shrink: 0;
}
.records-content {
  display: grid;
  gap: 19px;
  margin-top: 21px;
}
.records-secondary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}
.records-secondary > :only-child {
  grid-column: 1 / -1;
}
.record-section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 7px 12px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.record-section-heading h2,
.record-timeline h2 {
  color: var(--primary-strong);
  font-size: clamp(19px, 2.25vw, 24px);
}
.record-section-heading h2 span {
  color: var(--muted);
  margin-inline-start: 5px;
  font-size: var(--fs-sm);
  font-weight: 500;
  white-space: nowrap;
}
.record-filter {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.record-filter label {
  margin: 0;
  color: var(--fg-soft);
  white-space: nowrap;
}
.record-filter select {
  width: clamp(105px, 14vw, 179px);
  min-width: 0;
}
.record-empty {
  padding: 12px 14px 6px;
  border-radius: 12px;
  background: #faf0e5;
}
.record-empty p,
.record-town-empty,
.record-timeline-empty {
  margin: 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.record-empty button {
  padding: 0;
}
.record-list,
.record-timeline-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.record-item {
  padding: 11px 2px 6px;
  border-bottom: 1px solid var(--border);
  overflow-wrap: anywhere;
}
.record-item:first-child {
  border-top: 1px solid var(--border);
}
.record-observations .record-list {
  display: grid;
  gap: 9px;
}
.record-observations .record-item {
  padding: 12px 16px 5px;
  border: 1px solid var(--border);
  border-radius: 13px;
  background: var(--card);
}
.record-observations .record-item:first-child {
  background: #fdf5e9;
}
.record-observations .record-example {
  padding-bottom: 13px;
  background: #faf3ee;
}
.record-observations .record-example:nth-child(2) {
  background: #f5f7ee;
}
.record-observations .record-example:nth-child(3) {
  background: #faf3f5;
}
.record-example-mark {
  flex: none;
  align-self: flex-start;
  padding: 2px 8px;
  border: 1px solid var(--border-strong);
  border-radius: 7px;
  color: var(--primary-strong);
  font-size: var(--fs-xs);
  background: var(--card);
}
.record-overview {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 7px 12px;
}
.record-summary {
  min-width: 0;
}
.record-item h3 {
  color: var(--fg);
  font-size: clamp(17px, 1.8vw, 20px);
  line-height: 1.4;
}
.record-meta {
  margin: 0 0 2px;
  color: var(--muted);
  font-size: var(--fs-xs);
  font-variant-numeric: tabular-nums;
}
.record-meta span {
  margin-inline-start: 5px;
}
.record-goal,
.record-snippet,
.record-town-note {
  margin: 3px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.64;
}
.record-preview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(174px, 100%), 1fr));
  gap: 8px 20px;
  margin: 8px 0 0;
  padding-top: 8px;
  border-top: 1px solid var(--border);
}
.record-preview > div {
  min-width: 0;
}
.record-preview dt {
  color: var(--primary-strong);
  font-size: var(--fs-xs);
  font-weight: 690;
}
.record-preview dd {
  margin: 1px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.54;
  overflow-wrap: anywhere;
}
.record-preview--compact dd {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.record-open-link {
  flex: none;
}
.record-details {
  margin-top: 3px;
}
.record-details summary {
  width: fit-content;
  min-height: 42px;
  padding-block: 8px;
  color: var(--primary-strong);
  cursor: pointer;
  font-size: var(--fs-sm);
}
.record-details summary:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
  border-radius: 4px;
}
.record-step-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: var(--fs-xs);
}
.record-step-name {
  width: 34%;
}
.record-step-support {
  width: 31%;
}
.record-step-table :is(th, td) {
  text-align: start;
  padding: 5px 6px;
  border-bottom: 1px solid var(--border);
  overflow-wrap: anywhere;
  vertical-align: top;
}
.record-step-table th {
  color: var(--primary-strong);
  background: var(--primary-tint);
}
.record-notes {
  display: grid;
  gap: 4px;
  margin: 8px 0;
  font-size: var(--fs-sm);
}
.record-notes > div {
  display: flex;
  gap: 9px;
  color: var(--fg-soft);
}
.record-notes dt {
  flex: none;
  color: var(--fg);
  font-weight: 640;
}
.record-notes dd {
  margin: 0;
  min-width: 0;
}
.record-rushed {
  font-size: var(--fs-xs);
  color: var(--warn);
  margin: 7px 0;
}
.record-town {
  min-width: 0;
}
.record-town-item {
  padding-bottom: 10px;
}
.record-town-empty {
  padding: 9px 2px;
  border-top: 1px solid var(--border);
}
.record-timeline {
  min-width: 0;
  padding: 15px 16px 10px;
  border: 1px solid var(--border);
  border-radius: 15px;
  background: #fcf5e9;
}
.record-timeline h2 {
  margin-bottom: 12px;
}
.record-timeline-list li {
  position: relative;
  border-inline-start: 1px solid var(--border-strong);
  margin-inline-start: 4px;
  padding: 0 0 11px 13px;
  overflow-wrap: anywhere;
}
.record-timeline-list li:last-child {
  padding-bottom: 0;
}
.record-timeline-list li::before {
  content: '';
  position: absolute;
  inset-inline-start: -4px;
  top: 7px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #a77d53;
}
.record-timeline-list li[data-kind='plan']::before {
  background: #77816a;
}
.record-timeline-list li[data-kind='report']::before {
  background: #a47080;
}
.record-timeline-link {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 680;
  text-underline-offset: 3px;
}
.record-timeline-link svg {
  flex-shrink: 0;
}
.record-timeline-list p {
  margin: 1px 0 0;
  color: var(--muted);
  font-size: var(--fs-xs);
  line-height: 1.54;
}
.record-timeline-more {
  margin-top: 5px;
  padding-inline: 0;
}
@media (max-width: 720px) {
  .records-actions,
  .records-secondary {
    grid-template-columns: minmax(0, 1fr);
  }
  .records-actions {
    gap: 10px;
  }
  .records-content {
    margin-top: 18px;
  }
}
@media (max-width: 400px) {
  .record-start-card {
    grid-template-columns: minmax(0, 1.85fr) minmax(74px, 0.9fr);
  }
  .record-start-copy {
    padding: 13px 10px 13px 13px;
  }
  .record-start-copy h2 {
    font-size: 20px;
  }
  .record-quick-scenes a {
    font-size: var(--fs-xs);
    padding-inline: 7px;
  }
  .record-observations .record-item {
    padding-inline: 11px;
  }
  .record-overview {
    column-gap: 5px;
  }
  .record-open-link {
    gap: 2px;
  }
  .record-step-table :is(th, td) {
    padding-inline: 3px;
  }
}
</style>
