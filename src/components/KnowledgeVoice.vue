<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { formatKnowledgeDate, shareExcerpt } from '../data/knowledgeExamples';
import type { KnowledgePost, KnowledgePostTopic } from '../data/knowledgePosts';
import Icon from '../ui/Icon.vue';

const props = withDefaults(
  defineProps<{
    post: KnowledgePost;
    variant?: 'feed' | 'detail';
  }>(),
  { variant: 'feed' },
);
const emit = defineEmits<{ discuss: [] }>();

const tones: Record<KnowledgePostTopic, string> = {
  生活经验: 'apricot',
  家校沟通: 'sage',
  亲子活动: 'honey',
  家长互助: 'lilac',
};
const exampleIllustrations: Partial<Record<string, string>> = {
  'sample-school-gate': '/knowledge/scene-after-school.webp',
  'sample-teacher-message': '/knowledge/scene-sport.webp',
  'sample-sunday-shoes': '/knowledge/scene-choice.webp',
};
const isExample = computed(() => props.post.id.startsWith('sample-'));
const illustration = computed(() =>
  props.variant === 'feed' && isExample.value ? exampleIllustrations[props.post.id] : undefined,
);
const authorMark = computed(() => [...props.post.nickname.trim()][0] || '家');
const dateLabel = computed(() => formatKnowledgeDate(props.post.createdAt));
const paragraphs = computed(() =>
  props.post.body
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean),
);
const shownParagraphs = computed(() =>
  props.variant === 'detail' ? paragraphs.value : paragraphs.value.slice(0, 1).map(shareExcerpt),
);
</script>

<template>
  <article
    class="knowledge-voice"
    :class="['voice-' + variant, 'voice-' + tones[post.topic], { 'voice-illustrated': illustration }]"
  >
    <header class="voice-header">
      <div class="voice-byline">
        <span class="voice-avatar" aria-hidden="true">
          <Icon v-if="isExample" name="knowledge" :size="18" />
          <span v-else>{{ authorMark }}</span>
        </span>
        <div class="voice-author">
          <strong>{{ post.nickname }}</strong>
          <span v-if="isExample" class="voice-example-label">演示分享</span>
          <time v-else-if="dateLabel" :datetime="post.createdAt">{{ dateLabel }}</time>
        </div>
        <span class="voice-topic">{{ post.topic }}</span>
      </div>

      <h1 v-if="variant === 'detail'" class="voice-title">{{ post.title }}</h1>
      <h3 v-else class="voice-title">
        <RouterLink :to="{ name: 'knowledge-post', params: { id: post.id } }" data-pet-avoid>
          {{ post.title }}
        </RouterLink>
      </h3>
    </header>

    <div class="voice-text">
      <p v-for="(paragraph, index) in shownParagraphs" :key="index">{{ paragraph }}</p>
    </div>

    <footer class="voice-footer">
      <RouterLink
        v-if="variant === 'feed'"
        :to="{ name: 'knowledge-post', params: { id: post.id } }"
        class="voice-action"
        data-pet-avoid
      >
        阅读分享 <Icon name="arrow" :size="16" />
      </RouterLink>
      <p v-else-if="isExample" class="voice-example-note">
        <Icon name="knowledge" :size="18" /> 情境示例，昵称为化名。
      </p>
      <button v-else type="button" class="voice-action" data-pet-avoid @click="emit('discuss')">
        <Icon name="knowledge" :size="18" /> 参与讨论
      </button>
    </footer>
    <img
      v-if="illustration"
      class="voice-illustration"
      :src="illustration"
      alt=""
      width="108"
      height="84"
      loading="lazy"
    />
  </article>
</template>

<style scoped>
.knowledge-voice {
  --voice-paper: #fdf4e9;
  --voice-accent: #f3e5d6;
  --voice-ink: #68452e;
  display: grid;
  min-width: 0;
  border: 1px solid var(--voice-accent);
  border-radius: 14px;
  background: var(--voice-paper);
}
.voice-sage {
  --voice-paper: #f5f7ee;
  --voice-accent: #e7ede1;
  --voice-ink: #405b44;
}
.voice-honey {
  --voice-paper: #fdf6e6;
  --voice-accent: #f4e9cd;
  --voice-ink: #614b23;
}
.voice-lilac {
  --voice-paper: #faf2f4;
  --voice-accent: #eee3e9;
  --voice-ink: #684355;
}
.voice-byline {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.voice-avatar {
  display: grid;
  place-items: center;
  flex: 0 0 32px;
  height: 32px;
  color: var(--voice-ink);
  background: var(--voice-accent);
  border-radius: 50%;
  font-weight: 750;
  font-size: 15px;
}
.voice-author {
  display: grid;
  flex: 1 1 auto;
  min-width: 0;
  gap: 1px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.voice-author strong {
  font-size: 15px;
  color: var(--fg);
}
.voice-author :is(time, span) {
  color: var(--muted);
  font-size: 13px;
}
.voice-topic {
  flex: 0 0 auto;
  padding: 3px 10px;
  color: var(--voice-ink);
  font-size: 13px;
  font-weight: 620;
  border-radius: 999px;
  background: var(--voice-accent);
}
.voice-title {
  margin: 7px 0 0;
  font-size: clamp(17px, 2vw, 20px);
  line-height: 1.4;
  color: var(--primary-strong);
  overflow-wrap: anywhere;
}
.voice-title a {
  color: inherit;
  text-decoration: none;
  text-underline-offset: 4px;
}
.voice-title a:hover {
  text-decoration: underline;
}
.voice-text {
  color: var(--fg-soft);
  font-size: 15px;
  line-height: 1.78;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.voice-text p {
  margin: 0;
  max-width: 42em;
}
.voice-text p + p {
  margin-top: 6px;
}
.voice-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}
.voice-action {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  gap: 7px;
  color: var(--primary-strong);
  font-size: 14px;
  font-weight: 660;
  text-underline-offset: 4px;
}
.voice-action:where(button) {
  border: 1px solid var(--primary-line);
  background: var(--primary-fill);
  padding: 7px 14px;
}
.voice-action:where(button):hover {
  background: var(--primary-hover);
}
.voice-title a:focus-visible,
.voice-action:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 3px;
  box-shadow: none;
}
.voice-feed {
  padding: clamp(11px, 1.65vw, 15px) clamp(12px, 2vw, 20px) 6px;
  column-gap: clamp(11px, 2vw, 18px);
}
.voice-feed .voice-author {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
}
.voice-feed .voice-title {
  color: var(--voice-ink);
}
.voice-feed .voice-text {
  margin-top: 4px;
  font-size: 14px;
  line-height: 1.62;
}
.voice-feed .voice-text p {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.voice-feed .voice-footer {
  justify-content: flex-start;
}
.voice-feed .voice-action {
  min-height: 40px;
  gap: 4px;
  color: var(--voice-ink);
  font-size: 13px;
  text-decoration: none;
}
.voice-feed .voice-action:hover {
  text-decoration: underline;
}
.voice-illustrated {
  grid-template-columns: minmax(0, 1fr) clamp(74px, 10vw, 108px);
  grid-template-areas: 'head art' 'preview art' 'link art';
}
.voice-illustrated .voice-header {
  grid-area: head;
}
.voice-illustrated .voice-text {
  grid-area: preview;
}
.voice-illustrated .voice-footer {
  grid-area: link;
}
.voice-illustration {
  grid-area: art;
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1.28;
  margin-block-end: 5px;
  align-self: center;
  border-radius: 10px;
  object-fit: cover;
}
.voice-detail {
  overflow: hidden;
  background: color-mix(in srgb, var(--voice-paper) 44%, var(--card));
}
.voice-detail .voice-header {
  background: var(--voice-paper);
  padding: clamp(22px, 4vw, 41px);
}
.voice-detail .voice-avatar {
  flex-basis: 52px;
  height: 52px;
}
.voice-detail .voice-topic {
  background: var(--card);
}
.voice-detail .voice-title {
  max-width: 27em;
  margin-top: clamp(15px, 3vw, 24px);
  font-size: clamp(23px, 4vw, 36px);
  text-wrap: pretty;
}
.voice-detail .voice-text {
  padding: clamp(21px, 4vw, 42px);
  color: var(--fg);
  font-size: clamp(16px, 1.8vw, 18px);
  line-height: 1.84;
}
.voice-detail .voice-text p {
  max-width: 38em;
}
.voice-detail .voice-text p + p {
  margin-top: 16px;
}
.voice-detail .voice-footer {
  padding: 12px clamp(22px, 4vw, 41px);
  border-top: 1px solid var(--voice-accent);
}
.voice-example-note {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 7px;
  margin: 0;
  color: var(--muted);
  font-size: 14px;
}
.voice-example-note svg {
  flex: 0 0 auto;
  color: var(--voice-ink);
}
@media (max-width: 430px) {
  .voice-feed .voice-byline {
    gap: 6px;
  }
  .voice-feed .voice-avatar {
    flex-basis: 29px;
    height: 29px;
  }
  .voice-detail .voice-avatar {
    flex-basis: 37px;
    height: 37px;
  }
  .voice-feed .voice-author strong {
    font-size: 14px;
  }
  .voice-topic {
    padding-inline: 7px;
    font-size: 12px;
  }
  .voice-illustrated {
    grid-template-columns: minmax(0, 1fr) 63px;
    grid-template-areas: 'head head' 'preview art' 'link art';
  }
}
</style>
