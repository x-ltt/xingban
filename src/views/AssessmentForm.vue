<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { KINDL_CREDIT, kindlFormForAge } from '../data/kindl';
import { KINDL_TOOL_ID } from '../data/tools';
import { useDemo } from '../stores/demo';

const store = useDemo();
const route = useRoute();
const router = useRouter();
const toolsBack = computed(() =>
  route.query.from === 'profile' ? { name: 'child-profile', hash: '#assessment-tools' } : { name: 'tools' },
);
const form = computed(() =>
  route.params.id === KINDL_TOOL_ID ? kindlFormForAge(store.child.age) : undefined,
);
const answers = ref<Record<string, number>>({});
const error = ref('');
const saving = ref(false);
const answerCount = computed(
  () => form.value?.items.filter(({ id }) => answers.value[id] !== undefined).length ?? 0,
);
const groups = computed(() => {
  const sections = new Map<string, NonNullable<typeof form.value>['items'][number][]>();
  for (const item of form.value?.items ?? []) {
    const items = sections.get(item.group) ?? [];
    items.push(item);
    sections.set(item.group, items);
  }
  return [...sections].map(([title, items]) => ({ title, items, stem: items[0].stem }));
});

watch(
  form,
  (active) => {
    answers.value = active ? { ...store.assessmentDrafts[active.id] } : {};
    error.value = '';
  },
  { immediate: true },
);

function goToGroup(group: string) {
  const section = document.getElementById('question-group-' + group);
  section?.scrollIntoView({ block: 'start' });
  section?.focus({ preventScroll: true });
}

async function saveForLater() {
  const active = form.value;
  if (!active || saving.value) return;
  saving.value = true;
  if (store.saveAssessmentDraft(active.id, answers.value)) {
    await router.push(toolsBack.value);
  } else {
    error.value = '这次没存上，你选的答案还在，可以再试一次。';
  }
  saving.value = false;
}

async function saveResult() {
  const active = form.value;
  if (!active || saving.value) return;
  const nextItem = active.items.find(({ id }) => answers.value[id] === undefined);
  if (nextItem) {
    error.value = '还有 ' + (active.items.length - answerCount.value) + ' 题。可以接着填写，也可以稍后再填。';
    const question = document.getElementById('question-' + nextItem.id);
    question?.scrollIntoView({ block: 'center' });
    question?.querySelector('input')?.focus({ preventScroll: true });
    return;
  }

  saving.value = true;
  if (store.completeKindl(active.id, answers.value)) {
    await router.push({ name: 'r1', query: { view: 'latest' } });
  } else {
    error.value = '这次没存上，你选的答案还在，可以再试一次。';
  }
  saving.value = false;
}
</script>

<template>
  <div class="assessment-flow">
    <BackButton :to="toolsBack">问卷与观察</BackButton>
    <template v-if="form">
      <header class="flow-heading">
        <h1>孩子近一周过得怎么样</h1>
        <p class="flow-meta">KINDL-R 家长问卷 · {{ store.child.nickname }} · {{ form.ageForm }}</p>
        <p class="form-instructions">{{ form.instructions }}</p>
        <p v-if="store.child.age === 6" class="small">
          这版问的是托儿所或幼儿园里的情况。孩子已入学时，可以选「日常观察」记学校生活。
        </p>
      </header>
      <div class="flow-progress">
        <div>
          <p aria-live="polite">
            已答 <strong>{{ answerCount }}</strong> / {{ form.items.length }} 题
          </p>
          <progress :value="answerCount" :max="form.items.length" aria-label="问卷填写进度" />
        </div>
        <button type="button" :disabled="saving" @click="saveForLater" data-pet-avoid>保存，稍后再填</button>
        <p v-if="error" class="flow-error" role="alert">{{ error }}</p>
      </div>
      <nav class="form-jumps" aria-label="跳到问卷中的部分">
        <button
          v-for="group in groups"
          :key="group.title"
          class="small"
          type="button"
          @click="goToGroup(group.title)"
        >
          {{ group.title }}
        </button>
      </nav>
      <form class="flow-form" novalidate @submit.prevent="saveResult">
        <section
          v-for="group in groups"
          :id="'question-group-' + group.title"
          :key="group.title"
          class="flow-group"
          :aria-label="group.title"
          tabindex="-1"
        >
          <header>
            <h2>{{ group.title }}</h2>
            <p>{{ group.stem }}</p>
          </header>
          <fieldset
            v-for="item in group.items"
            :id="'question-' + item.id"
            :key="item.id"
            class="flow-question"
          >
            <legend>{{ item.label }}</legend>
            <div class="flow-choices">
              <label v-for="option in form.options" :key="option.value">
                <input
                  v-model="answers[item.id]"
                  type="radio"
                  :name="item.id"
                  :value="option.value"
                  @change="error = ''"
                />
                <span>{{ option.label }}</span>
              </label>
            </div>
          </fieldset>
        </section>
        <div class="flow-actions">
          <button type="submit" class="primary" :disabled="saving" data-pet-avoid>保存结果并查看报告</button>
          <button type="button" :disabled="saving" @click="saveForLater">保存，稍后再填</button>
        </div>
      </form>
      <details class="flow-source">
        <summary>题本与计分来源</summary>
        <div class="row">
          <a :href="form.sourceUrl" target="_blank" rel="noopener noreferrer">官方题本</a>
          <a :href="form.scoringUrl" target="_blank" rel="noopener noreferrer">计分说明</a>
        </div>
        <p>{{ KINDL_CREDIT }}</p>
      </details>
    </template>
    <h1 v-else>查看问卷与观察</h1>
  </div>
</template>

<style scoped src="../styles/assessment-flow.css"></style>
<style scoped>
.form-instructions {
  white-space: pre-line;
}
.form-jumps {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.form-jumps button {
  min-height: 44px;
  background: var(--primary-tint);
}
.flow-error {
  flex: 1 1 100%;
  color: #8d3c30;
  padding-block: 3px;
}
</style>
