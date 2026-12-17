<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import KnowledgeDiscussion from '../components/KnowledgeDiscussion.vue';
import KnowledgeVoice from '../components/KnowledgeVoice.vue';
import { KNOWLEDGE_ARTICLES } from '../data/knowledge';
import { EXAMPLE_SHARES } from '../data/knowledgeExamples';
import { getKnowledgePost, type KnowledgePost } from '../data/knowledgePosts';
import Icon from '../ui/Icon.vue';

const route = useRoute();
const id = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const isShare = computed(() => route.name === 'knowledge-post');
const article = computed(() =>
  isShare.value ? undefined : KNOWLEDGE_ARTICLES.find((item) => item.id === id.value),
);
const example = computed(() =>
  isShare.value ? EXAMPLE_SHARES.find((item) => item.id === id.value) : undefined,
);
const post = ref<KnowledgePost | null>(null);
const share = computed(() => example.value || post.value);
const loading = ref(false);
const failed = ref(false);
const retry = ref(0);
const discussion = ref<HTMLElement>();
const back = computed(() => ({
  name: 'knowledge-index',
  query: { tab: isShare.value ? 'parents' : 'articles' },
}));
const related = computed(() =>
  article.value
    ? KNOWLEDGE_ARTICLES.filter((item) => item.id !== article.value?.id)
        .sort(
          (a, b) =>
            Number(b.category === article.value?.category) - Number(a.category === article.value?.category),
        )
        .slice(0, 2)
    : [],
);
const relatedShares = computed(() =>
  EXAMPLE_SHARES.filter((item) => item.id !== id.value)
    .sort((a, b) => Number(b.topic === share.value?.topic) - Number(a.topic === share.value?.topic))
    .slice(0, 2),
);

watch(
  [id, isShare, retry],
  async ([currentId, showShare], _, onCleanup) => {
    post.value = null;
    failed.value = false;
    loading.value = false;
    if (!showShare || example.value || !currentId) return;
    const controller = new AbortController();
    onCleanup(() => controller.abort());
    loading.value = true;
    try {
      const result = await getKnowledgePost(currentId, controller.signal);
      if (!controller.signal.aborted) post.value = result;
    } catch {
      if (!controller.signal.aborted) failed.value = true;
    } finally {
      if (!controller.signal.aborted) loading.value = false;
    }
  },
  { immediate: true },
);

function openDiscussion() {
  discussion.value?.scrollIntoView({ block: 'start' });
  discussion.value?.focus({ preventScroll: true });
}
</script>

<template>
  <div class="reading-page">
    <nav class="reading-nav" aria-label="文章导航">
      <BackButton :to="back">{{ isShare ? '家长分享' : '星伴科普' }}</BackButton>
      <button
        v-if="article || (share && !example)"
        type="button"
        class="ghost"
        data-pet-avoid
        @click="openDiscussion"
      >
        去讨论
      </button>
    </nav>

    <template v-if="article">
      <article class="reading-paper">
        <header class="reading-header">
          <h1>{{ article.title }}</h1>
          <p class="reading-byline">
            星伴编辑部 <span aria-hidden="true">·</span> {{ article.category }}
            <span aria-hidden="true">·</span> 约 {{ article.minutes }} 分钟
          </p>
        </header>

        <figure class="reading-cover">
          <img :src="article.art" :alt="article.artAlt ?? ''" width="760" height="475" fetchpriority="high" />
        </figure>

        <div class="reading-copy">
          <p class="reading-deck">{{ article.summary }}</p>
          <section v-for="section in article.sections" :key="section.title" class="reading-section">
            <h2>{{ section.title }}</h2>
            <p v-for="paragraph in section.paragraphs" :key="paragraph">{{ paragraph }}</p>
          </section>

          <aside v-if="article.takeaway" class="reading-takeaway" aria-label="可以带走的一句话">
            <h2>可以带走的一句话</h2>
            <p>{{ article.takeaway }}</p>
          </aside>

          <details class="reading-references">
            <summary>
              参考资料 <span>{{ article.sources.length }} 条</span>
            </summary>
            <ul>
              <li v-for="source in article.sources" :key="source.url">
                <a :href="source.url" target="_blank" rel="noopener noreferrer"
                  >{{ source.title }} <Icon name="external" :size="14"
                /></a>
              </li>
            </ul>
          </details>

          <RouterLink :to="article.action.to" class="reading-action" data-pet-avoid>
            {{ article.action.label }} <Icon name="arrow" :size="18" />
          </RouterLink>
        </div>
      </article>

      <section
        id="knowledge-discussion"
        ref="discussion"
        class="reading-discussion"
        tabindex="-1"
        aria-label="文章讨论"
      >
        <KnowledgeDiscussion :key="article.id" :article-id="article.id" :prompt="article.prompt" />
      </section>

      <section class="reading-related" aria-labelledby="related-title">
        <h2 id="related-title">也可以读读</h2>
        <ul>
          <li v-for="item in related" :key="item.id">
            <RouterLink :to="{ name: 'knowledge-article', params: { id: item.id } }">
              {{ item.title }} <Icon name="arrow" :size="16" />
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>

    <template v-else-if="share">
      <KnowledgeVoice :post="share" variant="detail" @discuss="openDiscussion" />

      <section
        v-if="!example"
        id="knowledge-discussion"
        ref="discussion"
        class="reading-discussion"
        tabindex="-1"
        aria-label="分享讨论"
      >
        <KnowledgeDiscussion
          :key="share.id"
          :article-id="share.id"
          prompt="也有类似经历吗？可以分享你的做法，或给这位家长留句话。"
        />
      </section>

      <section class="reading-related share-related" aria-labelledby="related-shares-title">
        <h2 id="related-shares-title">更多分享</h2>
        <ul>
          <li v-for="item in relatedShares" :key="item.id">
            <RouterLink :to="{ name: 'knowledge-post', params: { id: item.id } }" data-pet-avoid>
              <span
                ><strong>{{ item.title }}</strong
                ><small>演示分享 · {{ item.topic }}</small></span
              >
              <Icon name="arrow" :size="17" />
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>

    <div v-else class="reading-state">
      <p v-if="loading" role="status">正在打开这篇分享…</p>
      <div v-else-if="failed" role="alert">
        <h1>这篇分享暂时打不开</h1>
        <button type="button" class="primary" @click="retry += 1">重试</button>
      </div>
      <div v-else>
        <h1>找不到这篇内容</h1>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reading-page {
  max-width: 810px;
  margin-inline: auto;
}
.reading-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.reading-paper {
  padding: clamp(18px, 4.2vw, 52px);
  border-radius: 16px;
  border: 1px solid var(--border);
  background: var(--card);
}
.reading-header {
  max-width: 660px;
  margin: 0 auto 22px;
}
.reading-header h1 {
  margin: 0;
  color: var(--primary-strong);
  font-size: clamp(27px, 4vw, 40px);
  line-height: 1.38;
  text-wrap: balance;
  overflow-wrap: anywhere;
}
.reading-byline {
  color: var(--muted);
  font-size: var(--fs-sm);
  line-height: 1.5;
  margin: 9px 0 0;
  overflow-wrap: anywhere;
}
.reading-byline span {
  padding-inline: 2px;
}
.reading-cover {
  max-width: 660px;
  margin: 0 auto 23px;
}
.reading-cover img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 330px;
  aspect-ratio: 1.7;
  object-fit: cover;
  object-position: center 38%;
  border-radius: 12px;
}
.reading-copy {
  max-width: 660px;
  margin-inline: auto;
  font-size: clamp(16px, 1.55vw, 18px);
  line-height: 1.85;
}
.reading-copy > .reading-deck {
  font-size: 1.07em;
  color: var(--fg-soft);
  margin: 0 0 25px;
}
.reading-section {
  margin-top: 29px;
}
.reading-section h2 {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 10px;
  color: var(--primary-strong);
  font-size: clamp(19px, 2.05vw, 23px);
  line-height: 1.45;
}
.reading-section h2::before {
  content: '';
  width: 14px;
  height: 2px;
  flex: none;
  border-radius: 2px;
  background: #ad784e;
}
.reading-section p {
  margin: 0 0 13px;
}
.reading-takeaway {
  padding: 14px 18px;
  margin: 27px 0 23px;
  border-radius: 12px;
  background: var(--primary-tint);
}
.reading-takeaway h2 {
  margin: 0 0 3px;
  font-size: var(--fs-sm);
  color: var(--primary-strong);
}
.reading-takeaway p {
  margin: 0;
  font-weight: 650;
}
.reading-references {
  margin: 19px 0;
  padding-block: 10px;
  border-block: 1px solid var(--border);
  font-size: var(--fs-sm);
  color: var(--fg-soft);
}
.reading-references summary {
  cursor: pointer;
  min-height: 32px;
  font-weight: 650;
}
.reading-references summary span {
  margin-inline-start: 8px;
  font-weight: 400;
}
.reading-references ul {
  margin: 4px 0 0;
  padding-inline-start: 1.35em;
}
.reading-references a {
  color: var(--primary-strong);
  overflow-wrap: anywhere;
  text-underline-offset: 3px;
}
.reading-references a svg {
  vertical-align: -2px;
}
.reading-action {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 5px 13px;
  border-radius: 9px;
  background: var(--primary-fill);
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 680;
  text-decoration: none;
}
.reading-action:hover {
  background: var(--primary-hover);
}
.reading-discussion {
  margin-top: 22px;
  scroll-margin-top: 70px;
}
.reading-related {
  margin-top: 24px;
  padding: 0 4px 16px;
}
.reading-related h2 {
  font-size: 20px;
  margin-bottom: 7px;
}
.reading-related ul {
  list-style: none;
  padding: 0;
  margin: 0;
}
.reading-related li {
  border-bottom: 1px solid var(--border);
}
.reading-related a {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  color: var(--primary-strong);
  text-decoration: none;
}
.reading-related a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.share-related {
  padding: 16px 20px 5px;
  background: #f7eee4;
  border-radius: 14px;
}
.share-related a {
  padding-block: 10px;
}
.share-related strong {
  display: block;
  font-size: var(--fs-sm);
  overflow-wrap: anywhere;
}
.share-related small {
  color: var(--muted);
  font-size: var(--fs-xs);
}
.share-related svg {
  flex-shrink: 0;
}
.reading-state {
  padding: 20px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--card);
}
.reading-state h1,
.reading-state p {
  margin-top: 0;
}
.reading-page :is(a, button, summary, [tabindex]):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 3px;
}
@media (max-width: 540px) {
  .reading-paper {
    padding: 17px;
  }
  .reading-cover img {
    aspect-ratio: 1.45;
  }
  .reading-section {
    margin-top: 23px;
  }
}
</style>
