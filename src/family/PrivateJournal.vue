<script setup lang="ts">
import type { JournalItem } from './model';
defineProps<{ items: JournalItem[] }>();
defineEmits<{ remove: [JournalItem] }>();
</script>
<template>
  <section v-if="items.length" class="ty-sheet">
    <h2>我的私密记录</h2>
    <details v-for="item in items.slice().reverse()" :key="item.id" class="ty-disclosure ty-divider">
      <summary>{{ item.day }} · {{ item.title }}</summary>
      <p v-for="(line, i) in item.lines" :key="i">{{ line }}</p>
      <button class="danger" @click="$emit('remove', item)">删除这条资料</button>
    </details>
  </section>
</template>
