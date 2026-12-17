<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string;
    description?: string;
    tone?: 'default' | 'sunk' | 'accent';
  }>(),
  { title: '', description: '', tone: 'default' },
);
</script>

<template>
  <section class="panel" :class="'tone-' + tone">
    <header v-if="title || description || $slots.actions" class="panel-head">
      <div class="row between">
        <div>
          <h2 v-if="title">{{ title }}</h2>
          <p v-if="description" class="muted">{{ description }}</p>
        </div>
        <div v-if="$slots.actions" class="row"><slot name="actions" /></div>
      </div>
    </header>
    <slot />
  </section>
</template>

<style scoped>
.panel.tone-sunk {
  background: var(--bg-sunk);
  box-shadow: none;
}
.panel.tone-accent {
  border-color: var(--primary);
  box-shadow: var(--shadow-2);
}
</style>
