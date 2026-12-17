<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { KNOWLEDGE_POST_TOPICS, publishKnowledgePost, type KnowledgePostTopic } from '../data/knowledgePosts';

const router = useRouter();
const parentsRoute = { name: 'knowledge-index', query: { tab: 'parents' } };
const nickname = ref('');
const title = ref('');
const topic = ref<KnowledgePostTopic>('生活经验');
const body = ref('');
const publishing = ref(false);
const errorMessage = ref('');
let submissionId = '';
const canPublish = computed(() => !!title.value.trim() && !!body.value.trim() && !publishing.value);

async function publish() {
  if (!canPublish.value) return;
  errorMessage.value = '';
  publishing.value = true;
  try {
    submissionId ||= crypto.randomUUID();
    const post = await publishKnowledgePost({
      nickname: nickname.value,
      title: title.value,
      topic: topic.value,
      body: body.value,
      submissionId,
    });
    await router.replace({ name: 'knowledge-post', params: { id: post.id } });
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '分享暂时无法发布，请稍后重试。';
  } finally {
    publishing.value = false;
  }
}
</script>

<template>
  <div class="compose-page">
    <BackButton class="compose-back" :to="parentsRoute">家长分享</BackButton>
    <section class="compose-paper" aria-labelledby="compose-heading">
      <header class="compose-heading">
        <h1 id="compose-heading">写一篇家长分享</h1>
        <p>记录一次你和孩子的尝试，也可以写下你还在琢磨的问题。</p>
      </header>
      <form class="compose-form" :aria-busy="publishing" @submit.prevent="publish">
        <label class="compose-wide">
          <span>文章标题</span>
          <input
            v-model="title"
            maxlength="100"
            placeholder="例如：放学进门，我们先一起找个安静角落"
            required
            :readonly="publishing"
            data-pet-avoid
          />
        </label>
        <label>
          <span>分享主题</span>
          <select v-model="topic" :disabled="publishing" data-pet-avoid>
            <option v-for="option in KNOWLEDGE_POST_TOPICS" :key="option" :value="option">
              {{ option }}
            </option>
          </select>
        </label>
        <label>
          <span>昵称 <small>选填</small></span>
          <input
            v-model="nickname"
            autocomplete="off"
            maxlength="24"
            placeholder="留空会显示「匿名家长」"
            :readonly="publishing"
            data-pet-avoid
          />
        </label>
        <label class="compose-wide">
          <span>分享内容</span>
          <textarea
            v-model="body"
            rows="8"
            maxlength="4000"
            placeholder="当时发生了什么？你们试了哪一步？孩子有什么反应？"
            required
            :readonly="publishing"
            data-pet-avoid
          ></textarea>
        </label>
        <div class="compose-meta compose-wide">
          <p>可以隐去孩子的姓名和学校。</p>
          <span>{{ body.length }} / 4000</span>
        </div>
        <p v-if="errorMessage" class="compose-error compose-wide" role="alert">{{ errorMessage }}</p>
        <div class="compose-actions compose-wide">
          <p>文章发布后可在这台电脑的星伴里查看。</p>
          <button type="submit" class="primary" :disabled="!canPublish" data-pet-avoid>
            {{ publishing ? '正在发布…' : '发布分享' }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
.compose-page {
  max-inline-size: 820px;
  margin-inline: auto;
  padding-block-end: 26px;
}
.compose-back {
  margin-block-end: 8px;
}
.compose-paper {
  overflow: hidden;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
}
.compose-heading {
  padding: clamp(22px, 5vw, 40px);
  background: var(--primary-tint);
}
.compose-heading h1 {
  margin-block-end: 9px;
  color: var(--primary-strong);
  font-family: 'Noto Serif CJK SC', 'Songti SC', SimSun, serif;
  font-size: clamp(29px, 4vw, 38px);
}
.compose-heading p {
  color: var(--fg-soft);
}
.compose-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  padding: clamp(18px, 5vw, 40px);
}
.compose-form label {
  min-width: 0;
  margin: 0;
  color: var(--fg);
  font-weight: 650;
}
.compose-form :is(input, select, textarea) {
  margin-block-start: 6px;
  background: var(--card);
  color: var(--fg);
  font-weight: 400;
  caret-color: var(--primary-strong);
}
.compose-form textarea {
  display: block;
  line-height: 1.75;
  resize: vertical;
}
.compose-form :is(input, textarea)::placeholder {
  color: var(--muted);
  opacity: 1;
}
.compose-form small {
  margin-inline-start: 4px;
  color: var(--muted);
  font-size: var(--fs-sm);
  font-weight: 400;
}
.compose-wide {
  grid-column: 1 / -1;
}
.compose-meta,
.compose-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  column-gap: 16px;
  row-gap: 8px;
  color: var(--muted);
  font-size: var(--fs-sm);
}
.compose-meta {
  margin-block-start: -10px;
}
.compose-meta span {
  font-variant-numeric: tabular-nums;
}
.compose-actions {
  padding-block-start: 14px;
  border-block-start: 1px solid var(--border);
}
.compose-actions button {
  min-inline-size: 104px;
}
.compose-meta p,
.compose-actions p,
.compose-error {
  margin: 0;
}
.compose-form .compose-error {
  color: var(--danger);
}
@media (max-width: 540px) {
  .compose-form {
    grid-template-columns: minmax(0, 1fr);
  }
  .compose-actions button {
    inline-size: 100%;
  }
}
</style>
