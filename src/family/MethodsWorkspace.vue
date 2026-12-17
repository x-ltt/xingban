<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { localDay } from './dates';
import { kindLabels, uid, type FamilyData, type Method, type SceneKind } from './model';
import {
  type RecommendationContext,
  findMethods,
  recommendMethods,
  suggestForScene,
  suggestSimilarMethods,
} from './recommend';

const props = defineProps<{
  data: FamilyData | null;
  busy: boolean;
  minimal: boolean;
  scene?: string;
  kind?: SceneKind;
  stopped?: boolean;
  eventId?: string;
}>();
const emit = defineEmits<{
  save: [Method];
  remove: [Method];
  use: [Method, SceneKind];
  basis: [string];
  print: [Method];
}>();
const search = ref('');
const aliases = ref('');
const kind = ref<SceneKind>(props.kind ?? 'change');
const scene = ref(props.scene ?? '');
const materials = ref('');
const mode = ref<Method['mode']>('any');
const excluded = ref<string[]>([]);
const recommendationEnabled = ref(!props.minimal);
const editing = ref<Method | null>(null);
const materialList = ref('');
const methods = computed(() => findMethods(props.data?.methods ?? [], search.value));
const hasMethods = computed(() => Boolean(props.data?.methods.length));
const cueInput = ref<HTMLTextAreaElement>();
const addButton = ref<HTMLButtonElement>();
const context = computed<RecommendationContext>(() => ({
  familyId: props.data?.familyId ?? '',
  childId: props.data?.childId ?? '',
  kind: kind.value,
  scene: scene.value,
  day: localDay(),
  materials: tokens(materials.value),
  modes: mode.value === 'any' ? undefined : [mode.value],
  preferredMode: mode.value,
  excluded: excluded.value,
  cardsOnly: props.minimal || !recommendationEnabled.value,
  interaction: props.stopped ? 'pause' : undefined,
}));
const recommendation = computed(() => suggestForScene(props.data?.methods ?? [], context.value));
const similarRecommendation = computed(() => {
  if (recommendation.value.status !== 'template' || !scene.value.trim()) return null;
  const hit = suggestSimilarMethods(props.data?.methods ?? [], context.value);
  return hit.methods.length ? hit : null;
});

function tokens(value: string) {
  return [
    ...new Set(
      value
        .split(/[、,，\n]/)
        .map((word) => word.trim())
        .filter(Boolean),
    ),
  ].slice(0, 20);
}

function start(previous?: Method) {
  editing.value = previous
    ? { ...previous }
    : {
        id: uid(),
        familyId: props.data?.familyId ?? '',
        childId: props.data?.childId ?? '',
        title: '',
        cue: '',
        kind: kind.value,
        scene: scene.value,
        mode: 'any',
        materials: [],
        conflictKey: '',
        confirmedAt: new Date().toISOString(),
        status: 'active',
        expiresOn: null,
        favorite: false,
        sourceEventId: props.eventId ?? null,
        leadWith: 'change',
      };
  aliases.value = editing.value.aliases?.join('、') ?? '';
  materialList.value = editing.value.materials.join('、');
  nextTick(() => cueInput.value?.focus());
}

// The vault may ask for an adult passphrase or reject the write. Keep the
// draft until the saved revision actually arrives from the parent.
const submitted = ref('');
watch(
  () => props.data?.methods.find((item) => item.id === editing.value?.id)?.confirmedAt,
  (stamp) => {
    if (stamp && stamp === submitted.value) closeEditor();
  },
);

function closeEditor() {
  editing.value = null;
  submitted.value = '';
  nextTick(() => addButton.value?.focus());
}

function save() {
  const method = editing.value;
  if (!method || !method.cue.trim() || props.busy) return;
  submitted.value = new Date().toISOString();
  emit('save', {
    ...method,
    title: method.title.trim() || method.cue.trim(),
    materials: tokens(materialList.value),
    aliases: tokens(aliases.value).slice(0, 12),
    confirmedAt: submitted.value,
  });
}

function use(method: Method) {
  const candidate = recommendMethods([method], {
    familyId: props.data?.familyId ?? '',
    childId: props.data?.childId ?? '',
    kind: kind.value,
    scene: scene.value,
    day: localDay(),
    materials: tokens(materials.value),
    modes: mode.value === 'any' ? undefined : [mode.value],
    excluded: excluded.value,
    interaction: props.stopped ? 'pause' : undefined,
    picked: method.id,
  });
  if (candidate.methods.length) emit('use', method, kind.value);
}

function available(method: Method) {
  return (
    !props.stopped &&
    method.status === 'active' &&
    (!method.expiresOn || method.expiresOn >= localDay()) &&
    (method.kind === kind.value || method.kind === 'any') &&
    !excluded.value.includes(method.id) &&
    (mode.value === 'any' || method.mode === 'any' || mode.value === method.mode) &&
    method.materials.every((item) => tokens(materials.value).includes(item))
  );
}
</script>

<template>
  <div class="ty-flow">
    <header class="ty-pagehead ty-heading-row">
      <h1>我家的办法</h1>
      <button v-if="!editing" ref="addButton" class="primary" @click="start()">留一个办法</button>
    </header>
    <section v-if="!editing && !hasMethods" class="first-method">
      <img src="/media/welcome-observation-notebook.png" alt="" width="384" height="164" />
      <div>
        <h2>下次还想怎么做？</h2>
        <p v-if="scene">可以把在「{{ scene }}」用过的做法记下来。</p>
        <p v-else>比如，出门前先一起看车站的照片。</p>
        <p class="ty-muted">还没有家庭办法。写一句就好，需要时再回来找。</p>
      </div>
    </section>
    <section v-if="!editing && hasMethods" class="ty-sheet">
      <h2>这次要用在什么地方？</h2>
      <div class="ty-form-grid">
        <label
          >情境类别<select v-model="kind">
            <option v-for="(label, value) in kindLabels" :key="value" :value="value">{{ label }}</option>
          </select></label
        >
        <label>本次情境<input v-model="scene" type="text" maxlength="160" placeholder="例如：放学" /></label>
        <label
          >现在手边有的材料<input
            v-model="materials"
            type="text"
            maxlength="160"
            placeholder="例如：纸卡、照片"
        /></label>
        <label
          >现在适合的表达方式<select v-model="mode">
            <option value="any">不限</option>
            <option value="picture">图卡</option>
            <option value="text">文字</option>
            <option value="voice">声音</option>
          </select></label
        >
      </div>
      <label v-if="!minimal" class="ty-check"
        ><input v-model="recommendationEnabled" type="checkbox" />显示点点找出的办法</label
      >
      <div v-if="!minimal && recommendation.status !== 'stopped'" class="ty-inset" aria-label="本次推荐">
        <p>
          {{
            excluded.length && !recommendation.methods.length
              ? '还没有适合这次的家庭做法。'
              : similarRecommendation
                ? similarRecommendation.reason
                : recommendation.reason
          }}
        </p>
        <ul
          v-if="
            (recommendation.methods.length ? recommendation.methods : (similarRecommendation?.methods ?? []))
              .length
          "
          class="ty-list"
        >
          <li
            v-for="method in recommendation.methods.length
              ? recommendation.methods
              : (similarRecommendation?.methods ?? [])"
            :key="method.id"
          >
            <strong>{{ method.title }}</strong>
            <p v-if="method.title !== method.cue">{{ method.cue }}</p>
            <p class="ty-muted">
              {{ method.scene && method.scene !== scene ? '以前用于「' + method.scene + '」。' : '' }}
              {{ method.sourceEventId ? '有一条已保存的依据。' : '来自你主动保留的做法。' }}
            </p>
            <div class="ty-actions">
              <button type="button" class="primary" @click="use(method)">沿用说法</button>
              <button type="button" @click="excluded.push(method.id)">仅这次不用</button>
              <button v-if="method.sourceEventId" type="button" @click="emit('basis', method.sourceEventId)">
                看看依据
              </button>
            </div>
          </li>
        </ul>
      </div>
      <button v-if="excluded.length" type="button" @click="excluded = []">撤回本次排除</button>
    </section>
    <section v-if="!editing && hasMethods" class="ty-sheet">
      <h2>已经留好的办法</h2>
      <p class="ty-muted">手动查找也会列出用词相近的做法，请核对人物和方向。</p>
      <label>查找办法<input v-model="search" type="search" placeholder="搜场景、标题或做法" /></label>
      <p v-if="!methods.length" class="ty-muted">没有找到这样的做法。试试换个词。</p>
      <ul v-else class="ty-list">
        <li v-for="method in methods" :key="method.id" class="ty-divider">
          <div class="ty-heading-row">
            <strong>{{ method.title }}</strong
            ><span class="ty-muted">{{
              method.status === 'disabled'
                ? '已停用'
                : method.status === 'unconfirmed'
                  ? '待重新确认'
                  : method.favorite
                    ? '已收藏'
                    : '家庭保留'
            }}</span>
          </div>
          <p v-if="method.title !== method.cue">{{ method.cue }}</p>
          <p class="ty-muted" v-if="!scene && !method.scene && available(method) && method.kind === kind">
            你在相似情境保留过这个做法。这里只核对了卡片类别，具体安排请重新确认。
          </p>
          <div class="ty-actions">
            <button v-if="!scene && available(method)" @click="excluded.push(method.id)">仅这次不用</button>
            <button v-if="available(method)" type="button" @click="use(method)">
              {{ !scene && !stopped ? '沿用说法' : '用这个办法' }}
            </button>
            <button type="button" @click="start(method)">编辑</button>
            <button
              v-if="method.status === 'active'"
              type="button"
              :disabled="busy"
              @click="emit('save', { ...method, favorite: !method.favorite })"
            >
              {{ method.favorite ? '取消收藏' : '收藏' }}
            </button>
            <button
              type="button"
              :disabled="busy"
              @click="emit('save', { ...method, status: method.status === 'active' ? 'disabled' : 'active' })"
            >
              {{ method.status === 'active' ? '下次不用' : '还想用' }}
            </button>
            <button v-if="method.sourceEventId" type="button" @click="emit('basis', method.sourceEventId)">
              查看关联记录
            </button>
            <button type="button" @click="emit('print', method)">纸卡</button>
            <button type="button" class="danger" @click="emit('remove', method)">删除办法</button>
          </div>
        </li>
      </ul>
    </section>
    <form v-if="editing" class="ty-sheet" @submit.prevent="save">
      <h2>{{ data?.methods.some((item) => item.id === editing?.id) ? '编辑做法' : '记下一个办法' }}</h2>
      <p class="ty-muted">写下以后也用得上的做法。今天谁来接、去哪儿，留在当天的卡片上。</p>
      <label
        >一句提醒<textarea
          ref="cueInput"
          v-model.trim="editing.cue"
          rows="2"
          maxlength="160"
          required
          placeholder="先说哪里变了，再说什么没变。"
        ></textarea>
      </label>
      <div class="ty-actions">
        <button type="submit" class="primary" :disabled="busy || !editing.cue.trim()">确认保留做法</button
        ><button type="button" @click="closeEditor">取消编辑</button>
      </div>
      <h3>下次怎么找它（选填）</h3>
      <div class="ty-form-grid">
        <label
          >做法名称<input
            v-model.trim="editing.title"
            type="text"
            maxlength="160"
            placeholder="留空就用上面那句话"
        /></label>
        <label
          >适用类别<select v-model="editing.kind">
            <option value="any">通用</option>
            <option v-for="(label, value) in kindLabels" :key="value" :value="value">{{ label }}</option>
          </select></label
        >
        <label>以往的情境名称<input v-model="editing.scene" type="text" maxlength="160" /></label>
        <label
          >家里也这样叫（选填）<input
            v-model="aliases"
            maxlength="160"
            placeholder="相同情境的别名，用顿号隔开"
        /></label>
        <label
          >要准备的材料<input v-model="materialList" type="text" maxlength="160" placeholder="用顿号隔开"
        /></label>
        <label
          >显示偏好<select v-model="editing.mode">
            <option value="any">不限</option>
            <option value="picture">图卡</option>
            <option value="text">文字</option>
            <option value="voice">声音</option>
          </select></label
        >
        <label
          >先说<select v-model="editing.leadWith">
            <option value="change">哪里变了</option>
            <option value="unchanged">哪里没变</option>
          </select></label
        >
      </div>
      <details :open="!!(editing.conflictKey || editing.expiresOn)">
        <summary>不能同时用的办法与到期日</summary>
        <label
          >互斥选择组（选填）<input
            v-model="editing.conflictKey"
            type="text"
            maxlength="160"
            placeholder="给不能一起用的做法填同一个词"
        /></label>
        <label
          >到期日（选填）<input
            :value="editing.expiresOn ?? ''"
            type="date"
            @input="editing.expiresOn = ($event.target as HTMLInputElement).value || null"
        /></label>
      </details>
      <label class="ty-check"><input v-model="editing.favorite" type="checkbox" />收藏，方便手动找回</label>
    </form>
  </div>
</template>

<style scoped>
.ty-pagehead {
  align-items: center;
}
.first-method {
  display: flex;
  align-items: center;
  gap: clamp(1rem, 4vw, 3rem);
  margin-block: 1rem;
}
.first-method img {
  width: min(36%, 20rem);
  height: auto;
}
.first-method p {
  margin: 0.6rem 0 0;
  max-width: 30em;
}
form h3 {
  margin-block: 1.5rem 0.5rem;
}
form summary {
  padding-block: 0.7rem;
  cursor: pointer;
  color: var(--primary);
}
@media (max-width: 640px) {
  .first-method {
    flex-direction: column;
    align-items: start;
    margin: 0;
  }
  .first-method img {
    width: min(78%, 17rem);
    align-self: center;
  }
}
</style>
