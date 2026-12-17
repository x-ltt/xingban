<script setup lang="ts">
defineProps<{ item: number }>();
</script>
<template>
  <span class="kit-pic" aria-hidden="true"
    ><img
      draggable="false"
      src="/town/world-kit.webp"
      alt=""
      :style="{ left: -(item % 3) * 100 + '%', top: item < 3 ? '0' : '-100%' }"
  /></span>
</template>
<style scoped>
.kit-pic {
  display: inline-block;
  position: relative;
  overflow: hidden;
  width: 3.5em;
  aspect-ratio: 1;
  vertical-align: middle;
  pointer-events: none;
}
.kit-pic img {
  position: absolute;
  max-width: none;
  width: 300%;
  height: 200%;
  margin: 0;
}
</style>
