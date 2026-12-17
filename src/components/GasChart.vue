<script setup lang="ts">
/**
 * 单个目标的 GAS 回顾图。
 * −2 至 +2 五个等级位置；有资料时分别显示起点与本次；无资料不画在最低级。
 * 不合计不同目标，不算综合 T 分，不把等级差当等距改善。
 */
import { computed } from 'vue';
import { gasPosition } from '../lib/charts';

const props = defineProps<{
  goalCode: string;
  goalTitle: string;
  definitions: { level: number; text: string }[] | null;
  baseline: number | null;
  current: number | null;
  /** 无资料原因 */
  unavailableReason?: string;
  evidence?: string;
}>();

const positions = computed(() => ({
  base: gasPosition(props.baseline),
  cur: gasPosition(props.current),
}));

const LEVELS = [-2, -1, 0, 1, 2];
</script>

<template>
  <figure class="gas">
    <figcaption class="small muted">等级 0 表示这个目标事先约定的表现。</figcaption>

    <p v-if="!definitions" class="small muted" style="margin-top: 8px">这个目标可以结合生活观察回顾。</p>

    <template v-else>
      <p v-if="baseline === null || current === null" class="alert info" style="margin-top: 8px">
        {{ unavailableReason || '以下是为这个目标约定的表现。' }}
      </p>

      <div
        v-else
        class="gas-track"
        role="img"
        :aria-label="`${goalCode} 起点等级 ${baseline}，本次等级 ${current}`"
      >
        <div class="gas-axis">
          <span
            v-for="l in LEVELS"
            :key="l"
            class="gas-tick"
            :class="{ zero: l === 0 }"
            :style="{ left: gasPosition(l) + '%' }"
            >{{ l > 0 ? '+' + l : l }}</span
          >
        </div>
        <div class="gas-line">
          <span class="gas-mark base" :style="{ left: positions.base + '%' }">
            <span class="gas-dot" />
            <span class="gas-label">起点 {{ baseline > 0 ? '+' + baseline : baseline }}</span>
          </span>
          <span class="gas-mark cur" :style="{ left: positions.cur + '%' }">
            <span class="gas-dot" />
            <span class="gas-label">本次 {{ current > 0 ? '+' + current : current }}</span>
          </span>
        </div>
      </div>

      <p v-if="evidence" class="small" style="margin-top: 8px">依据：{{ evidence }}</p>

      <details class="gas-defs">
        <summary class="small">五级表现定义（实施前约定，回顾时未修改）</summary>
        <table class="data">
          <thead>
            <tr>
              <th style="width: 64px">等级</th>
              <th>可观察表现</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in definitions" :key="d.level">
              <td>
                <strong>{{ d.level > 0 ? '+' + d.level : d.level }}</strong>
              </td>
              <td>{{ d.text }}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </template>
  </figure>
</template>

<style scoped>
.gas {
  margin: 0;
}
.gas-track {
  margin: var(--sp-4) 0 var(--sp-2);
  padding-inline: 26px;
}
.gas-axis {
  position: relative;
  height: 1.6em;
  font-size: var(--fs-xs);
  color: var(--muted);
}
.gas-tick {
  position: absolute;
  transform: translateX(-50%);
}
.gas-tick.zero {
  color: var(--primary-strong);
  font-weight: 700;
}
.gas-line {
  position: relative;
  min-height: calc(4em + 10px);
  margin-top: 4px;
  border-radius: 6px;
  background: var(--bg-sunk);
  border: 1px solid var(--border);
}
.gas-mark {
  position: absolute;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}
.gas-mark.base {
  top: 4px;
  flex-direction: column-reverse;
}
.gas-mark.cur {
  bottom: 4px;
}
.gas-dot {
  width: 11px;
  height: 11px;
  border: 2px solid var(--primary-strong);
}
.base .gas-dot {
  border-radius: 50%;
  background: var(--card);
}
.cur .gas-dot {
  border-radius: 2px;
  background: var(--primary-strong);
  transform: rotate(45deg);
}
.gas-label {
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  color: var(--fg-soft);
}
.gas-defs {
  margin-top: var(--sp-2);
}
.gas-defs summary {
  cursor: pointer;
  color: var(--primary);
}
</style>
