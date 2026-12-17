<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';

interface ForumComment {
  id: string;
  nickname: string;
  body: string;
  createdAt: string;
  replyTo: string | null;
  withdrawn: boolean;
}

const props = defineProps<{ articleId: string; prompt?: string }>();
const comments = ref<ForumComment[]>([]);
const ownedTokens = ref(new Map<string, string>());
const nickname = ref('');
const draft = ref('');
const draftInput = ref<HTMLTextAreaElement>();
const replyTo = ref<string | null>(null);
const loading = ref(false);
const writing = ref(false);
const readError = ref('');
const writeError = ref('');
const notice = ref('');
const tokenKey = 'xingban.knowledge.owner';
const ownedTokenPrefix = 'xingban.knowledge.comment-owner.';
const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
let ownerToken = '';
let articleVersion = 0;

const endpoint = computed(() => '/api/knowledge/discussions/' + encodeURIComponent(props.articleId));
const commentsById = computed(() => new Map(comments.value.map((comment) => [comment.id, comment])));
const replyTarget = computed(() => (replyTo.value ? commentsById.value.get(replyTo.value) : undefined));
const busy = computed(() => loading.value || writing.value);

function getOwnerToken() {
  if (ownerToken) return ownerToken;
  try {
    const saved = localStorage.getItem(tokenKey);
    if (saved && /^[a-zA-Z0-9_-]{32,128}$/.test(saved)) {
      ownerToken = saved;
      return ownerToken;
    }
  } catch {
    // The current visit can still publish and withdraw without local storage.
  }
  const secret = crypto.getRandomValues(new Uint8Array(24));
  ownerToken = Array.from(secret, (byte) => byte.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(tokenKey, ownerToken);
  } catch {
    // The token remains available for the current visit.
  }
  return ownerToken;
}

function readOwnedTokens(items: ForumComment[]) {
  try {
    for (const comment of items) {
      if (comment.withdrawn) continue;
      const token = localStorage.getItem(ownedTokenPrefix + comment.id);
      if (token) ownedTokens.value.set(comment.id, token);
    }
  } catch {
    // If storage is unavailable, keep ownership in memory for this visit.
  }
}

function rememberComment(id: string, token: string) {
  ownedTokens.value.set(id, token);
  try {
    localStorage.setItem(ownedTokenPrefix + id, token);
  } catch {
    // The comment can still be withdrawn during the current visit.
  }
}

async function request<T>(url: string, fallback: string, payload?: object): Promise<T> {
  const response = await fetch(
    url,
    payload
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      : { cache: 'no-store' },
  ).catch(() => {
    throw new Error(fallback);
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new Error(typeof result?.error === 'string' ? result.error : fallback);
  }
  return result as T;
}

async function refreshComments() {
  if (busy.value) return;
  const version = articleVersion;
  loading.value = true;
  readError.value = '';
  try {
    const result = await request<{ comments: ForumComment[] }>(
      endpoint.value,
      '留言暂时无法读取，请刷新重试。',
    );
    if (version !== articleVersion) return;
    comments.value = result.comments;
    readOwnedTokens(result.comments);
    if (replyTo.value && (!replyTarget.value || replyTarget.value.withdrawn)) replyTo.value = null;
  } catch (error) {
    if (version === articleVersion && error instanceof Error) readError.value = error.message;
  } finally {
    if (version === articleVersion) loading.value = false;
  }
}

function startReply(comment: ForumComment) {
  replyTo.value = comment.id;
  notice.value = '';
  writeError.value = '';
  void nextTick(() => draftInput.value?.focus());
}

function replyLabel(parentId: string) {
  const parent = commentsById.value.get(parentId);
  if (!parent) return '回复一条留言';
  return parent.withdrawn ? '回复一条已撤回的留言' : '回复 ' + parent.nickname;
}

async function publish() {
  const body = draft.value.trim();
  if (busy.value || !body || !nickname.value) return;
  const version = articleVersion;
  const replyId = replyTo.value;
  writing.value = true;
  writeError.value = '';
  notice.value = '';
  try {
    const token = getOwnerToken();
    const { comment } = await request<{ comment: ForumComment }>(
      endpoint.value,
      '留言暂时无法发布，请再试一次。',
      { nickname: nickname.value, body, replyTo: replyId, ownerToken: token },
    );
    rememberComment(comment.id, token);
    if (version !== articleVersion) return;
    comments.value.push(comment);
    draft.value = '';
    replyTo.value = null;
    notice.value = replyId ? '回复已发布。' : '留言已发布。';
  } catch (error) {
    if (version === articleVersion && error instanceof Error) writeError.value = error.message;
  } finally {
    if (version === articleVersion) writing.value = false;
  }
}

async function withdraw(id: string) {
  const token = ownedTokens.value.get(id);
  if (busy.value || !token) return;
  const version = articleVersion;
  writing.value = true;
  writeError.value = '';
  notice.value = '';
  try {
    const { comment } = await request<{ comment: ForumComment }>(
      endpoint.value + '/' + encodeURIComponent(id) + '/withdraw',
      '留言暂时无法撤回，请再试一次。',
      { ownerToken: token },
    );
    if (version !== articleVersion) return;
    comments.value = comments.value.map((item) => (item.id === id ? comment : item));
    if (replyTo.value === id) replyTo.value = null;
    notice.value = '留言已撤回。';
  } catch (error) {
    if (version === articleVersion && error instanceof Error) writeError.value = error.message;
  } finally {
    if (version === articleVersion) writing.value = false;
  }
}

watch(
  () => props.articleId,
  () => {
    articleVersion += 1;
    comments.value = [];
    draft.value = '';
    replyTo.value = null;
    loading.value = false;
    writing.value = false;
    writeError.value = '';
    notice.value = '';
    void refreshComments();
  },
  { immediate: true, flush: 'sync' },
);
onBeforeUnmount(() => {
  articleVersion += 1;
});
</script>

<template>
  <div class="discussion">
    <div class="discussion-heading">
      <div>
        <h2>家长讨论</h2>
        <p v-if="prompt" class="discussion-prompt">{{ prompt }}</p>
      </div>
      <button
        type="button"
        class="ghost discussion-refresh"
        :disabled="busy"
        data-pet-avoid
        @click="refreshComments"
      >
        刷新留言
      </button>
    </div>

    <div class="discussion-thread" :aria-busy="loading">
      <p v-if="readError" class="discussion-error" role="alert">{{ readError }}</p>
      <p v-else-if="loading && !comments.length" class="discussion-empty" role="status">正在读取留言…</p>
      <p v-else-if="!comments.length" class="discussion-empty">欢迎写下第一条留言，聊聊你在家试过的做法。</p>
      <ul v-if="comments.length" class="discussion-list" aria-label="家长留言">
        <li v-for="comment in comments" :key="comment.id" class="discussion-entry">
          <div class="discussion-author">
            <strong v-if="!comment.withdrawn">{{ comment.nickname }}</strong>
            <time :datetime="comment.createdAt">{{ dateFormat.format(new Date(comment.createdAt)) }}</time>
          </div>
          <p v-if="comment.replyTo" class="discussion-in-reply">{{ replyLabel(comment.replyTo) }}</p>
          <p v-if="comment.withdrawn" class="discussion-withdrawn">这条留言已撤回</p>
          <p v-else class="discussion-body">{{ comment.body }}</p>
          <div v-if="!comment.withdrawn" class="discussion-tools">
            <button type="button" class="ghost" :disabled="busy" data-pet-avoid @click="startReply(comment)">
              回复
            </button>
            <button
              v-if="ownedTokens.has(comment.id)"
              type="button"
              class="ghost"
              :disabled="busy"
              data-pet-avoid
              @click="withdraw(comment.id)"
            >
              撤回
            </button>
          </div>
        </li>
      </ul>
    </div>

    <form class="discussion-form" @submit.prevent="publish">
      <div v-if="replyTarget" class="discussion-reply-target">
        <span>{{ replyLabel(replyTarget.id) }}</span>
        <button type="button" class="ghost" :disabled="writing" data-pet-avoid @click="replyTo = null">
          取消回复
        </button>
      </div>
      <label class="discussion-nickname">
        昵称
        <input
          v-model.trim="nickname"
          type="text"
          maxlength="24"
          autocomplete="off"
          required
          :readonly="writing"
          data-pet-avoid
        />
      </label>
      <label class="discussion-message">
        留言内容
        <textarea
          ref="draftInput"
          v-model="draft"
          rows="3"
          maxlength="1000"
          required
          :readonly="writing"
          placeholder="分享一个做法、留下文章反馈，或写下你的问题。"
          data-pet-avoid
        ></textarea>
      </label>
      <p v-if="writeError" class="discussion-error" role="alert">{{ writeError }}</p>
      <p v-if="notice" class="discussion-notice" role="status">{{ notice }}</p>
      <div class="discussion-submit">
        <p>留言保存在这台设备上。</p>
        <button type="submit" class="primary" :disabled="busy || !draft.trim() || !nickname" data-pet-avoid>
          {{ replyTarget ? '发布回复' : '发布留言' }}
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.discussion {
  padding: clamp(16px, 4vw, 32px);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--card);
}
.discussion-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  column-gap: 16px;
  row-gap: 4px;
}
.discussion-heading h2 {
  font-size: 22px;
}
.discussion-prompt {
  max-width: 32em;
  margin: 7px 0 0;
  color: var(--fg-soft);
}
.discussion-refresh {
  padding-inline: 10px;
}
.discussion-thread {
  margin-top: 16px;
  border-block: 1px solid var(--border);
}
.discussion-error {
  color: var(--danger);
  font-size: var(--fs-sm);
}
.discussion-thread > .discussion-error {
  margin: 12px 0;
}
.discussion-empty {
  margin: 0;
  padding: 16px 0;
  color: var(--muted);
  font-size: var(--fs-sm);
}
.discussion-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.discussion-entry {
  padding: 14px 0;
  overflow-wrap: anywhere;
}
.discussion-entry + .discussion-entry {
  border-top: 1px solid var(--border);
}
.discussion-author {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 12px;
}
.discussion-author time {
  color: var(--muted);
  font-size: var(--fs-xs);
  font-variant-numeric: tabular-nums;
}
.discussion-in-reply {
  margin: 5px 0;
  color: var(--muted);
  font-size: var(--fs-sm);
}
.discussion-body,
.discussion-withdrawn {
  margin: 5px 0 0;
}
.discussion-body {
  white-space: pre-wrap;
}
.discussion-withdrawn {
  color: var(--muted);
  font-size: var(--fs-sm);
}
.discussion-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.discussion-tools button,
.discussion-reply-target button {
  padding: 4px 8px;
}
.discussion-form {
  display: grid;
  gap: 12px;
  padding-top: 16px;
}
.discussion-form label {
  margin: 0;
}
.discussion-form label > :is(input, textarea) {
  display: block;
  margin-top: 4px;
}
.discussion-nickname {
  max-width: 18em;
  width: 100%;
}
.discussion-reply-target {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  padding: 0 8px 0 12px;
  border-radius: var(--r-sm);
  background: var(--primary-tint);
  overflow-wrap: anywhere;
  font-size: var(--fs-sm);
}
.discussion-reply-target span {
  min-width: 0;
}
.discussion-form :is(input, textarea) {
  caret-color: var(--primary-strong);
}
.discussion-form textarea::placeholder {
  color: var(--muted);
  opacity: 1;
}
.discussion-notice {
  color: var(--ok);
  font-size: var(--fs-sm);
}
.discussion-form p {
  margin: 0;
}
.discussion-submit {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 9px 14px;
}
.discussion-submit p {
  color: var(--muted);
  font-size: var(--fs-xs);
}
@media (max-width: 480px) {
  .discussion-submit button {
    width: 100%;
  }
}
</style>
