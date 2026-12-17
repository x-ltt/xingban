<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/**
 * 账户与设置。
 *
 * 这一页只做三件事：
 * 1. 把这台设备「怎么看、怎么听、怎么看孩子和点点」的选择集中到一处；
 * 2. 每个选择都写清楚它影响什么、不影响什么，并且随时可以恢复默认；
 * 3. 数据相关操作（保存状态、占用、导出、清理）放在最后一组，删除类操作必须二次确认。
 *
 * 边界：这里改的是本机偏好，不改服务端权限、不改同意记录、
 * 也不碰观察、报告和计划版本这些业务记录。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import Panel from '../ui/Panel.vue';
import Icon from '../ui/Icon.vue';
import ChoiceField from '../ui/ChoiceField.vue';
import { downloadStateJson } from '../lib/export';
import { petUsage } from '../lib/petUsage';
import { clearLastPath, readLastPath, LAST_PATH_KEY } from '../lib/lastVisit';
import type { WritablePrefKey } from '../lib/useSettings';
import { requestReminderPreview } from '../lib/reminderPreview';
import {
  APP_VERSION,
  CONTRASTS,
  DENSITIES,
  FOCUS_RINGS,
  PALETTES,
  PET_DOCKS,
  PET_SIZES,
  REMINDER_OPTIONS,
  REMINDER_SNOOZE_MINUTES,
  SETTINGS_SECTIONS,
  SETTING_LABELS,
  STARTUP_PAGES,
  TOUCH_TARGETS,
  buildDiagnostics,
  describeSetting,
  diffFromDefaults,
  formatBytes,
  measureStorage,
  normalizeSettings,
  searchSettings,
  type PrefKey,
  type StorageUsage,
} from '../lib/settings';

const store = useDemo();

const prefs = computed(() => normalizeSettings(store.prefs));
const changed = computed(() => diffFromDefaults(prefs.value));

/* ---------------- 写入 ---------------- */

const savedNotice = ref('');
let noticeTimer: number | null = null;

function flash(text: string) {
  savedNotice.value = text;
  if (noticeTimer !== null) window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => {
    savedNotice.value = '';
  }, 2600);
}

function set(key: WritablePrefKey, value: unknown) {
  // 走统一的写入入口：写值的同时刷新占用，家长看到的大小和实际一致。
  setPrefAndMeasure(key, value);
  if (key === 'petPos') return;
  // setPref 只是把值交给 store；这里读一次保存状态，把「没保存上」如实说出来。
  if (store.saveState.status === 'failed') flash('这项没有保存成功，页面顶部有说明。');
  else flash(`已保存：${SETTING_LABELS[key]} = ${describeSetting(key, prefs.value)}`);
}

function restoreDefaults() {
  for (const key of Object.keys(SETTING_LABELS) as PrefKey[]) {
    setPrefAndMeasure(key, normalizeSettings({})[key]);
  }
  setPrefAndMeasure('petPos', null);
  flash('已恢复默认设置。观察、报告和计划没有改动。');
}

/* ---------------- 外观预览 ---------------- */

const readingScale = computed(() => prefs.value.readingScale);

/* ---------------- 声音试听 ---------------- */

const maySpeak = ref(false);
const previewNotice = ref('');
let preview: SpeechSynthesisUtterance | null = null;

function stopPreview() {
  if (!preview) return;
  preview = null;
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* 忽略 */
  }
}

function speakPreview() {
  stopPreview();
  previewNotice.value = '';
  const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis;
  const Utterance = typeof window === 'undefined' ? undefined : window.SpeechSynthesisUtterance;
  if (!synth || typeof Utterance !== 'function') {
    previewNotice.value = '这个浏览器不能朗读，可以用文字代替。';
    return;
  }
  const text = '这是一段试听。声音大小由你决定，随时可以停。';
  const utterance = new Utterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = 0.95;
  utterance.volume = prefs.value.volume;
  const voices = synth.getVoices();
  utterance.voice =
    voices.find((item) => /^zh[-_]CN$/i.test(item.lang)) ??
    voices.find((item) => /^zh/i.test(item.lang)) ??
    null;
  utterance.onend = () => {
    if (preview === utterance) preview = null;
  };
  utterance.onerror = () => {
    if (preview !== utterance) return;
    preview = null;
    previewNotice.value = '声音暂时播不出来，这不影响其他设置。';
  };
  preview = utterance;
  try {
    synth.speak(utterance);
  } catch {
    preview = null;
    previewNotice.value = '声音暂时播不出来，这不影响其他设置。';
  }
}

/* ---------------- 本机占用 ---------------- */

const usage = ref<StorageUsage>(measureStorage(null, ''));
const lastPath = ref<string | null>(null);
/** 监听保存完成的停止函数，在卸载时调用。 */
let stopWatchSave: (() => void) | null = null;

function readLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function refreshStorage() {
  const storage = readLocalStorage();
  usage.value = measureStorage(storage, 'xingban.candidate.v1');
  lastPath.value = readLastPath(storage);
}

/**
 * 占用会随每次改动变化（保存演示状态就会涨）。
 * 注意 store.setPref 的写入有 120ms 防抖：立刻测量读到的是改动之前的旧值，
 * 所以这里不主动测量，而是监听 saveState.savedAt——每次真正写成功后再量。
 */
function setPrefAndMeasure(key: WritablePrefKey, value: unknown) {
  const write = store.setPref as unknown as (k: WritablePrefKey, v: unknown) => void;
  write(key, value);
}

function forgetLastPath() {
  try {
    clearLastPath(window.localStorage);
  } catch {
    /* 忽略 */
  }
  refreshStorage();
  flash('已清除「上次停留的页面」，下次打开会回首页。');
}

/* ---------------- 导出 ---------------- */

const exported = ref(false);

function exportAll() {
  downloadStateJson(JSON.parse(store.exportSnapshot()), '童屿同行-演示状态');
  exported.value = true;
  refreshStorage();
  window.setTimeout(() => {
    exported.value = false;
  }, 3000);
}

function previewReminder() {
  requestReminderPreview();
  flash('已在页面下方显示提醒的样子，看完可以关掉。');
}

function copyDiagnostics() {
  const text = buildDiagnostics({
    prefs: prefs.value,
    usage: usage.value,
    userAgent: typeof navigator === 'undefined' ? '' : navigator.userAgent,
    href: typeof location === 'undefined' ? '' : location.origin + location.hash,
  });
  downloadStateJson({ 诊断信息: text }, '童屿同行-演示诊断');
  flash('已导出一份诊断信息（不含观察正文和密码）。');
}

/* ---------------- 确认框 ---------------- */

const confirmTitle = ref('');
const confirmBody = ref('');
const confirmAction = ref<() => void>(() => {});
const confirmOpen = ref(false);
const confirmOkText = ref('确定');
const dialogEl = ref<HTMLElement | null>(null);
const confirmButton = ref<HTMLElement | null>(null);

function askConfirm(title: string, body: string, okText: string, action: () => void) {
  confirmTitle.value = title;
  confirmBody.value = body;
  confirmOkText.value = okText;
  confirmAction.value = action;
  confirmOpen.value = true;
  nextTick(() => confirmButton.value?.focus());
}

function closeConfirm() {
  confirmOpen.value = false;
}

function runConfirm() {
  const action = confirmAction.value;
  closeConfirm();
  action();
}

function onDialogKeydown(event: KeyboardEvent) {
  if (!confirmOpen.value) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeConfirm();
    return;
  }
  if (event.key !== 'Tab') return;
  const items = Array.from(dialogEl.value?.querySelectorAll<HTMLElement>('button') || []);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function resetPreferencesConfirmed() {
  askConfirm(
    '恢复默认设置',
    '会把声音、动效、字号、配色、无障碍、点点位置这些偏好改回默认。观察、报告、计划版本和任何记录都不会被删除。',
    '恢复默认',
    restoreDefaults,
  );
}

function resetDemoConfirmed() {
  askConfirm(
    '重置为初始演示数据',
    '这会清空这台浏览器里已经填写的演示内容（观察、报告、计划版本、活动记录），恢复到初次打开的样子。此操作不能撤销，建议先导出 JSON。',
    '确认重置',
    () => {
      store.resetAll();
      refreshStorage();
      flash('已重置为本机初始演示数据。');
    },
  );
}

/* ---------------- 搜索与跳转 ---------------- */

const query = ref('');
const results = computed(() => searchSettings(query.value));
/** 搜索时收起无关分组，避免「搜了却不知道该看哪」。 */
const filtered = computed(() => {
  if (!query.value.trim()) return null;
  const ids = new Set(results.value.map((item) => item.section));
  return ids;
});

/**
 * 窄屏的分组索引是一条可横向滑动的条。
 * 滚到最右时去掉右侧渐隐，否则最后一项看起来像被截断了。
 */
const indexEl = ref<HTMLElement | null>(null);
const indexAtEnd = ref(false);

function onIndexScroll() {
  const el = indexEl.value;
  if (!el) return;
  indexAtEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
}

function jumpTo(id: string) {
  nextTick(() => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // 优先把焦点交给目标里的原生控件（滑杆、下拉框）。
    // 容器自己虽然带 tabindex="-1"，但焦点落在容器上键盘用户还得再按一次 Tab，
    // 所以只有目标本身是控件、且内部没有控件时才用容器。
    const native = 'input, select, textarea, button';
    const inner = target.querySelector<HTMLElement>(native);
    const node = inner ?? (target.matches(native) ? target : target);
    node.focus({ preventScroll: true });
  });
}

/* ---------------- 生命周期 ---------------- */

onMounted(() => {
  maySpeak.value = Boolean(
    typeof window !== 'undefined' &&
      window.speechSynthesis &&
      typeof window.SpeechSynthesisUtterance === 'function',
  );
  refreshStorage();
  document.addEventListener('keydown', onDialogKeydown);
  // store 的写入有 120ms 防抖，保存成功后会更新 savedAt；那时才是量占用的正确时机。
  stopWatchSave = watch(
    () => store.saveState.savedAt,
    () => {
      refreshStorage();
    },
  );
});

onBeforeUnmount(() => {
  stopPreview();
  stopWatchSave?.();
  document.removeEventListener('keydown', onDialogKeydown);
  if (noticeTimer !== null) window.clearTimeout(noticeTimer);
});
</script>

<template>
  <div class="page-head">
    <span class="eyebrow">账户与设置</span>
    <h1>设置</h1>
    <p class="muted">
      这里放的都是这台设备上的选择：看起来怎样、听起来怎样、点点在哪里、多久提醒一次休息。
      改的是本机偏好，不会改动孩子的观察记录、报告和计划版本，也不影响服务端的权限。
    </p>
  </div>

  <!-- 搜索 + 当前改动摘要 -->
  <section class="settings-toolbar" aria-label="设置概览">
    <div class="settings-search">
      <label for="settings-search">找一项设置</label>
      <input
        id="settings-search"
        v-model="query"
        type="search"
        placeholder="例如：字号、声音、点点、提醒、导出"
        autocomplete="off"
        aria-describedby="settings-search-hint"
      />
      <p id="settings-search-hint" class="search-hint">输入关键词，命中后可以直接跳到那一项。</p>
    </div>
    <div class="settings-summary">
      <strong v-if="changed.length">已改 {{ changed.length }} 项</strong>
      <strong v-else>全部是默认设置</strong>
      <p v-if="changed.length" class="small summary-list">
        {{ changed.map((item) => item.label + '：' + item.value).join(' · ') }}
      </p>
      <p v-else class="small">没有改动过任何一项；需要时可以随时调整。</p>
      <button type="button" class="small" :disabled="!changed.length" @click="resetPreferencesConfirmed">
        恢复默认设置
      </button>
    </div>
  </section>

  <p v-if="savedNotice" class="alert ok" role="status">{{ savedNotice }}</p>
  <p v-if="store.saveState.status === 'failed'" class="alert danger" role="alert">
    本机保存失败，刚刚的改动可能没有写进浏览器。可以在「数据与隐私」里重试保存或先导出。
  </p>

  <!-- 搜索结果 -->
  <section v-if="query.trim()" class="panel settings-results" aria-label="搜索结果">
    <h2>搜索结果（{{ results.length }}）</h2>
    <ul v-if="results.length" class="plain">
      <li v-for="item in results" :key="item.id">
        <button type="button" class="link-button" @click="jumpTo(item.id)">跳到「{{ item.label }}」</button>
        <span class="small muted"> · {{ SETTINGS_SECTIONS.find((s) => s.id === item.section)?.label }}</span>
      </li>
    </ul>
    <p v-else class="muted">没有找到。可以试试「字号」「声音」「点点」「提醒」「导出」这些词。</p>
  </section>

  <div class="settings-layout">
    <!-- 分组索引：桌面固定在左侧，手机变成可横向滚动的一排 -->
    <nav
      ref="indexEl"
      class="settings-index no-print"
      :class="{ 'at-end': indexAtEnd }"
      aria-label="设置分组"
      @scroll.passive="onIndexScroll"
    >
      <a
        v-for="section in SETTINGS_SECTIONS"
        :key="section.id"
        :href="'#' + section.id"
        class="settings-index-item"
        @click.prevent="jumpTo('sec-' + section.id)"
      >
        <Icon :name="section.icon" :size="18" />
        <span>
          <strong>{{ section.label }}</strong>
          <small>{{ section.summary }}</small>
        </span>
      </a>
    </nav>

    <div class="settings-body">
      <!-- 外观与阅读 -->
      <Panel
        v-if="!filtered || filtered.has('appearance')"
        id="sec-appearance"
        title="外观与阅读"
        description="只改颜色、间距和字号，不改变任何内容、题目或难度。"
      >
        <ChoiceField
          anchor="set-palette"
          label="界面配色"
          :options="PALETTES.map((p) => ({ value: p.value, label: p.label }))"
          :model-value="prefs.palette"
          hint="两套都在同一组暖色里，选中后立刻应用到所有页面。"
          @update:model-value="set('palette', $event)"
        />
        <div class="palette-swatches" aria-hidden="true">
          <span
            v-for="p in PALETTES"
            :key="p.value"
            class="palette-swatch"
            :class="{ active: prefs.palette === p.value }"
          >
            <i v-for="color in p.swatches" :key="color" :style="{ background: color }" />
            <em>{{ p.label }}</em>
          </span>
        </div>

        <ChoiceField
          anchor="set-density"
          label="布局疏密"
          description="阅读密度会同时影响卡片内边距和列表行高。"
          :options="DENSITIES.map((d) => ({ value: d.value, label: d.label }))"
          :model-value="prefs.density"
          @update:model-value="set('density', $event)"
        />

        <div id="set-reading-scale" class="field" tabindex="-1">
          <label for="reading-scale">正文字号</label>
          <input
            id="reading-scale"
            type="range"
            min="0.9"
            max="1.4"
            step="0.05"
            :value="readingScale"
            @input="set('readingScale', Number(($event.target as HTMLInputElement).value))"
          />
          <p class="hint">
            当前 {{ Math.round(readingScale * 100) }}%。只放大正文和说明，表格里的小字保持原尺寸，
            避免密集页面在放大后被挤成两行。
          </p>
          <div class="reading-preview" aria-hidden="true">
            <p class="reading-preview-body">今天可以和孩子一起读一个短故事，读到一半也可以停下来。</p>
            <p class="reading-preview-note">说明文字会随字号一起变化。</p>
          </div>
        </div>
      </Panel>

      <!-- 无障碍 -->
      <Panel
        v-if="!filtered || filtered.has('accessibility')"
        id="sec-accessibility"
        title="无障碍"
        description="按孩子和照护者的实际需要调，不是一次性诊断结论。"
      >
        <ChoiceField
          anchor="set-contrast"
          label="对比度"
          description="高对比会加深正文与边框，适合光线强或看得吃力时使用。"
          :options="CONTRASTS.map((c) => ({ value: c.value, label: c.label }))"
          :model-value="prefs.contrast"
          @update:model-value="set('contrast', $event)"
        />

        <ChoiceField
          anchor="set-reduce-motion"
          label="动效"
          description="开启后关闭页面过渡、点点待机起伏和滚动动画。系统「减少动态效果」打开时也会自动生效。"
          :options="[
            { value: 'off', label: '保持默认' },
            { value: 'on', label: '减少动效' },
          ]"
          :model-value="prefs.reduceMotion ? 'on' : 'off'"
          hint="动效只是外观。动画关掉后，题目、选项和计分都不变。"
          @update:model-value="set('reduceMotion', $event === 'on')"
        />

        <ChoiceField
          anchor="set-focus-ring"
          label="键盘焦点"
          description="用 Tab 键在页面上移动时，是否始终显示当前所在位置的外框。"
          :options="FOCUS_RINGS.map((f) => ({ value: f.value, label: f.label }))"
          :model-value="prefs.focusRing"
          @update:model-value="set('focusRing', $event)"
        />

        <ChoiceField
          anchor="set-touch-target"
          label="点击区域"
          description="手机上手指够不着按钮时，可以把所有按钮和输入框再放大一档。"
          :options="TOUCH_TARGETS.map((t) => ({ value: t.value, label: t.label }))"
          :model-value="prefs.touchTarget"
          @update:model-value="set('touchTarget', $event)"
        />
      </Panel>

      <!-- 声音与朗读 -->
      <Panel
        v-if="!filtered || filtered.has('sound')"
        id="sec-sound"
        title="声音与朗读"
        description="默认静音。只有你主动开启，或在页面上点「听」时才会出声。"
      >
        <ChoiceField
          anchor="set-sound"
          label="默认声音状态"
          description="这是每次进入互动活动和点点对话时的初始状态，页面上的开关仍然可以临时改。"
          :options="[
            { value: 'off', label: '默认关闭（推荐）' },
            { value: 'on', label: '默认开启' },
          ]"
          :model-value="prefs.sound ? 'on' : 'off'"
          hint="无论这里怎么选，退出页面或切换栏目时声音都会停止。"
          @update:model-value="set('sound', $event === 'on')"
        />

        <div id="set-volume" class="field" tabindex="-1">
          <label for="volume">音量</label>
          <input
            id="volume"
            type="range"
            min="0"
            max="1"
            step="0.05"
            :value="prefs.volume"
            @input="set('volume', Number(($event.target as HTMLInputElement).value))"
          />
          <p class="hint">{{ Math.round(prefs.volume * 100) }}%　·　同时影响活动音效、点点朗读和故事朗读。</p>
          <div class="row">
            <button type="button" class="small" :disabled="!maySpeak" @click="speakPreview">
              试听这个音量
            </button>
            <button type="button" class="small" @click="stopPreview">停止</button>
          </div>
          <p v-if="!maySpeak" class="hint">这个浏览器不支持朗读，声音设置只影响页面音效。</p>
          <p v-if="previewNotice" class="hint" role="status">{{ previewNotice }}</p>
        </div>
      </Panel>

      <!-- 点点 -->
      <Panel
        v-if="!filtered || filtered.has('pet')"
        id="sec-pet"
        title="点点"
        description="大小、显示和停靠位置。隐藏后在本页随时可以恢复，不用把它拖回来。"
      >
        <ChoiceField
          anchor="set-pet-size"
          label="大小"
          :options="PET_SIZES.map((p) => ({ value: p.value, label: p.label }))"
          :model-value="prefs.petSize"
          hint="桌面约 96 / 116 / 128 像素，手机略小；切换后会自动调整到可见区域。"
          @update:model-value="set('petSize', $event)"
        />

        <ChoiceField
          anchor="set-pet-visible"
          label="是否显示"
          :options="[
            { value: 'on', label: '显示' },
            { value: 'off', label: '隐藏' },
          ]"
          :model-value="prefs.petVisible ? 'on' : 'off'"
          @update:model-value="set('petVisible', $event === 'on')"
        />

        <ChoiceField
          anchor="set-pet-dock"
          label="停靠位置"
          :options="PET_DOCKS.map((d) => ({ value: d.value, label: d.label }))"
          :model-value="prefs.petDock"
          hint="这是不用拖动的停靠方式；键盘可以用方向键微调，Home 键复位。"
          @update:model-value="set('petDock', $event)"
        />

        <div class="row">
          <button
            type="button"
            class="small"
            @click="
              set('petPos', null);
              flash('点点的位置已复位到停靠点。');
            "
          >
            复位位置
          </button>
          <button
            type="button"
            class="small"
            @click="
              set('petVisible', true);
              flash('点点已恢复显示。');
            "
          >
            恢复显示
          </button>
        </div>

        <p v-if="petUsage.messages" class="hint pet-usage">
          本次页面调用 DeepSeek {{ petUsage.messages }} 次，实际搜索 {{ petUsage.searches }} 次，文字用量
          {{ petUsage.tokens }} 个 token。
        </p>
        <p v-else class="hint pet-usage">本次页面还没有 DeepSeek 用量。</p>
        <p class="hint">
          Token 是 DeepSeek 用来计费的文字单位。日期和站内查询在本机完成，刷新页面后重新统计。
          点点只在你打开对话并输入后才会联网。
        </p>
      </Panel>

      <!-- 节奏与进入 -->
      <Panel
        v-if="!filtered || filtered.has('rhythm')"
        id="sec-rhythm"
        title="节奏与进入"
        description="星伴不做强制计时，也不催进度。这里的提醒是给你自己的。"
      >
        <div id="set-reminder" class="field" tabindex="-1">
          <label for="reminder">屏幕用时提醒</label>
          <select
            id="reminder"
            :value="String(prefs.reminderMinutes)"
            @change="set('reminderMinutes', Number(($event.target as HTMLSelectElement).value))"
          >
            <option v-for="option in REMINDER_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
          <p class="hint">
            默认关闭。开启后在页面上温和提示一次，可以「再过 {{ REMINDER_SNOOZE_MINUTES }} 分钟」。
            只统计本次打开并且停留在页面上的时间，不写任何记录，也不上传。
          </p>
          <div class="row">
            <button type="button" class="small" :disabled="!prefs.reminderMinutes" @click="previewReminder">
              预览一次提醒
            </button>
            <span v-if="!prefs.reminderMinutes" class="small muted"
              >选了分钟数之后可以先看看它长什么样。</span
            >
          </div>
        </div>

        <ChoiceField
          anchor="set-startup"
          label="打开后先去"
          :options="STARTUP_PAGES.map((s) => ({ value: s.value, label: s.label }))"
          :model-value="prefs.startupPage"
          :hint="STARTUP_PAGES.find((s) => s.value === prefs.startupPage)?.hint"
          @update:model-value="set('startupPage', $event)"
        />
        <p class="hint">
          目前记住的是：<strong>{{ lastPath || '还没有记录' }}</strong>
          <button type="button" class="small" :disabled="!lastPath" @click="forgetLastPath">
            清除这条记录
          </button>
        </p>
      </Panel>

      <!-- 数据与隐私 -->
      <Panel
        v-if="!filtered || filtered.has('data')"
        id="sec-data"
        title="数据与隐私"
        description="演示数据只保存在这台浏览器。这里能看到占用，也能导出或清理。"
      >
        <h3>本机保存状态</h3>
        <div v-if="store.saveState.status === 'failed'" class="alert danger">
          <strong>本地保存失败，最近的操作可能没有保存。</strong>
          <p class="small" style="margin: 4px 0 0">{{ store.saveState.error }}</p>
          <div class="row" style="margin-top: 8px">
            <button
              type="button"
              class="small"
              @click="
                store.retrySave();
                refreshStorage();
              "
            >
              重试保存
            </button>
            <button type="button" class="small" @click="exportAll">先导出当前内容</button>
          </div>
        </div>
        <div v-else-if="store.saveState.corruptFound" class="alert warn">
          <strong>读取到无法解析的旧演示数据。</strong>
          已把原始内容另存，没有用默认数据覆盖它。可以导出后手动检查，或确认丢弃。
          <div class="row" style="margin-top: 8px">
            <button type="button" class="small" @click="exportAll">导出当前内容</button>
            <button
              type="button"
              class="small"
              @click="
                store.discardCorrupt();
                refreshStorage();
              "
            >
              确认丢弃损坏数据
            </button>
          </div>
        </div>
        <div v-else class="alert ok">
          已保存到本机
          <template v-if="store.saveState.savedAt">
            · {{ store.saveState.savedAt.slice(0, 19).replace('T', ' ') }}</template
          >
          <template v-else> · 还没有新的改动</template>
        </div>

        <h3>占用空间</h3>
        <div class="stat-strip">
          <div class="stat">
            <span class="k">合计</span><span class="v">{{ formatBytes(usage.totalBytes) }}</span>
          </div>
          <div class="stat">
            <span class="k">星伴演示数据</span><span class="v">{{ formatBytes(usage.namespaceBytes) }}</span>
          </div>
          <div class="stat">
            <span class="k">其他站点数据</span><span class="v">{{ formatBytes(usage.otherBytes) }}</span>
          </div>
        </div>
        <p class="hint">
          共 {{ usage.entries }} 个键，其中星伴自己的 {{ usage.namespaceEntries }} 个。
          占用按字符数估算，用于判断「快满了」，不是精确的磁盘大小。
          <button type="button" class="small" @click="refreshStorage">重新测量</button>
        </p>
        <details v-if="usage.sorted.length">
          <summary>占用最多的几项（只列名称与大小）</summary>
          <ul class="plain">
            <li v-for="row in usage.sorted" :key="row.key" class="small">
              <code>{{ row.key === LAST_PATH_KEY ? '上次停留的页面' : row.key }}</code>
              <span class="muted"> · {{ formatBytes(row.bytes) }}</span>
            </li>
          </ul>
        </details>

        <h3>导出与清理</h3>
        <div class="row">
          <button type="button" class="primary" @click="exportAll">导出演示状态 JSON</button>
          <button type="button" @click="copyDiagnostics">导出一份诊断信息</button>
          <span v-if="exported" class="small" style="color: var(--ok)">已导出。</span>
        </div>
        <p class="hint">
          导出的是一份可复核的 JSON，不是正式备份。诊断信息只含版本、页面地址、浏览器标识、
          占用大小和「改了哪些设置」，不含观察正文、儿童姓名和密码。
        </p>

        <h3>恢复与重置</h3>
        <div class="row">
          <button type="button" @click="resetPreferencesConfirmed">只恢复默认设置</button>
          <button type="button" class="danger" @click="resetDemoConfirmed">重置为初始演示数据</button>
        </div>
        <p class="hint">
          「恢复默认设置」只改本页这些偏好，记录都在；「重置」会清空这台浏览器里填写的全部演示内容，
          不能撤销。两者都不会删除服务端或现用平台的数据。
        </p>
      </Panel>

      <!-- 关于与版本 -->
      <Panel
        v-if="!filtered || filtered.has('about')"
        id="sec-about"
        title="关于与版本"
        description="这一版能做什么、不能做什么，都写在这里。"
      >
        <ul class="plain">
          <li class="small">
            版本：<strong>{{ APP_VERSION }}</strong
            >（本机候选体验版，不是正式发布版本）。
          </li>
          <li class="small">
            数据：演示状态存在这台浏览器；点点对话与科普讨论走本机接口，只有在你主动发送时才发出去。
          </li>
          <li class="small">
            边界：本版不提供诊断、治疗或疗效结论；评估工具与课程资料是设计参考，不代表已经取得同样效果。
          </li>
          <li class="small">外部条件：真实家庭使用、真机微信与公网发布都需要另行准备，当前不具备。</li>
        </ul>
        <div class="row">
          <RouterLink to="/about-demo" class="btn" style="text-decoration: none">了解本演示</RouterLink>
          <BackButton to="/home">回首页</BackButton>
        </div>
      </Panel>
    </div>
  </div>

  <!-- 删除类操作的自定义确认框：不用 window.confirm，避免被浏览器拦截或不带说明 -->
  <div v-if="confirmOpen" class="confirm-mask" role="presentation" @click.self="closeConfirm">
    <div
      ref="dialogEl"
      class="confirm-box"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
    >
      <h2 id="confirm-title">{{ confirmTitle }}</h2>
      <p id="confirm-body" class="small">{{ confirmBody }}</p>
      <div class="row" style="justify-content: flex-end">
        <button type="button" @click="closeConfirm">取消</button>
        <button ref="confirmButton" type="button" class="danger" @click="runConfirm">
          {{ confirmOkText }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ---------------- 顶部：搜索 + 改动摘要 ---------------- */
/* 两块等高、同一基线：标签在上、控件在中、说明在下，
   右边摘要的字号与左边标签对齐，而不是各自一套。 */
.settings-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: var(--sp-5);
  align-items: stretch;
  padding: var(--sp-4) var(--sp-5);
  margin-bottom: var(--sp-4);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
}
.settings-search {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
}
.settings-search label {
  margin: 0;
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--fg);
}
/* type="search" 不在 tokens.css 的输入框选择器里，必须在这里补齐，
   否则浏览器给的是原生窄条（实测只有 22px 高、13.3px 字）。 */
.settings-search input {
  font: inherit;
  font-size: var(--fs-sm);
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: var(--r-sm);
  border: 1px solid var(--border-strong);
  background: var(--card);
  color: var(--fg);
}
.settings-search input::placeholder {
  color: var(--muted);
  opacity: 1;
}
.settings-search input:focus-visible {
  outline: none;
  box-shadow: var(--focus);
}
.settings-search .search-hint {
  margin: 0;
  font-size: var(--fs-xs);
  color: var(--muted);
}

.settings-summary {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-left: var(--sp-4);
  border-left: 1px solid var(--border);
}
.settings-summary strong {
  display: block;
  font-size: var(--fs-sm);
  font-weight: 700;
  color: var(--fg);
}
.settings-summary .small {
  margin: 0;
  font-size: var(--fs-xs);
  line-height: 1.6;
  color: var(--muted);
}
.settings-summary button {
  align-self: flex-start;
  margin-top: var(--sp-2);
}
/* 改动列表可能很长，最多占三行，避免把下面的分组推得太远。 */
.settings-summary .summary-list {
  max-height: calc(1.6em * 3);
  overflow-y: auto;
}

.settings-results h2 {
  font-size: var(--fs-h3);
  margin-bottom: var(--sp-2);
}
.link-button {
  border: none;
  background: none;
  padding: 4px 0;
  min-height: 0;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.link-button:hover {
  background: none;
  color: var(--primary);
}

.settings-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  gap: var(--sp-4);
  align-items: start;
}
/* 顶部上下文栏是 sticky 的，实测底边在 69px。
   索引如果只写 top:16px，滚起来会被压在栏下面，所以让开它的高度。
   窄屏时栏会变矮，用变量跟着媒体查询调，不把 69px 写死在一个地方。 */
.settings-index {
  position: sticky;
  top: calc(var(--settings-topbar, 69px) + var(--sp-3));
  max-height: calc(100vh - var(--settings-topbar, 69px) - var(--sp-5));
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--sp-2);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  scrollbar-width: thin;
}
.settings-index-item {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding: 8px var(--sp-2);
  border-radius: var(--r-sm);
  color: var(--fg-soft);
  text-decoration: none;
  min-height: 44px;
}
.settings-index-item:hover {
  background: var(--bg-sunk);
  text-decoration: none;
}
.settings-index-item span {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.settings-index-item strong {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--fg);
  white-space: nowrap;
}
.settings-index-item small {
  font-size: var(--fs-xs);
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.settings-body {
  min-width: 0;
}

.palette-swatches {
  display: flex;
  gap: var(--sp-3);
  flex-wrap: wrap;
  margin: calc(-1 * var(--sp-2)) 0 var(--sp-4);
}
.palette-swatch {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px 4px 6px;
  border: 1px solid var(--border);
  border-radius: 999px;
  font-size: var(--fs-xs);
  color: var(--muted);
}
.palette-swatch.active {
  border-color: var(--primary-line);
  color: var(--fg);
  background: var(--primary-tint);
}
.palette-swatch i {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, 0.08);
}
.palette-swatch em {
  font-style: normal;
}

.reading-preview {
  margin-top: var(--sp-2);
  padding: var(--sp-3) var(--sp-4);
  border: 1px dashed var(--border-strong);
  border-radius: var(--r-sm);
  background: var(--bg-sunk);
}
.reading-preview-body {
  font-size: var(--fs-body);
  margin-bottom: var(--sp-1);
}
.reading-preview-note {
  font-size: var(--fs-sm);
  color: var(--muted);
  margin: 0;
}

[data-touch='large'] {
  --unused: 0;
}
h3 {
  font-size: var(--fs-sm);
  font-weight: 700;
  margin: var(--sp-4) 0 var(--sp-2);
}
h3:first-child {
  margin-top: 0;
}
code {
  font-size: var(--fs-xs);
  word-break: break-all;
}
details summary {
  font-size: var(--fs-sm);
  cursor: pointer;
  padding: var(--sp-2) 0;
}

.confirm-mask {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(35, 27, 20, 0.42);
  display: grid;
  place-items: center;
  padding: var(--sp-4);
}
.confirm-box {
  width: min(520px, 100%);
  background: var(--card);
  border: 1px solid var(--border-strong);
  border-radius: var(--r-md);
  box-shadow: var(--shadow-2);
  padding: var(--sp-5);
}
.confirm-box h2 {
  font-size: var(--fs-h3);
  margin-bottom: var(--sp-2);
}
.confirm-box p {
  margin-bottom: var(--sp-3);
}

@media (max-width: 900px) {
  .settings-toolbar {
    grid-template-columns: 1fr;
    gap: var(--sp-3);
  }
  .settings-summary {
    padding-left: 0;
    padding-top: var(--sp-3);
    border-left: none;
    border-top: 1px solid var(--border);
  }
  .settings-layout {
    grid-template-columns: 1fr;
  }
  /* 窄屏没有左侧空间放竖向索引，改成贴顶的横向条：
     仍然要跟着一起滚，只是在滚过它之后停住，方便随时换分组。 */
  .settings-index {
    position: sticky;
    top: var(--settings-topbar, 65px);
    z-index: 5;
    flex-direction: row;
    max-height: none;
    overflow-x: auto;
    overflow-y: hidden;
    padding: var(--sp-2);
    gap: var(--sp-1);
    -webkit-overflow-scrolling: touch;
    background: var(--card);
    /* 右边渐隐：告诉用户这一排还能往右滑，不是只有三个分组。 */
    mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 28px), transparent 100%);
    -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 28px), transparent 100%);
  }
  /* 滚到最右时取消渐隐，避免最后一项看起来是残缺的。 */
  .settings-index.at-end {
    mask-image: none;
    -webkit-mask-image: none;
  }
  .settings-index-item {
    flex: 0 0 auto;
    padding: 8px 12px;
  }
  .settings-index-item small {
    display: none;
  }
}
@media print {
  .settings-index,
  .settings-toolbar,
  .settings-results {
    display: none !important;
  }
  .settings-layout {
    display: block;
  }
}
</style>
