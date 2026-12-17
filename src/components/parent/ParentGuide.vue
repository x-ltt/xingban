<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { GUIDE_SCENES, GUIDE_SOURCES } from '../../data/parentGuide';
import Icon from '../../ui/Icon.vue';

const featuredScenes = GUIDE_SCENES.filter(({ key }) => key === 'waiting' || key === 'place_change');
const otherScenes = GUIDE_SCENES.filter((scene) => !featuredScenes.includes(scene));
const references = [
  ...new Map(
    Object.values(GUIDE_SOURCES)
      .flat()
      .map((item) => [item.url, item]),
  ).values(),
];
</script>

<template>
  <div class="guide-page">
    <section class="guide-grid" aria-label="遇到等待或变化时">
      <article
        v-for="scene in featuredScenes"
        :key="scene.key"
        class="guide-feature"
        :aria-labelledby="`guide-${scene.key}`"
      >
        <header class="guide-feature-heading">
          <span class="guide-icon"
            ><Icon :name="scene.key === 'waiting' ? 'clock' : 'home'" :size="22"
          /></span>
          <div>
            <h2 :id="`guide-${scene.key}`">{{ scene.title }}</h2>
            <p>{{ scene.situation }}</p>
          </div>
        </header>
        <blockquote class="guide-words" data-pet-avoid>
          <strong>先这样说</strong>
          <p>{{ scene.words[0] }}</p>
        </blockquote>
        <div class="guide-steps">
          <h3>接着怎么做</h3>
          <ol>
            <li v-for="step in scene.canTry" :key="step">{{ step }}</li>
          </ol>
        </div>
      </article>
    </section>

    <section class="guide-everyday" aria-labelledby="guide-other-title">
      <h2 id="guide-other-title">其他常见情境</h2>
      <div class="guide-list">
        <article v-for="scene in otherScenes" :key="scene.key" class="guide-row">
          <div>
            <h3>{{ scene.title }}</h3>
            <p>「{{ scene.words[0] }}」</p>
          </div>
          <ul>
            <li v-for="step in scene.canTry" :key="step">{{ step }}</li>
          </ul>
        </article>
      </div>
    </section>

    <div class="guide-record">
      <p>遇到过类似的事，可以记下孩子怎么表达、哪个办法帮得上。</p>
      <RouterLink :to="{ name: 'record-new' }" class="btn" data-pet-avoid
        >记一次生活观察 <Icon name="arrow" :size="16"
      /></RouterLink>
    </div>

    <footer class="guide-references" aria-labelledby="guide-references-title">
      <h2 id="guide-references-title">陪伴做法参考</h2>
      <div class="guide-links">
        <a
          v-for="item in references"
          :key="item.url"
          :href="item.url"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ item.title }} <Icon name="external" :size="15" />
        </a>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.guide-page {
  display: grid;
  gap: var(--sp-5);
}
.guide-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-4);
}
.guide-feature {
  display: grid;
  align-content: start;
  gap: var(--sp-4);
  min-width: 0;
  padding: clamp(16px, 2.2vw, 28px);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
}
.guide-feature-heading {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}
.guide-icon {
  display: grid;
  width: 42px;
  height: 42px;
  flex: none;
  place-items: center;
  border-radius: var(--r-sm);
  background: var(--primary-tint);
  color: var(--primary);
}
.guide-feature-heading h2 {
  margin: 0;
  font-size: var(--fs-h2);
}
.guide-feature-heading p {
  margin: 3px 0 0;
  font-size: var(--fs-sm);
  color: var(--fg-soft);
}
.guide-words {
  margin: 0;
  padding: var(--sp-3) var(--sp-4);
  border-radius: var(--r-sm);
  background: #fff7e4;
}
.guide-words strong {
  display: block;
  margin-bottom: var(--sp-1);
  color: var(--primary-strong);
  font-size: var(--fs-sm);
}
.guide-words p {
  margin: 0;
  font-size: 1.125em;
  font-weight: 600;
  line-height: 1.55;
}
.guide-steps h3 {
  margin: 0 0 var(--sp-2);
  font-size: var(--fs-body);
}
.guide-steps ol,
.guide-row ul {
  margin: 0;
  padding-inline-start: 1.35em;
}
.guide-steps li,
.guide-row li {
  padding-inline-start: 3px;
}
.guide-steps li::marker,
.guide-row li::marker {
  color: var(--primary);
}
.guide-steps li + li,
.guide-row li + li {
  margin-top: var(--sp-2);
}
.guide-everyday h2 {
  margin: 0 0 var(--sp-3);
}
.guide-list {
  padding-inline: clamp(16px, 2.2vw, 28px);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
}
.guide-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
  gap: var(--sp-4) var(--sp-5);
  padding-block: var(--sp-4);
}
.guide-row + .guide-row {
  border-top: 1px solid var(--border);
}
.guide-row h3 {
  margin: 0 0 var(--sp-1);
}
.guide-row p {
  margin: 0;
  color: var(--primary-strong);
}
.guide-record {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-2) var(--sp-4);
}
.guide-record p {
  margin: 0;
  color: var(--fg-soft);
}
.guide-record .btn,
.guide-links a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  gap: 6px;
}
.guide-record svg,
.guide-links svg {
  flex: none;
}
.guide-references {
  padding-top: var(--sp-3);
  border-top: 1px solid var(--border);
}
.guide-references h2 {
  font-size: var(--fs-sm);
  color: var(--fg-soft);
}
.guide-links {
  display: flex;
  flex-wrap: wrap;
  column-gap: var(--sp-4);
}
.guide-links a {
  font-size: var(--fs-sm);
}
@media (max-width: 740px) {
  .guide-grid,
  .guide-row {
    grid-template-columns: minmax(0, 1fr);
  }
  .guide-feature-heading h2 {
    font-size: 1.25em;
  }
  .guide-row {
    row-gap: var(--sp-2);
  }
}
</style>
