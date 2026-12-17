<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDemo } from '../stores/demo';
import { canRecordToolResult, toolById } from '../data/tools';
import BackButton from '../ui/BackButton.vue';

const route = useRoute();
const router = useRouter();
const store = useDemo();
const tool = computed(() => toolById(String(route.params.id || '')));
const today = () => new Intl.DateTimeFormat('sv-SE').format(new Date());
let rowId = 0;
const newRow = () => ({ id: ++rowId, label: '', value: '', unit: '' });
const date = ref(today());
const source = ref('');
const summary = ref('');
const scores = ref([newRow()]);
const error = ref('');
const saving = ref(false);
const back = computed(() =>
  route.query.from === 'detail'
    ? { name: 'tool-detail', params: { id: route.params.id } }
    : { name: 'tools' },
);

watch(tool, () => {
  date.value = today();
  source.value = '';
  summary.value = '';
  scores.value = [newRow()];
  error.value = '';
});

async function submit() {
  if (!canRecordToolResult(tool.value) || saving.value) return;
  error.value = '';
  const values = scores.value
    .map(({ label, value, unit }) => ({ label: label.trim(), value: value.trim(), unit: unit.trim() }))
    .filter(({ label, value, unit }) => label || value || unit);
  if (!source.value.trim() || (!summary.value.trim() && !values.length)) {
    error.value = '请填写结果来源，再写一段摘要或填一项结果。';
    return;
  }
  if (values.some(({ label, value }) => !label || !value)) {
    error.value = '每条结果都需要填写项目名称和分数或等级。';
    return;
  }
  saving.value = true;
  const saved = store.recordToolResult(tool.value.id, {
    date: date.value,
    source: source.value,
    summary: summary.value,
    values,
  });
  if (saved) await router.push({ name: 'r1', query: { view: 'latest' } });
  else error.value = '这次没存上，填写的内容还在，可以再试一次。';
  saving.value = false;
}
</script>

<template>
  <div class="assessment-flow">
    <BackButton :to="back">评估工具</BackButton>
    <template v-if="canRecordToolResult(tool)">
      <header class="flow-heading">
        <h1>录入已有评估</h1>
        <p>{{ tool.name }} · {{ store.child.nickname }}</p>
        <p>把手头报告里的摘要、分数或等级填进来，就能在综合评估报告里一起查看。</p>
      </header>
      <form class="flow-form" @submit.prevent="submit">
        <section class="flow-group entry-fields" aria-labelledby="entry-source">
          <h2 id="entry-source">评估来源</h2>
          <div class="entry-meta">
            <label>
              结果来源
              <input v-model="source" required maxlength="100" placeholder="如学校、机构或填写人" />
            </label>
            <label>
              评估日期
              <input v-model="date" type="date" required />
            </label>
          </div>
          <label>
            原报告摘要
            <textarea
              v-model="summary"
              rows="3"
              maxlength="1200"
              placeholder="写下原报告里想留在档案中的观察或建议"
            ></textarea>
          </label>
        </section>
        <section class="flow-group entry-fields" aria-labelledby="entry-scores">
          <h2 id="entry-scores">原报告分数或等级</h2>
          <p class="small muted">可按原报告填写多项结果，也可以只保存上面的摘要。</p>
          <fieldset v-for="(score, index) in scores" :key="score.id" class="entry-score">
            <legend v-if="scores.length > 1">结果 {{ index + 1 }}</legend>
            <label>项目<input v-model="score.label" maxlength="80" placeholder="如沟通、总分" /></label>
            <label>分数或等级<input v-model="score.value" maxlength="45" placeholder="按原报告填写" /></label>
            <label>单位（选填）<input v-model="score.unit" maxlength="30" placeholder="如标准分" /></label>
            <button v-if="scores.length > 1" type="button" @click="scores.splice(index, 1)">移除这项</button>
          </fieldset>
          <button type="button" class="more-score" @click="scores.push(newRow())">再加一项结果</button>
        </section>
        <p v-if="error" class="alert danger" role="alert">{{ error }}</p>
        <div class="flow-actions">
          <button type="submit" class="primary" :disabled="saving" data-pet-avoid>保存结果并查看报告</button>
        </div>
      </form>
    </template>
    <h1 v-else>请选择一项评估工具</h1>
  </div>
</template>

<style scoped src="../styles/assessment-flow.css"></style>
<style scoped>
.entry-fields {
  display: grid;
  gap: 12px;
}
.entry-fields h2,
.entry-fields p {
  margin: 0;
}
.entry-fields h2 + p {
  margin-top: -7px;
}
.entry-fields label {
  min-width: 0;
  display: grid;
  gap: 5px;
  font-weight: 650;
}
.entry-fields input,
.entry-fields textarea {
  min-width: 0;
  width: 100%;
  font-weight: 400;
}
.entry-meta {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 12px;
}
.entry-score {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1.2fr) minmax(0, 1fr) auto;
  align-items: end;
  gap: 9px;
  min-inline-size: 0;
  padding: 0;
  margin: 0;
  border: 0;
}
.entry-score + .entry-score {
  border-top: 1px solid var(--border);
}
.entry-score legend {
  padding-right: 6px;
  margin: 0 0 5px;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.more-score {
  justify-self: start;
}
@media (max-width: 540px) {
  .entry-meta,
  .entry-score {
    grid-template-columns: minmax(0, 1fr);
  }
  .entry-score button {
    justify-self: start;
  }
}
</style>
