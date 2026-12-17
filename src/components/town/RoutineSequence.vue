<script setup lang="ts">
import { ROUTINE_ORDER_LABELS } from '../../data/townRoutines';
import RoutinePicture from './RoutinePicture.vue';

defineProps<{ items: string[] }>();
</script>

<template>
  <ol class="town-routine-list" aria-label="我的顺序">
    <li v-for="(item, index) in items" :key="item">
      <span class="town-routine-step">{{ ROUTINE_ORDER_LABELS[index] }}</span>
      <RoutinePicture :label="item" />
      <span>{{ item }}</span>
    </li>
  </ol>
</template>

<style scoped>
.town-routine-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-2);
  width: min(100%, 480px);
  padding: 0;
  margin: var(--sp-2) 0 var(--sp-3);
  list-style: none;
}
.town-routine-list li {
  min-width: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.town-routine-step {
  display: block;
  color: var(--primary-strong);
  font-weight: 700;
}
.routine-picture {
  margin-block: var(--sp-1);
}
</style>
