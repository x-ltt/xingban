<script setup lang="ts">
/**
 * 报告通用外壳（R06）。
 * 标题、元信息、导出与打印都读取同一个 view model；
 * 正文由父页面渲染，但父页面也只用这个 view。
 */
import { computed, onMounted, onBeforeUnmount } from 'vue';
import { useDemo } from '../stores/demo';
import { reportJsonOf, type ReportView } from '../lib/reportView';
import { installPrintHooks, printWithDetails } from '../lib/printPrep';
import { TOOLS } from '../data/tools';

const props = defineProps<{
  view: ReportView;
  title: string;
  subtitle: string;
  dataLabel?: string;
  conciseHeader?: boolean;
  /** 可选的版本列表：用于切换到历史版本 */
  versions?: { id: string; version: number; formedAt: string; status: string }[];
  selectedId?: string;
}>();

const emit = defineEmits<{ (e: 'select', id: string): void }>();

const store = useDemo();
const currentReportLabels: Record<ReportView['kind'], string> = {
  R1: '最新评估',
  R2: '当前计划',
  R3: '当前回顾',
};

const selectedTools = computed(() => {
  const selection = props.view.body.toolSelectionSnapshot as { tools?: string[] } | undefined;
  return Array.isArray(selection?.tools)
    ? selection.tools.map((id) => TOOLS.find((tool) => tool.id === id)?.name ?? id)
    : [];
});

/** R17：打印前展开所有折叠正文，打印后恢复 */
function onPrint() {
  void printWithDetails();
}

let disposePrintHooks: (() => void) | null = null;
onMounted(() => {
  disposePrintHooks = installPrintHooks();
});
onBeforeUnmount(() => {
  if (disposePrintHooks) disposePrintHooks();
});

function onDownload() {
  const text = reportJsonOf(props.view);
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const label =
    props.view.body.simulated === true ? '模拟示例' : props.view.isDraft ? '草稿' : 'v' + props.view.version;
  a.download = `童屿同行-演示-${props.view.kind}-${label}-${props.view.childCode}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** 保存失败时的显式提示：不能打印成"已保存" */
const saveBlocked = computed(() => store.saveState.status === 'failed');
</script>

<template>
  <article class="report">
    <header class="report-head">
      <div class="row between report-title">
        <div>
          <h1>{{ title }}</h1>
          <p class="muted">{{ subtitle }}</p>
          <div class="row report-status">
            <span class="badge">{{ dataLabel || '体验档案' }}</span>
            <span v-if="conciseHeader" class="small muted">
              {{ view.fromSnapshot ? '第 ' + view.version + ' 版' : currentReportLabels[view.kind] }}
              · 资料截至 {{ view.dataCutoff }}
            </span>
            <span v-else class="small muted"
              >{{ view.statusText }}<template v-if="!view.isDraft"> · v{{ view.version }}</template></span
            >
          </div>
        </div>
        <div class="no-print row report-actions" data-pet-avoid>
          <button type="button" class="primary" @click="onPrint">打印 / 另存为 PDF</button>
          <button type="button" @click="onDownload">下载报告数据</button>
        </div>
      </div>

      <!-- 版本切换：历史报告可选定并读到冻结内容 -->
      <div
        v-if="versions && versions.length > 0 && (versions.length > 1 || !selectedId)"
        class="no-print version-switch"
      >
        <label for="ver-select">查看版本</label>
        <select
          id="ver-select"
          :value="selectedId"
          @change="emit('select', ($event.target as HTMLSelectElement).value)"
        >
          <option v-if="view.kind === 'R1' || !selectedId" value="">
            {{ view.kind === 'R1' ? '最新评估内容' : '最新内容' }}
          </option>
          <option v-for="v in versions" :key="v.id" :value="v.id">
            v{{ v.version }} · {{ v.formedAt }} ·
            {{ v.status === 'formed' ? '当前' : v.status === 'superseded' ? '已被接续' : '草稿' }}
          </option>
        </select>
      </div>

      <details v-if="!conciseHeader" class="report-selection">
        <summary>报告编号、日期与整理者</summary>
        <div class="report-meta">
          <div>
            <span class="k">报告编号</span><span class="v">{{ view.reportId }}</span>
          </div>
          <div>
            <span class="k">版本</span
            ><span class="v">{{ view.isDraft ? '整理中' : 'v' + view.version }}</span>
          </div>
          <div>
            <span class="k">状态</span><span class="v">{{ view.statusText }}</span>
          </div>
          <div>
            <span class="k">儿童代号</span><span class="v">{{ view.childCode }}</span>
          </div>
          <div>
            <span class="k">资料截止</span><span class="v">{{ view.dataCutoff }}</span>
          </div>
          <div>
            <span class="k">形成日期</span><span class="v">{{ view.formedAt }}</span>
          </div>
          <div>
            <span class="k">整理者</span><span class="v">{{ view.preparedBy }}</span>
          </div>
        </div>
      </details>

      <details v-if="!conciseHeader && selectedTools.length" class="report-selection">
        <summary>这份报告记录的工具选择</summary>
        <ul class="plain">
          <li v-for="name in selectedTools" :key="name">{{ name }}</li>
        </ul>
      </details>

      <p v-if="saveBlocked" class="alert danger no-print" style="margin-top: 8px">
        本地保存当前失败：{{ store.saveState.error }}
        在保存恢复前，本报告不会被标记为已形成版本。
      </p>
    </header>

    <slot />

    <footer class="report-foot small muted">
      <img src="/brand/xingban-milky-yellow.png" alt="" width="28" height="28" />
      <span>童屿同行 · 合成演示</span>
    </footer>
  </article>
</template>

<style scoped>
.report {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: clamp(var(--sp-3), 3vw, var(--sp-6));
  overflow-wrap: anywhere;
}
.report-head {
  border-bottom: 1px solid var(--border);
  padding-bottom: var(--sp-4);
  margin-bottom: var(--sp-5);
}
.report-title {
  align-items: flex-start;
}
.report-title > div {
  min-width: 0;
}
.report-title .muted {
  max-width: 52ch;
  margin-bottom: var(--sp-2);
}
.report-head h1 {
  font-size: clamp(22px, 3vw, 30px);
  margin: 0 0 6px;
}
.report-head .badge {
  background: var(--primary-tint);
  color: var(--primary-strong);
}
.report-status {
  gap: var(--sp-2);
}
.report-actions {
  gap: var(--sp-2);
}
.report-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 124px), 1fr));
  gap: var(--sp-3) var(--sp-4);
  margin: var(--sp-2) 0 0;
  padding: var(--sp-3) var(--sp-4);
  background: var(--bg-sunk);
  border-radius: var(--r-sm);
}
.report-meta .k {
  display: block;
  font-size: 12px;
  color: var(--muted);
}
.report-meta .v {
  display: block;
  font-size: var(--fs-sm);
  font-weight: 600;
  margin-top: 2px;
}
.version-switch {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  flex-wrap: wrap;
  margin: var(--sp-3) 0;
  padding: var(--sp-2) var(--sp-3);
  background: var(--bg-sunk);
  border-radius: var(--r-sm);
}
.version-switch label {
  margin: 0;
  font-size: var(--fs-xs);
}
.version-switch select {
  width: auto;
  min-width: min(100%, 220px);
  max-width: 100%;
}
.report-foot {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  border-top: 1px solid var(--border);
  margin-top: var(--sp-5);
  padding-top: var(--sp-3);
}
.report-selection {
  margin-top: var(--sp-2);
  font-size: var(--fs-sm);
}
.report-selection summary {
  width: fit-content;
  min-height: 44px;
  padding-block: var(--sp-2);
  cursor: pointer;
  color: var(--primary-strong);
}
.report :deep(.sec) {
  margin-bottom: var(--sp-6);
}
.report :deep(.sec > h2) {
  font-size: 20px;
  margin-bottom: var(--sp-3);
  padding-bottom: var(--sp-2);
  border-bottom: 1px solid var(--border);
}
.report :deep(details.sec > summary) {
  padding-bottom: var(--sp-2);
  border-bottom: 1px solid var(--border);
  color: var(--primary-strong);
  cursor: pointer;
  font-weight: 600;
}

@media print {
  .report {
    --card: #fff;
    --bg: #fff;
    --bg-sunk: #fff;
    --fg: #252525;
    --fg-soft: #363636;
    --muted: #4a4a4a;
    --border: #c9c5be;
    --primary: #463a30;
    --primary-strong: #332a24;
    --primary-tint: #fff;
    --primary-fill: #fff;
    --ok-tint: #fff;
    --warn-tint: #fff;
    --info-tint: #fff;
    --danger-tint: #fff;
    border: none;
    border-radius: 0;
    padding: 0;
  }
  .report-head h1 {
    font-size: 22px;
  }
}
</style>
