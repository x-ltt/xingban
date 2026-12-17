<script setup lang="ts">
import { computed } from 'vue';
import { routinePicture } from '../../data/townRoutines';

const props = defineProps<{ label: string }>();
const picture = computed(() => routinePicture(props.label));
</script>

<template>
  <span
    v-if="picture"
    class="routine-picture"
    :style="{ backgroundImage: 'url(' + picture.src + ')', backgroundPosition: picture.position }"
    aria-hidden="true"
  ></span>
</template>

<style scoped>
.routine-picture {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  border-radius: var(--r-sm);
  background-color: #fff3d9;
  background-repeat: no-repeat;
  background-size: 300% 300%;
}
</style>
