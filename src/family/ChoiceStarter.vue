<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';

import { initialChoice, type QuickChoice } from './choicePrompt';
const props = defineProps<{ busy: boolean }>();
const emit = defineEmits<{ show: [prompt: QuickChoice] }>();
const editing = ref(false);
const firstField = ref<HTMLInputElement>();
const changeButton = ref<HTMLButtonElement>();
const initial = initialChoice();
const question = ref(initial.question);
const left = ref(initial.answers[0]);
const right = ref(initial.answers[1]);
const error = computed(() => {
  if (![question, left, right].every((field) => field.value.trim())) return '请写下问题和两个选项。';
  const answers = [left.value.trim(), right.value.trim()];
  if (answers[0] === answers[1]) return '两个选项相同，请换一个。';
  if (answers.includes('都不选')) return '孩子随时可以选「都不选」，这里可以换个选项。';
  return '';
});

function toggleEditor() {
  editing.value = !editing.value;
  if (!editing.value) {
    question.value = initial.question;
    [left.value, right.value] = initial.answers;
  }
  nextTick(() => {
    if (editing.value) {
      firstField.value?.focus();
      firstField.value?.select();
    } else changeButton.value?.focus();
  });
}

function show() {
  if (props.busy || error.value) return;
  emit('show', { question: question.value.trim(), answers: [left.value.trim(), right.value.trim()] });
}
</script>

<template>
  <div class="starter" :class="{ editing }">
    <div class="starter-copy">
      <slot v-if="!editing" />
      <h1 tabindex="-1">让孩子选一选</h1>
      <p v-if="!editing">{{ initial.answers[0] }}，还是{{ initial.answers[1] }}？</p>
      <div v-else class="edit-prompt">
        <label
          >想问孩子什么？<input v-model="question" ref="firstField" maxlength="60" autocomplete="off"
        /></label>
        <label>第一个选项<input v-model="left" maxlength="24" autocomplete="off" /></label>
        <label>第二个选项<input v-model="right" maxlength="24" autocomplete="off" /></label>
        <p v-if="error" role="status">{{ error }}</p>
      </div>
      <div class="start-actions">
        <button class="primary" :disabled="busy || !!error" @click="show">给孩子选</button>
        <button ref="changeButton" class="ghost" :aria-expanded="editing" @click="toggleEditor">
          {{ editing ? '取消修改' : '改问题和选项' }}
        </button>
      </div>
      <p class="hint">递给孩子，点选或指给你看都可以。</p>
    </div>
  </div>
</template>

<style scoped>
.starter {
  position: relative;
  min-width: 0;
}
.starter h1 {
  font-size: clamp(1.35rem, 2.6vw, 2rem);
  line-height: 1.35;
  margin: 0;
  letter-spacing: 0.01em;
}
.starter-copy > p {
  margin: 7px 0 0;
  font-size: max(1.05rem, var(--fs-body));
  line-height: 1.55;
}
.start-actions {
  display: flex;
  align-items: center;
  gap: 6px 16px;
  flex-wrap: wrap;
  margin: 18px 0 0;
}
.start-actions .primary {
  background: #295941;
  border-color: #295941;
  color: white;
  justify-content: center;
  min-height: 48px;
  min-width: 145px;
  font-size: max(1rem, var(--fs-body));
}
.start-actions .primary:hover {
  background: #204832;
}
.start-actions .ghost {
  padding: 4px;
  font-weight: 600;
}
.starter .hint {
  font-size: var(--fs-sm);
  color: var(--fg-soft);
  margin: 10px 0 0;
}
.editing {
  max-width: 580px;
}
.edit-prompt {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 10px;
  margin-top: 10px;
}
.edit-prompt label:first-child,
.edit-prompt p {
  grid-column: 1/-1;
}
@media (max-width: 680px) {
  .start-actions {
    margin-top: 14px;
    gap: 4px 12px;
  }
  .start-actions .primary {
    min-width: 116px;
    font-size: 1rem;
  }
  .starter-copy > p {
    font-size: var(--fs-body);
    margin-top: 5px;
  }
  .starter-copy > p:not(.hint) {
    max-width: 58%;
    text-wrap: balance;
  }
  .starter .hint {
    margin-top: 5px;
    font-size: max(0.875rem, var(--fs-xs));
  }
}
@media (max-width: 360px) {
  .starter h1 {
    font-size: 1.15rem;
  }
  .starter-copy > p:not(.hint) {
    font-size: 0.89rem;
  }
  .start-actions {
    margin-top: 10px;
  }
}
</style>
