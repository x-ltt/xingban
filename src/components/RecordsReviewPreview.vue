<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import type { Observation } from '../data/demo';
import type { TownObservation } from '../data/town';
import Icon from '../ui/Icon.vue';

const store = useDemo();

type FrozenNote = Pick<Observation, 'observedAt' | 'scene' | 'note'>;
type FrozenExpression = Pick<Observation, 'observedAt' | 'scene' | 'childExpression'>;
type ReviewPayload = {
  totalObservations?: number;
  evidenceSnapshot?: FrozenNote[];
  goalReviews?: { latest?: FrozenExpression | null }[];
  townObservations?: TownObservation[];
};

const snapshot = computed(() =>
  [...store.reportsOfKind('R3')].reverse().find((report) => report.status !== 'draft'),
);
const payload = computed(() => snapshot.value?.payload as ReviewPayload | undefined);
const savedTown = computed(() =>
  Array.isArray(payload.value?.townObservations) ? payload.value.townObservations : [],
);

const observationCount = computed(() => {
  const count = payload.value?.totalObservations;
  if (typeof count === 'number' && Number.isInteger(count) && count >= 0) return count;
  if (Array.isArray(payload.value?.evidenceSnapshot)) return payload.value.evidenceSnapshot.length;
  return snapshot.value?.refs.filter((ref) => ref.kind === 'observation').length ?? 0;
});

const excerpt = computed(() => {
  const notes = payload.value?.evidenceSnapshot;
  const reviews = payload.value?.goalReviews;
  const candidates = [
    ...(Array.isArray(notes)
      ? notes
          .filter((item) => item?.note?.trim())
          .map((item) => ({
            at: item.observedAt,
            scene: item.scene,
            text: item.note.trim(),
          }))
      : []),
    ...(Array.isArray(reviews)
      ? reviews.flatMap((review) => {
          const item = review?.latest;
          return item?.childExpression?.trim()
            ? [
                {
                  at: item.observedAt,
                  scene: item.scene,
                  text: item.childExpression.trim(),
                },
              ]
            : [];
        })
      : []),
    ...savedTown.value
      .filter((item) => item?.note?.trim())
      .map((item) => ({
        at: item.observedAt,
        scene: item.title,
        text: item.note.trim(),
      })),
  ];
  return candidates.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))[0];
});

const hasNewTown = computed(() =>
  store.town.observations.some(
    (observation) => !savedTown.value.some((saved) => saved?.id === observation.id),
  ),
);
</script>

<template>
  <section class="record-review" aria-labelledby="record-review-title">
    <header class="record-review-heading">
      <span class="record-review-icon" aria-hidden="true"><Icon name="chart" :size="21" /></span>
      <h2 id="record-review-title">阶段回顾</h2>
    </header>

    <div v-if="snapshot" class="record-review-summary">
      <p class="record-review-meta">
        <strong>第 {{ snapshot.version }} 版</strong>
        <time :datetime="snapshot.formedAt">{{ snapshot.formedAt }}</time>
      </p>
      <p>
        纳入 {{ observationCount }} 条生活观察<template v-if="savedTown.length"
          >、{{ savedTown.length }} 条小城现场记录</template
        >
      </p>
      <p v-if="excerpt" class="record-review-excerpt">
        <strong>{{ excerpt.scene || '回顾摘记' }}</strong>
        <span>{{ excerpt.text }}</span>
      </p>
    </div>
    <div v-else class="record-review-summary">
      <p>把保存的观察放在一起看。</p>
      <ul class="record-review-topics" aria-label="回顾内容">
        <li><span>看到了什么</span> · 孩子的尝试和感受</li>
        <li><span>用过什么帮助</span> · 当时的提示和安排</li>
        <li><span>下次怎么调</span> · 可以试试的新办法</li>
      </ul>
    </div>
    <p v-if="hasNewTown" class="record-review-new">有新的小城现场记录，打开报告即可查看整理中的内容。</p>

    <div class="record-review-actions">
      <RouterLink to="/records/report-r3" class="record-review-link" data-pet-avoid>
        打开回顾报告 <Icon name="arrow" :size="17" />
      </RouterLink>
      <RouterLink to="/records/adjust" class="record-review-adjust" data-pet-avoid>看调整预览</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.record-review {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  gap: 10px;
  padding: clamp(15px, 2.25vw, 24px);
  border: 1px solid #eee1e4;
  border-radius: 16px;
  background: #faf4f6;
}
.record-review-heading {
  display: flex;
  align-items: center;
  gap: 9px;
}
.record-review-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 37px;
  height: 37px;
  border-radius: 10px;
  background: #f3e7e9;
  color: #754e57;
}
.record-review h2 {
  margin: 0;
  color: #68454b;
  font-size: clamp(19px, 2vw, 24px);
  line-height: 1.2;
}
.record-review-summary {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  overflow-wrap: anywhere;
}
.record-review-summary p,
.record-review-new {
  margin: 0;
  line-height: 1.55;
}
.record-review-meta {
  display: flex;
  align-items: baseline;
  gap: 4px 9px;
  flex-wrap: wrap;
  font-variant-numeric: tabular-nums;
}
.record-review-meta strong,
.record-review-excerpt strong,
.record-review-topics span {
  color: #68454b;
  font-weight: 650;
}
.record-review-excerpt {
  padding-top: 6px;
}
.record-review-excerpt strong,
.record-review-excerpt span {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.record-review-excerpt strong {
  -webkit-line-clamp: 1;
}
.record-review-excerpt span {
  -webkit-line-clamp: 2;
}
.record-review-topics {
  display: grid;
  gap: 2px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
  line-height: 1.48;
}
.record-review-new {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.record-review-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 11px;
  margin-top: auto;
}
.record-review-actions a {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 42px;
  color: #68454b;
  font-size: var(--fs-sm);
  font-weight: 650;
  text-decoration: none;
  text-underline-offset: 4px;
}
.record-review-link {
  padding: 0 9px;
  border: 1px solid #e1cfd4;
  border-radius: 8px;
  background: #fffaf9;
}
.record-review-link:hover {
  background: #f6e9ee;
}
.record-review-link svg {
  flex-shrink: 0;
}
.record-review-adjust:hover {
  text-decoration: underline;
}
.record-review-actions a:focus-visible {
  outline: 2px solid #754e57;
  outline-offset: 3px;
}
</style>
