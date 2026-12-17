<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { FAMILY_OBSERVATIONS } from '../data/familyObservations';
import { cardByCode } from '../data/courses';
import {
  activitiesForGoal,
  assessmentGoalChoices,
  goalEdits,
  validSupportGoal,
  type SupportGoalEdits,
} from '../lib/supportPlan';
import { useDemo } from '../stores/demo';
import Icon from '../ui/Icon.vue';

const store = useDemo();
const route = useRoute();
const router = useRouter();
const choices = computed(() => assessmentGoalChoices(store.assessment));
const unusedForms = computed(() =>
  FAMILY_OBSERVATIONS.filter((form) => !choices.value.some((choice) => choice.form.id === form.id)),
);
const goalId = computed(() => (typeof route.query.goalId === 'string' ? route.query.goalId : ''));
const editing = computed(() => Boolean(goalId.value));
const target = computed(() =>
  Number(route.query.planVersion) === store.plan.version
    ? store.plan.goals.find((goal) => goal.id === goalId.value && goal.state === 'active')
    : undefined,
);
const revisionEvidence = computed(() =>
  typeof route.query.observationId === 'string'
    ? store.observations.find(
        (item) =>
          item.id === route.query.observationId &&
          item.goalId === goalId.value &&
          item.planVersion === store.plan.version &&
          item.planId === store.plan.planId,
      )
    : undefined,
);

const selected = ref<string[]>([]);
const values = ref<Record<string, SupportGoalEdits>>({});
const expectedPlan = ref(store.plan.version);
const expectedAssessment = ref(store.assessment.version);
const error = ref('');
const saving = ref(false);

watch(
  () => route.fullPath,
  () => {
    expectedPlan.value = store.plan.version;
    expectedAssessment.value = store.assessment.version;
    selected.value = [];
    const goal = target.value;
    values.value = goal ? { [goal.id]: goalEdits(goal) } : {};
    error.value = '';
  },
  { immediate: true },
);

function toggle(id: string) {
  error.value = '';
  if (selected.value.includes(id)) {
    selected.value = selected.value.filter((item) => item !== id);
    return;
  }
  const choice = choices.value.find((item) => item.finding.id === id);
  if (!choice || selected.value.length === 2) return;
  values.value[id] ??= goalEdits({ ...choice.pattern, activityCodes: choice.pattern.activities, wish: '' });
  selected.value = [...selected.value, id];
}

const drafts = computed(() => {
  const goal = target.value;
  if (editing.value)
    return goal && values.value[goal.id]
      ? [
          {
            id: goal.id,
            label: goal.title,
            activities: activitiesForGoal(goal),
            edits: values.value[goal.id],
          },
        ]
      : [];
  return selected.value.flatMap((id) => {
    const choice = choices.value.find((item) => item.finding.id === id);
    return choice && values.value[id]
      ? [{ id, label: choice.form.title, activities: choice.pattern.activities, edits: values.value[id] }]
      : [];
  });
});
const canSave = computed(
  () =>
    drafts.value.length > 0 &&
    drafts.value.every(({ edits, activities }) => validSupportGoal(edits, activities)),
);

async function save() {
  if (saving.value || !canSave.value) return;
  const input = drafts.value;
  saving.value = true;
  error.value = '';
  try {
    const result = editing.value
      ? store.reviseSupportGoal({
          planVersion: expectedPlan.value,
          goalId: goalId.value,
          observationId:
            typeof route.query.observationId === 'string' ? route.query.observationId : undefined,
          edits: input[0].edits,
        })
      : store.createSupportPlan({
          planVersion: expectedPlan.value,
          assessmentVersion: expectedAssessment.value,
          goals: input.map(({ id, edits }) => ({ findingId: id, edits })),
        });
    if (result.ok)
      await router.push({
        name: 'family-plan',
        query: { planVersion: String(result.plan.version), goalId: editing.value ? goalId.value : undefined },
      });
    else error.value = result.reason;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="plan-builder">
    <header class="builder-heading">
      <BackButton :to="{ name: 'family-plan' }">回家庭计划与回顾</BackButton>
      <h1>{{ editing ? '调整这个目标' : '从家庭观察制定计划' }}</h1>
      <p v-if="editing && revisionEvidence">
        参考 {{ revisionEvidence.observedAt }} 的生活观察，可以改一项下次想试的做法。
      </p>
      <p v-else-if="editing">按家里的实际情况修改，保存后会生成下一版。</p>
      <p v-else>挑一到两个想先支持的场景，按孩子的情况修改目标和活动。</p>
    </header>

    <section v-if="editing && !target" class="builder-empty">
      <h2>从当前计划选择目标</h2>
      <BackButton :to="{ name: 'plan' }">回孩子的支持计划</BackButton>
    </section>

    <section v-else-if="!editing && !choices.length" class="builder-empty">
      <h2>先记一件最近发生的事</h2>
      <div class="builder-starts">
        <RouterLink
          v-for="form in FAMILY_OBSERVATIONS"
          :key="form.id"
          :to="{ name: 'family-observation', params: { id: form.id }, query: { returnTo: 'family-plan' } }"
          class="builder-start"
          data-pet-avoid
        >
          <img :src="form.art" alt="" width="80" height="60" />
          <span
            ><strong>{{ form.title }}</strong
            ><span>{{ form.summary }}</span></span
          >
          <Icon name="arrow" :size="17" />
        </RouterLink>
      </div>
    </section>

    <div v-else class="builder-layout" :class="{ 'is-editing': editing }">
      <section v-if="!editing" class="builder-choices" aria-labelledby="builder-choice-title">
        <h2 id="builder-choice-title">选想先支持的场景</h2>
        <label
          v-for="choice in choices"
          :key="choice.finding.id"
          class="builder-choice"
          :class="{ 'is-picked': selected.includes(choice.finding.id) }"
        >
          <input
            type="checkbox"
            :checked="selected.includes(choice.finding.id)"
            :disabled="selected.length === 2 && !selected.includes(choice.finding.id)"
            @change="toggle(choice.finding.id)"
          />
          <span>
            <strong>{{ choice.form.title }}</strong>
            <span class="builder-answers">
              <span v-for="(answer, index) in choice.answers" :key="index">{{ answer }}</span>
            </span>
          </span>
          <img :src="choice.form.art" alt="" width="48" height="40" />
        </label>
        <div v-if="unusedForms.length" class="builder-add-notes">
          <RouterLink
            v-for="form in unusedForms"
            :key="form.id"
            :to="{ name: 'family-observation', params: { id: form.id }, query: { returnTo: 'family-plan' } }"
            class="builder-link"
            data-pet-avoid
            >补记{{ form.title }} <Icon name="arrow" :size="15"
          /></RouterLink>
        </div>
      </section>

      <form class="builder-draft" @submit.prevent="save">
        <h2>{{ editing ? '下次一起试的做法' : '计划草稿' }}</h2>
        <p v-if="!drafts.length">选一个生活场景，就能看到可以一起试的目标和活动。</p>
        <fieldset v-for="draft in drafts" :key="draft.id" class="builder-fields">
          <legend>{{ draft.label }}</legend>
          <label>目标名称 <input v-model="draft.edits.title" type="text" maxlength="60" required /></label>
          <label
            >搭配的活动
            <select v-model="draft.edits.activityCode">
              <option v-for="code in draft.activities" :key="code" :value="code">
                {{ cardByCode(code)?.title ?? code }}
              </option>
            </select>
          </label>
          <label class="builder-wide"
            >希望孩子能做什么
            <textarea v-model="draft.edits.observable" rows="2" maxlength="240" required></textarea>
          </label>
          <label class="builder-wide"
            >当场怎么帮
            <textarea v-model="draft.edits.adultResponse" rows="2" maxlength="240" required></textarea>
          </label>
          <label class="builder-wide"
            >孩子和家里的期待
            <input
              v-model="draft.edits.wish"
              type="text"
              maxlength="200"
              placeholder="可选，写一句想让生活更轻松的事"
          /></label>
        </fieldset>
        <div v-if="drafts.length" class="builder-actions">
          <button type="submit" class="primary" :disabled="saving || !canSave" data-pet-avoid>
            {{ editing ? '保存下一版计划' : '保存这版计划' }} <Icon name="arrow" :size="17" />
          </button>
          <p v-if="error" role="alert">{{ error }}</p>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.plan-builder {
  max-width: 1000px;
  margin-inline: auto;
}
.builder-heading {
  margin-bottom: var(--sp-5);
}
.builder-heading h1 {
  margin: 0 0 5px;
  font-size: clamp(1.5rem, 3vw, 2rem);
}
.builder-heading p,
.builder-draft > p {
  margin: 0;
  color: var(--fg-soft);
}
.builder-layout {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.4fr);
  gap: 15px;
  align-items: start;
}
.builder-layout.is-editing {
  grid-template-columns: minmax(0, 1fr);
  max-width: 660px;
}
.builder-choices,
.builder-draft,
.builder-empty {
  min-width: 0;
  margin: 0;
  padding: clamp(12px, 2vw, 18px);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
}
.builder-choices {
  background: #fff9ed;
}
.builder-choices h2,
.builder-draft h2,
.builder-empty h2 {
  margin: 0 0 8px;
  font-weight: 700;
  font-size: var(--fs-h3);
}
.builder-choice {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  gap: 8px;
  align-items: start;
  margin-block: 4px 8px;
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--card);
  cursor: pointer;
}
.builder-choice.is-picked {
  border-color: var(--primary-strong);
  background: #fff1d8;
}
.builder-choice input {
  width: 16px;
  height: 16px;
  margin: 3px 0 0;
  accent-color: var(--primary-strong);
}
.builder-choice img {
  width: clamp(38px, 4vw, 48px);
  height: 40px;
  object-fit: cover;
  border-radius: 7px;
}
.builder-answers {
  display: grid;
  gap: 2px;
  margin-top: 4px;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.builder-link,
.builder-actions button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
}
.builder-link {
  color: var(--primary-strong);
  font-size: var(--fs-sm);
}
.builder-add-notes {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 8px;
}
.builder-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px 12px;
  min-width: 0;
  margin: 13px 0 0;
  padding: 10px 0 0;
  border: 0;
  border-top: 1px solid var(--border);
}
.builder-wide {
  grid-column: 1 / -1;
}
.builder-fields legend {
  padding-inline-end: 8px;
  font-weight: 700;
}
.builder-fields label {
  display: grid;
  gap: 3px;
  font-size: var(--fs-sm);
  font-weight: 650;
}
.builder-fields input,
.builder-fields select,
.builder-fields textarea {
  width: 100%;
  min-width: 0;
  font-weight: 400;
}
.builder-fields textarea {
  min-height: 67px;
  resize: vertical;
}
.builder-actions {
  margin-top: 12px;
}
.builder-actions p {
  color: #873d2e;
  margin: 5px 0 0;
  font-size: var(--fs-sm);
}
.builder-starts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
  gap: 10px;
}
.builder-start {
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
  padding: 8px;
  background: #fbf1de;
  border-radius: 9px;
}
.builder-start img {
  width: 60px;
  height: 46px;
  object-fit: cover;
  border-radius: 6px;
}
.builder-start span span {
  display: block;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
@media (max-width: 760px) {
  .builder-layout,
  .builder-fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
