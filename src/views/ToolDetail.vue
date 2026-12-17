<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import { cardOf, PARENT_TOOL_LINKS } from '../data/toolCatalog';
import { kindlFormForAge } from '../data/kindl';
import { canRecordToolResult } from '../data/tools';
import Icon from '../ui/Icon.vue';

const route = useRoute();
const store = useDemo();
const toolId = computed(() => String(route.params.id || ''));
const card = computed(() => cardOf(toolId.value));
const selected = computed(() => store.selectedTools.includes(toolId.value));
const onlineForm = computed(() =>
  card.value?.canAnswerInline ? kindlFormForAge(store.child.age) : undefined,
);
const official = computed(() => PARENT_TOOL_LINKS[toolId.value]);
</script>

<template>
  <div class="tool-detail">
    <BackButton :to="{ name: 'tools' }">问卷与观察</BackButton>
    <h1 v-if="!card">找不到这个工具</h1>
    <template v-else>
      <header class="tool-cover">
        <h1>{{ card.tool.name }}</h1>
        <p v-if="card.tool.fullName !== card.tool.name" class="tool-full-name">{{ card.tool.fullName }}</p>
        <p>{{ card.summary }}</p>
        <div class="tool-buttons">
          <RouterLink
            v-if="onlineForm"
            :to="{ name: 'tool-fill', params: { id: toolId } }"
            class="btn primary"
            data-pet-avoid
          >
            {{ store.assessmentDrafts[onlineForm.id] ? '继续填写' : '看题目并填写' }}
            <Icon name="arrow" :size="18" />
          </RouterLink>
          <a
            v-else-if="official"
            :href="official.href"
            class="btn primary"
            target="_blank"
            rel="noopener noreferrer"
            data-pet-avoid
          >
            {{ official.label }} <span aria-hidden="true">↗</span>
          </a>
          <RouterLink v-else-if="toolId === 'T09'" to="/plan" class="btn primary" data-pet-avoid
            >查看支持计划</RouterLink
          >
          <RouterLink v-else-if="toolId === 'X01'" to="/records/new" class="btn primary" data-pet-avoid
            >记一次日常观察</RouterLink
          >
          <a
            v-else-if="card.tool.sourceUrl"
            :href="card.tool.sourceUrl"
            class="btn"
            target="_blank"
            rel="noopener noreferrer"
          >
            查看原始资料 <span aria-hidden="true">↗</span>
          </a>
          <RouterLink
            v-if="canRecordToolResult(card.tool)"
            :to="{ name: 'tool-result', params: { id: toolId }, query: { from: 'detail' } }"
            class="btn"
            data-pet-avoid
          >
            录入已有结果
          </RouterLink>
          <button type="button" :aria-pressed="selected" @click="store.toggleTool(toolId)">
            {{ selected ? '已收藏' : '收藏工具' }}
          </button>
        </div>
      </header>

      <section class="tool-fit" aria-labelledby="tool-fit-heading">
        <h2 id="tool-fit-heading">适用情况</h2>
        <dl>
          <div>
            <dt>适合谁</dt>
            <dd>{{ card.whoFor }}</dd>
            <dd v-if="card.tool.ageFit !== card.whoFor">{{ card.tool.ageFit }}</dd>
          </div>
          <div>
            <dt>谁来填写</dt>
            <dd>{{ card.tool.informant }}</dd>
          </div>
          <div>
            <dt>能了解什么</dt>
            <dd>{{ card.tool.yields }}</dd>
          </div>
        </dl>
        <p v-if="onlineForm" class="small tool-next">
          共 {{ onlineForm.items.length }} 题。填完会自动计分，结果可以在评估报告里查看。
        </p>
      </section>

      <details class="tool-sources">
        <summary>版本与资料来源</summary>
        <p>{{ card.tool.version }}</p>
        <p v-if="card.tool.sourceUrl">
          <a :href="card.tool.sourceUrl" target="_blank" rel="noopener noreferrer">{{ card.tool.source }}</a>
        </p>
        <p v-else>{{ card.tool.source }}</p>
      </details>
    </template>
  </div>
</template>

<style scoped>
.tool-detail {
  max-width: 790px;
  display: grid;
  gap: 14px;
}
.tool-cover,
.tool-fit,
.tool-sources {
  border: 1px solid var(--border);
  border-radius: var(--r-md);
}
.tool-cover {
  padding: clamp(17px, 3vw, 28px);
  background: #faecd1;
}
.tool-cover h1 {
  margin: 0;
}
.tool-cover p {
  margin: 7px 0 0;
  color: #634a34;
}
.tool-full-name {
  font-size: var(--fs-sm);
}
.tool-buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-top: 15px;
}
.tool-buttons .btn {
  display: inline-flex;
  gap: 7px;
  align-items: center;
}
.tool-buttons [aria-pressed='true'] {
  background: #fff4d9;
  color: #6c4728;
}
.tool-fit {
  padding: clamp(14px, 2vw, 21px);
  background: var(--card);
}
.tool-fit h2 {
  margin: 0 0 12px;
}
.tool-fit dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}
.tool-fit dl > div {
  background: #f8efe2;
  padding: 11px 13px;
  border-radius: 9px;
}
.tool-fit dl > div:nth-child(2) {
  background: #f9ede5;
}
.tool-fit dl > div:last-child {
  grid-column: 1 / -1;
  background: #f0f1e3;
}
.tool-fit dt {
  font-weight: 700;
}
.tool-fit dd {
  margin: 4px 0 0;
  color: var(--fg-soft);
  overflow-wrap: anywhere;
}
.tool-next {
  margin: 11px 0 0;
  color: var(--fg-soft);
}
.tool-sources {
  padding: 0 14px;
  background: var(--card);
}
.tool-sources summary {
  width: fit-content;
  min-height: 44px;
  padding: 10px 0;
  cursor: pointer;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
}
.tool-sources p {
  margin: 0 0 10px;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  overflow-wrap: anywhere;
}
@media (max-width: 480px) {
  .tool-fit dl {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
