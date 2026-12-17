<script setup lang="ts">
/**
 * 九领域资料概览（第二批四·C 修订）。
 *
 * 不再用 0%/52%/100% 的条长暗示"资料完整度评分"——那把资料情况画成了分值。
 * 改为明确的文字状态 + 中性措辞：
 *  - known      → 已有内容
 *  - partial    → 有一些内容
 *  - gap        → 暂未记录（不是失败，也不是零分）
 * 未选择的领域用"按需要了解"，不显示成待完成清单。
 */
import { computed } from 'vue';
import type { DomainRow } from '../lib/charts';

const props = defineProps<{ rows: DomainRow[] }>();
const recorded = computed(() => props.rows.filter((row) => row.status !== 'gap'));
const optional = computed(() => props.rows.filter((row) => row.status === 'gap'));

const TEXT: Record<DomainRow['status'], string> = {
  known: '已有内容',
  partial: '初步记录',
  gap: '按需了解',
};

const TONE: Record<DomainRow['status'], string> = {
  known: 'ok',
  partial: 'info',
  gap: '',
};
</script>

<template>
  <figure class="cov">
    <p v-if="!recorded.length" class="small muted">可以从孩子的兴趣或一件日常小事开始了解。</p>
    <ul v-else class="cov-list">
      <li v-for="r in recorded" :key="r.domain">
        <div class="cov-head">
          <span class="cov-name">{{ r.domain }}</span>
          <span class="badge" :class="TONE[r.status]">
            {{ TEXT[r.status] }}
          </span>
        </div>
        <p class="cov-summary small">{{ r.summary }}</p>
        <p v-if="r.sources.length" class="small muted">来源：{{ r.sources.join('、') }}</p>
      </li>
    </ul>
    <details v-if="optional.length" class="cov-table">
      <summary class="small">其他可按需了解的方面</summary>
      <ul class="cov-list">
        <li v-for="r in optional" :key="r.domain">
          <strong class="cov-name">{{ r.domain }}</strong>
          <p v-if="r.summary" class="cov-summary small">{{ r.summary }}</p>
          <p v-if="r.sources.length" class="small muted">来源：{{ r.sources.join('、') }}</p>
        </li>
      </ul>
    </details>
  </figure>
</template>

<style scoped>
.cov {
  margin: 0;
}
.cov-list {
  list-style: none;
  margin: var(--sp-3) 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: var(--sp-3);
}
.cov-list li {
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  padding: var(--sp-3);
  background: var(--bg);
}
.cov-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-2);
  margin-bottom: 4px;
}
.cov-name {
  font-weight: 600;
  font-size: var(--fs-sm);
}
.cov-summary {
  color: var(--fg-soft);
  margin: 0;
}
.cov-table {
  margin-top: var(--sp-2);
}
.cov-table summary {
  cursor: pointer;
  color: var(--primary);
}
@media print {
  .cov-list {
    display: block;
  }
  .cov-list li {
    background: #fff;
  }
}
</style>
