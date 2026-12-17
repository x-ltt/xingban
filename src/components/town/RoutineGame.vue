<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ROUTINE_ORDER_LABELS, TOWN_ROUTINES } from '../../data/townRoutines';
import { useGameSession } from '../../town/gameSession';
import Icon from '../../ui/Icon.vue';
import RoutinePicture from './RoutinePicture.vue';

const route = useRoute();
const { store, familyGame } = useGameSession();
const routine = ref(TOWN_ROUTINES[0]);
const order = ref<(string | null)[]>([]);
const destinations = computed(() => routine.value.destinations);
const picked = ref('');
const placed = computed(() => order.value.filter((label): label is string => label !== null));
const complete = computed(() => placed.value.length === routine.value.cards.length);
const tray = computed(() => routine.value.cards.filter((label) => !placed.value.includes(label)));
const saved = ref(false);
const feedback = ref('');
const drag = ref<{
  label: string;
  pointer: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
  target: number | null;
} | null>(null);
let suppressPointerClick = false;

function reset() {
  order.value = routine.value.cards.map(() => null);
  picked.value = '';
  drag.value = null;
  saved.value = false;
  feedback.value = '';
}

function chooseRoutine(id: string) {
  const selection = TOWN_ROUTINES.find((item) => item.id === id) ?? TOWN_ROUTINES[0];
  routine.value = selection;
  reset();
}

watch(
  () => route.query.scene,
  (id) => chooseRoutine(typeof id === 'string' ? id : ''),
  { immediate: true },
);

function put(label: string, index: number) {
  const target = destinations.value?.[index];
  if (target && target.item !== label) {
    picked.value = label;
    feedback.value = destinations.value?.find((place) => place.item === label)?.hint ?? '';
    return;
  }
  if (order.value[index] === label) return;
  const next = [...order.value];
  const previous = next.indexOf(label);
  if (previous >= 0) next[previous] = next[index];
  next[index] = label;
  order.value = next;
  picked.value = '';
  saved.value = false;
  feedback.value = '';
}

function toggle(label: string, event: MouseEvent) {
  if (event.detail && suppressPointerClick) return;
  const previous = order.value.indexOf(label);
  if (previous < 0) {
    if (destinations.value) {
      picked.value = picked.value === label ? '' : label;
      feedback.value = picked.value ? '选个地方放「' + picked.value + '」。' : '';
      return;
    }
    const empty = order.value.indexOf(null);
    if (empty >= 0) put(label, empty);
    return;
  }
  order.value = order.value.map((item) => (item === label ? null : item));
  saved.value = false;
  feedback.value = '';
}

function tryDestination(index: number) {
  if (picked.value) put(picked.value, index);
  else if (!order.value[index]) feedback.value = '先选一件下面的东西。';
}

function beginDrag(event: PointerEvent, label: string) {
  if (drag.value || !event.isPrimary || event.button !== 0) return;
  suppressPointerClick = false;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  drag.value = {
    label,
    pointer: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    x: event.clientX,
    y: event.clientY,
    moved: false,
    target: null,
  };
}

function moveDrag(event: PointerEvent) {
  const active = drag.value;
  if (!active || active.pointer !== event.pointerId) return;
  const moved = active.moved || Math.hypot(event.clientX - active.startX, event.clientY - active.startY) > 6;
  const slot = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<HTMLElement>('[data-routine-slot]');
  drag.value = {
    ...active,
    moved,
    x: event.clientX,
    y: event.clientY,
    target: slot ? Number(slot.dataset.routineSlot) : null,
  };
}

function endDrag(event: PointerEvent) {
  if (drag.value?.pointer !== event.pointerId) return;
  moveDrag(event);
  const active = drag.value;
  drag.value = null;
  if (!active?.moved) return;
  suppressPointerClick = true;
  if (active.target !== null) put(active.label, active.target);
}

function cancelDrag(event: PointerEvent) {
  if (drag.value?.pointer === event.pointerId) drag.value = null;
}

function saveRoutine() {
  if (!complete.value || saved.value) return;
  const targets = destinations.value;
  const title = targets ? '买来的东西收纳卡' : routine.value.name + '顺序卡';
  saved.value = store.saveTown({
    cards: [
      ...store.town.cards,
      {
        id: 'town-' + crypto.randomUUID(),
        activityId: targets ? 'groceries' : 'routine',
        branch: routine.value.id,
        phrase: title,
        theme: 'route',
        items: targets ? targets.map((place) => place.label + '放' + place.item) : placed.value,
        shared: false,
      },
    ],
  });
  feedback.value = saved.value ? title + '放进「我的卡片」了。' : '还没存上，可以再试一次。';
}
</script>

<template>
  <section class="routine-game" aria-labelledby="routine-game-title">
    <header class="routine-heading">
      <h1 id="routine-game-title">{{ route.query.scene ? routine.name : '我来排顺序' }}</h1>
      <p data-pet-avoid>
        {{
          destinations
            ? '把东西拖到它的家。也可以先点东西，再点它要去的地方。'
            : '把图卡拖到上面，点一下图卡也可以。'
        }}
      </p>
    </header>
    <div class="routine-scenes" role="group" aria-label="选择生活场景">
      <button
        v-for="item in TOWN_ROUTINES"
        :key="item.id"
        type="button"
        :aria-pressed="routine.id === item.id"
        @click="routine.id !== item.id && chooseRoutine(item.id)"
      >
        {{ item.name }}
      </button>
    </div>

    <div class="routine-board" data-pet-avoid-group>
      <ol class="routine-slots" :aria-label="destinations ? '东西可以放的地方' : '我排好的顺序'">
        <li
          v-for="(label, index) in order"
          :key="index"
          class="routine-slot"
          :data-routine-slot="index"
          :class="{ 'is-target': drag?.moved && drag.target === index }"
        >
          <button
            v-if="destinations"
            type="button"
            class="routine-target"
            :class="{ 'has-item': label }"
            :aria-label="
              label ? destinations[index].label + '已放好' + label : '放进' + destinations[index].label
            "
            @click="tryDestination(index)"
          >
            <RoutinePicture :label="destinations[index].label" />
            <strong>{{ destinations[index].label }}</strong>
            <span v-if="label" class="routine-target-item"><Icon name="check" :size="16" /> {{ label }}</span>
          </button>
          <template v-else>
            <strong class="routine-slot-label">{{ ROUTINE_ORDER_LABELS[index] }}</strong>
            <button
              v-if="label"
              type="button"
              class="routine-tile"
              :aria-label="ROUTINE_ORDER_LABELS[index] + ' ' + label + '，点一下可以拿回'"
              @pointerdown="beginDrag($event, label)"
              @pointermove="moveDrag"
              @pointerup="endDrag"
              @pointercancel="cancelDrag"
              @lostpointercapture="cancelDrag"
              @click="toggle(label, $event)"
            >
              <RoutinePicture :label="label" /><span>{{ label }}</span>
            </button>
            <div v-else class="routine-slot-empty" aria-hidden="true"><Icon name="course" :size="25" /></div>
          </template>
        </li>
      </ol>
      <div v-if="tray.length" class="routine-pieces" aria-label="还能用的图卡">
        <button
          v-for="label in tray"
          :key="label"
          class="routine-tile"
          type="button"
          :aria-pressed="destinations ? picked === label : undefined"
          @pointerdown="beginDrag($event, label)"
          @pointermove="moveDrag"
          @pointerup="endDrag"
          @pointercancel="cancelDrag"
          @lostpointercapture="cancelDrag"
          @click="toggle(label, $event)"
        >
          <RoutinePicture :label="label" /><span>{{ label }}</span>
        </button>
      </div>
      <div v-else class="routine-finish">
        <strong>{{ destinations ? '每样东西都找到家了。' : '这是你排好的顺序。' }}</strong>
        <div class="routine-actions">
          <button v-if="!saved" type="button" class="primary" @click="saveRoutine">收进我的卡片</button>
          <RouterLink v-else class="btn" :to="familyGame ? '/family/island?cards=1' : { name: 'town-tools' }"
            >打开我的卡片 <Icon name="arrow" :size="17"
          /></RouterLink>
          <button type="button" @click="reset">重新摆</button>
        </div>
      </div>
      <p v-if="feedback" class="routine-feedback" role="status">{{ feedback }}</p>
    </div>
    <Teleport to="body">
      <div
        v-if="drag?.moved"
        class="routine-drag"
        :style="{ left: drag.x + 'px', top: drag.y + 'px' }"
        aria-hidden="true"
      >
        <RoutinePicture :label="drag.label" /><span>{{ drag.label }}</span>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.routine-game {
  width: min(100%, 760px);
  margin-inline: auto;
  display: grid;
  gap: var(--sp-4);
}
.routine-heading h1 {
  font-size: clamp(1.7em, 4vw, 2.35rem);
}
.routine-heading p {
  margin: var(--sp-1) 0 0;
  color: var(--fg-soft);
}
.routine-scenes,
.routine-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  align-items: center;
}
.routine-scenes button[aria-pressed='true'] {
  background: var(--primary-tint);
  color: var(--primary-strong);
  border-color: var(--primary-line);
  font-weight: 650;
}
.routine-board {
  display: grid;
  gap: var(--sp-4);
  min-width: 0;
  padding: clamp(12px, 3vw, 24px);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--card);
}
.routine-slots,
.routine-pieces {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(6px, 2vw, 14px);
}
.routine-slots {
  margin: 0;
  padding: 0;
  list-style: none;
}
.routine-slot {
  min-width: 0;
  padding: 6px;
  border: 1px dashed var(--primary-line);
  border-radius: var(--r-md);
  background: #fff9eb;
}
.routine-slot.is-target {
  border-style: solid;
  background: var(--primary-fill);
}
.routine-slot-label {
  display: block;
  margin-bottom: 4px;
  text-align: center;
  color: var(--primary-strong);
}
.routine-slot-empty {
  display: grid;
  place-items: center;
  min-height: 110px;
  height: calc(100% - 30px);
  color: var(--primary-line);
}
.routine-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-1);
  width: 100%;
  min-width: 0;
  font-size: clamp(14px, 3.7vw, 18px);
  font-weight: 600;
  padding: 6px;
  touch-action: none;
  user-select: none;
  cursor: grab;
  overflow-wrap: anywhere;
}
.routine-tile:active {
  cursor: grabbing;
}
.routine-tile .routine-picture {
  max-width: 124px;
}
.routine-tile[aria-pressed='true'] {
  border-color: var(--primary);
  background: var(--primary-tint);
}
.routine-target {
  display: grid;
  justify-items: center;
  width: 100%;
  min-height: 100%;
  padding: 4px;
  gap: 4px;
  background: #fff9eb;
  border-color: transparent;
}
.routine-target .routine-picture {
  max-width: 112px;
}
.routine-target.has-item {
  color: #425a42;
  background: #eff4e9;
}
.routine-target-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 3px;
  font-size: var(--fs-sm);
}
.routine-target-item svg {
  flex: none;
}
.routine-finish {
  display: grid;
  gap: var(--sp-2);
}
.routine-actions .btn {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
}
.routine-feedback {
  margin: 0;
  color: var(--primary-strong);
}
.routine-drag {
  position: fixed;
  z-index: 97;
  width: 88px;
  padding: 6px;
  border: 1px solid var(--primary-line);
  border-radius: var(--r-md);
  background: var(--card);
  text-align: center;
  transform: translate(-50%, -50%);
  box-shadow: var(--shadow-2);
  pointer-events: none;
}
@media (max-width: 440px) {
  .routine-scenes button {
    padding-inline: 10px;
  }
  .routine-slot-empty {
    min-height: 76px;
  }
}
</style>
