<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router';
import Icon from './Icon.vue';

defineProps<{ to?: RouteLocationRaw }>();
</script>

<template>
  <component
    :is="to === undefined ? 'button' : RouterLink"
    v-bind="to === undefined ? { type: 'button' } : { to }"
    class="back-button no-print"
    data-pet-avoid
  >
    <Icon name="back" :size="18" />
    <span><slot /></span>
  </component>
</template>

<style scoped>
.back-button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  width: fit-content;
  max-width: 100%;
  min-height: 44px;
  box-sizing: border-box;
  padding: 6px 12px;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-sm);
  background: var(--primary-tint);
  color: var(--primary-strong);
  font-size: var(--fs-body);
  font-weight: 600;
  line-height: 1.35;
  text-align: start;
  text-decoration: none;
}
.back-button svg {
  flex: none;
}
.back-button span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.back-button:hover:not(:disabled) {
  background: var(--primary-fill);
  text-decoration: none;
}
.back-button:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
  box-shadow: none;
}
</style>
