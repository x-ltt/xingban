<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import {
  CHILD_COURSE_CARDS,
  CHILD_COURSE_LINES,
  FILTER_MODES,
  FILTER_NEEDS,
  FILTER_SCENES,
} from '../data/courses';
import Icon from '../ui/Icon.vue';
import BackButton from '../ui/BackButton.vue';
import RoutineCover from '../components/town/RoutineCover.vue';

const route = useRoute();
const filters = reactive({ need: '', scene: '', mode: '' });
const category = ref('');
const filterFields = [
  { key: 'need', label: '支持需要', all: '全部需要', options: FILTER_NEEDS },
  { key: 'scene', label: '生活场景', all: '全部场景', options: FILTER_SCENES },
  { key: 'mode', label: '参与方式', all: '全部方式', options: FILTER_MODES },
] as const;
const categories = CHILD_COURSE_LINES;
watch(
  () => route.query.line,
  (line) => {
    category.value = categories.find((item) => item.id === line)?.id ?? '';
  },
  { immediate: true },
);
const hasFilters = computed(() => category.value || filterFields.some(({ key }) => filters[key]));
const filtered = computed(() =>
  CHILD_COURSE_CARDS.filter(
    (card) =>
      (!category.value || card.lineId === category.value) &&
      filterFields.every(({ key }) => !filters[key] || card.tags[key] === filters[key]),
  ),
);
const groups = computed(() =>
  categories
    .map((line) => ({
      ...line,
      cards: filtered.value
        .filter((card) => card.lineId === line.id)
        .sort((a, b) => a.code.localeCompare(b.code)),
    }))
    .filter((line) => line.cards.length),
);

function clearFilters() {
  category.value = '';
  for (const { key } of filterFields) filters[key] = '';
}
</script>

<template>
  <div class="courses-page">
    <header class="guides-heading">
      <BackButton :to="{ name: 'courses', hash: '#classified-activities-title' }">回课程与活动</BackButton>
      <h1 id="course-guides-title">家长陪伴步骤</h1>
      <p>每个活动都有准备材料、陪伴方法和生活观察入口。</p>
    </header>

    <section class="course-collection" aria-labelledby="course-guides-title">
      <div class="course-categories" role="group" aria-label="活动方向">
        <button type="button" :aria-pressed="!category" @click="category = ''">全部</button>
        <button
          v-for="line in categories"
          :key="line.id"
          type="button"
          :aria-pressed="category === line.id"
          @click="category = line.id"
        >
          {{ line.name }}
        </button>
      </div>

      <div class="course-filters" role="group" aria-label="筛选活动">
        <label v-for="field in filterFields" :key="field.key">
          <span>{{ field.label }}</span>
          <select v-model="filters[field.key]" :name="field.key" data-pet-avoid>
            <option value="">{{ field.all }}</option>
            <option v-for="option in field.options" :key="option" :value="option">{{ option }}</option>
          </select>
        </label>
        <button v-if="hasFilters" type="button" class="course-reset" @click="clearFilters">查看全部</button>
      </div>

      <section
        v-for="line in groups"
        :key="line.id"
        class="course-category"
        :aria-labelledby="'course-line-' + line.id"
      >
        <header class="course-category-heading">
          <h2 :id="'course-line-' + line.id">{{ line.name }}</h2>
        </header>
        <div class="course-grid">
          <RouterLink
            v-for="card in line.cards"
            :key="card.code"
            :to="{
              name: 'course-card',
              params: { code: card.code },
              query: { from: 'guides', line: category || undefined },
            }"
            class="course-card"
            :aria-labelledby="'activity-' + card.code"
          >
            <div class="course-cover">
              <RoutineCover v-if="card.presentation?.routineScene" :scene="card.presentation.routineScene" />
              <img
                v-else-if="card.presentation"
                :class="{ 'course-cover-object': card.presentation.containCover }"
                :src="card.presentation.cover"
                alt=""
                width="1536"
                height="1024"
                loading="lazy"
              />
              <Icon v-else name="course" :size="26" />
            </div>
            <div class="course-copy" data-pet-avoid>
              <h3 :id="'activity-' + card.code">{{ card.title }} <Icon name="arrow" :size="17" /></h3>
              <p class="course-meta">
                {{ card.presentation?.duration ?? card.minutes }} · {{ card.tags.scene }}
              </p>
              <p class="course-summary">{{ card.presentation?.summary ?? card.goal }}</p>
            </div>
          </RouterLink>
        </div>
      </section>

      <div v-if="!filtered.length" class="course-empty" role="status">
        <p>这组筛选暂时没有匹配的活动。</p>
      </div>
    </section>

    <section class="course-follow-up" aria-labelledby="course-follow-up-title">
      <div>
        <h2 id="course-follow-up-title">跟着孩子的支持计划练</h2>
        <p>从计划里的目标打开活动，生活观察就能记到对应的目标下。</p>
      </div>
      <RouterLink :to="{ name: 'plan' }" class="btn course-link" data-pet-avoid>
        看支持计划 <Icon name="arrow" :size="17" />
      </RouterLink>
    </section>
  </div>
</template>

<style scoped>
.courses-page {
  width: min(100%, 1140px);
  margin-inline: auto;
  display: grid;
  gap: var(--sp-5);
}
.course-follow-up {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-3) var(--sp-5);
}
.guides-heading h1 {
  margin: var(--sp-2) 0 0;
}
.guides-heading p,
.course-follow-up p {
  margin: var(--sp-1) 0 0;
  color: var(--fg-soft);
}
.course-link {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  width: fit-content;
  font-weight: 600;
}
.course-link svg,
.course-copy h3 svg {
  flex: none;
}
.course-collection {
  display: grid;
  gap: var(--sp-4);
}
.course-categories {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
}
.course-categories button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding-inline: var(--sp-3);
}
.course-categories button[aria-pressed='true'] {
  border-color: var(--primary-line);
  background: var(--primary-tint);
  color: var(--primary-strong);
  font-weight: 650;
}
.course-category {
  display: grid;
  gap: var(--sp-3);
  padding-top: var(--sp-2);
}
.course-category + .course-category {
  margin-top: var(--sp-3);
  border-top: 1px solid var(--border);
  padding-top: var(--sp-4);
}
.course-category-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: var(--sp-3);
}
.course-meta {
  margin: 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.course-filters {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 180px)) auto;
  align-items: end;
  justify-content: start;
  gap: var(--sp-2) var(--sp-3);
}
.course-filters label {
  min-width: 0;
  margin: 0;
  color: var(--fg-soft);
}
.course-filters select {
  display: block;
  width: 100%;
  margin-top: var(--sp-1);
}
.course-reset {
  width: fit-content;
}
.course-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--sp-3);
}
.course-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
  color: var(--fg);
  transition:
    border-color var(--t-fast),
    background var(--t-fast);
}
.course-card:hover {
  border-color: var(--primary-line);
  background: #fffaf0;
  text-decoration: none;
}
.course-card:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 3px;
  box-shadow: none;
}
.course-cover {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 1.63;
  overflow: hidden;
  background: var(--primary-tint);
  color: var(--primary);
}
.course-cover img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.course-cover img.course-cover-object {
  object-fit: contain;
}
.course-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  gap: 6px;
  padding: var(--sp-3);
}
.course-copy h3 {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 5px;
  font-size: 1.135em;
  line-height: 1.35;
}
.course-copy h3 svg {
  color: var(--primary-strong);
}
.course-summary {
  margin: 0;
  line-height: 1.52;
}
.course-empty,
.course-follow-up {
  padding: var(--sp-4) 0;
  border-top: 1px solid var(--border);
}
.course-empty p {
  margin: 0 0 var(--sp-2);
}
.course-follow-up h2 {
  font-size: var(--fs-h3);
}
@media (max-width: 1180px) {
  .course-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 850px) {
  .course-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .courses-page {
    gap: var(--sp-4);
  }
  .course-filters {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--sp-2);
  }
  .course-filters select {
    padding-inline: 6px;
  }
  .course-reset {
    grid-column: 1 / -1;
  }
  .course-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--sp-3);
  }
  .course-card {
    display: grid;
    grid-template-columns: minmax(0, 31%) minmax(0, 1fr);
  }
  .course-cover {
    aspect-ratio: auto;
  }
  .course-copy {
    padding: var(--sp-3);
    gap: 4px;
  }
  .course-copy h3 {
    font-size: 1.125em;
  }
}
</style>
