<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import SceneEditor from './SceneEditor.vue';
import type { LocalScene } from './cards';
import type { FamilyData, Method } from './model';
import { findMethods, eligibleMethods, suggestForScene, suggestSimilarMethods } from './recommend';
import { cloneData } from './data';
import Icon from '../ui/Icon.vue';
import {
  cardFields,
  fieldLabels,
  imageNames,
  images,
  type Card,
  type CardField,
  type CardItem,
} from './model';
import {
  cardItem,
  changesFromText,
  confirmCard,
  projectAdult,
  projectChild,
  removeOption,
  setField,
} from './cards';

export interface EditingCard {
  card: Card;
  sentence: string;
  operation: 'rewrite' | 'append';
}
const props = defineProps<{
  resume?: EditingCard;
  card: Card;
  today: string;
  busy: boolean;
  minimal: boolean;
  data: FamilyData | null;
  initialMethod?: Method;
  stopped: boolean;
}>();
const emit = defineEmits<{
  express: [EditingCard];
  present: [Card, LocalScene?];
  save: [Card];
  print: [Card];
  note: [Card];
}>();
const text = ref(props.resume?.sentence ?? props.card.original);
const operation = ref<'rewrite' | 'append'>(props.resume?.operation ?? 'rewrite');
const previous = ref<Card>();
const scene = ref<LocalScene>();
const lastInput = ref(props.card.original);
const manual = ref(props.card.version > 1);
const hasFacts = computed(
  () => cardFields.some((field) => props.card.fields[field].value) || props.card.options.length > 0,
);
const previewReady = computed(
  () => props.card.kind === 'change' && (hasFacts.value || !!notices.value || manual.value),
);
const needsParse = computed(() => text.value !== lastInput.value);

function editFact(field: CardField) {
  manual.value = true;
  nextTick(() => document.getElementById('fact-' + field)?.focus());
}
const search = ref('');
const materialText = ref('');
const used = ref<Method | undefined>(props.initialMethod);
const former = ref<Pick<Card, 'mode' | 'leadWith'>>();
const context = computed(() => ({
  familyId: props.data?.familyId ?? '',
  childId: props.data?.childId ?? '',
  kind: props.card.kind,
  day: props.today,
  scene: search.value.trim(),
  materials: materialText.value.split(/[、，,]/).map((t) => t.trim()),
  cardsOnly: props.minimal || props.stopped,
}));
const autoSuggestion = computed(() => {
  if (!props.data || props.stopped || props.minimal || used.value || needsParse.value) return;
  const scene =
    props.card.kind === 'daily'
      ? props.card.title
      : props.card.fields.after.value || props.card.fields.before.value;
  if (!scene) return;
  const req = { ...context.value, scene };
  const result = suggestForScene(props.data.methods, req);
  if (result.status === 'suggestion') return { method: result.methods[0], reason: result.reason };
  const similar = suggestSimilarMethods(props.data.methods, req);
  if (similar.status === 'suggestion') return { method: similar.methods[0], reason: similar.reason };
});
const matching = computed(() =>
  findMethods(eligibleMethods(props.data?.methods ?? [], context.value), search.value),
);
const suggestion = computed(() => suggestForScene(props.data?.methods ?? [], context.value));
function useMethod(m: Method) {
  if (autoSuggestion.value?.method.id !== m.id && !matching.value.some((item) => item.id === m.id)) return;
  previous.value = undefined;
  former.value ??= { mode: props.card.mode, leadWith: props.card.leadWith };
  if (m.mode !== 'any') props.card.mode = m.mode;
  props.card.leadWith = m.leadWith;
  used.value = m;
  previewed.value = false;
}
function undoMethod() {
  previous.value = undefined;
  if (former.value) Object.assign(props.card, former.value);
  used.value = undefined;
  former.value = undefined;
  previewed.value = false;
}
function showCard() {
  const local = scene.value?.spots.length ? cloneData(scene.value) : undefined;
  emit('present', confirmCard(props.card), local);
}
function undoChange() {
  if (!previous.value) return;
  Object.assign(props.card, cloneData(previous.value));
  lastInput.value = text.value = props.card.original;
  previous.value = undefined;
  previewed.value = false;
  notices.value = '已撤销上次整理。';
}
const notices = ref('');
const previewed = ref(false);
const adult = computed(() => projectAdult(confirmCard(props.card)));
const child = computed(() => projectChild(confirmCard(props.card)));
const current = computed(() => props.card.day === props.today);
const dateReviewed = ref(false);

function updateField(field: CardField, event: Event) {
  scene.value = undefined;
  previous.value = undefined;
  setField(props.card, field, (event.target as HTMLInputElement).value);
  previewed.value = false;
}

function parse() {
  previous.value = cloneData(props.card);
  const changed = changesFromText(props.card, text.value, operation.value);
  lastInput.value = text.value;
  if (previous.value.original !== props.card.original || previous.value.revision !== props.card.revision)
    scene.value = undefined;

  previewed.value = false;
  if (!changed.length || changed.some((item) => /请手动|冲突|不同/.test(item))) manual.value = true;
  nextTick(() => document.querySelector('.ty-card-final')?.scrollIntoView({ block: 'nearest' }));
  notices.value = changed.length
    ? `找到了${changed.join('、')}，请核对下面的内容。`
    : '这句话里没有足够明确的新安排。可以直接在下面填写，未确定的内容留空。';
}

function move(items: CardItem[], index: number, by: number) {
  const other = index + by;
  if (other < 0 || other >= items.length) return;
  [items[index], items[other]] = [items[other], items[index]];
  previewed.value = false;
}

function review() {
  if (text.value !== lastInput.value) {
    notices.value = '原文有改动，请先整理，或撤回输入再核对。';
    return;
  }
  if (props.card.kind === 'change' && !hasFacts.value && !text.value.trim()) {
    notices.value = '写一句安排，或手动填写已知的部分。';
    return;
  }
  if (!props.card.day) {
    notices.value = '请选择卡片适用日期。';
    return;
  }
  if (props.card.kind === 'express' && !props.card.options.some((o) => o.label.trim())) {
    notices.value = '至少写下一句想说的话。';
    return;
  }
  if (props.card.kind === 'daily' && !props.card.steps.some((step) => step.label.trim())) {
    notices.value = '写下一步日常准备，再核对卡片。';
    return;
  }
  Object.assign(props.card, confirmCard(props.card));
  previewed.value = true;
  nextTick(() => document.querySelector('.ty-card-final')?.scrollIntoView({ block: 'nearest' }));
  notices.value = '已核对卡片。可以先出示，也可以保存供下次查找。';
}
</script>

<template>
  <div
    class="ty-flow"
    :class="{ 'daily-flow': card.kind !== 'change' }"
    @input="previewed = false"
    @change="previewed = false"
  >
    <header class="ty-pagehead">
      <div class="ty-heading-row">
        <h1>
          {{ card.kind === 'express' ? '常用表达板' : card.kind === 'daily' ? '做件日常小事' : '安排变了' }}
        </h1>
        <button
          class="ghost"
          :disabled="busy"
          @click="emit('express', { card: cloneData(card), sentence: text, operation })"
        >
          <Icon name="support" />我想说
        </button>
      </div>
      <p class="ty-muted">
        {{
          card.kind === 'express'
            ? '写下家里常用的称呼和短句。保存后，解锁资料时可从「我想说」直接使用。'
            : card.kind === 'daily'
              ? '把今天要做的小步写清楚，随时可以停。'
              : '写下哪里变了，哪里没变。核对后再给孩子看。'
        }}
      </p>
    </header>
    <section v-if="card.kind === 'change'" class="ty-sheet" aria-labelledby="change-source">
      <h2 id="change-source" class="source-heading">今天怎么安排？</h2>
      <label v-if="card.original"
        >如何更新
        <select v-model="operation">
          <option value="rewrite">整段重写，替换上次提取的内容</option>
          <option value="append">补充一句，保留没有变的内容</option>
        </select>
      </label>
      <label for="change-sentence">一句话说说新安排</label>
      <textarea
        id="change-sentence"
        @input="notices = ''"
        v-model="text"
        rows="2"
        maxlength="2000"
        placeholder="例如，今天换外婆来接，还是在学校门口等。"
      ></textarea>
      <div class="ty-actions">
        <button type="button" class="primary" :disabled="!text.trim()" @click="parse">整理成卡片</button>
        <button class="ghost" @click="manual = !manual" :aria-expanded="manual">
          {{ manual ? '收起手填' : '手动填写' }}
        </button>
        <button
          v-if="text !== lastInput"
          class="ghost"
          @click="
            text = lastInput;
            notices = '';
          "
        >
          撤回输入
        </button>
        <button v-else-if="previous" class="ghost" @click="undoChange">撤销整理</button>
      </div>
      <p role="status" v-if="notices && !previewed">{{ notices }}</p>
      <p v-if="needsParse && card.original" class="ty-muted">原文已更改。重新整理后再核对。</p>
    </section>
    <div v-if="card.kind === 'change' && scene?.spots.length" class="ty-muted">
      更改安排后请重新选择本次物件照片。
    </div>
    <div class="ty-sheet ty-card-final" v-if="card.kind !== 'change' || (previewReady && !needsParse)">
      <aside v-if="autoSuggestion && !previewed" class="ty-inset">
        <strong>我家的办法 · {{ autoSuggestion.method.title }}</strong>
        <p>{{ autoSuggestion.reason }} 不会带入旧人名、地点或选择。</p>
        <button @click="useMethod(autoSuggestion.method)">沿用这个办法</button>
      </aside>
      <aside v-if="used && !minimal && data" class="ty-inset">
        <strong>家长参考 · 不会自动放进卡片</strong>
        <p>{{ used.cue }}</p>
        <button @click="undoMethod">{{ former ? '撤销沿用' : '收起提醒' }}</button>
      </aside>
      <div
        v-if="previewed || card.kind === 'change'"
        :aria-label="previewed ? '已核对的儿童预览' : '待核对的儿童预览'"
      >
        <p class="ty-muted" v-if="!previewed">孩子将看到</p>
        <h2>{{ child.title }}</h2>
        <p v-for="line in child.lines" :key="line">{{ line }}</p>
        <p v-if="child.steps.length">{{ child.steps.map((step) => step.text).join(' → ') }}</p>
        <p v-if="child.choices.length">可以选 {{ child.choices.map((choice) => choice.text).join('、') }}</p>
        <p v-if="!current" class="ty-muted">到适用日期前或过期之后，可用于预览和打印。</p>
      </div>
      <p v-if="!previewed && card.kind === 'change' && card.fields.reason.value" class="ty-muted">
        仅给大人看 · {{ card.fields.reason.value }}
      </p>
      <div v-if="!previewed && card.kind === 'change'" class="ty-actions fact-links">
        <button
          v-for="field in cardFields.filter((f) => card.fields[f].value)"
          :key="field"
          class="ghost"
          @click="editFact(field)"
        >
          修改{{ fieldLabels[field] }}
        </button>
        <button v-if="!manual" class="ghost" @click="manual = true">补充或纠正</button>
      </div>
      <p v-if="notices && (previewed || card.kind !== 'change')" role="status">{{ notices }}</p>
      <div class="ty-actions">
        <button
          v-if="!previewed"
          type="button"
          class="primary"
          :disabled="!current && !dateReviewed"
          @click="review"
        >
          确认这张卡
        </button>
        <button v-if="previewed && current" type="button" class="primary" :disabled="busy" @click="showCard">
          给孩子看
        </button>
        <button v-if="previewed" type="button" :disabled="busy" @click="emit('save', confirmCard(card))">
          保存卡片版本
        </button>
        <button v-if="previewed" type="button" @click="emit('print', confirmCard(card))">
          <Icon name="print" /> 纸卡与交接
        </button>
        <button v-if="previewed && !minimal" type="button" @click="emit('note', confirmCard(card))">
          记一句
        </button>
      </div>
    </div>
    <section
      v-if="card.kind !== 'change' || manual"
      class="ty-sheet"
      aria-labelledby="card-fields-heading"
      @input="previous = undefined"
    >
      <h2 id="card-fields-heading">
        {{
          card.kind === 'express' ? '表达板设置' : card.kind === 'daily' ? '今天的小清单' : '核对这次的事实'
        }}
      </h2>
      <div class="ty-form-grid" @change="previewed = false">
        <label>卡片名称<input v-model="card.title" type="text" maxlength="160" /></label>
        <label>适用日期<input v-model="card.day" type="date" required @input="dateReviewed = false" /></label>
        <label
          >配图<select v-model="card.image">
            <option v-for="key in imageNames" :key="key" :value="key">{{ images[key].label }}</option>
          </select></label
        >
        <label v-if="card.kind === 'change'"
          >先说什么<select v-model="card.leadWith">
            <option value="change">哪里变了</option>
            <option value="unchanged">哪里没变</option>
          </select></label
        >
        <label
          >出示方式<select v-model="card.mode">
            <option value="picture">看图和字</option>
            <option value="text">只看文字</option>
            <option value="voice">可按需朗读</option>
          </select></label
        >
        <template v-if="card.kind === 'change'">
          <label v-for="field in cardFields" :key="field"
            >{{ fieldLabels[field] }}
            <input
              :id="'fact-' + field"
              :value="card.fields[field].value"
              type="text"
              maxlength="160"
              placeholder="没定就留空"
              @input="updateField(field, $event)"
            />
            <small v-if="card.fields[field].evidence && card.fields[field].source === 'text'"
              >原句依据：{{ card.fields[field].evidence }}</small
            >
            <small v-if="card.fields[field].replaces"
              >第 {{ card.fields[field].revision }} 次修改，已替换「{{
                card.fields[field].replaces
              }}」。</small
            >
          </label>
        </template>
      </div>
      <label v-if="!current" class="ty-check"
        ><input v-model="dateReviewed" type="checkbox" />我确认这张卡只适用于所选日期</label
      >
    </section>
    <section
      v-if="card.kind !== 'change' || card.options.length || manual"
      class="ty-sheet"
      @input="previous = undefined"
      @click="($event.target as HTMLElement).closest('button') && (previous = undefined)"
      :aria-label="card.kind === 'daily' ? '编辑步骤' : '编辑可选项'"
      @change="previewed = false"
    >
      <h2>
        {{ card.kind === 'express' ? '孩子常说的话' : card.kind === 'daily' ? '分成几步' : '孩子可以选' }}
      </h2>
      <div
        v-for="(entry, index) in card.kind === 'daily' ? card.steps : card.options"
        :key="entry.id"
        class="ty-editor-row"
      >
        <label
          >{{ card.kind === 'daily' ? '步骤' : '选项' }} {{ index + 1 }}
          <input v-model="entry.label" type="text" maxlength="160" @input="previewed = false" />
        </label>
        <label
          >配图
          <select v-model="entry.image" :aria-label="'第 ' + (index + 1) + ' 项的配图'">
            <option v-for="key in imageNames" :key="key" :value="key">{{ images[key].label }}</option>
          </select>
        </label>
        <div class="ty-actions ty-compact">
          <button
            v-if="card.kind === 'daily'"
            type="button"
            :aria-label="'上移第 ' + (index + 1) + ' 步'"
            :disabled="index === 0"
            @click="move(card.steps, index, -1)"
          >
            上移
          </button>
          <button
            v-if="card.kind === 'daily'"
            type="button"
            :aria-label="'下移第 ' + (index + 1) + ' 步'"
            :disabled="index === card.steps.length - 1"
            @click="move(card.steps, index, 1)"
          >
            下移
          </button>
          <button
            type="button"
            :aria-label="'移除 ' + (entry.label || '第 ' + (index + 1) + ' 项')"
            @click="
              card.kind === 'daily' ? card.steps.splice(index, 1) : removeOption(card, entry.id);
              previewed = false;
            "
          >
            移除
          </button>
        </div>
      </div>
      <button
        type="button"
        v-if="card.kind === 'daily'"
        :disabled="card.steps.length >= 24"
        @click="
          card.steps.push(cardItem());
          previewed = false;
        "
      >
        添加一步
      </button>
      <button
        type="button"
        v-else
        :disabled="card.options.length >= 24"
        @click="
          card.options.push(cardItem());
          previewed = false;
        "
      >
        添加可选项
      </button>
    </section>
    <button
      v-if="card.kind === 'change' && !manual && !card.options.length && previewReady"
      class="ghost add-choice"
      @click="
        card.options.push(cardItem());
        previewed = false;
      "
    >
      添加可选项
    </button>
    <SceneEditor v-if="!minimal" v-model="scene" @update:model-value="previewed = false" />
    <details v-if="!minimal && data && !stopped" class="ty-sheet ty-disclosure">
      <summary>找我家的办法</summary>
      <div class="ty-form-grid">
        <label
          >搜情境或说法<input type="search" v-model="search" placeholder="例如，接送变化" maxlength="160"
        /></label>
        <label>手边的材料<input v-model="materialText" maxlength="160" placeholder="用顿号隔开" /></label>
      </div>
      <p class="ty-muted">{{ suggestion.reason }}</p>
      <p v-if="!matching.length">暂无合适的做法，可以继续用这张卡。</p>
      <article v-for="m in matching" :key="m.id" class="ty-divider">
        <strong>{{ m.title }}</strong>
        <small> · {{ suggestion.methods[0]?.id === m.id ? '情境匹配' : '手动选择，请核对' }} </small>
        <p>{{ m.cue }}</p>
        <button @click="useMethod(m)">只用这个顺序和形式</button>
      </article>
    </details>
    <details v-if="!minimal" class="ty-sheet ty-disclosure">
      <summary>给大人的回应提示</summary>
      <label
        >自定义提示<input
          v-model="card.methodTip"
          type="text"
          maxlength="160"
          placeholder="留空可用通用提示"
          @input="previewed = false"
      /></label>
      <p class="ty-muted">{{ adult.response }}</p>
      <p>点点示范 · 说“需要时可以请我帮忙”，指一下“求助”，然后等一等。无需孩子照着做。</p>
    </details>
  </div>
</template>

<style scoped>
.source-heading {
  font-size: 1.08rem;
}
.ty-sheet button.primary {
  background: #295941;
  border-color: #295941;
  color: white;
}
.ty-card-final {
  scroll-margin-block: 15px 95px;
}
.daily-flow .ty-card-final {
  order: 5;
}
.ty-card-final p {
  line-height: 1.65;
  margin-block: 0.3rem;
}
.ty-card-final h2 {
  font-size: 1.2rem;
}
.fact-links {
  gap: 4px;
  margin-top: 0.35rem;
}
.fact-links button {
  font-size: 0.9rem;
  padding-inline: 7px;
}
.add-choice {
  justify-self: start;
}
</style>
