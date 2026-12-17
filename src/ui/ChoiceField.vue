<script setup lang="ts">
/**
 * 选择器：一组互斥选项，键盘与读屏友好。
 *
 * 为什么不用原生 <select>：这些选项只有 2—3 个，展开下拉既多一次点击，
 * 又看不出所有选项的区别；用一排按钮可以一眼看全、一次点中。
 * 需要真正下拉语义的地方仍然用 <select>（例如提醒分钟数是 6 档数值）。
 */
import { computed } from 'vue';

interface Option {
  value: string;
  label: string;
  hint?: string;
}

const props = withDefaults(
  defineProps<{
    label: string;
    description?: string;
    options: Option[];
    modelValue: string;
    hint?: string;
    /** 与 label 关联的 DOM id，供设置页内搜索跳转使用 */
    anchor?: string;
  }>(),
  { description: '', hint: '', anchor: '' },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const fieldId = computed(() => props.anchor || `choice-${props.label}`);
const labelId = `${fieldId}-label`;
const hintId = `${fieldId}-hint`;

function choose(value: string) {
  if (value !== props.modelValue) emit('update:modelValue', value);
}
</script>

<template>
  <div :id="fieldId" class="field choice-field" tabindex="-1">
    <div :id="labelId" class="choice-label">{{ label }}</div>
    <p v-if="description" class="muted small choice-desc">{{ description }}</p>
    <div
      class="chip-row"
      role="group"
      :aria-labelledby="labelId"
      :aria-describedby="hint ? hintId : undefined"
    >
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        class="chip"
        :aria-pressed="modelValue === option.value"
        @click="choose(option.value)"
      >
        {{ option.label }}
      </button>
    </div>
    <p v-if="hint" :id="hintId" class="hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.choice-field {
  scroll-margin-top: 24px;
}
.choice-field:focus {
  outline: none;
}
.choice-field:focus-visible {
  box-shadow: var(--focus);
  border-radius: var(--r-sm);
}
.choice-label {
  font-size: var(--fs-sm);
  font-weight: 600;
  margin-bottom: var(--sp-1);
}
.choice-desc {
  margin-bottom: var(--sp-2);
}
.chip[aria-pressed='true']::before {
  content: '✓';
  margin-inline-end: 6px;
  font-weight: 700;
}
</style>
