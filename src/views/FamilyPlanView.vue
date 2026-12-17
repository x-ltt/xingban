<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { EXPERIENCE_LABEL, SUPPORT_LABEL } from '../data/demo';
import { PLAN_ACTIVITY_ART } from '../data/courses';
import { useDemo } from '../stores/demo';
import Icon from '../ui/Icon.vue';

const route = useRoute();
const router = useRouter();
const store = useDemo();
const plan = computed(() => {
  const version =
    typeof route.query.planVersion === 'string' ? Number(route.query.planVersion) : store.plan.version;
  return store.planForVersion(version) ?? store.plan;
});
const selectedVersion = computed({
  get: () => plan.value.version,
  set: (version: number) => {
    void router.replace({ name: 'family-plan', query: { planVersion: String(version) } });
  },
});
const goal = computed(() => plan.value.goals.find((item) => item.id === route.query.goalId));
const isCurrent = computed(() => plan.value.id === store.plan.id);
const observations = computed(() =>
  store.observations.filter(
    (item) => item.planId === plan.value.planId && item.planVersion === plan.value.version,
  ),
);
const goals = computed(() =>
  plan.value.goals.map((item) => ({
    ...item,
    image: PLAN_ACTIVITY_ART[item.activityCodes[0]],
    count: observations.value.filter((record) => record.goalId === item.id).length,
  })),
);
const goalObservations = computed(() =>
  observations.value.filter((record) => record.goalId === goal.value?.id),
);
const recent = computed(() =>
  [...goalObservations.value]
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt) || b.savedAt.localeCompare(a.savedAt))
    .slice(0, 3)
    .map((record) => ({
      ...record,
      supports: [
        ...new Set(
          record.steps.flatMap((step) => {
            if (step.opportunity !== 'happened' || !step.support) return [];
            return [
              step.support === 'mixed' && step.supportNote ? step.supportNote : SUPPORT_LABEL[step.support],
            ];
          }),
        ),
      ].join('、'),
    })),
);
const recordQuery = computed(() => ({ goalId: goal.value?.id, planVersion: String(plan.value.version) }));
const experienceSource = { child: '孩子自己说', adult: '成人转述', observation: '观察推测' };
const familyBurden = { none: '没有额外负担', light: '有一点负担', heavy: '负担明显', unknown: '' };
const familyReviewArt = '/records/family-journal.webp';
</script>

<template>
  <div class="family-plan-workspace">
    <header v-if="!goal" class="family-hub-hero">
      <div class="family-plan-heading">
        <h1>家庭计划与回顾</h1>
        <p>从家里最近的观察定下想先支持的目标，也可以回看什么办法用得顺手。</p>
        <div class="family-plan-actions">
          <RouterLink :to="{ name: 'plan-builder' }" class="btn primary" data-pet-avoid>
            <Icon name="edit" :size="17" /> 从家庭观察制定计划
          </RouterLink>
          <RouterLink
            v-if="isCurrent"
            :to="{ name: 'r2', query: { view: 'latest' } }"
            class="btn"
            data-pet-avoid
            >查看计划报告</RouterLink
          >
        </div>
      </div>
      <div class="family-hero-art"><img :src="familyReviewArt" alt="" width="1448" height="1086" /></div>
    </header>

    <section v-if="!goal" class="family-goal-list" aria-labelledby="family-goals-title">
      <div class="family-plan-row">
        <h2 id="family-goals-title"><Icon name="chart" :size="20" /> 按目标回顾</h2>
        <label v-if="store.planVersions.length > 1" class="family-plan-versions">
          计划版本
          <select v-model="selectedVersion">
            <option
              v-for="version in [...store.planVersions].reverse()"
              :key="version.id"
              :value="version.version"
            >
              第 {{ version.version }} 版 · {{ version.formedAt }}
            </option>
          </select>
        </label>
      </div>
      <ul v-if="goals.length" class="family-goals">
        <li v-for="item in goals" :key="item.id">
          <RouterLink
            :to="{ name: 'family-plan', query: { goalId: item.id, planVersion: String(plan.version) } }"
            data-pet-avoid
          >
            <div class="family-goal-title">
              <img v-if="item.image" :src="item.image" alt="" width="52" height="43" />
              <h3>{{ item.title }}</h3>
            </div>
            <p v-if="item.observable" class="family-goal-preview">{{ item.observable }}</p>
            <div class="family-goal-foot">
              <span>已记录 {{ item.count }} 次</span>
              <strong>看回顾 <Icon name="arrow" :size="16" /></strong>
            </div>
          </RouterLink>
        </li>
      </ul>
      <p v-else>可以先从一件日常小事制定一个目标。</p>
    </section>

    <template v-else>
      <header class="family-plan-heading family-goal-heading">
        <BackButton :to="{ name: 'family-plan', query: { planVersion: String(plan.version) } }"
          >回家庭计划与回顾</BackButton
        >
        <h1>{{ goal.title }}</h1>
        <p>计划第 {{ plan.version }} 版 · 已记录 {{ goalObservations.length }} 次</p>
        <p v-if="goal.observable" class="family-goal-action">{{ goal.observable }}</p>
      </header>
      <section class="family-plan-panel" aria-labelledby="family-attempts-title">
        <h2 id="family-attempts-title"><Icon name="record" :size="20" /> 最近的生活观察</h2>
        <p v-if="goal.reviewPlan" class="family-how">{{ goal.reviewPlan }}</p>
        <p v-if="!recent.length">生活里有机会试一试时，可以记下当时用了什么帮助、孩子感觉怎样。</p>
        <article v-for="record in recent" :key="record.id" class="family-attempt">
          <h3>
            {{ record.observedAt }}<template v-if="record.scene"> · {{ record.scene }}</template>
          </h3>
          <dl
            class="family-attempt-facts"
            v-if="
              record.supports ||
              record.childExperience !== 'unknown' ||
              familyBurden[record.familyBurden] ||
              record.burdenNote
            "
          >
            <div v-if="record.supports">
              <dt>用过的提示或帮助</dt>
              <dd>{{ record.supports }}</dd>
            </div>
            <div v-if="record.childExperience !== 'unknown'">
              <dt>孩子的感受</dt>
              <dd>
                {{ EXPERIENCE_LABEL[record.childExperience]
                }}<template v-if="experienceSource[record.experienceSource]">
                  · {{ experienceSource[record.experienceSource] }}</template
                >
              </dd>
            </div>
            <div v-if="familyBurden[record.familyBurden] || record.burdenNote">
              <dt>家长记录的负担</dt>
              <dd>
                {{ [familyBurden[record.familyBurden], record.burdenNote].filter(Boolean).join(' · ') }}
              </dd>
            </div>
          </dl>
          <RouterLink :to="{ name: 'record-detail', params: { id: record.id } }" class="family-back"
            >看这条观察 <Icon name="arrow" :size="15"
          /></RouterLink>
        </article>
        <div v-if="isCurrent && goal.state === 'active'" class="family-plan-actions">
          <RouterLink
            :to="{ name: 'record-new', query: { ...recordQuery, returnTo: 'family-plan' } }"
            class="btn"
            data-pet-avoid
            >记一次观察</RouterLink
          >
          <RouterLink
            :to="{ name: 'plan-builder', query: { ...recordQuery, observationId: recent[0]?.id } }"
            class="btn primary"
            data-pet-avoid
            >调整这个目标</RouterLink
          >
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.family-plan-workspace {
  max-width: 1120px;
  margin-inline: auto;
}
.family-plan-heading {
  display: grid;
  gap: 6px;
  margin-bottom: 15px;
}
.family-plan-heading h1 {
  margin: 0;
  font-size: clamp(1.45rem, 3vw, 1.95rem);
  line-height: 1.28;
}
.family-plan-heading p,
.family-plan-panel > p,
.family-goal-list > p {
  margin: 2px 0 0;
  color: var(--fg-soft);
}
.family-hub-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 38%);
  min-height: 206px;
  margin-bottom: clamp(17px, 2.5vw, 27px);
  overflow: hidden;
  border: 1px solid #ebdbbd;
  border-radius: var(--r-md);
  background: #faecd3;
}
.family-hub-hero .family-plan-heading {
  align-content: center;
  margin: 0;
  padding: clamp(16px, 2.7vw, 31px);
}
.family-hub-hero p {
  max-width: 36em;
}
.family-hero-art {
  position: relative;
  min-width: 0;
}
.family-hero-art img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 49%;
}
.family-goal-heading {
  padding: clamp(13px, 2vw, 21px);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: #fff5e5;
}
.family-goal-heading .family-goal-action {
  margin-top: 3px;
  max-width: 61ch;
}
.family-plan-panel {
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: clamp(12px, 2vw, 19px);
  background: var(--card);
}
.family-plan-row {
  display: flex;
  gap: 8px 12px;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}
.family-plan-panel h2,
.family-plan-row h2 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: clamp(1.07rem, 2vw, 1.3rem);
}
.family-plan-panel h2 svg,
.family-plan-row h2 svg {
  color: var(--primary-strong);
  flex: none;
}
.family-plan-versions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin: 0;
  font-size: var(--fs-sm);
}
.family-plan-versions select {
  width: auto;
  max-width: 100%;
}
.family-goals {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 238px), 1fr));
  gap: 12px;
  list-style: none;
  padding: 0;
  margin: 11px 0 0;
}
.family-goals a {
  display: flex;
  flex-direction: column;
  gap: 9px;
  height: 100%;
  padding: clamp(11px, 1.8vw, 16px);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  color: var(--fg);
  background: #fffdf8;
}
.family-goals a:hover {
  border-color: #caaa80;
  background: #fcf2e3;
  text-decoration: none;
}
.family-goal-title {
  display: flex;
  align-items: center;
  gap: 9px;
}
.family-goal-title img {
  flex: none;
  width: 52px;
  height: 43px;
  border-radius: 7px;
  object-fit: cover;
}
.family-goal-title h3 {
  margin: 0;
  line-height: 1.35;
  font-size: var(--fs-h3);
}
.family-goal-preview {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  margin: 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.55;
}
.family-goal-foot {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--border);
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.family-goal-foot strong {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--primary-strong);
}
.family-goals svg,
.family-back svg {
  flex: none;
  color: var(--primary-strong);
}
.family-plan-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.family-plan-actions .btn,
.family-back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
}
.family-back {
  width: fit-content;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
}
.family-plan-panel .family-how {
  margin-top: 7px;
  font-size: var(--fs-sm);
}
.family-attempt {
  padding: 12px 13px 2px;
  margin-top: 10px;
  background: #fff7e8;
  border-radius: 9px;
}
.family-attempt h3 {
  margin: 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.family-attempt-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 147px), 1fr));
  gap: 6px;
  margin: 6px 0 0;
}
.family-attempt-facts > div {
  padding: 6px 8px;
  border-radius: 7px;
  background: var(--card);
  font-size: var(--fs-sm);
}
.family-attempt-facts dt {
  font-weight: 650;
}
.family-attempt-facts dd {
  margin: 2px 0 0;
  overflow-wrap: anywhere;
}
@media (max-width: 640px) {
  .family-hub-hero {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }
  .family-hero-art {
    min-height: clamp(119px, 38vw, 192px);
  }
  .family-hero-art img {
    object-position: 50% 40%;
  }
}
</style>
