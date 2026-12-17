<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { TOWN_STORIES } from '../../data/town';
import { useGameSession } from '../../town/gameSession';
import Icon from '../../ui/Icon.vue';

interface Position {
  x: number;
  y: number;
}
interface Destination extends Position {
  branch: string;
  label: string;
  icon: string;
}
const scenes: { id: string; name: string; places: Destination[] }[] = [
  {
    id: 'sport',
    name: '体育课换地方',
    places: [
      { branch: 'notice', label: '看通知', icon: 'record', x: 32, y: 27 },
      { branch: 'teacher', label: '找老师', icon: 'profile', x: 72, y: 46 },
      { branch: 'wait', label: '等一下', icon: 'pause', x: 64, y: 77 },
    ],
  },
  {
    id: 'rain',
    name: '放学下雨',
    places: [
      { branch: 'where', label: '找等候点', icon: 'home', x: 27, y: 30 },
      { branch: 'umbrella', label: '问问伞', icon: 'help', x: 69, y: 43 },
      { branch: 'call', label: '请老师帮忙', icon: 'knowledge', x: 67, y: 76 },
    ],
  },
  {
    id: 'quiet',
    name: '走廊有点吵',
    places: [
      { branch: 'move', label: '换到安静处', icon: 'home', x: 25, y: 28 },
      { branch: 'point', label: '请老师指路', icon: 'profile', x: 72, y: 43 },
      { branch: 'pause', label: '在旁边等', icon: 'pause', x: 62, y: 76 },
    ],
  },
  {
    id: 'join',
    name: '同学在画画',
    places: [
      { branch: 'ask', label: '问同学', icon: 'support', x: 48, y: 40 },
      { branch: 'watch', label: '先看看', icon: 'pause', x: 73, y: 62 },
      { branch: 'own', label: '自己画', icon: 'edit', x: 63, y: 83 },
    ],
  },
  {
    id: 'choose',
    name: '选一种玩法',
    places: [
      { branch: 'train', label: '玩火车', icon: 'play', x: 34, y: 51 },
      { branch: 'watch', label: '先看看', icon: 'pause', x: 64, y: 27 },
      { branch: 'change', label: '换一个', icon: 'arrow', x: 73, y: 76 },
    ],
  },
  {
    id: 'zipper',
    name: '拉链卡住了',
    places: [
      { branch: 'open', label: '请帮我拉', icon: 'support', x: 33, y: 35 },
      { branch: 'hold', label: '帮我扶住', icon: 'help', x: 69, y: 57 },
      { branch: 'rest', label: '等等再试', icon: 'pause', x: 69, y: 81 },
    ],
  },
  {
    id: 'borrow',
    name: '借一支彩笔',
    places: [
      { branch: 'ask', label: '问同学', icon: 'support', x: 73, y: 45 },
      { branch: 'shelf', label: '找公用笔', icon: 'edit', x: 23, y: 24 },
      { branch: 'color', label: '换种颜色', icon: 'arrow', x: 70, y: 79 },
    ],
  },
  {
    id: 'queue',
    name: '借书要排队',
    places: [
      { branch: 'ask', label: '问老师', icon: 'profile', x: 79, y: 45 },
      { branch: 'seat', label: '去长椅', icon: 'home', x: 23, y: 38 },
      { branch: 'rejoin', label: '请人陪我', icon: 'collab', x: 57, y: 74 },
    ],
  },
  ...Object.entries(TOWN_STORIES)
    .filter(([, story]) => story.playPath && story.hotspots.length)
    .map(([id, story]) => ({
      id,
      name: story.title,
      places: story.hotspots.map(({ branch, label, left, top }) => ({
        branch,
        label,
        x: left,
        y: top,
        icon:
          story.branches[branch].theme === 'route'
            ? 'record'
            : story.branches[branch].theme === 'wait'
              ? 'pause'
              : 'support',
      })),
    })),
];
const start: Position = { x: 15, y: 76 };
const route = useRoute();
const { store, familyGame } = useGameSession();
const scene = ref(scenes[0]);
const story = computed(() => TOWN_STORIES[scene.value.id]);
const board = ref<HTMLElement | null>(null);
const resultPanel = ref<HTMLElement | null>(null);
const token = ref<Position>({ ...start });
const path = ref<Position[]>([]);
const drawing = computed(() => path.value.map(({ x, y }) => x + ',' + y).join(' '));
const activePointer = ref<number | null>(null);
const visited = ref('');
const result = computed(() => story.value.branches[visited.value]);
const saved = ref(false);
const feedback = ref('');

function chooseScene(id: string) {
  scene.value = scenes.find((entry) => entry.id === id) ?? scenes[0];
  token.value = { ...start };
  path.value = [];
  activePointer.value = null;
  visited.value = '';
  saved.value = false;
  feedback.value = '';
}

watch(
  () => route.query.scene,
  (id) => chooseScene(typeof id === 'string' ? id : ''),
  { immediate: true },
);

function arrive(place: Destination) {
  path.value = [...(path.value.length ? path.value : [token.value]), { x: place.x, y: place.y }];
  token.value = { x: place.x, y: Math.min(89, place.y + 15) };
  if (visited.value !== place.branch) {
    visited.value = place.branch;
    saved.value = false;
    feedback.value = '';
    void nextTick(() => {
      const panel = resultPanel.value;
      if (panel && panel.getBoundingClientRect().top > window.innerHeight - 100) {
        panel.scrollIntoView({ block: 'nearest' });
      }
    });
  }
}

function begin(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || activePointer.value !== null) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  activePointer.value = event.pointerId;
  path.value = [token.value];
}

function follow(event: PointerEvent) {
  if (event.pointerId !== activePointer.value || !board.value) return;
  const { left, top, width, height } = board.value.getBoundingClientRect();
  if (!width || !height) return;
  token.value = {
    x: Math.max(8, Math.min(92, ((event.clientX - left) * 100) / width)),
    y: Math.max(12, Math.min(88, ((event.clientY - top) * 100) / height)),
  };
  const last = path.value.at(-1);
  if (!last || Math.hypot(last.x - token.value.x, last.y - token.value.y) > 1.5) {
    path.value = [...path.value.slice(-95), token.value];
  }
}

function release(event: PointerEvent) {
  if (activePointer.value !== event.pointerId) return;
  follow(event);
  activePointer.value = null;
  const drop = document.elementFromPoint(event.clientX, event.clientY);
  const marker = drop?.closest<HTMLElement>('[data-trail-place]');
  const place = scene.value.places.find((item) => item.branch === marker?.dataset.trailPlace);
  if (place) {
    arrive(place);
    return;
  }
  const close = scene.value.places.find(
    (item) => Math.hypot(item.x - token.value.x, item.y - token.value.y) < 10,
  );
  if (close) arrive(close);
}

function cancel(event: PointerEvent) {
  if (activePointer.value === event.pointerId) activePointer.value = null;
}

function savePhrase() {
  if (!result.value || saved.value) return;
  saved.value = store.saveTown({
    cards: [
      ...store.town.cards,
      {
        id: 'town-' + crypto.randomUUID(),
        activityId: scene.value.id,
        branch: visited.value,
        phrase: result.value.phrase,
        theme: result.value.theme,
        shared: false,
      },
    ],
  });
  feedback.value = saved.value ? '这句话放进「我的卡片」了。' : '还没存上，可以再试一次。';
}
</script>

<template>
  <section class="trail-game" aria-labelledby="trail-title">
    <header>
      <h1 id="trail-title">{{ route.query.scene ? story.title : '给点点带路' }}</h1>
      <p class="trail-intro" data-pet-avoid>拖着小星星去一个地方。也可以直接点地标。</p>
    </header>
    <label class="trail-scenes">
      <span>换个场景</span>
      <select
        :value="scene.id"
        @change="chooseScene(($event.target as HTMLSelectElement).value)"
        data-pet-avoid
      >
        <option v-for="place in scenes" :key="place.id" :value="place.id">{{ place.name }}</option>
      </select>
    </label>
    <div class="trail-round">
      <p class="trail-story" data-pet-avoid>{{ story.intro }}</p>
      <div
        ref="board"
        class="trail-board"
        :class="{ 'is-dragging': activePointer !== null }"
        data-pet-avoid-group
      >
        <img :src="story.image" :alt="story.alt" width="1536" height="1024" draggable="false" />
        <svg class="trail-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline
            :points="drawing"
            fill="none"
            stroke="#a45524"
            stroke-width="4"
            stroke-linejoin="round"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <button
          v-for="spot in scene.places"
          :key="spot.branch"
          type="button"
          class="trail-place"
          :style="{ left: spot.x + '%', top: spot.y + '%' }"
          :data-trail-place="spot.branch"
          :aria-pressed="visited === spot.branch"
          @click="arrive(spot)"
        >
          <Icon :name="spot.icon" :size="19" /><span>{{ spot.label }}</span>
        </button>
        <div
          class="trail-token"
          :style="{ left: token.x + '%', top: token.y + '%' }"
          aria-hidden="true"
          @pointerdown="begin"
          @pointermove="follow"
          @pointerup="release"
          @pointercancel="cancel"
          @lostpointercapture="cancel"
        >
          <img src="/media/diandian-star.webp" alt="" draggable="false" />
        </div>
      </div>
      <div v-if="result" ref="resultPanel" class="trail-result">
        <div aria-live="polite">
          <h2>{{ result.title }}</h2>
          <p>{{ result.text }}</p>
          <p class="trail-phrase" data-pet-avoid>「{{ result.phrase }}」</p>
        </div>
        <div class="trail-actions">
          <button v-if="!saved" class="primary" type="button" @click="savePhrase" data-pet-avoid>
            把这句话做成卡
          </button>
          <RouterLink
            v-else
            class="btn"
            :to="familyGame ? '/family/island?cards=1' : { name: 'town-tools' }"
            data-pet-avoid
            >打开我的卡片 <Icon name="arrow" :size="17"
          /></RouterLink>
          <p v-if="feedback" class="trail-feedback" role="status">{{ feedback }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.trail-game {
  width: min(100%, 1030px);
  margin-inline: auto;
  display: grid;
  gap: var(--sp-3);
}
.trail-game h1 {
  font-size: clamp(1.7em, 4vw, 2.35rem);
}
.trail-intro,
.trail-story,
.trail-result p {
  color: var(--fg-soft);
  margin: var(--sp-1) 0 0;
}
.trail-scenes,
.trail-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  align-items: center;
}
.trail-scenes {
  margin: 0;
}
.trail-scenes select {
  width: auto;
  min-height: 44px;
  background: var(--card);
}
.trail-round {
  display: grid;
  align-content: start;
  gap: var(--sp-3);
}
.trail-story {
  align-self: start;
}
.trail-board {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  aspect-ratio: 1.62;
  background: var(--primary-tint);
}
.trail-board > img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.trail-line {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.trail-place,
.trail-token {
  position: absolute;
  transform: translate(-50%, -50%);
}
.trail-place {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: max-content;
  max-width: 44%;
  min-height: 48px;
  padding: 7px 11px;
  background: #fffaf0;
  font-weight: 650;
}
.trail-place svg {
  flex: none;
}
.trail-place[aria-pressed='true'] {
  background: var(--primary-fill);
  border-color: var(--primary-line);
}
.trail-token {
  z-index: 2;
  width: clamp(48px, 12vw, 78px);
  height: clamp(48px, 12vw, 78px);
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2px solid #e3ad55;
  background: #fff6dc;
  touch-action: none;
  cursor: grab;
}
.trail-token img {
  display: block;
  width: 86%;
  height: 86%;
  object-fit: contain;
  pointer-events: none;
}
.trail-board.is-dragging .trail-token {
  cursor: grabbing;
  pointer-events: none;
}
.trail-result {
  align-self: start;
  padding: clamp(14px, 3vw, 22px);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
  scroll-margin-block: var(--sp-4);
}
.trail-result h2 {
  font-size: clamp(1.15em, 3vw, 1.45rem);
}
.trail-result .trail-phrase {
  margin: var(--sp-3) 0;
  padding: var(--sp-3);
  border-radius: var(--r-sm);
  background: #fff7e5;
  color: var(--fg);
  font-weight: 600;
}
.trail-actions .btn {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
}
@media (min-width: 900px) {
  .trail-round {
    grid-template-columns: minmax(0, 2.1fr) minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    column-gap: var(--sp-4);
  }
  .trail-board {
    grid-area: 1 / 1 / 3 / 2;
  }
  .trail-story,
  .trail-result {
    grid-column: 2;
  }
}
@media (max-width: 440px) {
  .trail-board {
    aspect-ratio: 1.36;
  }
  .trail-place {
    min-height: 44px;
    padding-inline: 8px;
    font-size: var(--fs-sm);
  }
}
</style>
