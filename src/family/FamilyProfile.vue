<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { FAMILY_OBSERVATIONS } from '../data/familyObservations';
import { TOOLS, KINDL_TOOL_ID, TOOL_STATUS_LABEL } from '../data/tools';
import { KINDL_CREDIT, kindlFormForAge, scoreKindl } from '../data/kindl';
import { localDay } from './dates';
import { uid, type JournalItem, type FamilyData, type Profile } from './model';
import { familyLink } from './activity';
import PrivateJournal from './PrivateJournal.vue';

const props = defineProps<{ data: FamilyData | null; busy: boolean }>();
const emit = defineEmits<{ profile: [Profile]; save: [JournalItem]; remove: [JournalItem] }>();
const profile = ref({
  ...(props.data?.profile ?? { alias: '', wayToCommunicate: '', preferredSupport: '' }),
});
const topic = ref('');
const answers = ref<Record<string, string>>({});
const selected = computed(() => FAMILY_OBSERVATIONS.find((o) => o.id === topic.value));
const toolId = ref('');
const tool = computed(() => TOOLS.find((t) => t.id === toolId.value));
const age = ref(0);
const form = computed(() => kindlFormForAge(age.value));
const response = ref<Record<string, number>>({});
const scores = computed(() => form.value && scoreKindl(form.value, response.value));
const source = ref('');
const result = ref('');
const resultDate = ref('');
const savedItems = computed(() => props.data?.journal.filter((item) => item.topic === 'assessment') ?? []);
const pending = ref('');
watch(topic, () => {
  answers.value = {};
});
watch(toolId, () => {
  age.value = 0;
  source.value = result.value = resultDate.value = '';
});
watch(age, () => {
  response.value = {};
});
watch(savedItems, (items) => {
  if (items.some((item) => item.id === pending.value)) {
    pending.value = '';
    topic.value = toolId.value = '';
  }
});
const observed = computed(
  () =>
    selected.value?.questions
      .filter((q) => answers.value[q.id])
      .map((q) => q.shortLabel + ' · ' + answers.value[q.id]) ?? [],
);
function save(title: string, code: string, lines: string[]) {
  if (!lines.length || props.busy) return;
  pending.value = uid();
  emit('save', { id: pending.value, day: localDay(), topic: 'assessment', title, source: code, lines });
}
function saveTool() {
  if (!tool.value) return;
  if (tool.value.id === KINDL_TOOL_ID) {
    if (!form.value || !scores.value) return;
    save(form.value.version, form.value.id, [
      '填写时年龄 ' + age.value + ' 岁 · 家长报告的近一周生活质量',
      ...scores.value.map((s) => s.label + ' ' + s.value + s.unit),
      ...form.value.items.map(
        (item) =>
          item.label + ' · ' + form.value!.options.find((o) => o.value === response.value[item.id])!.label,
      ),
      KINDL_CREDIT,
    ]);
  } else if (tool.value.status !== 'intro-only' && source.value && result.value && resultDate.value) {
    save(tool.value.name, tool.value.id, [resultDate.value, source.value, result.value]);
  }
}
</script>
<template>
  <div class="ty-flow">
    <header class="ty-pagehead">
      <h1>孩子档案与评估</h1>
      <p>从孩子喜欢的表达方式开始。观察、问卷和专业结果都可以按需记录。</p>
    </header>
    <form class="ty-sheet" @submit.prevent="emit('profile', profile)">
      <h2>认识孩子</h2>
      <div class="ty-form-grid">
        <label>家里常用称呼<input v-model.trim="profile.alias" maxlength="160" /></label>
        <label>孩子常用的表达方式<input v-model.trim="profile.wayToCommunicate" maxlength="160" /></label>
        <label>孩子熟悉的帮助<input v-model.trim="profile.preferredSupport" maxlength="160" /></label>
      </div>
      <div class="ty-actions">
        <button class="primary" :disabled="busy">保存家庭资料</button>
        <RouterLink to="/family/review">家庭资料快照</RouterLink>
      </div>
    </form>
    <PrivateJournal :items="savedItems" @remove="emit('remove', $event)" />
    <section class="ty-sheet">
      <h2>从生活中了解孩子</h2>
      <div class="ty-actions">
        <button
          v-for="o in FAMILY_OBSERVATIONS"
          :key="o.id"
          :aria-pressed="topic === o.id"
          @click="topic = o.id"
        >
          {{ o.title }}
        </button>
      </div>
      <template v-if="selected">
        <p>{{ selected.instructions }}</p>
        <label v-for="question in selected.questions" :key="question.id"
          >{{ question.label }}
          <select v-model="answers[question.id]">
            <option :value="undefined">没观察到，先留空</option>
            <option v-for="option in question.options" :key="option">{{ option }}</option>
          </select>
        </label>
        <div class="ty-actions">
          <button :disabled="!observed.length || busy" @click="save(selected.title, selected.id, observed)">
            保存选中的观察
          </button>
          <RouterLink :to="familyLink(selected.activity.path)">{{ selected.activity.title }}</RouterLink>
        </div>
      </template>
    </section>
    <section class="ty-sheet">
      <h2>评估工具</h2>
      <label
        >选择工具<select v-model="toolId">
          <option value="">查看问卷与已有结果登记</option>
          <option v-for="t in TOOLS" :key="t.id" :value="t.id">
            {{ t.name }} · {{ TOOL_STATUS_LABEL[t.status] }}
          </option>
        </select></label
      >
      <form v-if="tool" @submit.prevent="saveTool">
        <h3>{{ tool.fullName }}</h3>
        <p>{{ tool.ageFit }} {{ tool.statusNote }}</p>
        <p>{{ tool.yields }}</p>
        <p class="ty-muted">{{ tool.version }} · {{ tool.source }}</p>
        <a v-if="tool.sourceUrl" :href="tool.sourceUrl" rel="noopener noreferrer" target="_blank"
          >查看资料来源（联网）</a
        >
        <template v-if="tool.id === KINDL_TOOL_ID">
          <label
            >孩子的周岁<select v-model="age">
              <option :value="0">选择年龄匹配题本</option>
              <option v-for="year in [6, 7, 8, 9]" :key="year" :value="year">{{ year }} 岁</option>
            </select></label
          >
          <template v-if="form">
            <h3>{{ form.version }}</h3>
            <p>{{ KINDL_CREDIT }}</p>
            <p>{{ form.instructions }}</p>
            <label v-for="(question, i) in form.items" :key="question.id"
              >{{ i + 1 }}. {{ question.stem }} {{ question.label }}
              <select v-model="response[question.id]" required>
                <option :value="undefined">请选择</option>
                <option v-for="option in form.options" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <p>
              <a :href="form.sourceUrl" target="_blank" rel="noreferrer">原题本</a> ·
              <a :href="form.scoringUrl" target="_blank" rel="noreferrer">计分说明</a>
            </p>
            <div v-if="scores" class="ty-inset">
              <h3>家长报告的生活质量</h3>
              <p>仅反映这一次问卷回答，不能用于诊断或评定孩子的能力。</p>
              <p v-for="score in scores" :key="score.label">
                {{ score.label }}　{{ score.value }} {{ score.unit }}
              </p>
              <button class="primary" :disabled="busy">确认保存问卷与结果</button>
            </div>
            <p v-else>填写完整后才能计分。离开时未保存的回答将清除。</p>
          </template>
        </template>
        <template v-else-if="tool.status !== 'intro-only'">
          <label>结果日期<input type="date" v-model="resultDate" required :max="localDay()" /></label>
          <label>版本与资料来源<input v-model.trim="source" maxlength="160" required /></label>
          <label
            >已有结果或具体观察<textarea v-model.trim="result" maxlength="2000" required></textarea>
          </label>
          <button class="primary" :disabled="busy">确认保存资料</button>
        </template>
      </form>
    </section>
    <RouterLink class="ty-link" to="/family/plans">根据实际需要拟定支持计划</RouterLink>
  </div>
</template>
