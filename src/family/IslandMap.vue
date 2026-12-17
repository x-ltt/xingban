<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { islandPlaces } from './islandPlaces';
import { lagoon, lagoonTarget, ports, routeExample, type PlayMode, type SceneId } from './world';
import type { highlightedVoyage } from './voyageGraph';
import {
  bays,
  harbor,
  sailPosition,
  seaLayout,
  waterPoint,
  waterRoute,
  type Layout,
  type Point,
} from './seaLayout';

const props = defineProps<{
  pet: boolean;
  inactive: boolean;
  interrupted: string;
  origin?: string;
  mode?: PlayMode;
  voyage?: ReturnType<typeof highlightedVoyage>;
}>();
const router = useRouter();
// On touch screens a long tap on a native link can open a second page,
// leaving this visit (and the current child's draft) behind on the map.
const touchNavigation = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
function activateLink(e: KeyboardEvent) {
  if (!touchNavigation) return;
  e.preventDefault();
  (e.currentTarget as HTMLElement).click();
}
const surface = ref<HTMLElement>();
const layout = ref<Layout>('wide');
const bay = computed(() => (props.mode ? lagoon : bays[layout.value]));
const places = computed(() => (props.mode ? ports : islandPlaces));
function dockFor(id: string) {
  return props.mode ? lagoon.islands[id] : harbor(layout.value, id);
}
function marked(id: string) {
  return props.mode ? !!routeExample(id as SceneId, props.voyage) : props.voyage?.islands.has(id);
}
function departure(): Point {
  return (props.origin && dockFor(props.origin)?.pier) || bay.value.start;
}
const boat = ref<Point>(departure());
const wake = ref<Point[]>([]);
const moving = ref(false);
const destination = ref('');
const splash = ref<Point>();
const greeted = ref([false, false]);
const animals = [
  { name: '小海龟', art: 'turtle', greeting: '小海龟想歇一歇', topic: 'break' },
  { name: '小海豚', art: 'dolphin', greeting: '小海豚想和你一起玩', topic: 'together' },
  { name: '小丑鱼', art: 'fish', greeting: '小丑鱼想问个问题', topic: 'ask' },
  { name: '珍珠贝', art: 'shell', greeting: '珍珠贝想请人帮忙', topic: 'help' },
];
const invitation = ref<(typeof animals)[number]>();
const visitors = computed(() =>
  props.mode === 'quiet' || (props.mode && !props.pet)
    ? []
    : bay.value.animals.map((point, i) => ({
        point,
        ...animals[i + (greeted.value[i] ? 2 : 0)],
      })),
);
const visited = ref<number>();
const status = ref('点海面开船，点小岛上岸');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;
let sizeObserver: ResizeObserver;
let clearVisit: number | undefined;
function at([x, y]: Point) {
  return { left: x + '%', top: y + '%' };
}
function cancelTrip() {
  cancelAnimationFrame(frame);
  clearTimeout(clearVisit);
  moving.value = false;
  wake.value = [];
  destination.value = '';
  visited.value = undefined;
  splash.value = undefined;
  invitation.value = undefined;
}

function sail(target: Point, done?: () => void) {
  cancelTrip();
  const el = surface.value;
  if (props.inactive || !el) return;
  const skip =
    props.mode === 'quiet' ||
    reducedMotion.matches ||
    document.documentElement.classList.contains('reduce-motion');
  if (skip) {
    boat.value = target;
    done?.();
    return;
  }
  const path = props.mode
    ? [boat.value, bay.value.start, target]
    : waterRoute(layout.value, boat.value, target);
  if (props.mode && (Math.abs(target[0] - boat.value[0]) < 17 || Math.abs(target[1] - boat.value[1]) < 9))
    path.splice(1, 1);
  const aspect = el.clientWidth / el.clientHeight;
  const start = performance.now();
  const duration = done ? 470 : 650;
  splash.value = target;
  moving.value = true;
  function animate(time: number) {
    const progress = Math.min(1, Math.max(0, (time - start) / duration));
    const t = progress * progress * (3 - 2 * progress);
    boat.value = sailPosition(path, t, aspect);
    wake.value = Array.from({ length: 7 }, (_, n) => sailPosition(path, Math.max(0, t - n * 0.055), aspect));
    if (progress < 1) frame = requestAnimationFrame(animate);
    else {
      wake.value = [];
      moving.value = false;
      if (!props.inactive) done?.();
    }
  }
  frame = requestAnimationFrame(animate);
}

function land(event: MouseEvent, id: string, name: string) {
  if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  if (props.inactive) return;
  status.value = '准备上岛 · ' + name;
  sailToIsland(id);
}

function sailToIsland(id: string) {
  sail(dockFor(id).pier, () => {
    void router.push({ path: '/family/island', query: { place: id, voyage: props.voyage?.id } });
  });
  destination.value = id;
}

function steer(event: MouseEvent) {
  const box = surface.value!.getBoundingClientRect();
  const x = event.detail ? (100 * (event.clientX - box.left)) / box.width : boat.value[0] < 50 ? 70 : 30;
  const y = event.detail ? (100 * (event.clientY - box.top)) / box.height : boat.value[1] < 45 ? 72 : 22;
  const target = props.mode ? lagoonTarget(x, y) : waterPoint(layout.value, x, y);
  status.value = '点点也想去看看！';
  if (!props.pet) status.value = '小船出发啦！';
  sail(target);
}
function greet(index: number) {
  const friend = visitors.value[index];
  const [x, y] = friend.point;
  const target: Point = props.mode
    ? index
      ? [53, 39]
      : [43, 56]
    : layout.value === 'wide'
      ? [50, y + (y > 50 ? -12 : 12)]
      : [x + (x > 50 ? -16 : 16), layout.value === 'tall' ? 49 : bay.value.channel];
  status.value = friend.greeting;
  sail(target, () => {
    visited.value = index;
    if (!props.voyage) invitation.value = friend;
    clearVisit = window.setTimeout(() => {
      greeted.value[index] = !greeted.value[index];
      visited.value = undefined;
    }, 1800);
  });
}

onMounted(() => {
  if (props.mode) return;
  const map = surface.value!;
  function updateLayout() {
    if (!map.clientWidth || !map.clientHeight) return;
    const next = seaLayout(map.clientWidth, map.clientHeight);
    if (layout.value === next) return;
    // 初次测量和旋转都可能发生在选岛之后。暂停或中止会先清空目的地。
    const target = moving.value && !props.inactive && !props.interrupted ? destination.value : '';
    cancelTrip();
    layout.value = next;
    boat.value = departure();
    if (target) sailToIsland(target);
  }
  updateLayout();
  sizeObserver = new ResizeObserver(updateLayout);
  sizeObserver.observe(map);
});
watch(
  [() => props.inactive, () => props.interrupted, () => props.voyage, () => props.mode],
  () => {
    cancelTrip();
    status.value = '点海面开船，点小岛上岸';
  },
  { flush: 'sync' },
);
onBeforeUnmount(() => {
  cancelTrip();
  sizeObserver?.disconnect();
});
</script>

<template>
  <nav
    ref="surface"
    class="sea"
    :class="[mode ? 'lagoon' : layout, { sailing: moving }]"
    aria-label="生活小岛"
    :inert="inactive"
  >
    <button class="scenery ocean" type="button" aria-label="点海面开船" @click="steer"></button>
    <span
      v-if="splash"
      class="splash"
      :style="at(splash)"
      aria-hidden="true"
      @animationend="splash = undefined"
    ></span>
    <svg class="channels" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path
        v-for="(dock, key) in bay.islands"
        :key="key"
        class="trail"
        :class="{ chosen: destination === key || marked(key) }"
        :d="'M' + bay.start.join(' ') + ' Q50 ' + dock.pier[1] + ' ' + dock.pier.join(' ')"
        vector-effect="non-scaling-stroke"
      />
      <circle
        v-for="(dot, i) in wake"
        :key="i"
        :cx="dot[0]"
        :cy="dot[1]"
        :r="0.55 - i * 0.06"
        fill="#fff"
        :opacity="1 - i / 8"
      />
    </svg>
    <RouterLink
      v-for="place in places"
      :key="place.id"
      v-slot="{ href }"
      custom
      :to="{ path: '/family/island', query: { place: place.id, voyage: voyage?.id } }"
    >
      <a
        :href="touchNavigation ? undefined : href"
        tabindex="0"
        role="link"
        @keydown.enter="activateLink"
        :class="['shore', place.id, { chosen: destination === place.id, marked: marked(place.id) }]"
        :aria-description="voyage && marked(place.id) ? '在' + voyage.title + '航线上' : undefined"
        :style="at(dockFor(place.id).label)"
        @click="land($event, place.id, place.name)"
      >
        <strong>{{ place.name }}</strong>
      </a>
    </RouterLink>
    <button
      v-for="(friend, index) in visitors"
      :key="index"
      type="button"
      :class="['visitor', friend.art, { greeted: visited === index }]"
      :style="at(friend.point)"
      :aria-label="'和' + friend.name + '打招呼'"
      @click="greet(index)"
    >
      <span></span>
    </button>
    <div class="vessel" :style="at(boat)" aria-hidden="true">
      <svg viewBox="0 0 130 120">
        <defs>
          <linearGradient id="hull" x2="0" y2="1">
            <stop stop-color="#ffc46b" />
            <stop offset=".4" stop-color="#e88939" />
            <stop offset="1" stop-color="#873d20" />
          </linearGradient>
        </defs>
        <ellipse cx="63" cy="104" rx="59" ry="12" fill="#074f68" opacity=".56" />
        <g fill="none" stroke-linecap="round" stroke="#fff" stroke-width="3">
          <path d="M6 102q8 6 17 2m89-6 9-4M30 111q28 7 57 0m13-4 10-2" />
        </g>
        <path d="M31 82V7" stroke="#653a25" stroke-width="5" stroke-linecap="round" />
        <path d="M30 8 4 16l26 7" fill="#ffb236" stroke="#ad5529" stroke-width="1.5" />
        <path d="M35 16Q68 31 86 73H37Q43 41 35 16" fill="#fff7cd" stroke="#d39852" stroke-width="2" />
        <path d="M11 79Q33 66 121 73L89 94Z" fill="#75401d" stroke="#ffdb8b" stroke-width="4" />
        <image v-if="pet" href="/media/diandian-star.webp" x="25" y="0" width="100" height="100" />
        <path
          d="M8 77Q60 93 123 69Q114 91 94 104Q57 111 23 101Z"
          fill="url(#hull)"
          stroke="#703a22"
          stroke-width="2"
        />
        <path d="M9 78Q62 94 122 70" stroke="#ffedbc" stroke-linecap="round" stroke-width="5" fill="none" />
        <path d="M21 92Q60 104 111 87" stroke="#984420" stroke-width="2" fill="none" />
        <circle cx="43" cy="92" r="10" fill="#d35637" stroke="#fff4cc" stroke-width="5" />
        <circle cx="43" cy="92" r="5" fill="#884627" />
      </svg>
    </div>
    <button
      v-if="voyage"
      class="cancel-course"
      aria-label="收起航线"
      @click="router.replace('/family/island')"
    >
      {{ voyage.title }} · 收起航线 ×
    </button>
    <button
      v-else-if="invitation"
      class="cancel-course invitation"
      aria-live="polite"
      @click="router.push({ path: '/family/island', query: { view: 'routes', topic: invitation.topic } })"
    >
      {{ invitation.greeting }} · 去看看 →
    </button>
    <output v-else-if="mode !== 'free' || moving" class="guide" aria-live="polite">{{ status }}</output>
  </nav>
</template>
<style scoped src="./ocean.css"></style>
<style scoped src="./lagoon.css"></style>
