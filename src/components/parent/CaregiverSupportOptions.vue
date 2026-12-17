<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../../stores/demo';
import Icon from '../../ui/Icon.vue';

const store = useDemo();
const need = ref(store.caregiver.reflection?.need ?? '');
const action = ref(store.caregiver.reflection?.action ?? '');
const message = ref('');
const failed = ref(false);
const goal = computed(() => store.plan.goals.find((item) => item.state === 'active'));
const requests = [
  {
    id: 'family',
    title: '请家人搭把手',
    situation: '明早出门前，一起装书包',
    icon: 'collab',
    button: '复制给家人的话',
    text: '明早出门前，你能陪孩子看清单装书包吗？东西我会先放在桌上。孩子卡住时，可以指一下下一件。',
  },
  {
    id: 'teacher',
    title: '跟老师商量一下',
    situation: '体育课临时换了地方',
    icon: 'knowledge',
    button: '复制给老师的话',
    text: '老师您好，体育课换场地时，能请您先告诉孩子新地点，再指一下入口吗？孩子想在门口先看看时，也请给一点时间。我们先试一次，谢谢您！',
  },
] as const;
type CopyTarget = (typeof requests)[number]['id'] | 'draft';
const copyFeedback = ref<{ target: CopyTarget; message: string; failed: boolean } | null>(null);
const copying = ref(false);

watch(action, () => {
  if (copyFeedback.value?.target === 'draft') copyFeedback.value = null;
});

function save() {
  if (!need.value.trim() && !action.value.trim()) return;
  const ok = store.saveCaregiver({
    reflection: { need: need.value.trim(), action: action.value.trim(), updatedAt: new Date().toISOString() },
  });
  failed.value = !ok;
  message.value = ok ? '分担小计划已保存。' : '这次没有存上，可以再试一次。';
}

async function copyRequest(target: CopyTarget, text: string) {
  const content = text.trim();
  if (!content || copying.value) return;
  copying.value = true;
  try {
    await navigator.clipboard.writeText(content);
    copyFeedback.value = { target, message: '已复制，可以粘贴了。', failed: false };
  } catch {
    copyFeedback.value = { target, message: '可以长按或选中上面的文字复制。', failed: true };
  } finally {
    copying.value = false;
  }
}
</script>

<template>
  <div class="support-options">
    <section class="request-templates" aria-label="可以直接复制的话">
      <section
        v-for="request in requests"
        :key="request.id"
        class="request-template"
        :data-recipient="request.id"
        :aria-labelledby="`support-request-${request.id}`"
      >
        <header class="request-heading">
          <span class="request-icon"><Icon :name="request.icon" :size="22" /></span>
          <div>
            <h2 :id="`support-request-${request.id}`">{{ request.title }}</h2>
            <p>{{ request.situation }}</p>
          </div>
        </header>
        <blockquote class="request-words" data-pet-avoid>{{ request.text }}</blockquote>
        <div class="support-actions">
          <button
            type="button"
            class="primary copy-button"
            :disabled="copying"
            data-pet-avoid
            @click="copyRequest(request.id, request.text)"
          >
            <Icon name="copy" :size="18" /> {{ request.button }}
          </button>
          <p
            class="request-feedback"
            :class="{ 'request-error': copyFeedback?.target === request.id && copyFeedback.failed }"
            role="status"
          >
            {{ copyFeedback?.target === request.id ? copyFeedback.message : '' }}
          </p>
        </div>
      </section>
    </section>

    <div class="support-school">
      <div v-if="goal?.adultResponse" class="support-plan-line">
        <h2>孩子计划里的提示</h2>
        <p>{{ goal.adultResponse }}</p>
      </div>
      <RouterLink :to="{ name: 'collaboration' }" class="support-inline" data-pet-avoid
        >打开家校社协作 <Icon name="arrow" :size="16"
      /></RouterLink>
    </div>

    <section class="support-draft" aria-labelledby="support-draft-title">
      <h2 id="support-draft-title">留一份自己的分担计划</h2>
      <form class="request-form" @submit.prevent="save">
        <div class="request-fields">
          <div class="field">
            <label for="care-need">哪件事想有人分担？</label>
            <textarea
              id="care-need"
              v-model="need"
              maxlength="400"
              placeholder="比如，早上要兼顾做早餐和装书包。"
              data-pet-avoid
            ></textarea>
          </div>
          <div class="field">
            <label for="care-action">想对谁说什么？</label>
            <textarea
              id="care-action"
              v-model="action"
              maxlength="200"
              placeholder="比如，今晚你能陪孩子收好明天要用的东西吗？"
              data-pet-avoid
            ></textarea>
          </div>
        </div>
        <div class="support-actions">
          <button type="submit" :disabled="!need.trim() && !action.trim()" data-pet-avoid>
            保存分担小计划
          </button>
          <button
            type="button"
            class="copy-button"
            :disabled="!action.trim() || copying"
            data-pet-avoid
            @click="copyRequest('draft', action)"
          >
            <Icon name="copy" :size="17" /> 复制我写的话
          </button>
          <p
            class="request-feedback"
            :class="{ 'request-error': copyFeedback?.target === 'draft' && copyFeedback.failed }"
            role="status"
          >
            {{ copyFeedback?.target === 'draft' ? copyFeedback.message : '' }}
          </p>
        </div>
        <p class="request-feedback" :class="{ 'request-error': failed }" role="status">{{ message }}</p>
      </form>
    </section>

    <section class="support-next" aria-labelledby="support-care-title">
      <h2 id="support-care-title">也照顾一下自己</h2>
      <div class="support-actions">
        <RouterLink
          :to="{ name: 'family-support', hash: '#care-week-title' }"
          class="support-inline"
          data-pet-avoid
          >回看七天节奏 <Icon name="arrow" :size="16"
        /></RouterLink>
        <RouterLink :to="{ name: 'tool-detail', params: { id: 'T08' } }" class="support-inline" data-pet-avoid
          >了解照护负担问卷 <Icon name="arrow" :size="16"
        /></RouterLink>
        <RouterLink
          :to="{ name: 'family-practice', params: { id: 'act' } }"
          class="support-inline"
          data-pet-avoid
          >很累时，怎么回应孩子 <Icon name="arrow" :size="16"
        /></RouterLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.support-options {
  display: grid;
  gap: var(--sp-5);
}
.request-templates,
.request-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-4);
}
.request-template,
.support-draft {
  min-width: 0;
  padding: clamp(16px, 2.2vw, 28px);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
}
.request-template {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}
.request-heading {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}
.request-icon {
  display: grid;
  width: 42px;
  height: 42px;
  flex: none;
  place-items: center;
  border-radius: var(--r-sm);
  background: var(--primary-tint);
  color: var(--primary);
}
.request-heading h2 {
  margin: 0;
  font-size: var(--fs-h2);
}
.request-heading p {
  margin: 3px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.request-words {
  margin: 0;
  padding: var(--sp-3) var(--sp-4);
  border-radius: var(--r-sm);
  background: #fff8e9;
  font-size: var(--fs-body);
  line-height: 1.75;
  user-select: text;
}
.request-template > .support-actions {
  margin-top: auto;
}
.support-school {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--sp-2) var(--sp-4);
}
.support-plan-line h2 {
  margin: 0 0 var(--sp-1);
  font-size: var(--fs-body);
}
.support-plan-line p {
  margin: 0;
  color: var(--fg-soft);
}
.support-draft h2,
.support-next h2 {
  margin: 0 0 var(--sp-3);
  font-size: var(--fs-h3);
}
.request-form {
  display: grid;
  gap: var(--sp-3);
}
.request-fields .field {
  min-width: 0;
  margin: 0;
}
.request-fields textarea {
  display: block;
  width: 100%;
  background: #fffdf7;
}
.support-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
.copy-button,
.support-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
}
.copy-button svg,
.support-inline svg {
  flex: none;
}
.copy-button {
  font-weight: 600;
}
.request-template .copy-button {
  font-size: var(--fs-body);
}
.support-inline {
  padding-inline: var(--sp-2);
  font-weight: 600;
}
.support-next {
  border-top: 1px solid var(--border);
  padding-block-start: var(--sp-4);
}
.request-feedback {
  margin: 0;
  color: var(--ok);
  font-size: var(--fs-sm);
}
.request-feedback:empty {
  padding: 0;
  height: 0;
}
.request-error {
  color: var(--danger);
}
@media (max-width: 740px) {
  .request-templates,
  .request-fields {
    grid-template-columns: minmax(0, 1fr);
  }
  .request-heading h2 {
    font-size: 1.25em;
  }
  .support-next .support-inline {
    padding-inline: 0;
  }
}
</style>
