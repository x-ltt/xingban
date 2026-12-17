<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { TownState } from '../data/town';
import { useDemo } from '../stores/demo';
import { mountBag } from '../town/game/bag.mjs';
import { mountStation } from '../town/game/station.mjs';
import RoutineGame from '../components/town/RoutineGame.vue';
import TrailGame from '../components/town/TrailGame.vue';
import DrawGame from '../components/town/DrawGame.vue';
import '../town/game/bag.css';
import '../town/game/station.css';

const route = useRoute();
const router = useRouter();
const store = useDemo();
const host = ref<HTMLElement | null>(null);
const feedback = ref('');
const isBag = computed(() => route.name === 'town-bag');
const gameViews = {
  'town-routine': RoutineGame,
  'town-trail': TrailGame,
  'town-draw': DrawGame,
};
const game = computed(() => gameViews[route.name as keyof typeof gameViews]);

function save(patch: Partial<TownState>): boolean {
  const saved = store.saveTown(patch);
  feedback.value = saved ? '' : '这次没能保存，可以再试一下。';
  return saved;
}

watch(
  [host, isBag],
  ([element, backpack], _previous, onCleanup) => {
    if (!element) return;
    feedback.value = '';
    if (backpack) {
      onCleanup(
        mountBag(element, store.town.bag, {
          onChange: (bag) => save({ bag }),
          onFinish: (bagDraft) => {
            if (save({ bagDraft })) void router.push({ name: 'town-builder', params: { id: 'bag' } });
          },
        }),
      );
    } else {
      onCleanup(
        mountStation(element, store.town.station, {
          onChange: (station) => save({ station }),
        }),
      );
    }
  },
  { immediate: true, flush: 'post' },
);
</script>

<template>
  <div class="town-game-view">
    <nav class="town-game-navigation" aria-label="童屿小岛">
      <BackButton to="/child-space/workshop">回游戏工坊</BackButton>
      <RouterLink class="btn ghost" to="/child-space/tools">打开我的卡片</RouterLink>
    </nav>
    <p v-if="feedback" class="town-game-feedback" role="alert">{{ feedback }}</p>
    <component v-if="game" :is="game" />
    <div v-else ref="host" class="town-game-host"></div>
  </div>
</template>

<style scoped>
.town-game-view {
  width: min(100%, 1120px);
  min-width: 0;
  margin: 0 auto;
  padding: clamp(12px, 3vw, 30px) clamp(12px, 3vw, 30px) 42px;
}

.town-game-navigation {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.town-game-feedback {
  margin: 0 0 12px;
  padding: 8px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  color: var(--danger);
  background: var(--danger-tint);
}

.town-game-host {
  min-width: 0;
}
</style>
