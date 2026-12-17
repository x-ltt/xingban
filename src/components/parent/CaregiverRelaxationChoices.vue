<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { RELAXATION_METHODS, RELAXATION_PRESENTATION } from './relaxation-methods';
import Icon from '../../ui/Icon.vue';
</script>

<template>
  <div class="relax-choices">
    <RouterLink
      v-for="method in RELAXATION_METHODS"
      :key="method.key"
      :to="{ name: 'family-relaxation', params: { method: method.key } }"
      class="relax-tile"
      :data-method="method.key"
      data-pet-avoid
    >
      <span class="relax-tile-icon"
        ><Icon :name="RELAXATION_PRESENTATION[method.key].icon" :size="23"
      /></span>
      <span class="relax-tile-copy">
        <strong>{{ method.subtitle }}</strong>
        <span>{{ RELAXATION_PRESENTATION[method.key].description }}</span>
        <span class="relax-tile-meta"
          >{{ method.durations[0] / 60 }}–{{ method.durations[method.durations.length - 1] / 60 }} 分钟
          <Icon name="arrow" :size="17"
        /></span>
      </span>
    </RouterLink>
  </div>
</template>

<style scoped>
.relax-choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}
.relax-tile {
  --icon: var(--care-accent-wash);
  --ink: var(--care-accent-ink);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-content: center;
  gap: 10px;
  min-width: 0;
  min-height: 100px;
  padding: 10px 5px;
  border-top: 1px solid var(--care-rule);
  color: var(--care-heading-ink);
  text-decoration: none;
}
.relax-tile:first-child,
.relax-tile:nth-child(2) {
  border-top-color: transparent;
}
.relax-tile[data-method='grounding'] {
  --icon: #fff4db;
  --ink: #80643d;
}
.relax-tile[data-method='mindfulness'] {
  --icon: #f7eddb;
  --ink: #755c46;
}
.relax-tile[data-method='muscle'] {
  --icon: #fff7e6;
  --ink: #806641;
}
.relax-tile[data-method='music'] {
  --icon: #f9edce;
  grid-column: 1 / -1;
  min-height: 88px;
  margin-top: 4px;
  padding-inline: 11px;
  border: 1px solid var(--care-accent-line);
  border-radius: 10px;
  background: var(--care-accent-surface);
}
.relax-tile-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  margin-top: 1px;
  border-radius: 9px;
  background: var(--icon);
  color: var(--ink);
}
.relax-tile-copy {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.relax-tile strong {
  font-size: clamp(1rem, 1.55vw, 1.14rem);
  line-height: 1.34;
}
.relax-tile-copy > span {
  color: var(--care-section-ink);
  font-size: var(--fs-sm);
  line-height: 1.53;
}
.relax-tile-copy .relax-tile-meta {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  color: var(--ink);
  font-weight: 650;
}
.relax-tile-meta svg {
  flex: none;
}
.relax-tile:hover {
  text-decoration: none;
}
.relax-tile:hover strong {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.relax-tile[data-method='music']:hover {
  background: var(--care-accent-wash);
}
@media (max-width: 510px) {
  .relax-choices {
    grid-template-columns: minmax(0, 1fr);
  }
  .relax-tile {
    min-height: 93px;
  }
  .relax-tile:nth-child(2) {
    border-top-color: var(--care-rule);
  }
}
</style>
