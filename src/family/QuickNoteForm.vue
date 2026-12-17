<script setup lang="ts">
import { computed, ref, shallowReactive } from 'vue';
import { draftNote, quickNoteQuestion } from './quickNote';
import { factLabels, factSources, type Fact, type LifeEvent } from './model';
import { factValue, opportunityLabels, timePressureLabels } from './review';
import { OUTCOME_LABEL, SUPPORT_LABEL } from '../data/demo';

const props = defineProps<{ event: LifeEvent; labels: string[]; busy: boolean }>();
const emit = defineEmits<{ save: []; cancel: [] }>();
const parsedText = ref<string | null>(props.event.note);
const hideQuestion = ref(false);
const edited = ref(false);
const ready = computed(
  () => parsedText.value === props.event.note || (!props.event.note.trim() && !edited.value),
);
const question = computed(() =>
  ready.value && !hideQuestion.value ? quickNoteQuestion(props.event.facts) : '',
);
const adultInput = ref('');
const childInput = ref('');
const resultInput = ref('');
const source = ref<Fact['source']>('成人观察');
const structuredValues = {
  opportunity: opportunityLabels,
  outcome: OUTCOME_LABEL,
  support: SUPPORT_LABEL,
  rushed: timePressureLabels,
};

function insert(fact: Fact) {
  const index =
    fact.field === 'result'
      ? props.event.facts.findIndex((item) => item.field === fact.field && item.subject === fact.subject)
      : -1;
  if (index === -1) props.event.facts.push(fact);
  else props.event.facts.splice(index, 1, fact);
}

// Keep a human edit bound to the suggestion it replaced, even if the edited
// value or source changes. Clearing a suggestion only hides that evidence.
const corrected = shallowReactive(new Set<Fact>());
const dismissed = new Set<string>();
// Saved manual edits may carry the original evidence. Keep them on reopen.
const previous = draftNote(props.event.note, props.labels);
for (const f of props.event.facts) {
  if (
    f.evidence &&
    !previous.some((p) => identity(p) === identity(f) && p.source === f.source && p.value === f.value)
  )
    corrected.add(f);
}
function identity(fact: Fact) {
  return JSON.stringify([fact.subject, fact.field, fact.evidence]);
}
function locked(fact: Fact) {
  return !fact.evidence || fact.source === '儿童屏幕表达' || corrected.has(fact);
}
const invalid = computed(
  () => props.event.facts.some((f) => !f.value.trim()) || props.event.facts.length > 120,
);
const stale = computed(() =>
  props.event.facts.some((f) => corrected.has(f) && f.evidence && !props.event.note.includes(f.evidence)),
);
function mark(fact: Fact) {
  corrected.add(fact);
}
function remove(index: number) {
  const [removed] = props.event.facts.splice(index, 1);
  if (removed.evidence) dismissed.add(identity(removed));
}
function parse() {
  const keep = props.event.facts.filter(locked);
  const suggestions = draftNote(props.event.note, props.labels).filter((fact) => {
    if (dismissed.has(identity(fact))) return false;
    return !keep.some(
      (existing) =>
        existing.field === fact.field &&
        existing.subject === fact.subject &&
        (fact.field in structuredValues ||
          identity(existing) === identity(fact) ||
          fact.value === existing.value),
    );
  });
  props.event.facts = [...keep, ...suggestions];
  parsedText.value = props.event.note;
}

function onlyOriginal() {
  props.event.facts = props.event.facts.filter(locked);
  parsedText.value = props.event.note;
}

function manual(field: 'expression' | 'response' | 'result') {
  const input = field === 'expression' ? childInput : field === 'response' ? adultInput : resultInput;
  const value = input.value.trim();
  if (!value) return;
  insert({
    subject: field === 'expression' ? '孩子' : field === 'response' ? '成人' : '情境',
    field,
    value,
    evidence: '',
    source: field === 'expression' ? source.value : '成人观察',
  });
  input.value = '';
}
</script>

<template>
  <div class="ty-flow">
    <header class="ty-pagehead">
      <h1>记一句</h1>
      <p class="ty-muted">说清发生了什么。没看到的可以留空，保存前由你核对。</p>
    </header>
    <section class="ty-sheet">
      <div class="ty-form-grid">
        <label>观察日期<input v-model="event.day" type="date" required /></label>
        <label
          >发生在哪个情境<input
            v-model="event.scene"
            placeholder="例如：早晨在家"
            type="text"
            maxlength="160"
        /></label>
      </div>
      <label for="quick-note">一句话原文</label>
      <textarea
        id="quick-note"
        v-model="event.note"
        rows="3"
        maxlength="2000"
        @input="edited = true"
        placeholder="例如：他指了休息，我把积木收起来了。"
      ></textarea>
      <div class="ty-actions">
        <button type="button" class="primary" :disabled="!event.note.trim()" @click="parse">
          请点点整理
        </button>
        <button type="button" :disabled="!event.note.trim()" @click="onlyOriginal">只保留原话</button>
      </div>
      <p class="ty-muted">本机整理。原文不会发送给在线语音或外部模型。</p>
    </section>
    <details class="ty-sheet ty-disclosure" :open="event.noteSource === 'island' || undefined">
      <summary>直接填孩子的表达或成人回应</summary>
      <div class="ty-flow ty-small-gap">
        <div class="ty-inline-field">
          <label>孩子的表达<input v-model="childInput" type="text" maxlength="2000" /></label>
          <label
            >表达来源<select v-model="source">
              <option>孩子原话</option>
              <option>成人观察</option>
              <option>儿童屏幕表达</option>
            </select></label
          >
          <button type="button" :disabled="!childInput.trim()" @click="manual('expression')">加入表达</button>
        </div>
        <div class="ty-inline-field">
          <label>成人怎么回应<input v-model="adultInput" type="text" maxlength="2000" /></label>
          <button type="button" :disabled="!adultInput.trim()" @click="manual('response')">加入回应</button>
        </div>
        <div class="ty-inline-field">
          <label>后来发生了什么<input v-model="resultInput" type="text" maxlength="2000" /></label>
          <button type="button" :disabled="!resultInput.trim()" @click="manual('result')">
            加入后续事实
          </button>
        </div>
      </div>
    </details>
    <section class="ty-sheet" aria-labelledby="facts-heading">
      <h2 id="facts-heading">确认这次记录</h2>
      <p v-if="!ready && edited" role="status">原文刚改动，请重新整理或选择只保留原话。</p>
      <p v-else-if="!event.facts.length" class="ty-muted">
        没有足够明确的事实可预填。可以手动添加，也可以只保存原话。
      </p>
      <p v-if="invalid" role="alert">
        {{
          event.facts.length > 120
            ? '一次最多保存 120 项，请分开记录或只保留原话。'
            : '修正内容为空，请填写或清除这项。'
        }}
      </p>
      <p v-if="stale" role="status">已保留手动修正。原文有变化，请再核对下方依据。</p>
      <ul class="ty-list" v-if="event.facts.length">
        <li v-for="(fact, index) in event.facts" :key="index" class="ty-fact">
          <div>
            <strong>{{ fact.subject }} · {{ factLabels[fact.field] }}</strong>
            <p class="ty-muted">目前记录为 {{ factValue(fact) }}</p>
          </div>
          <p v-if="fact.evidence" class="ty-evidence">依据：{{ fact.evidence }}</p>
          <div class="ty-form-grid">
            <label v-if="fact.field in structuredValues"
              >选值
              <select v-model="fact.value" @change="mark(fact)">
                <option
                  v-for="(name, value) in structuredValues[fact.field as keyof typeof structuredValues]"
                  :key="value"
                  :value="value"
                >
                  {{ name }}
                </option>
              </select>
            </label>
            <label v-else
              >修正这项<input v-model="fact.value" @input="mark(fact)" type="text" maxlength="2000"
            /></label>
            <label
              >来源<select v-model="fact.source" @change="mark(fact)">
                <option v-for="item in factSources" :key="item">{{ item }}</option>
              </select></label
            >
          </div>
          <button
            type="button"
            class="ghost"
            :aria-label="'清除 ' + fact.subject + ' 的' + factLabels[fact.field]"
            @click="remove(index)"
          >
            清除这项
          </button>
        </li>
      </ul>
      <p
        v-if="
          event.facts.length &&
          !event.facts.some((fact) => fact.field === 'result' || fact.field === 'outcome')
        "
        class="ty-muted"
      >
        后续结果仍未知。
      </p>
      <div v-if="question" class="ty-inset">
        <p>{{ question }}</p>
        <button type="button" @click="hideQuestion = true">跳过这个问题</button>
      </div>
      <label>下次想核对的问题（可留空）<input v-model="event.question" type="text" maxlength="160" /></label>
      <div class="ty-actions">
        <button
          type="button"
          class="primary"
          :disabled="
            busy ||
            invalid ||
            !ready ||
            !event.day ||
            (!event.note.trim() && !event.facts.length && !event.question.trim())
          "
          @click="emit('save')"
        >
          确认并保存记录
        </button>
        <button type="button" :disabled="busy" @click="emit('cancel')">取消这次记录</button>
      </div>
    </section>
  </div>
</template>
