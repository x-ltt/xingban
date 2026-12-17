<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/** 计划版本历史：旧版本、旧报告可回看；可切回旧版本查看（不改变当前执行版本）。 */
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import Panel from '../ui/Panel.vue';

const store = useDemo();
const viewing = ref<number>(store.plan.version);

function versionData(v: number) {
  return store.planById(v);
}
</script>

<template>
  <div class="page-head">
    <BackButton to="/plan">回孩子的支持计划</BackButton>
    <h1>计划版本</h1>
    <p class="muted">每次调整生成一版，旧版本与旧报告保留可回看。查看历史版本不会改变当前执行版本。</p>
  </div>

  <Panel title="版本列表" description="形成日期、变化理由、引用来源与步骤安排。">
    <ul class="ver-list">
      <li
        v-for="v in [...store.planVersions].reverse()"
        :key="v.version"
        :class="{ current: v.version === store.currentPlanVersion }"
      >
        <div class="row between" style="align-items: flex-start">
          <div>
            <strong>V{{ v.version }}</strong>
            <span v-if="v.version === store.currentPlanVersion" class="badge ok" style="margin-left: 6px"
              >当前执行版本</span
            >
            <span v-else class="badge" style="margin-left: 6px">历史版本</span>
          </div>
          <button type="button" class="small" @click="viewing = v.version">查看详情</button>
        </div>
        <p class="small" style="margin: 4px 0 0">{{ v.reason }}</p>
        <p class="small muted" style="margin: 2px 0 0">
          {{ v.formedAt }} · 目标 {{ v.goals.length }} 个 · 引用 {{ v.fromReportId || '无' }}
        </p>
        <p class="small muted" style="margin: 2px 0 0">步骤：{{ v.packingSteps.join(' → ') }}</p>
      </li>
    </ul>
  </Panel>

  <Panel
    v-if="versionData(viewing)"
    :title="'V' + viewing + ' 的目标与步骤'"
    description="只读查看；不改变当前执行版本。"
  >
    <table class="data">
      <thead>
        <tr>
          <th>目标</th>
          <th>可观察行动</th>
          <th>支持条件</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="g in versionData(viewing)!.goals" :key="g.id">
          <td class="small">
            {{ g.code }}<br /><span class="muted">{{ g.title }}</span>
          </td>
          <td class="small">{{ g.observable }}</td>
          <td class="small">{{ g.supports }}</td>
        </tr>
      </tbody>
    </table>
    <p class="small" style="margin-top: 10px">
      <strong>出门准备步骤：</strong>{{ versionData(viewing)!.packingSteps.join(' → ') }}
    </p>
    <p v-if="versionData(viewing)!.fromReportId" class="small muted">
      本版引用的回顾报告：{{ versionData(viewing)!.fromReportId }}
    </p>
  </Panel>

  <Panel title="已形成的报告" description="报告是快照：之后修改计划不会改写已形成的报告。">
    <ul class="plain">
      <li v-for="r in store.reports" :key="r.id">
        <div class="row between">
          <span class="small">{{ r.kind }} v{{ r.version }} · {{ r.formedAt }}</span>
          <span class="badge" :class="r.status === 'formed' ? 'ok' : r.status === 'superseded' ? 'warn' : ''">
            {{ r.status === 'formed' ? '当前' : r.status === 'superseded' ? '已被接续' : '草稿' }}
          </span>
        </div>
        <p class="small muted" style="margin: 2px 0 0">{{ r.id }} · {{ r.preparedBy }}</p>
      </li>
      <li v-if="!store.reports.length" class="small muted">还没有形成过任何报告版本。</li>
    </ul>
  </Panel>

  <div class="row">
    <RouterLink to="/plan/report-r2" class="btn" style="text-decoration: none">查看计划报告</RouterLink>
  </div>
</template>

<style scoped>
.ver-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--sp-3);
}
.ver-list > li {
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  padding: var(--sp-3);
}
.ver-list > li.current {
  border-color: var(--primary-line);
  background: var(--primary-tint);
}
</style>
