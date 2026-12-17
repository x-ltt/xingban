<script setup lang="ts">
import type { LocalScene } from './cards';
defineProps<{ scene: LocalScene; pictures: boolean }>();
defineEmits<{ choose: [string] }>();
</script>
<template>
  <div>
    <div v-if="pictures" class="scene-photo">
      <img :src="scene.src" alt="这次用来指认的物件，下面有同样的文字选项" />
      <button
        v-for="(spot, i) in scene.spots"
        :key="i"
        class="dot"
        :aria-label="'图中第' + (i + 1) + '处，' + spot.label"
        :style="{ left: spot.x + '%', top: spot.y + '%' }"
        @click="$emit('choose', spot.label)"
      >
        {{ i + 1 }}
      </button>
    </div>
    <div class="ty-actions">
      <button v-for="(spot, i) in scene.spots" :key="i" @click="$emit('choose', spot.label)">
        {{ i + 1 }} · {{ spot.label }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.scene-photo {
  position: relative;
  width: min(100%, 480px);
  margin: auto;
}
.scene-photo img {
  display: block;
  width: 100%;
  border-radius: var(--r-md);
}
.scene-photo .dot {
  position: absolute;
  transform: translate(-50%, -50%);
  background: #234c39;
  color: white;
  border: 2px solid white;
  border-radius: 50%;
  padding: 0;
  justify-content: center;
  width: 44px;
  height: 44px;
}
</style>
