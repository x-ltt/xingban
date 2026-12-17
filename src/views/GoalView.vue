<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/** 目标详情：评估依据、起点、孩子/家长关注、关联活动、成人回应、观察方式、回顾安排。 */
import { computed } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import { cardByCode } from '../data/courses';
import Panel from '../ui/Panel.vue';
import GasChart from '../components/GasChart.vue';

const route = useRoute();
const store = useDemo();
const goalId = computed(() => String(route.params.goalId || ''));
const goal = computed(() => store.goalById(goalId.value));
const plan = computed(() => store.plan);
const planQuery = computed(() => ({ goalId: goalId.value, planVersion: String(plan.value.version) }));

const findings = computed(() => {
  if (!goal.value) return [];
  return store.assessment.findings.filter((f) => goal.value!.findingIds.includes(f.id));
});

const activities = computed(() => {
  if (!goal.value) return [];
  return goal.value.activityCodes.map((c) => cardByCode(c)).filter(Boolean);
});

const observations = computed(() => store.observationsForGoal(goalId.value));

/** 与评估起点对照：起点条件未记录，因此不给等级推算（R04/R05） */
const gasNow = computed(() => {
  const g = goal.value;
  if (!g || !g.gas) {
    return { base: null as number | null, cur: null as number | null };
  }
  return {
    base: null,
    cur: null,
    reason: '回顾时可以结合多次观察，对照下面约定的表现。',
  };
});
</script>

<template>
  <div v-if="!goal" class="page-head">
    <h1>找不到这个目标</h1>
    <BackButton to="/plan">回支持计划</BackButton>
  </div>

  <template v-else>
    <div class="page-head">
      <BackButton to="/plan">回支持计划</BackButton>
      <h1>{{ goal.title }}</h1>
      <p class="muted">{{ goal.observable }}</p>
    </div>

    <Panel title="和孩子做活动">
      <ul v-if="activities.length" class="plain">
        <li v-for="a in activities" :key="a!.code" class="activity-row">
          <div>
            <h3>{{ a!.title }}</h3>
            <p class="muted">{{ a!.minutes }} · {{ a!.tags.scene }}</p>
          </div>
          <div class="row activity-actions">
            <RouterLink
              :to="{ name: 'course-run', params: { code: a!.code }, query: planQuery }"
              class="btn primary"
              >开始活动</RouterLink
            >
            <RouterLink :to="{ name: 'course-card', params: { code: a!.code }, query: planQuery }" class="btn"
              >查看活动卡</RouterLink
            >
          </div>
        </li>
      </ul>
      <p v-else class="muted">这个目标暂无关联活动，可以先记录一次日常尝试。</p>
    </Panel>

    <Panel title="这个目标的观察" :description="observations.length ? `${observations.length} 条记录` : ''">
      <template #actions>
        <RouterLink :to="`/records/new?goalId=${goal.id}`" class="btn">记一条观察</RouterLink>
      </template>
      <ul v-if="observations.length" class="plain">
        <li v-for="o in [...observations].reverse()" :key="o.id">
          <RouterLink :to="`/records/${o.id}`" class="observation-link">
            <strong>{{ o.observedAt }} · {{ o.scene }}</strong>
            <span class="muted">
              {{ o.steps.filter((s) => s.opportunity === 'happened').length }} 项有机会观察 · 体验：{{
                o.childExperience === 'unknown' ? '未观察' : o.childExperience
              }}
            </span>
          </RouterLink>
        </li>
      </ul>
      <p v-else class="muted">可以从一次日常尝试记起。</p>
    </Panel>

    <Panel title="起点与支持条件">
      <dl class="kv">
        <div>
          <dt>真实起点</dt>
          <dd>{{ goal.baseline }}</dd>
        </div>
        <div>
          <dt>孩子与家庭希望</dt>
          <dd>{{ goal.wish }}</dd>
        </div>
        <div>
          <dt>支持条件</dt>
          <dd>{{ goal.supports }}</dd>
        </div>
        <div>
          <dt>成人回应</dt>
          <dd>{{ goal.adultResponse }}</dd>
        </div>
        <div>
          <dt>观察方式</dt>
          <dd>{{ goal.observeHow }}</dd>
        </div>
        <div>
          <dt>回顾安排</dt>
          <dd>{{ goal.reviewPlan }}</dd>
        </div>
      </dl>
    </Panel>

    <details class="panel goal-disclosure">
      <summary>目标达成标准（GAS）</summary>
      <p class="muted">先约定五级表现，回顾时沿用同一套标准。</p>
      <GasChart
        :goal-code="goal.code"
        :goal-title="goal.title"
        :definitions="goal.gas"
        :baseline="gasNow.base"
        :current="gasNow.cur"
        :unavailable-reason="gasNow.reason"
        :evidence="
          observations.length ? `最近一条观察：${observations[observations.length - 1].observedAt}` : ''
        "
      />
    </details>

    <details class="panel goal-disclosure">
      <summary>这个目标的依据</summary>
      <p class="muted">{{ goal.code }} · 计划 V{{ plan.version }}</p>
      <ul v-if="findings.length" class="plain">
        <li v-for="f in findings" :key="f.id">
          <div class="row between">
            <strong class="small">{{ f.id }} · {{ f.domain }}</strong>
            <span class="badge" :class="f.status === 'known' ? 'ok' : f.status === 'partial' ? 'info' : ''">
              {{ f.status === 'known' ? '已有资料' : f.status === 'partial' ? '初步记录' : '按需了解' }}
            </span>
          </div>
          <p class="small" style="margin: 4px 0 0">{{ f.statement }}</p>
          <p v-if="f.sources.length" class="small muted" style="margin: 2px 0 0">
            来源：{{ f.sources.join('、') }}
          </p>
        </li>
      </ul>
      <p v-else class="muted">可以从生活观察了解这个目标。</p>
    </details>
  </template>
</template>

<style scoped>
.activity-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--sp-3);
}
.activity-row h3 {
  margin-bottom: 3px;
}
.activity-actions {
  gap: var(--sp-2);
}
.observation-link {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 44px;
  border-radius: var(--r-sm);
}
.goal-disclosure summary {
  min-height: 44px;
  padding: var(--sp-2) 0;
  font-weight: 700;
  cursor: pointer;
}
.goal-disclosure summary:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.kv {
  margin: 0;
  display: grid;
  gap: var(--sp-3);
}
.kv > div {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: var(--sp-3);
}
.kv dt {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--muted);
}
.kv dd {
  margin: 0;
  font-size: var(--fs-sm);
}
@media (max-width: 560px) {
  .kv > div {
    grid-template-columns: 1fr;
    gap: 2px;
  }
}
</style>
