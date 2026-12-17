<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Toy from './Toy.vue';
import Weather from './Weather.vue';
import Buddy from './Buddy.vue';
import { useSession } from './session';
import { favorites, toys } from './story';
import { freePlace } from './placement';
import { cloneData } from '../data';
import type { Island } from './works';
defineProps<{ pet: boolean }>();
const { state: s, mode, blocked, go } = useSession();
type Pieces = Island['pieces'];
const editing = computed(() => s.page === 'build');
const chosen = computed(() => s.island.pieces[s.selected]);
const order = computed(() =>
  favorites(
    s.island.likes,
    toys.map((_, i) => i),
  ),
);
const board = ref<HTMLElement>();
const star = ref({ x: 49, y: 74 });
const clamp = (v: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, v)));
function remember(snapshot = cloneData(s.island.pieces)) {
  s.history.push(snapshot);
  if (s.history.length > 40) s.history.shift();
  s.redo = [];
}
function restore(from: Pieces[], to: Pieces[]) {
  if (!from.length) return;
  to.push(s.island.pieces);
  s.island.pieces = from.pop()!;
  s.selected = -1;
}
function add(toy: number) {
  if (s.island.pieces.length >= 32) return;
  remember();
  const index = s.island.pieces.length;
  s.selected = index;
  const { width, height } = board.value!.getBoundingClientRect();
  s.island.pieces.push({ toy, ...freePlace(s.island.pieces, width / height), facing: false });
}
function position(e: MouseEvent) {
  const b = board.value!.getBoundingClientRect();
  return {
    x: clamp(((e.clientX - b.left) / b.width) * 100, 11, 89),
    y: clamp(((e.clientY - b.top) / b.height) * 100 + 6, 33, 81),
  };
}
function ground(e: MouseEvent) {
  if (editing.value && chosen.value) {
    remember();
    Object.assign(chosen.value, position(e));
    s.selected = -1;
  } else if (!editing.value) star.value = position(e);
}
let drag: { id: number; x: number; y: number; index: number; snapshot: Pieces; moved: boolean } | undefined;
function start(e: PointerEvent, i: number) {
  if (!editing.value || drag || !e.isPrimary) return;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    index: i,
    x: e.clientX,
    y: e.clientY,
    snapshot: cloneData(s.island.pieces),
    moved: false,
  };
  s.selected = i;
}
function move(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId || blocked.value) return;
  if (!drag.moved && Math.hypot(drag.x - e.clientX, drag.y - e.clientY) < 5) return;
  drag.moved = true;
  Object.assign(s.island.pieces[drag.index], position(e));
}
function end(cancel = false) {
  if (drag?.moved) {
    if (cancel) s.island.pieces = drag.snapshot;
    else remember(drag.snapshot);
  }
  drag = undefined;
}
watch(blocked, (b) => {
  if (b) end(true);
});

function keyboard(e: KeyboardEvent, i: number) {
  if (!editing.value || !e.key.startsWith('Arrow')) return;
  e.preventDefault();
  remember();
  s.selected = i;
  const p = s.island.pieces[i];
  p.x = clamp(p.x + (e.key === 'ArrowLeft' ? -3 : e.key === 'ArrowRight' ? 3 : 0), 11, 89);
  p.y = clamp(p.y + (e.key === 'ArrowUp' ? -3 : e.key === 'ArrowDown' ? 3 : 0), 33, 81);
}
function select(i: number) {
  if (editing.value) {
    s.selected = i;
    return;
  }
  const p = s.island.pieces[i];
  star.value = { x: p.x, y: Math.min(p.y + 10, 82) };
  const dest = (
    [
      'build',
      'calm',
      'together',
      'calm',
      'teach',
      'travel',
      'post',
      'calm',
      'travel',
      'calm',
      'story',
      'teach',
    ] as const
  )[p.toy];
  go(dest);
}
</script>
<template>
  <div class="garden-wrap" :class="{ editing }">
    <div
      class="garden-board"
      ref="board"
      @pointermove="move"
      @pointerup="end()"
      @pointercancel="end(true)"
      @click.self="ground"
    >
      <button
        v-for="(p, i) in s.island.pieces"
        :key="i"
        class="furniture"
        :class="{ chosen: editing && i === s.selected }"
        :style="{
          left: p.x + '%',
          top: p.y + '%',
          zIndex: i === s.selected && editing ? 110 : p.y,
          width: (p.toy === 0 || p.toy === 1 ? 15 : 9) + p.y * 0.05 + '%',
          '--flip': p.facing ? -1 : 1,
        }"
        :aria-label="toys[p.toy] + ' ' + (i + 1)"
        @pointerdown="start($event, i)"
        @keydown="keyboard($event, i)"
        @click="select(i)"
      >
        <Toy :id="p.toy" />
      </button>
      <Buddy
        v-if="!editing && pet && !s.solo && mode !== 'quiet'"
        :style="{ left: star.x + '%', top: star.y + '%', zIndex: star.y + 1 }"
      />
      <Weather />
      <span class="garden-tip" v-if="editing && mode === 'guided'">{{
        s.island.pieces.length >= 32
          ? '岛上放满了，可以先收起一件'
          : chosen
            ? '点草地移动，或拖一拖'
            : '选一件放在岛上'
      }}</span>
      <div v-if="editing" class="garden-tools">
        <button
          v-if="chosen"
          @click="
            remember();
            chosen.facing = !chosen.facing;
          "
        >
          转身
        </button>
        <button
          v-if="chosen"
          @click="
            remember();
            s.island.pieces.splice(s.selected, 1);
            s.selected = -1;
          "
        >
          收起
        </button>
        <button :disabled="!s.history.length" @click="restore(s.history, s.redo)">撤销</button>
        <button :disabled="!s.redo.length" @click="restore(s.redo, s.history)">重做</button>
      </div>
    </div>
    <div v-if="editing" class="tray" aria-label="物件架">
      <button
        v-for="i in order"
        :key="i"
        :aria-label="'放上' + toys[i]"
        :disabled="s.island.pieces.length >= 32"
        @click="add(i)"
      >
        <Toy :id="i" />{{ toys[i] }}
      </button>
    </div>
    <slot v-else />
  </div>
</template>
<style scoped>
.garden-wrap {
  display: grid;
  grid-template-rows: 1fr auto;
  height: 100%;
  min-height: min(245px, calc(var(--stage) - 53px));
}
.garden-board {
  position: relative;
  isolation: isolate;
  background: url(/town/meadow.webp) center/100% 100%;
  container-type: size;
  overflow: hidden;
}
.play-studio button.furniture {
  position: absolute;
  transform: translate(-50%, -76%);
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  box-shadow: none;
  padding: 0;
  max-width: 48cqh;
  min-width: 44px;
  aspect-ratio: 1;
  --toy: 100%;
}
.furniture i {
  position: absolute;
  inset: 0;
  transform: scaleX(var(--flip));
  filter: drop-shadow(2px 4px 1px #51391d47);
  pointer-events: none;
}
.editing button.furniture {
  touch-action: none;
  cursor: grab;
}
.play-studio button.chosen {
  outline: 3px dashed white;
  box-shadow: 0 0 0 4px #296448;
}
.garden-board .buddy {
  position: absolute;
  transform: translate(-50%, -75%);
  pointer-events: none;
  transition:
    left 0.7s,
    top 0.7s;
  width: clamp(44px, 10%, 25cqh);
}
.garden-tools,
.garden-tip {
  position: absolute;
  display: flex;
  gap: 5px;
  top: 8px;
  left: var(--edge-l);
  z-index: 125;
}
.play-studio .garden-tools button {
  padding: 0.32em 0.6em;
}
.play-studio .garden-tools button:disabled {
  opacity: 1;
  background: #ede9d4;
  color: #666951;
}
.garden-tip {
  left: auto;
  right: var(--edge-r);
  top: auto;
  bottom: 8px;
  background: var(--linen);
  padding: 0.4em 0.8em;
  border-radius: 20px;
  pointer-events: none;
}
.tray {
  display: flex;
  padding: 4px var(--edge-r) 4px var(--edge-l);
  gap: 6px;
  overflow: auto;
  --toy: 2.4em;
}
.play-studio .tray button {
  flex: 1 0 auto;
  flex-direction: column;
  padding: 0.3em 0.6em;
  gap: 0;
}
@media (orientation: portrait) {
  .garden-wrap {
    grid-template-rows: 1fr auto;
  }
  .garden-board {
    background-size: 150% 100%;
  }
  .garden-board button.furniture {
    min-width: 16cqw;
  }
  .garden-board .buddy {
    width: 15cqw;
  }
  .tray {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    max-height: 32dvh;
  }
  .play-studio .tray button {
    padding: 0.22em;
  }
}
</style>
