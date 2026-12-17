<script setup lang="ts">
import { computed, useId } from 'vue';
import { OUTCOME_LABEL, type SupportLevel } from '../data/demo';
import type { ReviewEvidence } from '../lib/reviewHighlights';

const props = defineProps<{
  title: string;
  records: readonly ReviewEvidence[];
  totalCount: number;
  comparable: boolean;
  simulated?: boolean;
}>();

type Step = ReviewEvidence['steps'][number];
type RecordedOutcome = 'completed' | 'not-completed' | 'paused';
type Cell = {
  text: string;
  tone: 'quiet' | 'own' | 'pointed' | 'prompt' | 'paused';
  outcome?: RecordedOutcome;
  support?: SupportLevel;
  detail?: string;
};

const captionId = useId();
const notesId = useId();
const visits = computed(() => {
  const dates = props.records.map((record) => record.observedAt.slice(0, 10));
  return props.records.map((record, index) => ({
    ...record,
    ordinal:
      dates.filter((date) => date === dates[index]).length > 1
        ? index === 0
          ? 1
          : props.totalCount - props.records.length + index + 1
        : null,
  }));
});
const notes = computed(() => {
  const support = visits.value[0]?.visualSupport;
  const sharedChecklist =
    support?.includes('同一张') &&
    support.includes('照片清单') &&
    !/[没未不无]/.test(support) &&
    visits.value.every((record) => record.visualSupport === support);
  return [
    sharedChecklist && '每次都备有同一张照片清单。',
    !props.comparable && '图中逐次呈现当时的支持。',
    props.totalCount > visits.value.length && `共 ${props.totalCount} 次，图中展示第 1 次和最近 2 次。`,
  ]
    .filter(Boolean)
    .join(' ');
});

const methods = {
  none: { text: '自己做', detail: '无额外提示', tone: 'own' },
  gesture: { text: '手势后完成', detail: '手势提示', tone: 'pointed' },
  verbal: { text: '口头提示后完成', detail: '口头提示', tone: 'prompt' },
  model: { text: '示范后完成', detail: '示范', tone: 'prompt' },
  joint: { text: '共同完成', detail: '一起做', tone: 'prompt' },
  mixed: { text: '多种提示后完成', detail: '多种提示', tone: 'prompt' },
} satisfies Record<SupportLevel, Omit<Cell, 'outcome' | 'support'>>;

function dateLabel(value: string, compact = false) {
  const date = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!date) return value;
  const month = Number(date[2]);
  const day = Number(date[3]);
  return compact ? `${month}/${day}` : `${month}月${day}日`;
}

function noteDescribes(note: string, pattern: RegExp): boolean {
  return note
    .split(/[，。；;！!]/)
    .some((clause) => !/(?:没|未|不曾|不用|不需要|无需)/.test(clause) && pattern.test(clause));
}

function stepStatus(step?: Step): Cell {
  if (step?.opportunity === 'no-opportunity') return { text: '没有机会', tone: 'quiet' };
  if (step?.opportunity !== 'happened') return { text: '未观察', tone: 'quiet' };
  const support =
    step.support && Object.hasOwn(methods, step.support) ? (step.support as SupportLevel) : undefined;
  const method = support ? methods[support] : undefined;
  const outcome = step.outcome;
  if (outcome === 'paused' || outcome === 'not-completed') {
    return { text: OUTCOME_LABEL[outcome], tone: 'paused', outcome, support, detail: method?.detail };
  }
  if (outcome !== 'completed') return { text: '未记录结果', tone: 'quiet', detail: method?.detail };

  const note = step.supportNote || '';
  const pointedAtPhoto = noteDescribes(note, /指.{0,12}(?:照片|图卡|图片)/);
  const usedPhoto = noteDescribes(note, /(?:自己|主动)(?:看照片|看图)/);
  const verbal = noteDescribes(note, /(?:口头提醒|口头提示|再说|再提醒)/);

  if (support === 'none' && usedPhoto) return { text: '看图自己做', tone: 'own', outcome, support };
  if (support === 'gesture' && pointedAtPhoto)
    return { text: '指图后完成', tone: 'pointed', outcome, support };
  if (support === 'mixed' && pointedAtPhoto && verbal)
    return { text: '指图＋口头提醒', tone: 'prompt', outcome, support };
  if (!method) return { text: '已完成', detail: '方式未记录', tone: 'quiet', outcome };
  return { text: method.text, tone: method.tone, outcome, support };
}

const rows = computed(() => {
  const stepLabels = new Map<number, string>();
  for (const record of visits.value) {
    for (const step of record.steps) stepLabels.set(step.stepIndex, step.stepLabel);
  }
  return Array.from(stepLabels)
    .sort(([a], [b]) => a - b)
    .map(([index, label]) => {
      const cells = visits.value.map((record) =>
        stepStatus(record.steps.find((step) => step.stepIndex === index && step.stepLabel === label)),
      );
      const observed = cells.filter((cell) => cell.outcome);
      const latest = observed.at(-1);
      const changed =
        props.comparable &&
        !!latest &&
        observed
          .slice(0, -1)
          .some(
            (cell) =>
              cell.outcome !== latest.outcome ||
              (cell.support && latest.support && cell.support !== latest.support),
          );
      return { index, label, cells, changed };
    });
});
</script>

<template>
  <figure v-if="visits.length && rows.length" class="review-step-chart">
    <figcaption :id="captionId">
      <strong>{{ title }}</strong>
      <span v-if="simulated">· 模拟观察</span>
    </figcaption>
    <table :aria-labelledby="captionId" :aria-describedby="notes ? notesId : undefined">
      <thead>
        <tr>
          <th scope="col">步骤</th>
          <th v-for="visit in visits" :key="visit.id" scope="col">
            <time :datetime="visit.observedAt" :aria-label="dateLabel(visit.observedAt)">
              <span class="step-date-full">{{ dateLabel(visit.observedAt) }}</span>
              <span class="step-date-compact">{{ dateLabel(visit.observedAt, true) }}</span>
            </time>
            <span v-if="visit.ordinal" class="step-chart-detail">第 {{ visit.ordinal }} 次</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.index" :class="{ 'review-step-changed': row.changed }">
          <th scope="row">
            {{ row.label }}
            <span v-if="row.changed" class="step-chart-detail">有变化</span>
          </th>
          <td v-for="(cell, index) in row.cells" :key="visits[index].id">
            <span class="step-chart-status" :data-tone="cell.tone">{{ cell.text }}</span>
            <span v-if="cell.detail" class="step-chart-detail">{{ cell.detail }}</span>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="notes" :id="notesId" class="step-chart-note">{{ notes }}</p>
  </figure>
</template>

<style scoped>
.review-step-chart {
  margin: 0;
  min-width: 0;
  break-inside: avoid;
}

.review-step-chart figcaption {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0 0.35rem;
  color: var(--fg);
  margin-bottom: 0.35rem;
  line-height: 1.45;
}

.review-step-chart figcaption strong {
  min-width: 0;
  overflow-wrap: anywhere;
  text-wrap: pretty;
}

.review-step-chart figcaption span,
.review-step-chart .step-chart-note,
.step-chart-detail {
  font-size: var(--fs-sm);
  color: var(--fg-soft);
}

.review-step-chart table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: var(--fs-sm);
  line-height: 1.4;
}

.review-step-chart th,
.review-step-chart td {
  padding: 0.4rem 0.22rem;
  text-align: center;
  vertical-align: middle;
  overflow-wrap: anywhere;
}

.review-step-chart thead {
  color: var(--fg-soft);
  font-variant-numeric: tabular-nums;
}

.review-step-chart time {
  white-space: nowrap;
}
.step-date-compact {
  display: none;
}
.step-chart-detail {
  display: block;
  margin-top: 0.1rem;
  font-size: var(--fs-xs);
  font-weight: 400;
  line-height: 1.35;
}

.review-step-chart th:first-child {
  text-align: left;
  padding-inline-start: 0.4rem;
  width: 28%;
  text-wrap: balance;
}

.review-step-chart tbody tr {
  border-top: 1px solid var(--border);
}

.review-step-chart .review-step-changed {
  background: #fff8eb;
}

.review-step-chart .step-chart-status {
  background: #eee7db;
  border-radius: 0.35rem;
  color: #493c32;
  display: inline-block;
  max-width: 100%;
  padding: 0.2rem 0.35rem;
  line-height: 1.35;
  text-wrap: balance;
}

.review-step-chart [data-tone='own'] {
  background: #e7eee2;
}
.review-step-chart [data-tone='pointed'] {
  background: #f5e9c9;
}
.review-step-chart [data-tone='prompt'] {
  background: #f3e0d2;
}
.review-step-chart [data-tone='paused'] {
  background: #f4e4df;
}

.review-step-chart .review-step-changed .step-chart-status {
  font-weight: 650;
}

.review-step-chart .step-chart-note {
  margin: 0.45rem 0 0;
}

@media (max-width: 430px) {
  .step-date-full {
    display: none;
  }
  .step-date-compact {
    display: inline;
  }

  .review-step-chart th,
  .review-step-chart td {
    padding-inline: 0.14rem;
  }

  .review-step-chart th:first-child {
    padding-inline-start: 0.25rem;
    width: 30%;
  }

  .review-step-chart .step-chart-status {
    padding-inline: 0.15rem;
  }
}
</style>
