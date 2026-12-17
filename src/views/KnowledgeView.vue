<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import KnowledgeReadingSections from '../components/KnowledgeReadingSections.vue';
import KnowledgeVoice from '../components/KnowledgeVoice.vue';
import { KNOWLEDGE_ARTICLES } from '../data/knowledge';
import { KNOWLEDGE_UPDATES } from '../data/knowledgeUpdates';
import {
  KNOWLEDGE_POST_TOPICS,
  listKnowledgePosts,
  type KnowledgePost,
  type KnowledgePostTopic,
} from '../data/knowledgePosts';
import { EXAMPLE_SHARES, formatKnowledgeDate, shareExcerpt } from '../data/knowledgeExamples';
import Icon from '../ui/Icon.vue';

const route = useRoute();
const tabs = [
  { id: 'featured', label: '精选' },
  { id: 'articles', label: '家庭科普' },
  { id: 'updates', label: '资讯与福利' },
  { id: 'parents', label: '家长分享' },
] as const;
const activeTab = computed(() => tabs.find((item) => item.id === route.query.tab)?.id ?? 'featured');
const parentTopic = ref<KnowledgePostTopic | ''>('');
const posts = ref<KnowledgePost[]>([]);
const loading = ref(false);
const postError = ref(false);
const discussionCounts = ref<Record<string, number>>({});
const discussionCount = (id: string) => discussionCounts.value[id] ?? 0;
const lead = computed(() =>
  KNOWLEDGE_ARTICLES.reduce(
    (best, candidate) => (discussionCount(candidate.id) > discussionCount(best.id) ? candidate : best),
    KNOWLEDGE_ARTICLES[0],
  ),
);
const orderedUpdates = [...KNOWLEDGE_UPDATES].sort((a, b) => b.date.localeCompare(a.date));
const shares = computed(() => [...posts.value, ...EXAMPLE_SHARES]);
const parentShares = computed(() =>
  parentTopic.value ? shares.value.filter((item) => item.topic === parentTopic.value) : shares.value,
);

const feed = computed(() => {
  const articles = KNOWLEDGE_ARTICLES.filter((item) => item.id !== lead.value.id);
  return [
    ...articles.slice(0, 2).map((item) => ({ kind: 'article' as const, item })),
    ...shares.value.slice(0, 1).map((item) => ({ kind: 'share' as const, item })),
    ...articles.slice(2, 4).map((item) => ({ kind: 'article' as const, item })),
    ...shares.value.slice(1, 2).map((item) => ({ kind: 'share' as const, item })),
  ];
});

async function loadPosts() {
  if (loading.value) return;
  loading.value = true;
  postError.value = false;
  try {
    posts.value = await listKnowledgePosts();
  } catch {
    postError.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadDiscussionActivity() {
  try {
    const response = await fetch('/api/knowledge/discussion-activity', { cache: 'no-store' });
    if (response.ok) {
      const data = (await response.json()) as { counts?: Record<string, number> };
      if (data.counts) discussionCounts.value = data.counts;
    }
  } catch {
    // The editorial selection remains available while discussion totals are unavailable.
  }
}

onMounted(() => {
  void loadPosts();
  void loadDiscussionActivity();
});
</script>

<template>
  <div class="knowledge-journal">
    <header class="journal-heading">
      <div>
        <h1>科普与交流</h1>
        <p>读一点科普，了解新资讯，和其他家长聊聊日常。</p>
      </div>
      <RouterLink :to="{ name: 'knowledge-compose' }" class="journal-write" data-pet-avoid>
        <Icon name="edit" :size="19" /> 写一篇分享
      </RouterLink>
    </header>

    <nav class="journal-nav" aria-label="阅读栏目">
      <RouterLink
        v-for="tab in tabs"
        :key="tab.id"
        :to="{ name: 'knowledge-index', query: tab.id === 'featured' ? {} : { tab: tab.id } }"
        :aria-current="activeTab === tab.id ? 'page' : undefined"
      >
        {{ tab.label }}
      </RouterLink>
    </nav>

    <template v-if="activeTab === 'featured'">
      <RouterLink
        v-if="lead"
        :to="{ name: 'knowledge-article', params: { id: lead.id } }"
        class="journal-feature"
        data-pet-avoid
      >
        <img :src="lead.art" alt="" width="540" height="245" fetchpriority="high" />
        <div class="journal-feature-copy">
          <h2>
            <span v-for="phrase in lead.title.match(/[^，]+，?/g)" :key="phrase">{{ phrase }}</span>
          </h2>
          <p>{{ lead.summary }}</p>
          <div class="journal-feature-meta">
            <span
              >{{ discussionCount(lead.id) > 0 ? '近 30 天讨论最多' : '编辑推荐' }} ·
              {{ lead.category }}</span
            >
            <span class="journal-feature-read">阅读全文 <Icon name="arrow" :size="19" /></span>
          </div>
        </div>
      </RouterLink>

      <div class="journal-columns">
        <section aria-labelledby="journal-feed-title">
          <h2 id="journal-feed-title" class="journal-section-title">推荐阅读</h2>
          <ul class="journal-feed">
            <li v-for="entry in feed" :key="entry.item.id">
              <RouterLink
                v-if="entry.kind === 'article'"
                :to="{ name: 'knowledge-article', params: { id: entry.item.id } }"
                class="journal-feed-link"
                data-pet-avoid
              >
                <div>
                  <h3>{{ entry.item.title }}</h3>
                  <p>{{ entry.item.summary }}</p>
                  <span class="journal-meta"
                    >家庭科普 · {{ entry.item.category }} · {{ entry.item.minutes }} 分钟</span
                  >
                </div>
                <img :src="entry.item.art" alt="" width="126" height="94" loading="lazy" />
              </RouterLink>
              <RouterLink
                v-else
                :to="{ name: 'knowledge-post', params: { id: entry.item.id } }"
                class="journal-feed-link journal-share-link"
                data-pet-avoid
              >
                <div>
                  <h3>{{ entry.item.title }}</h3>
                  <p>{{ shareExcerpt(entry.item.body) }}</p>
                  <span class="journal-meta">
                    {{ entry.item.nickname
                    }}<template v-if="entry.item.id.startsWith('sample-')"> · 演示分享</template> ·
                    {{ entry.item.topic }}
                  </span>
                </div>
                <Icon name="knowledge" :size="25" />
              </RouterLink>
            </li>
          </ul>
        </section>

        <aside class="journal-side" aria-labelledby="journal-updates-title">
          <div class="journal-side-heading">
            <h2 id="journal-updates-title" class="journal-section-title">近期资讯</h2>
            <RouterLink
              :to="{ name: 'knowledge-index', query: { tab: 'updates' } }"
              class="journal-text-link"
              data-pet-avoid
              >查看全部 <Icon name="arrow" :size="16"
            /></RouterLink>
          </div>
          <ul class="journal-side-list">
            <li v-for="update in orderedUpdates.slice(0, 3)" :key="update.id">
              <a :href="update.url" target="_blank" rel="noopener noreferrer" data-pet-avoid>
                <div class="journal-meta">
                  {{ update.category }} ·
                  <time :datetime="update.date">{{ formatKnowledgeDate(update.date) }}</time>
                </div>
                <h3>{{ update.title }}</h3>
                <p>{{ update.summary }}</p>
                <span class="journal-source">{{ update.publisher }} <Icon name="external" :size="15" /></span>
              </a>
            </li>
          </ul>
        </aside>
      </div>
    </template>

    <KnowledgeReadingSections
      v-else-if="activeTab === 'articles' || activeTab === 'updates'"
      :section="activeTab"
    />

    <section v-else class="journal-parent-page" aria-labelledby="journal-parents-title">
      <header class="journal-parent-heading">
        <h2 id="journal-parents-title" class="journal-section-title">家长发言</h2>
        <p>分享家里的小办法，也可以聊聊还拿不准的事。</p>
      </header>
      <div class="journal-parent-choices" role="group" aria-label="按发言主题筛选">
        <button type="button" :aria-pressed="!parentTopic" @click="parentTopic = ''" data-pet-avoid>
          全部发言
        </button>
        <button
          v-for="topic in KNOWLEDGE_POST_TOPICS"
          :key="topic"
          type="button"
          :aria-pressed="parentTopic === topic"
          @click="parentTopic = topic"
          data-pet-avoid
        >
          {{ topic }}
        </button>
      </div>
      <div class="journal-parent-main">
        <p v-if="loading" role="status">正在读取分享…</p>
        <p v-else-if="postError" role="alert">
          家长分享暂时无法读取。 <button type="button" class="ghost" @click="loadPosts">重试</button>
        </p>
        <ul v-if="parentShares.length" class="journal-voices">
          <li v-for="post in parentShares" :key="post.id">
            <KnowledgeVoice :post="post" variant="feed" />
          </li>
        </ul>
        <div v-else-if="!loading && !postError" class="journal-parent-empty">
          <p>这个主题还没有发言。</p>
          <RouterLink :to="{ name: 'knowledge-compose' }" class="journal-text-link" data-pet-avoid
            >写一篇分享 <Icon name="arrow" :size="16"
          /></RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.knowledge-journal {
  max-width: 1100px;
  margin-inline: auto;
}
.journal-heading {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 12px 24px;
  padding: 5px 0 18px;
}
.journal-heading h1 {
  margin: 0;
  color: var(--primary-strong);
  font-size: clamp(30px, 3.6vw, 45px);
  line-height: 1.18;
}
.journal-heading p {
  margin: 7px 0 0;
  color: var(--fg-soft);
}
.journal-write {
  flex: none;
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 10px;
  background: var(--primary-fill);
  color: var(--primary-strong);
  font-weight: 690;
  text-decoration: none;
}
.journal-write:hover {
  background: var(--primary-hover);
}
.journal-nav {
  display: flex;
  flex-wrap: wrap;
  column-gap: clamp(14px, 3.4vw, 38px);
  margin: 0 0 22px;
  border-bottom: 1px solid var(--border-strong);
}
.journal-nav a {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding-inline: 2px;
  border-bottom: 3px solid transparent;
  color: var(--fg-soft);
  text-decoration: none;
}
.journal-nav a:hover,
.journal-nav a[aria-current='page'] {
  color: var(--primary-strong);
  font-weight: 680;
}
.journal-nav a[aria-current='page'] {
  border-color: #a56c38;
}
.journal-feature {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  min-height: 215px;
  border-radius: 16px;
  overflow: hidden;
  background: var(--primary-tint);
  text-decoration: none;
  color: var(--fg);
}
.journal-feature > img {
  display: block;
  width: 100%;
  height: 100%;
  max-height: 245px;
  object-fit: cover;
  object-position: center 40%;
}
.journal-feature-copy {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding: clamp(17px, 2.7vw, 29px);
}
.journal-feature-copy h2 {
  margin: 0 0 8px;
  max-width: 15em;
  font-size: clamp(23px, 3.1vw, 32px);
  line-height: 1.36;
  color: var(--primary-strong);
  overflow-wrap: anywhere;
}
.journal-feature-copy h2 span {
  display: inline-block;
  max-width: 100%;
}
.journal-feature-copy p {
  max-width: 28em;
  margin: 0;
  line-height: 1.7;
  color: var(--fg-soft);
}
.journal-feature-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 14px;
  margin-top: 14px;
  font-size: var(--fs-sm);
  color: var(--muted);
}
.journal-feature-read {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--primary-strong);
  font-weight: 690;
}
.journal-feature:hover .journal-feature-read {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.journal-columns {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(240px, 1fr);
  align-items: start;
  gap: clamp(20px, 3.2vw, 40px);
  margin-top: 29px;
}
.journal-section-title {
  margin: 0;
  font-size: clamp(20px, 2.5vw, 26px);
  line-height: 1.4;
  color: var(--primary-strong);
}
.journal-feed,
.journal-side-list,
.journal-voices {
  list-style: none;
  margin: 0;
  padding: 0;
}
.journal-feed > li {
  border-bottom: 1px solid var(--border);
}
.journal-feed-link {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 126px;
  align-items: center;
  gap: 14px;
  padding: 15px 0;
  color: var(--fg);
  text-decoration: none;
}
.journal-feed h3 {
  margin: 0;
  overflow-wrap: anywhere;
  line-height: 1.45;
}
.journal-feed p {
  margin: 4px 0 5px;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.journal-feed-link > img {
  width: 100%;
  height: auto;
  aspect-ratio: 1.34;
  border-radius: 10px;
  object-fit: cover;
}
.journal-share-link {
  grid-template-columns: minmax(0, 1fr) auto;
}
.journal-share-link > svg {
  color: var(--primary);
  margin-inline-end: 8px;
}
.journal-meta {
  color: var(--muted);
  font-size: var(--fs-sm);
  line-height: 1.5;
}
.journal-side {
  padding: 16px 18px 8px;
  border-radius: 15px;
  background: var(--card);
  border: 1px solid var(--border);
}
.journal-side-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.journal-side .journal-section-title {
  font-size: 20px;
}
.journal-text-link {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  min-height: 42px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 680;
  text-decoration-thickness: 1px;
  text-underline-offset: 4px;
}
.journal-side-list li + li {
  border-top: 1px solid var(--border);
}
.journal-side-list a {
  display: block;
  padding-block: 12px;
  color: var(--fg);
  text-decoration: none;
}
.journal-side-list h3 {
  margin: 3px 0;
  font-size: 16px;
  line-height: 1.4;
}
.journal-side-list p {
  margin: 4px 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.5;
}
.journal-source {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  color: var(--primary);
  font-size: var(--fs-sm);
}
.journal-feed-link:hover h3,
.journal-side-list a:hover h3 {
  color: var(--primary-strong);
  text-decoration: underline;
  text-underline-offset: 4px;
}
.journal-parent-page {
  max-width: 850px;
  margin-inline: auto;
}
.journal-parent-heading {
  margin-bottom: 10px;
}
.journal-parent-heading p {
  margin: 5px 0 0;
  color: var(--fg-soft);
}
.journal-parent-choices {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 7px;
  margin: 0 0 13px;
}
.journal-parent-choices button {
  min-height: 42px;
  padding: 5px 10px;
  border-radius: 20px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
}
.journal-parent-choices button:hover {
  background: var(--primary-tint);
}
.journal-parent-choices button[aria-pressed='true'] {
  font-weight: 680;
  background: var(--primary-fill);
  border-color: var(--primary-line);
}
.journal-parent-main {
  min-width: 0;
}
.journal-parent-main > p {
  margin: 0 0 10px;
}
.journal-voices {
  display: grid;
  gap: 11px;
}
.journal-parent-empty {
  padding: 16px 21px 10px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--card);
}
.journal-parent-empty p {
  margin: 0;
}
.knowledge-journal :is(a, button):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 3px;
}
@media (max-width: 900px) {
  .journal-columns {
    grid-template-columns: minmax(0, 1.45fr) minmax(222px, 1fr);
  }
}
@media (max-width: 700px) {
  .journal-columns {
    grid-template-columns: minmax(0, 1fr);
  }
  .journal-feature {
    grid-template-columns: minmax(0, 1fr);
  }
  .journal-feature > img {
    height: auto;
    aspect-ratio: 2.2;
    max-height: 205px;
  }
}
@media (max-width: 420px) {
  .journal-heading {
    flex-wrap: wrap;
  }
  .journal-feed-link {
    grid-template-columns: minmax(0, 1fr) 83px;
    gap: 10px;
  }
  .journal-share-link {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .journal-nav {
    justify-content: space-between;
    column-gap: 4px;
  }
  .journal-nav a {
    font-size: var(--fs-sm);
  }
}
</style>
