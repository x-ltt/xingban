<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue';

defineProps<{ title: string; busy?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const dialog = ref<HTMLDialogElement>();
let opener: HTMLElement | null = null;
onMounted(() => {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  dialog.value?.showModal();
});
onBeforeUnmount(() => {
  dialog.value?.close();
  if (opener?.isConnected) opener.focus();
});
</script>

<template>
  <dialog
    ref="dialog"
    class="ty-dialog"
    aria-labelledby="ty-dialog-title"
    @cancel.prevent="!busy && emit('close')"
  >
    <h2 id="ty-dialog-title">{{ title }}</h2>
    <slot />
    <button type="button" class="ghost" :disabled="busy" @click="emit('close')">返回</button>
  </dialog>
</template>
