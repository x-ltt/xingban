<script setup lang="ts">
import { computed } from 'vue';
import { TOWN_ROUTINES } from '../../data/townRoutines';
import RoutinePicture from './RoutinePicture.vue';

const props = defineProps<{ scene?: string }>();
const routine = computed(() => TOWN_ROUTINES.find((item) => item.id === props.scene) ?? TOWN_ROUTINES[0]);
</script>

<template>
  <div class="routine-cover" aria-hidden="true">
    <RoutinePicture v-for="item in routine.cards" :key="item" :label="item" />
  </div>
</template>

<style scoped>
.routine-cover {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 132px));
  align-content: center;
  justify-content: center;
  gap: clamp(4px, 1vw, 12px);
  padding: clamp(6px, 1.2vw, 14px);
  background: #f9edd4;
}
.routine-picture {
  box-shadow: 0 1px 2px #8a622226;
}
</style>
