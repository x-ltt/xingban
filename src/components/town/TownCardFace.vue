<script setup lang="ts">
import { computed } from 'vue';
import type { TownCard, TownTheme } from '../../data/town';
import Icon from '../../ui/Icon.vue';
import RoutineSequence from './RoutineSequence.vue';

const props = defineProps<{
  card: Pick<TownCard, 'phrase' | 'theme' | 'activityId' | 'items'>;
  caption?: string;
  phraseId?: string;
  large?: boolean;
}>();

const themes: Record<TownTheme, { name: string; icon: string; image: string }> = {
  speak: { name: '我想说', icon: 'support', image: '/town/borrow-pencils.png' },
  route: { name: '下一步', icon: 'record', image: '/town/school.webp' },
  wait: { name: '我想歇一下', icon: 'pause', image: '/town/quiet.webp' },
};
const artwork = computed(() =>
  props.card.items?.length
    ? {
        name: props.card.activityId === 'routine' ? '我的顺序卡' : '我的清单',
        icon: 'plan',
        image: '/town/bag.webp',
      }
    : themes[props.card.theme],
);
</script>

<template>
  <div class="card-face" :class="{ 'card-face-large': large }" :data-theme="card.theme">
    <div class="card-face-copy">
      <span class="card-face-kind"><Icon :name="artwork.icon" :size="18" /> {{ artwork.name }}</span>
      <strong :id="phraseId" class="card-face-phrase">{{ card.phrase || '你的话会写在这里' }}</strong>
      <span v-if="caption && !large" class="card-face-caption">{{ caption }}</span>
    </div>
    <img class="card-face-art" :src="artwork.image" alt="" />
    <div v-if="card.items?.length" class="card-face-steps">
      <RoutineSequence v-if="card.activityId === 'routine'" :items="card.items" />
      <ul v-else>
        <li v-for="item in card.items" :key="item"><Icon name="check" :size="15" /> {{ item }}</li>
      </ul>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.card-face {
  --card-face-fill: #f8e9dc;
  --card-face-rule: #dbc6af;
  --card-face-ink: #684528;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(79px, 34%);
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--card-face-rule);
  border-radius: 15px;
  background: var(--card-face-fill);
  color: var(--fg);
}
.card-face[data-theme='route'] {
  --card-face-fill: #e8eef2;
  --card-face-rule: #c4d3dd;
  --card-face-ink: #37586c;
}
.card-face[data-theme='wait'] {
  --card-face-fill: #eaf0e3;
  --card-face-rule: #c8d5bc;
  --card-face-ink: #455937;
}
.card-face-copy {
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 6px;
  min-width: 0;
  padding: clamp(12px, 2vw, 19px);
}
.card-face-kind {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--card-face-ink);
  font-size: 14px;
  font-weight: 700;
}
.card-face-phrase {
  font-size: clamp(20px, 2.55vw, 30px);
  line-height: 1.26;
  overflow-wrap: anywhere;
}
.card-face-caption {
  color: var(--fg-soft);
  font-size: 13px;
  overflow-wrap: anywhere;
}
.card-face-art {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 121px;
  object-fit: cover;
  object-position: center;
}
.card-face-steps {
  grid-column: 1 / -1;
  padding: 11px;
  border-top: 1px solid var(--card-face-rule);
}
.card-face-steps ul {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.card-face-steps li {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: var(--card);
  border: 1px solid var(--card-face-rule);
  border-radius: 7px;
}
.card-face-steps li svg {
  flex: none;
}
.card-face-large {
  grid-template-columns: minmax(0, 1fr) minmax(75px, 25%);
}
.card-face-large .card-face-copy {
  min-height: clamp(135px, 27dvh, 220px);
  padding: clamp(12px, 4vw, 34px);
}
.card-face-large .card-face-phrase {
  font-size: clamp(25px, 5.8vw, 55px);
}
.card-face-large .card-face-kind {
  font-size: clamp(14px, 2vw, 18px);
}
:global(:root[data-contrast='high'] .card-face) {
  border-color: var(--border-strong);
}
@media (max-width: 380px) {
  .card-face {
    grid-template-columns: minmax(0, 1fr) minmax(64px, 29%);
  }
}
</style>
