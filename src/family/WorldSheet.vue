<script setup lang="ts">
import { nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import Icon from '../ui/Icon.vue';
const props = defineProps<{ title: string; returnFocus?: HTMLElement }>();
defineEmits<{ close: [] }>();
const close = ref<HTMLButtonElement>();
const before = props.returnFocus ?? document.activeElement;
onMounted(() => close.value?.focus({ preventScroll: true }));
watch(
  () => props.title,
  () => close.value?.focus({ preventScroll: true }),
  { flush: 'post' },
);
onBeforeUnmount(() =>
  nextTick(() => {
    if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
  }),
);
</script>
<template>
  <div class="world-shade" @keydown.esc.stop.prevent="$emit('close')" @click.self="$emit('close')">
    <section class="world-sheet" role="dialog" :aria-label="title">
      <header>
        <h2>{{ title }}</h2>
        <button ref="close" class="ghost" aria-label="关闭" @click="$emit('close')">
          <Icon name="close" />
        </button>
      </header>
      <slot />
    </section>
  </div>
</template>
