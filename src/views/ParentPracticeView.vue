<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { CAREGIVER_TEXT_PRACTICES, type ParentPracticeRecord } from '../data/caregiver';
import { cardByCode, refById } from '../data/courses';
import { useDemo } from '../stores/demo';
import Icon from '../ui/Icon.vue';

const route = useRoute();
const store = useDemo();
const startedAt = ref(Date.now());
const takeaway = ref('');
const isSaved = ref(false);
const error = ref('');

const practice = computed(() => {
  const id = String(route.params.id);
  const original = id === 'act' ? cardByCode('C05-A01') : null;
  if (original)
    return {
      id,
      title: '先照顾自己，再回应孩子',
      intro: original.goal,
      steps: original.steps.map(({ title, adult }) => ({ title, text: adult })),
      references: ['K08', 'K09']
        .map(refById)
        .flatMap((source) => (source ? [{ label: source.text, url: source.url }] : [])),
    };
  const written = CAREGIVER_TEXT_PRACTICES.find((item) => item.id === id);
  if (!written) return null;
  return {
    id: written.id,
    title: written.title,
    intro: '留一点时间照顾自己。可以看一遍做法，再到身边试试。',
    steps: written.steps.map((text) => ({ title: '', text })),
    references: [{ label: written.sourceLabel, url: written.source }],
  };
});

watch(
  () => route.params.id,
  () => {
    startedAt.value = Date.now();
    takeaway.value = '';
    isSaved.value = false;
    error.value = '';
  },
);

function saveCompletion() {
  const current = practice.value;
  if (!current || isSaved.value) return;
  const record: ParentPracticeRecord = {
    id: crypto.randomUUID(),
    practiceId: 'text-' + current.id,
    title: current.title,
    recordedAt: new Date().toISOString(),
    outcome: 'completed',
    seconds: Math.round((Date.now() - startedAt.value) / 1000),
    ...(takeaway.value.trim() ? { takeaway: takeaway.value.trim() } : {}),
  };
  isSaved.value = store.saveCaregiver({ practiceHistory: [record, ...store.caregiver.practiceHistory] });
  if (!isSaved.value) error.value = '这次没有存上，你写的内容还在，可以再试一次。';
}
</script>

<template>
  <div class="parent-practice">
    <BackButton :to="{ name: 'family-support' }">家长支持</BackButton>
    <header>
      <h1>{{ practice?.title ?? '找不到这项家长练习' }}</h1>
      <p v-if="practice">{{ practice.intro }}</p>
    </header>
    <template v-if="practice">
      <section class="practice-page" aria-labelledby="practice-page-title">
        <h2 id="practice-page-title">可以这样做</h2>
        <ol>
          <li v-for="item in practice.steps" :key="item.text">
            <strong v-if="item.title">{{ item.title }}</strong>
            <p>{{ item.text }}</p>
          </li>
        </ol>
        <div v-if="!isSaved" class="practice-takeaway">
          <label for="practice-takeaway">下次遇到类似情况，我想试（选填）</label>
          <textarea
            id="practice-takeaway"
            v-model="takeaway"
            maxlength="200"
            placeholder="写一句能做得到的，比如先把手里的事放一放，再说一句「我们慢一点」。"
          ></textarea>
          <button type="button" class="primary" @click="saveCompletion">记下这次练习</button>
        </div>
        <p v-if="isSaved" class="practice-message" role="status">已存入我的练习记录。</p>
        <p v-if="error && !isSaved" class="alert danger" role="alert">{{ error }}</p>
      </section>
      <div class="practice-refs" aria-label="练习来源">
        <a
          v-for="source in practice.references"
          :key="source.url"
          :href="source.url"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ source.label }} <Icon name="external" :size="15" />
        </a>
      </div>
    </template>
  </div>
</template>

<style scoped>
.parent-practice {
  display: grid;
  gap: 13px;
  max-width: 810px;
}
.practice-refs a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  font-size: var(--fs-sm);
}
.parent-practice header,
.practice-page {
  padding: clamp(13px, 2.4vw, 23px);
  border: 1px solid #eadabc;
  border-radius: var(--r-md);
  background: #fbefd8;
}
.parent-practice header h1,
.practice-page h2 {
  margin: 0;
}
.parent-practice header p {
  max-width: 64ch;
  margin: 5px 0 0;
  color: #6b543f;
}
.practice-page {
  background: #faefe3;
  border-color: #ebdccd;
}
.practice-page h2 {
  font-size: var(--fs-h3);
}
.practice-page ol {
  margin-block: 9px 13px;
  padding-inline-start: 1.35em;
}
.practice-page li {
  padding: 6px 0;
}
.practice-page li p {
  margin: 2px 0 0;
  max-width: 64ch;
}
.practice-takeaway {
  display: grid;
  justify-items: start;
  gap: 7px;
  padding: 12px;
  border-radius: 9px;
  background: #fff6e8;
}
.practice-takeaway textarea {
  min-height: 76px;
  background: #fffaf1;
}
.practice-message {
  color: #5c5236;
  font-size: var(--fs-sm);
}
.practice-refs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}
</style>
