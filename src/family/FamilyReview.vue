<script setup lang="ts">
import { computed, ref } from 'vue';
import { buildReport, compareObservations, eventSummary } from './review';
import { type FamilyData, type Report } from './model';

const props = defineProps<{ data: FamilyData | null; busy: boolean }>();
const emit = defineEmits<{ save: [Report]; print: [Report]; card: [string] }>();
const from = ref('');
const until = ref('');
const selected = ref<string[]>([]);
const phrase = ref('');
const archive = ref<Report | null>(null);
const visible = computed(() =>
  (props.data?.events ?? [])
    .filter((event) => (!from.value || event.day >= from.value) && (!until.value || event.day <= until.value))
    .sort((a, b) => b.day.localeCompare(a.day) || b.savedAt.localeCompare(a.savedAt)),
);
const included = computed(() => visible.value.filter((event) => selected.value.includes(event.id)));
const comparison = computed(() =>
  compareObservations(
    (props.data?.observations ?? []).filter((record) =>
      included.value.some((event) => event.id === record.eventId),
    ),
  ),
);
const draft = computed(() =>
  props.data && included.value.length
    ? buildReport(
        props.data,
        'R3',
        included.value.map((event) => event.id),
      )
    : null,
);

const entries = computed(() =>
  visible.value.flatMap((event) =>
    event.facts
      .filter((f) => ['expression', 'behavior'].includes(f.field) && f.value.includes(phrase.value.trim()))
      .map((f) => ({
        event,
        f,
        responses: event.facts.filter((g) => g.field === 'response').map((g) => g.value),
        result: event.facts.filter((g) => g.field === 'result').map((g) => g.value),
        conditions: props.data?.observations.find((o) => o.eventId === event.id)?.conditions,
      })),
  ),
);
function snapshot(type: Report['type']) {
  if (!props.data) return;
  emit('save', type === 'R3' && draft.value ? draft.value : buildReport(props.data, type, []));
}
</script>

<template>
  <div class="ty-flow">
    <header class="ty-pagehead">
      <h1>生活回顾</h1>
      <p class="ty-muted">把几次实际发生的事放在一起，看看用过什么帮助、还有什么待确认。</p>
    </header>
    <section class="ty-sheet">
      <h2>选进这次摘要的记录</h2>
      <div class="ty-form-grid">
        <label>从哪天开始<input v-model="from" type="date" /></label>
        <label>到哪一天<input v-model="until" type="date" /></label>
      </div>
      <p v-if="!visible.length" class="ty-muted">这段时间还没有生活记录。</p>
      <label v-for="event in visible" :key="event.id" class="ty-check">
        <input v-model="selected" type="checkbox" :value="event.id" /> {{ event.day }} ·
        {{ event.scene || '生活记录' }}
      </label>
      <button v-if="visible.length" type="button" @click="selected = visible.map((event) => event.id)">
        选择这段时间的全部记录
      </button>
    </section>
    <details v-if="visible.length" class="ty-sheet ty-disclosure">
      <summary>在别的地方也见过吗？</summary>
      <p class="ty-muted">按上面的日期范围回看表达和动作。不同情境分开看，屏幕点选不能证明已在生活中掌握。</p>
      <label>查找原话或动作<input type="search" v-model="phrase" placeholder="例如，帮我" /></label>
      <p v-if="!entries.length">这段时间没有匹配的表达或动作。</p>
      <article
        v-for="({ event, f, responses, result, conditions }, index) in entries"
        :key="index"
        class="ty-divider"
      >
        <h3>{{ event.day }} · {{ event.scene || '情境未填' }}</h3>
        <p>{{ f.value }}（{{ f.source }}）</p>
        <p>大人的回应 · {{ responses.join('，') || '未记录' }}</p>
        <p>后续事实 · {{ result.join('，') || '未知' }}</p>
        <p class="ty-muted">
          视觉支持 · {{ conditions?.visualSupport || '未知' }}　时间压力 ·
          {{ conditions?.rushed == null ? '未知' : conditions.rushed ? '赶时间' : '不赶时间' }}
        </p>
      </article>
    </details>
    <section v-if="draft" class="ty-sheet">
      <h2>家庭摘要预览</h2>
      <article v-for="event in included" :key="event.id" class="ty-divider">
        <h3>{{ event.day }} · {{ event.scene || '生活记录' }}</h3>
        <ul>
          <li v-for="line in eventSummary(event)" :key="line">{{ line }}</li>
        </ul>
        <button v-if="event.cardId" type="button" @click="emit('card', event.cardId)">看看当时的卡</button>
      </article>
      <div
        v-if="data?.observations.some((record) => included.some((event) => event.id === record.eventId))"
        class="ty-inset"
      >
        <h3>条件对照</h3>
        <p>{{ comparison.reason }}</p>
        <ul v-if="comparison.differingFields.length">
          <li v-for="item in comparison.differingFields" :key="item">{{ item }}</li>
        </ul>
        <p v-if="comparison.unknownFields.length">未核实条件 {{ comparison.unknownFields.join('、') }}</p>
        <dl class="ty-tally">
          <div>
            <dt>确认完成</dt>
            <dd>{{ comparison.complete }} 步</dd>
          </div>
          <div>
            <dt>明确没有额外成人提示</dt>
            <dd>{{ comparison.independent }} 步</dd>
          </div>
        </dl>
        <p class="ty-muted">没有可比起点时，只描述这几次发生的事。</p>
      </div>
      <div class="ty-actions">
        <button type="button" class="primary" :disabled="busy" @click="snapshot('R3')">
          保存 R3 回顾快照
        </button>
        <button type="button" @click="emit('print', draft)">打印家庭摘要</button>
      </div>
      <p class="ty-muted">这份摘要留给家里。给他人的交接卡可从当时的卡另行选择字段。</p>
    </section>
    <section class="ty-sheet">
      <h2>历史版本</h2>
      <p v-if="!data?.reports.length" class="ty-muted">还没有保存报告快照。</p>
      <div class="ty-actions">
        <button
          v-if="data && Object.values(data.profile).some(Boolean)"
          type="button"
          :disabled="busy"
          @click="snapshot('R1')"
        >
          保存 R1 家庭资料
        </button>
        <button v-if="data?.plans.length" type="button" :disabled="busy" @click="snapshot('R2')">
          保存 R2 计划快照
        </button>
        <button v-for="report in data?.reports" :key="report.id" type="button" @click="archive = report">
          {{ report.type }} · v{{ report.version }}
        </button>
      </div>
      <div v-if="archive" class="ty-divider" aria-label="历史报告内容">
        <h3>{{ archive.title }} · v{{ archive.version }}</h3>
        <p>{{ archive.day }}</p>
        <ul>
          <li v-for="(line, index) in archive.summary" :key="index">{{ line }}</li>
        </ul>
        <button type="button" @click="emit('print', archive)">打印这个版本</button>
      </div>
    </section>
  </div>
</template>
