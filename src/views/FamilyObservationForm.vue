<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDemo } from '../stores/demo';
import { familyObservationById } from '../data/familyObservations';

const route = useRoute();
const router = useRouter();
const store = useDemo();
const toolsBack = computed(() =>
  route.query.from === 'profile' ? { name: 'child-profile', hash: '#assessment-tools' } : { name: 'tools' },
);
const form = computed(() => familyObservationById(String(route.params.id || '')));
const answers = ref<Record<string, number>>({});
const count = computed(
  () => form.value?.questions.filter(({ id }) => answers.value[id] !== undefined).length ?? 0,
);
const error = ref('');
const saving = ref(false);

watch(
  form,
  (active) => {
    answers.value = active ? { ...store.assessmentDrafts[active.id] } : {};
    error.value = '';
  },
  { immediate: true },
);

async function save(asDraft: boolean) {
  const active = form.value;
  if (!active || !count.value || saving.value) return;
  saving.value = true;
  error.value = '';
  const saved = asDraft
    ? store.saveAssessmentDraft(active.id, answers.value)
    : store.completeFamilyObservation(active.id, answers.value);
  if (saved) {
    await router.push(
      asDraft
        ? toolsBack.value
        : route.query.returnTo === 'family-plan'
          ? { name: 'plan-builder' }
          : { name: 'r1', query: { view: 'latest' } },
    );
  } else {
    error.value = '这次没存上，你选的内容还在，可以再试一次。';
  }
  saving.value = false;
}
</script>

<template>
  <div class="assessment-flow">
    <BackButton :to="toolsBack">问卷与观察</BackButton>
    <template v-if="form">
      <header class="flow-heading flow-heading-image">
        <div>
          <h1>{{ form.title }}</h1>
          <p class="flow-meta">
            家长日常观察 · {{ store.child.nickname }} · {{ form.questions.length }} 道可选题
          </p>
          <p>{{ form.instructions }}</p>
        </div>
        <img :src="form.art" alt="" />
      </header>
      <form class="flow-form" @submit.prevent="save(false)">
        <section v-for="question in form.questions" :key="question.id" class="flow-group">
          <fieldset class="flow-question">
            <legend>{{ question.label }}</legend>
            <div class="flow-choices words">
              <label v-for="(choice, index) in question.options" :key="choice">
                <input
                  v-model="answers[question.id]"
                  type="radio"
                  :name="question.id"
                  :value="index"
                  @change="error = ''"
                />
                <span>{{ choice }}</span>
              </label>
            </div>
          </fieldset>
        </section>
        <p v-if="error" class="alert danger" role="alert">{{ error }}</p>
        <div class="flow-actions">
          <button type="submit" class="primary" :disabled="!count || saving" data-pet-avoid>
            存入评估报告
          </button>
          <button type="button" :disabled="!count || saving" @click="save(true)" data-pet-avoid>
            保存，稍后再填
          </button>
          <p aria-live="polite">{{ count ? '已记下 ' + count + ' 项' : '选一项就可以保存' }}</p>
        </div>
      </form>
    </template>
    <h1 v-else>找不到这项观察</h1>
  </div>
</template>

<style scoped src="../styles/assessment-flow.css"></style>
