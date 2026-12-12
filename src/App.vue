<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import { useRoute, RouterView } from 'vue-router';

const route = useRoute();
const DemoShell = defineAsyncComponent(() => import('./DemoShell.vue'));
</script>

<template>
  <RouterView v-if="route.meta.family" />
  <DemoShell v-else-if="route.matched.length" />
  <p v-else role="status" style="padding: 2rem">正在打开童屿同行…</p>
</template>
