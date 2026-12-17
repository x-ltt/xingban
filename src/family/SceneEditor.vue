<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue';
import { images } from './model';
import type { LocalScene } from './cards';
const scene = defineModel<LocalScene>();
defineProps<{ collecting?: boolean }>();
const error = ref('');
const label = ref('');
const x = ref(50),
  y = ref(50);
const frame = ref<HTMLDivElement>();
let loadId = 0;
const spots = computed(() => scene.value?.spots ?? []);
function reset(src = '') {
  loadId++;
  scene.value = src ? { src, spots: [] } : undefined;
  label.value = error.value = '';
  x.value = y.value = 50;
}
onBeforeUnmount(() => {
  loadId++;
});
async function readPhoto(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const request = ++loadId;
  if (file.size > 8 * 1024 * 1024) {
    error.value = '请选 8 MB 以内的 JPG、PNG 或 WebP 图片。';
    return;
  }
  let url = '';
  try {
    // File pickers can report a blank or generic MIME type for a valid WebP.
    const bytes = await file.arrayBuffer();
    if (request !== loadId) return;
    const signature = String.fromCharCode(...new Uint8Array(bytes.slice(0, 12)));
    const type = signature.startsWith('\xff\xd8\xff')
      ? 'image/jpeg'
      : signature.startsWith('\x89PNG\r\n\x1a\n')
        ? 'image/png'
        : signature.startsWith('RIFF') && signature.slice(8) === 'WEBP'
          ? 'image/webp'
          : '';
    if (!type) throw Error();
    url = URL.createObjectURL(new Blob([bytes], { type }));
    const img = new Image();
    img.src = url;
    await img.decode();
    if (request !== loadId) return;
    if (img.naturalWidth * img.naturalHeight > 25e6) throw Error();
    const scale = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx || !canvas.width || !canvas.height) throw Error();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    reset(canvas.toDataURL('image/jpeg', 0.82));
  } catch {
    if (request === loadId) error.value = '照片无法读取，请换一张较小的物件照片。';
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
function bound(n: number) {
  return Math.min(90, Math.max(10, Math.round(n)));
}
function mark(e: MouseEvent) {
  const rect = frame.value!.getBoundingClientRect();
  x.value = bound((100 * (e.clientX - rect.left)) / rect.width);
  y.value = bound((100 * (e.clientY - rect.top)) / rect.height);
}
function add() {
  if (!scene.value || !label.value.trim() || spots.value.length >= 4) return;
  if (spots.value.some((s) => Math.abs(s.x - x.value) < 20 && Math.abs(s.y - y.value) < 22)) {
    error.value = '两个标记靠得太近了，换个位置试试。';
    return;
  }
  scene.value = {
    ...scene.value,
    spots: [...spots.value, { x: x.value, y: y.value, label: label.value.trim() }],
  };
  label.value = error.value = '';
}
</script>
<template>
  <details class="ty-sheet ty-disclosure">
    <summary>{{ collecting ? '加一张物件照片' : '在物件图上指一指（仅本次）' }}</summary>
    <p v-if="collecting" class="ty-muted">
      只选物件，避开人脸、姓名和地址。确认收藏时，整张照片随预演加密保存。打印照片需要单独选择。
    </p>
    <p v-else class="ty-muted">
      选一张不含人脸、姓名和地址的图片。图片和标记只供本次出示，离开后清除，不保存、不打印、不交接。
    </p>
    <div class="ty-actions">
      <button @click="reset(images.bag.url)">用书包图试试</button>
      <button v-if="scene" @click="reset()">移除图片</button>
    </div>
    <label
      >选择本机物件照片<input type="file" accept="image/jpeg,image/png,image/webp" @change="readPhoto"
    /></label>
    <template v-if="scene">
      <p>点一下物件，或用下方滑块定位。最多加四句话。</p>
      <div ref="frame" class="frame" @click="mark">
        <img :src="scene.src" alt="待标记物件" />
        <span v-for="(s, i) in spots" :key="i" :style="{ left: s.x + '%', top: s.y + '%' }">{{ i + 1 }}</span>
        <span v-if="spots.length < 4" class="cursor" :style="{ left: x + '%', top: y + '%' }">＋</span>
      </div>
      <div v-if="spots.length < 4" class="ty-form-grid">
        <label>左右位置<input v-model.number="x" type="range" min="10" max="90" /></label>
        <label>上下位置<input v-model.number="y" type="range" min="10" max="90" /></label>
        <label
          >点这里想说什么<input
            v-model="label"
            maxlength="32"
            placeholder="帮我拉一下"
            @keydown.enter.prevent="add"
        /></label>
        <button :disabled="!label.trim()" @click="add">添加标记</button>
      </div>
      <div v-for="(s, i) in spots" :key="i" class="ty-heading-row">
        <span>{{ i + 1 }} · {{ s.label }}</span
        ><button @click="scene.spots.splice(i, 1)" :aria-label="'删除标记' + (i + 1)">删除</button>
      </div>
      <p v-if="!spots.length" class="ty-muted">添加第一句话后，图片才会给孩子看。</p>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
  </details>
</template>
<style scoped>
.frame {
  position: relative;
  cursor: crosshair;
  width: min(100%, 480px);
  margin: 1rem auto;
}
.frame img {
  width: 100%;
  display: block;
  border-radius: var(--r-md);
}
.frame span {
  position: absolute;
  transform: translate(-50%, -50%);
  border: 2px solid white;
  border-radius: 50%;
  padding: 0.4rem;
  background: #234c39;
  color: white;
  line-height: 1;
}
.frame .cursor {
  background: #8a501f;
}
</style>
