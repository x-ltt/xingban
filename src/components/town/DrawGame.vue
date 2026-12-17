<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useGameSession } from '../../town/gameSession';
import Icon from '../../ui/Icon.vue';

interface Point {
  x: number;
  y: number;
}
const { store, familyGame } = useGameSession();
const route = useRoute();
const shared = computed(() => route.query.mode === 'together');
const activePointer = ref<number | null>(null);
const stroke = ref<Point[]>([]);
const strokes = ref<Point[][]>([]);
const replyStroke = ref<Point[]>([]);
const replies = ref<Point[][]>([]);
const echoCount = ref(0);
const finished = ref(false);
const echo = computed(() => replyStroke.value.slice(0, echoCount.value));
const playerDrawing = computed(() => [...strokes.value, stroke.value].filter((points) => points.length));
const echoDrawing = computed(() =>
  [...(shared.value ? replies.value : strokes.value), echo.value].filter((points) => points.length),
);
let frame = 0;

function stopReplay() {
  window.cancelAnimationFrame(frame);
  frame = 0;
}

function clearStroke() {
  stopReplay();
  stroke.value = [];
  replyStroke.value = [];
  echoCount.value = 0;
  finished.value = false;
}

function nextStroke() {
  if (echoCount.value) {
    strokes.value = [...strokes.value, stroke.value];
    if (shared.value) replies.value = [...replies.value, replyStroke.value];
  }
  clearStroke();
}

function freshPaper() {
  if (activePointer.value !== null) return;
  clearStroke();
  strokes.value = [];
  replies.value = [];
}

function path(points: Point[]) {
  return points.map(({ x, y }) => x + ',' + y).join(' ');
}

function attachStroke(tip: Point): Point[] {
  const xDirection = tip.x < 126 ? 1 : -1;
  const yDirection = tip.y < 68 ? 1 : -1;
  return [
    tip,
    { x: tip.x + xDirection * 7, y: tip.y + yDirection * 4 },
    { x: tip.x + xDirection * 14, y: tip.y + yDirection * 3 },
    { x: tip.x + xDirection * 22, y: tip.y + yDirection * 10 },
  ];
}

function addPoint(event: PointerEvent) {
  const { left, top, width, height } = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const point = {
    x: Math.max(0, Math.min(160, ((event.clientX - left) * 160) / width)),
    y: Math.max(0, Math.min(100, ((event.clientY - top) * 100) / height)),
  };
  const last = stroke.value.at(-1);
  if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= 1) {
    // Long strokes stay responsive while keeping both the first and latest points.
    if (stroke.value.length >= 240) stroke.value.splice(1, 1);
    stroke.value.push(point);
  }
}

function draw(event: PointerEvent) {
  if (activePointer.value !== null || !event.isPrimary || event.button !== 0) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  nextStroke();
  activePointer.value = event.pointerId;
  addPoint(event);
}

function drawAlong(event: PointerEvent) {
  if (activePointer.value === event.pointerId) addPoint(event);
}

function reply() {
  const tip = stroke.value.at(-1);
  if (!tip) return;
  replyStroke.value = shared.value ? attachStroke(tip) : stroke.value;
  const total = replyStroke.value.length;
  echoCount.value = 1;
  if (
    total === 1 ||
    store.prefs.reduceMotion ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    echoCount.value = total;
    finished.value = true;
    return;
  }
  const started = performance.now();
  function progress(time: number) {
    echoCount.value = Math.min(total, 1 + Math.floor(((time - started) * total) / 650));
    if (echoCount.value < total) frame = window.requestAnimationFrame(progress);
    else {
      frame = 0;
      finished.value = true;
    }
  }
  frame = window.requestAnimationFrame(progress);
}

function end(event: PointerEvent) {
  if (activePointer.value !== event.pointerId) return;
  addPoint(event);
  activePointer.value = null;
  reply();
}

function cancel(event: PointerEvent) {
  if (activePointer.value !== event.pointerId) return;
  activePointer.value = null;
  clearStroke();
}

function dot() {
  if (activePointer.value !== null) return;
  nextStroke();
  stroke.value = [{ x: 80, y: 50 }];
  reply();
}

onBeforeUnmount(stopReplay);
watch(shared, () => {
  activePointer.value = null;
  freshPaper();
});
</script>

<template>
  <section class="draw-game" aria-labelledby="draw-title">
    <header>
      <h1 id="draw-title">{{ shared ? '同一张纸画下去' : '画画接力' }}</h1>
      <p data-pet-avoid>
        {{
          shared ? '画一段小路，松开手，点点会从你的最后一笔接下去。' : '你画一笔，松开手指，点点就接着画。'
        }}
      </p>
    </header>
    <div class="draw-duet" :class="{ 'draw-shared': shared }" data-pet-avoid-group>
      <section class="draw-turn" aria-labelledby="draw-your-turn">
        <h2 id="draw-your-turn">
          <Icon name="edit" :size="20" /> {{ shared ? '我和点点的画纸' : '你来画' }}
        </h2>
        <div
          class="draw-paper draw-input"
          tabindex="0"
          role="group"
          aria-label="画画区域，拖动或点一下，也可以按空格画一个点"
          @pointerdown="draw"
          @pointermove="drawAlong"
          @pointerup="end"
          @pointercancel="cancel"
          @lostpointercapture="cancel"
          @keydown.space.prevent="dot"
          @keydown.enter.prevent="dot"
        >
          <span v-if="!playerDrawing.length" class="draw-guide"
            ><Icon name="edit" :size="32" /> 在这儿划一下</span
          >
          <svg viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true">
            <template v-for="(points, index) in playerDrawing" :key="index">
              <circle v-if="points.length === 1" :cx="points[0].x" :cy="points[0].y" r="2.3" fill="#b26940" />
              <polyline v-else :points="path(points)" stroke="#b26940" />
            </template>
            <template v-if="shared">
              <polyline
                v-for="(points, index) in echoDrawing"
                :key="index"
                :points="path(points)"
                class="shared-reply"
                stroke="#646ca3"
              />
            </template>
          </svg>
        </div>
      </section>
      <section v-if="!shared" class="draw-turn" aria-labelledby="draw-echo-turn">
        <h2 id="draw-echo-turn"><Icon name="star" :size="20" /> 点点接一笔</h2>
        <div class="draw-paper draw-echo">
          <img v-if="!echoDrawing.length" class="draw-mascot" src="/media/diandian-star.webp" alt="" />
          <svg viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true">
            <template v-for="(points, index) in echoDrawing" :key="index">
              <circle v-if="points.length === 1" :cx="points[0].x" :cy="points[0].y" r="2.3" fill="#646ca3" />
              <polyline v-else :points="path(points)" stroke="#646ca3" />
            </template>
          </svg>
        </div>
      </section>
    </div>
    <div class="draw-controls" v-if="finished || strokes.length">
      <p v-if="finished" class="draw-status" role="status">接上啦！你还可以再画一笔。</p>
      <button type="button" @click="freshPaper"><Icon name="edit" :size="18" /> 换张纸</button>
    </div>
    <div v-if="finished" class="draw-together">
      <strong>也可以和家人一起画</strong>
      <p>拿张纸，你先画一笔，然后把笔递给家人。你们可以一起画出一条路。</p>
      <RouterLink
        v-if="!familyGame"
        :to="{ name: 'course-card', params: { code: shared ? 'C03-A06' : 'C03-A05' } }"
        >看陪伴做法 <Icon name="arrow" :size="16"
      /></RouterLink>
    </div>
  </section>
</template>

<style scoped>
.draw-game {
  width: min(100%, 920px);
  margin-inline: auto;
  display: grid;
  gap: var(--sp-4);
}
.draw-game h1 {
  font-size: clamp(1.7em, 4vw, 2.35rem);
}
.draw-game header p {
  margin: var(--sp-1) 0 0;
  color: var(--fg-soft);
}
.draw-duet {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-4);
}
.draw-duet.draw-shared {
  grid-template-columns: minmax(0, 1fr);
}
.draw-shared .draw-paper {
  aspect-ratio: 2.4;
}
.draw-turn h2 {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: clamp(1.12em, 4vw, 1.5rem);
  margin: 0 0 var(--sp-2);
}
.draw-paper {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  min-width: 0;
  aspect-ratio: 1.6;
  min-height: 118px;
  overflow: hidden;
  border: 1px solid var(--primary-line);
  border-radius: var(--r-lg);
  background: #fff7e5;
}
.draw-paper svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.draw-guide svg {
  position: static;
  width: 32px;
  height: 32px;
}
.draw-paper polyline {
  fill: none;
  stroke-width: 6px;
  vector-effect: non-scaling-stroke;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.draw-input {
  touch-action: none;
  user-select: none;
  cursor: crosshair;
}
.draw-input:focus-visible {
  outline: 3px solid var(--primary);
  outline-offset: 3px;
}
.draw-guide {
  display: grid;
  justify-items: center;
  gap: var(--sp-2);
  color: var(--primary-strong);
  padding: 0 6px;
  text-align: center;
}
.draw-echo {
  background: #f6f3ff;
  border-color: #cdcae4;
}
.draw-mascot {
  width: 64px;
  height: 64px;
  object-fit: contain;
}
.draw-status {
  margin: 0;
  font-weight: 650;
  color: var(--primary-strong);
}
.draw-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-2) var(--sp-3);
  justify-content: space-between;
}
.draw-controls button {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
}
.draw-together {
  border-top: 1px solid var(--border);
  padding-top: var(--sp-3);
}
.draw-together p {
  margin: var(--sp-1) 0 0;
  color: var(--fg-soft);
}
.draw-together a {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  min-height: 44px;
}
@media (max-width: 520px) {
  .draw-duet {
    gap: var(--sp-2);
  }
  .draw-paper {
    border-radius: var(--r-md);
  }
  .draw-guide {
    font-size: var(--fs-sm);
  }
}
@media (max-width: 440px) {
  .draw-duet {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--sp-3);
  }
  .draw-paper {
    aspect-ratio: 2.1;
    min-height: 110px;
  }
}
</style>
