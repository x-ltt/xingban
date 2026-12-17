<script setup lang="ts">
import { computed, ref, onBeforeUnmount, watch } from 'vue';
import KitPicture from './KitPicture.vue';
import WorldSheet from './WorldSheet.vue';
import { nameOf, supplies, placeItem, noMotion, type BagState, type PlayMode, type Supply } from './world';
const props = defineProps<{ bag: BagState; mode: PlayMode; inactive: boolean }>();
const emit = defineEmits<{ share: [Supply[]]; hint: [string]; overlay: [boolean] }>();
const panel = ref<'inside' | 'card'>();
const target = ref<HTMLButtonElement>();
const last = computed(() => props.bag.items.at(-1));
const info = computed(() => {
  const count = props.bag.items.length;
  if (props.bag.closed) return '书包合上啦。';
  if (count) return '装好了' + count + '样，想再选吗？';
  return props.mode === 'guided' ? '点一下，或拖进书包。' : '想带什么？';
});
watch(info, (value) => emit('hint', value), { immediate: true });
watch(panel, (value) => emit('overlay', !!value));
const active = ref<Supply>();
const over = ref(false);
let drag: { id: number; el: HTMLElement; x: number; y: number; item: Supply } | undefined;
let ignore = false;
function start(event: PointerEvent, item: Supply) {
  if (!event.isPrimary || event.button !== 0 || props.bag.closed) return;
  const el = event.currentTarget as HTMLElement;
  ignore = false;
  drag = { el, item, id: event.pointerId, x: event.clientX, y: event.clientY };
  el.setPointerCapture(event.pointerId);
}
function move(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id || !target.value) return;
  const dx = event.clientX - drag.x,
    dy = event.clientY - drag.y;
  if (!active.value && Math.hypot(dx, dy) < 7) return;
  active.value = drag.item;
  drag.el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  const r = target.value.getBoundingClientRect();
  over.value =
    event.clientX >= r.left - 8 &&
    event.clientX <= r.right + 8 &&
    event.clientY >= r.top - 8 &&
    event.clientY <= r.bottom + 8;
}
function cancel() {
  if (drag) drag.el.style.transform = '';
  drag = undefined;
  over.value = false;
  active.value = undefined;
}
function release(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId) return;
  const id = drag.item;
  ignore = !!active.value;
  const inside = over.value;
  cancel();
  if (inside && !props.inactive) placeItem(props.bag, id, true);
}
function pick(event: MouseEvent, item: Supply) {
  if ((ignore && event.detail) || props.inactive) return;
  if (props.bag.closed) {
    emit('hint', '先点一下书包，打开再装。');
    return;
  }
  const el = event.currentTarget as HTMLElement;
  if (target.value && !noMotion(props.mode)) {
    const a = el.getBoundingClientRect(),
      b = target.value.getBoundingClientRect();
    const x = b.left + b.width / 2 - a.left - a.width / 2,
      y = b.top + b.height * 0.4 - a.top - a.height / 2;
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.inert = true;
    ghost.removeAttribute('aria-label');
    ghost.querySelector('strong')?.remove();
    ghost.classList.add('flying');
    el.parentElement?.appendChild(ghost);
    const animation = ghost.animate(
      [
        { transform: 'none' },
        { transform: 'translate(' + x * 0.55 + 'px,' + (y * 0.56 - 36) + 'px) scale(.84)' },
        { transform: 'translate(' + x + 'px,' + y + 'px) scale(.2)', opacity: 0 },
      ],
      { duration: 370, easing: 'ease-in-out' },
    );
    animation.finished.then(
      () => ghost.remove(),
      () => ghost.remove(),
    );
  }
  placeItem(props.bag, item, true);
  if (event.detail === 0) target.value?.focus({ preventScroll: true });
}
function unzip() {
  if (props.bag.closed) props.bag.closed = false;
  else panel.value = 'inside';
}
function zip() {
  if (props.bag.items.length) props.bag.closed = true;
  panel.value = undefined;
}
function remove(id: Supply) {
  placeItem(props.bag, id, false);
  panel.value = undefined;
}
watch(
  () => props.inactive,
  (value) => {
    if (value) cancel();
  },
);
window.addEventListener('resize', cancel);
onBeforeUnmount(() => {
  window.removeEventListener('resize', cancel);
  cancel();
  emit('overlay', false);
});
</script>
<template>
  <div class="packing" :inert="!!panel">
    <button
      v-for="item in supplies.filter((s) => !bag.items.includes(s.id))"
      :key="item.id"
      class="thing"
      :class="['piece-' + item.id, { moving: active === item.id }]"
      :aria-label="'装入' + item.name"
      @pointerdown="start($event, item.id)"
      @pointermove="move"
      @pointerup="release"
      @pointercancel="cancel"
      @lostpointercapture="cancel"
      @click="pick($event, item.id)"
    >
      <KitPicture :item="item.id" /><strong>{{ item.name }}</strong>
    </button>
    <button ref="target" class="thing pack" :class="{ over }" @click="unzip">
      <KitPicture :item="bag.closed ? 1 : 0" />
      <span v-if="!bag.closed" class="peek"><KitPicture v-for="id in bag.items" :key="id" :item="id" /></span>
      <strong>{{ bag.closed ? '打开书包' : '看看书包' }}</strong>
    </button>
    <div v-if="last && !panel" class="desk-buttons">
      <button v-if="bag.closed" class="primary" @click="panel = 'card'">看出门卡</button>
      <template v-else>
        <button @click="remove(last)">拿出{{ nameOf(last) }}</button>
        <button class="primary" @click="zip">拉好拉链</button>
      </template>
    </div>
  </div>
  <WorldSheet v-if="panel" :title="panel === 'inside' ? '我的书包' : '我的出门卡'" @close="panel = undefined">
    <p v-if="!bag.items.length">书包是空的，回到桌上选一选吧。</p>
    <template v-else>
      <p>{{ panel === 'inside' ? '点一下就能拿出来。' : '想带这些出门吗？出示后会回到家庭首页。' }}</p>
      <div class="contents">
        <template v-for="id in bag.items" :key="id">
          <button v-if="panel === 'inside'" @click="remove(id)" :aria-label="'拿出' + nameOf(id)">
            <KitPicture :item="id" />{{ nameOf(id) }}
          </button>
          <span v-else><KitPicture :item="id" />{{ nameOf(id) }}</span>
        </template>
      </div>
      <div class="world-options" v-if="panel === 'inside'">
        <button @click="panel = undefined">继续装</button
        ><button class="primary" @click="zip">拉好拉链</button>
      </div>
      <div class="world-options" v-else>
        <button
          @click="
            panel = undefined;
            bag.closed = false;
          "
        >
          再选一选
        </button>
        <button class="primary" @click="emit('share', bag.items.slice())">出示给家人</button>
      </div>
    </template>
  </WorldSheet>
</template>
<style scoped>
.packing {
  position: absolute;
  inset: 0;
}
.packing .thing {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  translate: -50% -50%;
  aspect-ratio: 1;
  touch-action: none;
  border: 0;
  padding: 0;
  background: none;
  box-shadow: none;
  min-width: 44px;
  min-height: 44px;
}
.thing .kit-pic {
  position: absolute;
  width: 100%;
  filter: drop-shadow(2px 5px 3px #77380252);
}
.thing strong {
  position: absolute;
  top: 93%;
  font-size: clamp(12px, 1.48cqw, 21px);
  padding: 0.2em 0.65em;
  white-space: nowrap;
  color: #523919;
  background: #fff8e2;
  border-radius: 1em;
  box-shadow: 0 2px 4px #58310b38;
}
.piece-2 {
  left: 10%;
  top: 57%;
  width: 14.5%;
}
.piece-3 {
  left: 33%;
  top: 56%;
  width: 15%;
}
.packing .piece-4 {
  left: 23%;
  top: 81%;
  width: 18%;
  height: clamp(44px, 8.5cqw, 24cqh);
  aspect-ratio: auto;
}
.piece-4 strong {
  top: 86%;
}
.piece-5 {
  left: 47%;
  top: 77%;
  width: 13.4%;
}
.piece-5 strong {
  top: 84%;
}
.pack {
  left: 72%;
  top: 56%;
  width: min(30%, 56cqh);
}
.pack strong {
  color: #fffced;
  background: #205f51;
  border: 2px solid #fff7da;
  padding: 0.3em 0.8em;
}
.peek {
  position: absolute;
  top: 27%;
  width: 52%;
  height: 23%;
  overflow: hidden;
  border-radius: 0 0 30% 30%;
  display: flex;
  justify-content: center;
  align-items: flex-end;
}
.peek .kit-pic {
  position: relative;
  width: 49%;
  margin: 0 -10%;
  flex: none;
  rotate: -14deg;
}
.thing.moving,
.thing.flying {
  z-index: 4;
  pointer-events: none;
}
.thing.over {
  filter: drop-shadow(0 0 8px #fffdab);
}
.desk-buttons {
  position: absolute;
  left: 7%;
  top: 30%;
  transform: translateY(-50%);
  width: 53%;
  display: flex;
  justify-content: space-evenly;
  gap: 6px;
}
.desk-buttons button {
  border: 2px solid #fffaeb;
  border-radius: 30px;
  white-space: nowrap;
  box-shadow: 0 3px 7px #4c311a55;
}
.desk-buttons button:not(.primary) {
  background: #fffaeb;
  color: #17483d;
}
.contents {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-block: 8px;
}
.contents > * {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 3px;
  font-size: 0.95em;
}
.contents .kit-pic {
  width: clamp(36px, 6cqw, 78px);
}
/* A landscape phone with its browser bars visible has little vertical space. */
@container (min-aspect-ratio: 27/10) {
  .piece-2,
  .piece-3 {
    max-width: 39cqh;
  }
  .packing .piece-4 {
    top: 78%;
    max-width: 49cqh;
  }
  .piece-5 {
    top: 73%;
    max-width: 38cqh;
  }
  .desk-buttons {
    left: auto;
    right: var(--edge-r);
    width: auto;
    top: 56%;
    flex-direction: column;
  }
  .desk-buttons button {
    font-size: 14px;
    padding: 4px 8px;
  }
}
@container (max-width:559px) {
  .desk-buttons {
    left: 4%;
    width: 92%;
    top: 16%;
    justify-content: space-between;
  }
  .desk-buttons button {
    font-size: 14px;
    padding-inline: 9px;
  }
  .piece-4 strong {
    top: 79%;
  }
}
</style>
