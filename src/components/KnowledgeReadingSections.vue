<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { KNOWLEDGE_ARTICLES } from '../data/knowledge';
import { formatKnowledgeDate } from '../data/knowledgeExamples';
import { KNOWLEDGE_UPDATES, type KnowledgeUpdate } from '../data/knowledgeUpdates';
import Icon from '../ui/Icon.vue';

defineProps<{ section: 'articles' | 'updates' }>();

const articleTopics = [...new Set(KNOWLEDGE_ARTICLES.map((article) => article.category))];
const updateTopics: KnowledgeUpdate['category'][] = ['政策与福利', '新闻通知', '研究进展'];
const articleTopic = ref('');
const updateTopic = ref<KnowledgeUpdate['category'] | ''>('');
const updatesByDate = [...KNOWLEDGE_UPDATES].sort((a, b) => b.date.localeCompare(a.date));

const articles = computed(() =>
  KNOWLEDGE_ARTICLES.filter((article) => !articleTopic.value || article.category === articleTopic.value),
);

const updates = computed(() =>
  updatesByDate.filter((update) => !updateTopic.value || update.category === updateTopic.value),
);
const leadUpdate = computed(() => updates.value[0]);
const timeline = computed(() => {
  const groups = new Map<string, KnowledgeUpdate[]>();
  for (const update of updates.value.slice(1)) {
    const year = update.date.slice(0, 4);
    const entries = groups.get(year) ?? [];
    entries.push(update);
    groups.set(year, entries);
  }
  return [...groups];
});
</script>

<template>
  <section
    v-if="section === 'articles'"
    class="editorial-section editorial-articles journal-library"
    aria-labelledby="journal-articles-title"
  >
    <h2 id="journal-articles-title" class="journal-section-title">从生活里的一个问题读起</h2>
    <div class="journal-filters" role="group" aria-label="按科普主题查看">
      <button type="button" :aria-pressed="!articleTopic" @click="articleTopic = ''">全部</button>
      <button
        v-for="topic in articleTopics"
        :key="topic"
        type="button"
        :aria-pressed="articleTopic === topic"
        @click="articleTopic = topic"
      >
        {{ topic }}
      </button>
    </div>

    <ul v-if="articles.length" class="journal-library-list">
      <li v-for="article in articles" :key="article.id">
        <RouterLink
          :to="{ name: 'knowledge-article', params: { id: article.id } }"
          class="journal-library-link"
          data-pet-avoid
        >
          <img :src="article.art" alt="" width="360" height="225" loading="lazy" />
          <div>
            <h3>{{ article.title }}</h3>
            <p>{{ article.summary }}</p>
            <span class="journal-meta">{{ article.category }} · {{ article.minutes }} 分钟</span>
          </div>
        </RouterLink>
      </li>
    </ul>
    <p v-else role="status">这个主题还没有文章。</p>
  </section>

  <section v-else class="editorial-section editorial-updates" aria-labelledby="editorial-updates-title">
    <div class="editorial-toolbar">
      <h2 id="editorial-updates-title">资讯与福利</h2>
      <div class="editorial-filters" role="group" aria-label="按资讯类别查看">
        <button type="button" :aria-pressed="!updateTopic" @click="updateTopic = ''">全部资讯</button>
        <button
          v-for="topic in updateTopics"
          :key="topic"
          type="button"
          :aria-pressed="updateTopic === topic"
          @click="updateTopic = topic"
        >
          {{ topic }}
        </button>
      </div>
    </div>

    <div v-if="leadUpdate" class="update-spread">
      <article class="update-cover">
        <div class="update-intro">
          <h3>{{ leadUpdate.title }}</h3>
          <div class="update-meta">
            <span class="update-category">{{ leadUpdate.category }}</span>
            <span v-if="leadUpdate.region">{{ leadUpdate.region }}</span>
            <time :datetime="leadUpdate.date">{{ formatKnowledgeDate(leadUpdate.date) }}</time>
          </div>
          <p>{{ leadUpdate.summary }}</p>
        </div>
        <div class="update-source">
          <span>{{ leadUpdate.publisher }}</span>
          <a
            :href="leadUpdate.url"
            target="_blank"
            rel="noopener noreferrer"
            class="editorial-link"
            data-pet-avoid
          >
            查看原文 <Icon name="external" :size="17" />
          </a>
        </div>
      </article>

      <section v-if="timeline.length" class="update-timeline" aria-labelledby="update-timeline-title">
        <h3 id="update-timeline-title">往期资讯</h3>
        <section
          v-for="[year, items] in timeline"
          :key="year"
          class="update-year"
          :aria-label="year + ' 年资讯'"
        >
          <h4>{{ year }} 年</h4>
          <ol>
            <li v-for="item in items" :key="item.id" class="update-entry">
              <time :datetime="item.date">{{ formatKnowledgeDate(item.date) }}</time>
              <div>
                <h5>
                  <a :href="item.url" target="_blank" rel="noopener noreferrer" data-pet-avoid
                    >{{ item.title }} <Icon name="external" :size="15"
                  /></a>
                </h5>
                <p>{{ item.summary }}</p>
                <div class="update-entry-meta">
                  <span>{{ item.category }}</span>
                  <span v-if="item.region">{{ item.region }}</span>
                  <span>{{ item.publisher }}</span>
                </div>
              </div>
            </li>
          </ol>
        </section>
      </section>
    </div>
    <p v-else role="status">这个类别暂时没有资讯。</p>
  </section>
</template>

<style scoped>
.editorial-section {
  --editorial-paper: var(--card, #fffdf6);
  --editorial-muted: var(--muted, #71604f);
  --editorial-head: var(--primary-strong, #6d4e39);
  --editorial-rule: var(--border, #e4d7c7);
  padding-bottom: 18px;
  container-type: inline-size;
}
.editorial-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 22px;
  margin: 1px 0 18px;
}
.editorial-toolbar h2 {
  margin: 0;
  color: var(--editorial-head);
  font-size: clamp(23px, 3vw, 30px);
  line-height: 1.35;
}
.editorial-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.editorial-filters button {
  min-height: 42px;
  border: 1px solid transparent;
  border-radius: 22px;
  padding: 5px 11px;
  background: none;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  box-shadow: none;
}
.editorial-filters button:hover {
  background: var(--editorial-paper);
}
.editorial-filters button[aria-pressed='true'] {
  border-color: var(--primary-line);
  background: var(--primary-fill);
  color: var(--editorial-head);
  font-weight: 700;
}
.editorial-section :is(a, button):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 3px;
}
.editorial-section ul,
.editorial-section ol {
  list-style: none;
  padding: 0;
  margin: 0;
}
.journal-section-title {
  margin: 0;
  font-size: clamp(20px, 2.5vw, 26px);
  line-height: 1.4;
  color: var(--primary-strong);
}
.journal-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 13px 0 18px;
}
.journal-filters button {
  min-height: 42px;
  padding: 5px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 22px;
  color: var(--primary-strong);
  background: var(--card);
  font-size: var(--fs-sm);
}
.journal-filters button:hover,
.journal-filters button[aria-pressed='true'] {
  background: var(--primary-fill);
  border-color: var(--primary-line);
}
.journal-library-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
  gap: 16px;
}
.journal-library-link {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 13px;
  color: var(--fg);
  background: var(--card);
  text-decoration: none;
}
.journal-library-link > img {
  width: 100%;
  height: auto;
  aspect-ratio: 1.6;
  object-fit: cover;
}
.journal-library-link > div {
  padding: 12px 14px 15px;
}
.journal-library-link h3 {
  margin: 0;
  overflow-wrap: anywhere;
  line-height: 1.45;
}
.journal-library-link:hover h3 {
  color: var(--primary-strong);
  text-decoration: underline;
  text-underline-offset: 4px;
}
.journal-library-link p {
  margin: 4px 0 5px;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.journal-meta {
  color: var(--muted);
  font-size: var(--fs-sm);
}

.editorial-link {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  color: var(--editorial-head);
  font-size: var(--fs-sm);
  font-weight: 700;
}
.update-spread {
  display: grid;
  gap: clamp(20px, 3.5vw, 30px);
}
.update-timeline > h3 {
  margin: 0;
  padding: 0 0 12px;
  color: var(--editorial-head);
  font-size: clamp(19px, 2.2vw, 23px);
  border-bottom: 1px solid var(--editorial-rule);
}
.update-cover {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(150px, 22%);
  align-items: center;
  gap: 10px clamp(18px, 3vw, 32px);
  border-radius: 16px;
  padding: clamp(16px, 2.4vw, 26px);
  background: var(--primary-tint);
  color: var(--fg);
}
.update-cover h3 {
  margin: 0;
  color: var(--editorial-head);
  font-size: clamp(21px, 2.4vw, 27px);
  line-height: 1.42;
  text-wrap: pretty;
}
.update-meta,
.update-entry-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 3px 10px;
  color: var(--editorial-muted);
  font-size: var(--fs-sm);
  line-height: 1.55;
}
.update-meta {
  margin-top: 7px;
}
.update-category {
  color: var(--editorial-head);
  font-weight: 700;
}
.update-cover p {
  max-width: 42em;
  margin: 10px 0 0;
  line-height: 1.68;
}
.update-source {
  display: grid;
  justify-items: start;
  gap: 5px;
  padding-inline-start: 17px;
  border-inline-start: 1px solid var(--border-strong);
  color: var(--editorial-muted);
  font-size: var(--fs-sm);
}
.update-source span {
  overflow-wrap: anywhere;
}
.update-source a {
  min-height: 44px;
  text-underline-offset: 3px;
}
.update-timeline > h3 {
  padding-top: 4px;
}
.update-year h4 {
  margin: 15px 0 1px;
  color: var(--editorial-head);
  font-size: var(--fs-sm);
  font-weight: 720;
}
.update-year ol {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: clamp(18px, 3vw, 32px);
}
.update-entry {
  display: grid;
  align-content: start;
  gap: 4px;
  padding-block: 11px 13px;
  border-bottom: 1px solid var(--editorial-rule);
}
.update-entry:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}
.update-entry > time {
  color: var(--editorial-muted);
  font-size: var(--fs-sm);
  font-variant-numeric: tabular-nums;
}
.update-entry h5 {
  margin: 0;
  font-size: clamp(16px, 1.8vw, 18px);
  line-height: 1.45;
}
.update-entry h5 a {
  color: var(--fg);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.update-entry h5 a:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.update-entry h5 svg {
  margin-inline-start: 2px;
  vertical-align: -2px;
  color: var(--primary);
}
.update-entry p {
  margin: 4px 0 7px;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.62;
}
.update-entry-meta span:first-child {
  color: var(--editorial-head);
  font-weight: 650;
}
.update-entry-meta span {
  overflow-wrap: anywhere;
}

@container (max-width: 650px) {
  .update-cover,
  .update-year ol {
    grid-template-columns: minmax(0, 1fr);
  }
  .update-source {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    padding: 2px 0 0;
    border-inline-start: 0;
    border-top: 1px solid var(--border-strong);
  }
}
@container (max-width: 410px) {
  .editorial-toolbar {
    display: block;
  }
  .editorial-filters {
    margin-top: 8px;
  }
  .editorial-filters button {
    min-height: 42px;
    padding-inline: 6px;
  }
}
</style>
