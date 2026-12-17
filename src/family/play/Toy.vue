<script setup lang="ts">
defineProps<{ id: number }>();
</script>
<template>
  <i
    aria-hidden="true"
    class="wood-toy"
    :style="{ backgroundPosition: ((id % 4) * 100) / 3 + '% ' + Math.floor(id / 4) * 50 + '%' }"
  ></i>
</template>
<style scoped>
.wood-toy {
  display: inline-block;
  flex: none;
  width: var(--toy, 3em);
  aspect-ratio: 1;
  background: url(/town/props.webp) no-repeat;
  background-size: 400% 300%;
  vertical-align: middle;
}
</style>
