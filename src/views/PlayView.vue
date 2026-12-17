<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useDemo } from '../stores/demo';
import TurnGame from '../components/pet/TurnGame.vue';
import EchoGame from '../components/pet/EchoGame.vue';
import SignalGame from '../components/pet/SignalGame.vue';

const store = useDemo();
const route = useRoute();
const echo = computed(() => (typeof route.query.echo === 'string' ? route.query.echo : ''));
</script>

<template>
  <div class="play-page">
    <header class="play-head">
      <BackButton to="/child-space/workshop">回游戏工坊</BackButton>
      <span class="child-name">{{ store.child.nickname }}</span>
    </header>

    <SignalGame v-if="echo === 'signal'" />
    <EchoGame v-else-if="echo" :scene="echo" />
    <TurnGame v-else />
  </div>
</template>

<style scoped>
.play-page {
  max-width: 680px;
  margin: 0 auto;
  padding: var(--sp-4) var(--sp-4) var(--sp-7);
}
.play-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--sp-3);
}
.child-name {
  font-size: var(--fs-sm);
  color: var(--muted);
}
.play-foot {
  margin-top: var(--sp-4);
  font-size: var(--fs-xs);
  color: var(--muted);
  text-align: center;
}
</style>
