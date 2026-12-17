<script setup lang="ts">
import { computed } from 'vue';
import { iconPath } from '../ui/icons';

const props = withDefaults(
  defineProps<{
    name: string;
    size?: number;
    stroke?: number;
    label?: string;
  }>(),
  { size: 20, stroke: 1.7, label: '' },
);

const paths = computed(() => iconPath(props.name));
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="stroke"
    stroke-linecap="round"
    stroke-linejoin="round"
    :aria-hidden="label ? undefined : 'true'"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    class="nav-icon"
    v-html="paths"
  />
</template>
