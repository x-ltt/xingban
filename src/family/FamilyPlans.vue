<script setup lang="ts">
import type { FullCard } from '../data/courses';
import { computed, ref, watch } from 'vue';
import { cardItem } from './cards';
import { cloneData } from './data';
import {
  lastVersions,
  uid,
  type FamilyData,
  type FormalObservation,
  type LifeEvent,
  type Plan,
} from './model';
import { observationDraft, opportunityLabels, timePressureLabels } from './review';
import { OUTCOME_LABEL, SUPPORT_LABEL } from '../data/demo';

const props = defineProps<{
  data: FamilyData | null;
  event: LifeEvent | null;
  busy: boolean;
  course?: FullCard;
}>();
const emit = defineEmits<{ plan: [Plan]; formal: [FormalObservation]; activity: [Plan]; back: [] }>();
const plans = computed(() =>
  lastVersions(
    props.data?.plans ?? [],
    (entry) => entry.planId,
    (entry) => entry.version,
  ),
);
const cards = computed(() =>
  lastVersions(
    props.data?.cards ?? [],
    (entry) => entry.seriesId,
    (entry) => entry.version,
  ).filter((card) => card.kind === 'daily'),
);
const previous = computed(() => props.data?.observations.find((o) => o.eventId === props.event?.id));
const editing = ref<Plan | null>(null);
const observing = ref<FormalObservation | null>(null);
const choosePlan = ref(previous.value?.planVersionId ?? '');
const archive = ref<Plan | null>(null);

function edit(old?: Plan) {
  const id = uid();
  const card = cards.value.find((value) => value.id === props.event?.cardId) ?? cards.value[0];
  editing.value = old
    ? { ...cloneData(old), id, version: old.version + 1 }
    : {
        id,
        planId: id,
        goalId: uid(),
        childId: props.data?.childId ?? '',
        version: 1,
        title: '',
        observable: '',
        adultResponse: '',
        activity: card?.title ?? '',
        steps: card ? cloneData(card.steps) : [cardItem()],
        savedAt: new Date().toISOString(),
      };
}

if (props.course) {
  const course = props.course;
  edit();
  Object.assign(editing.value!, {
    activity: course.title,
    title: course.title,
    observable: '',
    steps: course.steps.map((step) => cardItem(step.title)),
  });
}
watch(plans, (list) => {
  if (list.some((plan) => plan.id === editing.value?.id)) editing.value = null;
});

function stepsFrom(cardId: string) {
  const card = cards.value.find((entry) => entry.id === cardId);
  if (editing.value && card) {
    editing.value.steps = cloneData(card.steps);
    editing.value.activity = card.title;
  }
}

function openObservation() {
  const plan = props.data?.plans.find((entry) => entry.id === choosePlan.value);
  if (props.data && plan && props.event) observing.value = observationDraft(props.data, props.event, plan);
}
</script>

<template>
  <div class="ty-flow">
    <header class="ty-pagehead">
      <h1>{{ event ? '补成正式观察' : '家庭支持计划' }}</h1>
      <p class="ty-muted">先说清想留意什么。每次修改计划都保留旧版。</p>
    </header>
    <section v-if="event" class="ty-sheet">
      <p>
        <strong>{{ event.day }}</strong> {{ event.scene || '生活记录' }}
      </p>
      <label
        >关联哪一个计划版本
        <select v-model="choosePlan" :disabled="Boolean(previous)" @change="observing = null">
          <option value="">选择已经确认的目标</option>
          <option v-for="item in data?.plans" :key="item.id" :value="item.id">
            {{ item.title }} · v{{ item.version }}
          </option>
        </select>
      </label>
      <button type="button" :disabled="!choosePlan" @click="openObservation">
        {{ previous ? '打开原观察' : '核对正式观察' }}
      </button>
    </section>
    <section class="ty-sheet">
      <div class="ty-heading-row">
        <h2>已经确认的计划</h2>
        <button type="button" @click="edit()">新建目标</button>
      </div>
      <p v-if="!plans.length" class="ty-muted">
        还没有计划。你可以先使用卡片，也可以从这里写一个自己的目标。
      </p>
      <ul v-else class="ty-list">
        <li v-for="plan in plans" :key="plan.id" class="ty-divider">
          <strong>{{ plan.title }} · v{{ plan.version }}</strong>
          <p>{{ plan.observable }}</p>
          <div class="ty-actions">
            <button @click="emit('activity', plan)">按计划做清单</button>
            <button type="button" @click="edit(plan)">调整并形成新版</button>
          </div>
        </li>
      </ul>
      <details v-if="data?.plans.length" class="ty-disclosure">
        <summary>查看计划历史</summary>
        <button v-for="plan in data.plans" :key="plan.id" type="button" @click="archive = plan">
          {{ plan.title }} · v{{ plan.version }}
        </button>
        <div v-if="archive">
          <p>{{ archive.observable }}</p>
          <ol>
            <li v-for="step in archive.steps" :key="step.id">{{ step.label }}</li>
          </ol>
        </div>
      </details>
    </section>
    <form
      v-if="editing"
      class="ty-sheet"
      @submit.prevent="emit('plan', { ...editing, savedAt: new Date().toISOString() })"
    >
      <h2>{{ editing.version > 1 ? '调整计划' : '写下一个目标' }}</h2>
      <p v-if="course && editing.activity === course.title" class="ty-muted">
        活动参考 · {{ course.goal }} 请按实际情况填写一个能看到的动作。
      </p>
      <label>目标名称<input v-model.trim="editing.title" type="text" maxlength="160" required /></label>
      <label
        >想观察的行为<input
          v-model.trim="editing.observable"
          type="text"
          maxlength="160"
          required
          placeholder="例如：出门前把要带的水壶放进包"
      /></label>
      <label>大人可以怎么帮助<input v-model="editing.adultResponse" type="text" maxlength="160" /></label>
      <label v-if="cards.length"
        >采用已保存的日常清单<select @change="stepsFrom(($event.target as HTMLSelectElement).value)">
          <option value="">自行写步骤</option>
          <option v-for="card in cards" :key="card.id" :value="card.id">
            {{ card.title }} · v{{ card.version }}
          </option>
        </select></label
      >
      <label>所属活动<input v-model.trim="editing.activity" type="text" maxlength="160" required /></label>
      <div v-for="(step, index) in editing.steps" :key="step.id" class="ty-inline-field">
        <label
          >计划步骤 {{ index + 1 }}<input v-model.trim="step.label" type="text" maxlength="160" required
        /></label>
        <button
          type="button"
          :disabled="editing.steps.length < 2"
          :aria-label="'移除计划步骤 ' + (index + 1)"
          @click="editing.steps.splice(index, 1)"
        >
          移除
        </button>
      </div>
      <div class="ty-actions">
        <button type="button" :disabled="editing.steps.length >= 24" @click="editing.steps.push(cardItem())">
          加一步计划
        </button>
        <button type="submit" class="primary" :disabled="busy">确认计划版本</button>
        <button type="button" @click="editing = null">取消编辑</button>
      </div>
    </form>
    <form v-if="observing" class="ty-sheet" @submit.prevent="emit('formal', observing)">
      <h2>确认生活里的观察</h2>
      <p class="ty-muted">只记录实际发生的信息。结果没看到时，可以继续保留在快记里。</p>
      <fieldset v-for="(step, index) in observing.steps" :key="step.stepId" class="ty-fieldset">
        <legend>{{ index + 1 }}. {{ step.label }}</legend>
        <div class="ty-form-grid">
          <label
            >{{ step.label }}的机会<select v-model="step.opportunity">
              <option v-for="(label, value) in opportunityLabels" :key="value" :value="value">
                {{ label }}
              </option>
            </select></label
          >
          <label
            >{{ step.label }}的结果<select v-model="step.outcome">
              <option v-for="(label, value) in OUTCOME_LABEL" :key="value" :value="value">{{ label }}</option>
            </select></label
          >
          <label
            >{{ step.label }}的帮助<select v-model="step.support">
              <option :value="null">未知</option>
              <option v-for="(label, value) in SUPPORT_LABEL" :key="value" :value="value">{{ label }}</option>
            </select></label
          >
          <label v-if="step.support === 'mixed'"
            >具体用了哪些帮助<input v-model.trim="step.supportNote" type="text" maxlength="160" required
          /></label>
        </div>
      </fieldset>
      <details class="ty-disclosure" open>
        <summary>当时的支持条件</summary>
        <div class="ty-form-grid">
          <label>材料<input v-model="observing.conditions.materials" type="text" maxlength="160" /></label>
          <label>场景<input v-model="observing.conditions.scene" type="text" maxlength="160" /></label>
          <label
            >视觉支持<input v-model="observing.conditions.visualSupport" type="text" maxlength="160"
          /></label>
          <label
            >成人回应<input v-model="observing.conditions.adultResponse" type="text" maxlength="160"
          /></label>
          <label
            >时间压力<select v-model="observing.conditions.rushed">
              <option :value="null">{{ timePressureLabels.unknown }}</option>
              <option :value="false">{{ timePressureLabels.false }}</option>
              <option :value="true">{{ timePressureLabels.true }}</option>
            </select></label
          >
          <p class="ty-muted">步骤版本来自确认的计划。</p>
        </div>
      </details>
      <div class="ty-actions">
        <button type="submit" class="primary" :disabled="busy">确认正式观察</button>
        <button type="button" @click="emit('back')">回生活记录</button>
      </div>
    </form>
  </div>
</template>
