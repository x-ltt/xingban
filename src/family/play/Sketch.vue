<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useMedia } from './session';
const { draft: s, blocked } = useMedia();
const canvas = ref<HTMLCanvasElement>();
const colors = ['#264d47', '#b14739', '#296e9a', '#e7a134', '#8574aa', '#fffdfa'];
const ink = ref(colors[0]);
const before = ref<string[]>([]),
  after = ref<string[]>([]);
let pointer: number | undefined;
let generation = 0;
function paint() {
  const c = canvas.value!,
    ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fffdfa';
  ctx.fillRect(0, 0, c.width, c.height);
  const token = ++generation;
  if (s.art) {
    const image = new Image();
    image.onload = () => {
      if (token === generation) ctx.drawImage(image, 0, 0, c.width, c.height);
    };
    image.src = s.art;
  }
}
function commit(value: string) {
  if (before.value.length >= 15) before.value.shift();
  before.value.push(s.art);
  s.art = value;
  after.value = [];
}
function back(from: string[], to: string[]) {
  if (!from.length) return;
  to.push(s.art);
  s.art = from.pop()!;
  paint();
}
function point(e: PointerEvent) {
  const box = canvas.value!.getBoundingClientRect();
  return [((e.clientX - box.left) * 720) / box.width, ((e.clientY - box.top) * 360) / box.height] as const;
}
function down(e: PointerEvent) {
  if (pointer != null || !e.isPrimary || blocked.value) return;
  generation++;
  pointer = e.pointerId;
  const c = canvas.value!,
    ctx = c.getContext('2d')!;
  c.setPointerCapture(pointer);
  ctx.strokeStyle = ink.value;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = ink.value === colors[5] ? 38 : 9;
  ctx.beginPath();
  ctx.moveTo(...point(e));
  move(e);
}
function move(e: PointerEvent) {
  if (e.pointerId !== pointer || blocked.value) return;
  const ctx = canvas.value!.getContext('2d')!;
  ctx.lineTo(...point(e));
  ctx.stroke();
}
function finish() {
  if (pointer == null) return;
  pointer = undefined;
  commit(canvas.value!.toDataURL('image/jpeg', 0.87));
}
function stamp() {
  const ctx = canvas.value!.getContext('2d')!;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2,
      r = i % 2 ? 46 : 103;
    ctx.lineTo(360 + r * Math.cos(a), 180 + r * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = ink.value;
  ctx.fill();
  commit(canvas.value!.toDataURL('image/jpeg', 0.87));
}
onMounted(paint);
watch(
  () => s.art,
  (value) => {
    if (value && !before.value.length && !after.value.length) paint();
  },
);
watch(blocked, (b) => {
  if (b) finish();
});
</script>
<template>
  <div class="sketch">
    <canvas
      ref="canvas"
      width="720"
      height="360"
      aria-label="在这里画画，也可以用下方的星星印章"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="finish"
      @pointercancel="finish"
      @lostpointercapture="finish"
    ></canvas>
    <div class="play-actions">
      <button
        v-for="(c, i) in colors"
        :key="c"
        :aria-label="['森林绿', '红色', '蓝色', '金色', '紫色', '橡皮'][i]"
        :aria-pressed="ink === c"
        @click="ink = c"
      >
        <i :style="{ background: c }">{{ i === 5 ? '擦' : '' }}</i>
      </button>
      <button @click="stamp">印星星</button>
      <button :disabled="!before.length" @click="back(before, after)">撤销</button>
      <button :disabled="!after.length" @click="back(after, before)">重做</button>
      <button
        :disabled="!s.art"
        @click="
          commit('');
          paint();
        "
      >
        清空
      </button>
    </div>
  </div>
</template>
<style scoped>
.sketch {
  display: grid;
  gap: 8px;
  justify-items: center;
  width: 100%;
}
canvas {
  width: min(100%, 72dvh, 610px);
  border-radius: 14px;
  box-shadow: 0 0 0 1px #bdbeaa;
  touch-action: none;
  cursor: crosshair;
}
.sketch i {
  display: grid;
  place-items: center;
  width: 1.6em;
  height: 1.6em;
  border-radius: 50%;
  color: var(--fir);
  font-style: normal;
  border: 1px solid #ccc;
}
.sketch .play-actions {
  gap: 5px;
}
.play-studio .sketch button {
  padding: 0.3em;
}
</style>
