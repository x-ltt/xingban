<script setup lang="ts">
/**
 * 屏幕用时提醒。
 *
 * 为什么要有：童屿同行是给家长用的日常工具，久坐看屏幕本身就违背「按自己的节奏」。
 * 所以这里只做一件事——设置里填了分钟数，就每隔那么久温和提醒一次可以停下来。
 *
 * 纪律：
 * - 默认关闭（reminderMinutes = 0），不替家长决定作息；
 * - 不打断正在做的事：用页面内的固定提示条，不抢占焦点、不弹浏览器原生对话框；
 * - 「再过一会儿」按固定时长延期；
 * - 只统计本次打开、并且页面可见的时间；不写任何记录、不上传，也不进入报告。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Icon from '../ui/Icon.vue';
import { useDemo } from '../stores/demo';
import { REMINDER_SNOOZE_MINUTES, minutesText, normalizeSettings, reminderDue } from '../lib/settings';
import { closeReminderPreview, reminderPreviewing } from '../lib/reminderPreview';

const store = useDemo();
const minutes = computed(() => normalizeSettings(store.prefs).reminderMinutes);

const elapsed = ref(0);
const snoozedUntil = ref<number | null>(null);
const dismissedForSession = ref(false);
const snoozeMessage = ref('');
/** 设置页点「预览一次」时为真：只显示这一次，不改变计时状态。 */
const previewing = reminderPreviewing;

const TICK_MS = 10000;
let timer: number | null = null;
/**
 * 上一次结算的时间点。用「两次时间戳的差值」累计，而不是每次 +10 秒：
 * 后台标签页会被浏览器节流，累加会少算；机器休眠醒来后累加又会多算。
 * 页面不可见时不累加，只把时间点推到现在。
 */
let lastTickAt = 0;

function tick() {
  const nowMs = Date.now();
  const delta = lastTickAt ? (nowMs - lastTickAt) / 1000 : 0;
  lastTickAt = nowMs;
  if (typeof document !== 'undefined' && document.hidden) return;
  if (delta > 0) elapsed.value += delta;
}

function start() {
  if (timer !== null) return;
  lastTickAt = Date.now();
  timer = window.setInterval(tick, TICK_MS);
}

function stop() {
  if (timer === null) return;
  window.clearInterval(timer);
  timer = null;
  lastTickAt = 0;
}

function onVisibility() {
  // 回到页面时先结算一次，避免把离开的那段时间算进去。
  lastTickAt = Date.now();
}

const visible = computed(
  () =>
    previewing.value ||
    (!dismissedForSession.value && reminderDue(elapsed.value, minutes.value, snoozedUntil.value)),
);

/** 预览时展示的是「开启提醒后大概多久会说一次」，不假装已经坐了那么久。 */
const shownText = computed(() => {
  if (previewing.value && minutes.value > 0) return minutes.value * 60;
  return elapsed.value;
});

function snooze() {
  if (previewing.value) {
    closeReminderPreview();
    return;
  }
  snoozedUntil.value = elapsed.value + REMINDER_SNOOZE_MINUTES * 60;
  snoozeMessage.value = `好，再过 ${REMINDER_SNOOZE_MINUTES} 分钟再提醒一次。`;
}

function stopForSession() {
  if (previewing.value) {
    closeReminderPreview();
    snoozeMessage.value = '';
    return;
  }
  dismissedForSession.value = true;
  snoozeMessage.value = '这次打开不再提醒。设置里可以随时改。';
}

// 改了分钟数就当重新计时：从改的这一刻开始算，不因为之前攒的时间立刻弹出来。
watch(minutes, () => {
  elapsed.value = 0;
  lastTickAt = Date.now();
  snoozedUntil.value = null;
  dismissedForSession.value = false;
  snoozeMessage.value = '';
});

onMounted(() => {
  start();
  document.addEventListener('visibilitychange', onVisibility);
});

onBeforeUnmount(() => {
  stop();
  document.removeEventListener('visibilitychange', onVisibility);
});
</script>

<template>
  <!-- data-pet-avoid：让点点把这条提示条当成需要避让的控件，
       否则它停在右下角时会正好压住「再过 10 分钟」这两个按钮。 -->
  <div v-if="visible" class="time-reminder no-print" role="status" aria-live="polite" data-pet-avoid>
    <Icon name="pause" :size="20" class="time-reminder-icon" />
    <div class="time-reminder-text">
      <strong v-if="previewing">提醒的样子：开启后每 {{ minutesText(shownText) }} 温和提示一次。</strong>
      <strong v-else>已经坐在屏幕前 {{ minutesText(shownText) }} 了。</strong>
      <p>可以停一下，喝口水，或和孩子离开屏幕活动一会儿。离开不会丢数据。</p>
      <p v-if="snoozeMessage" class="small">{{ snoozeMessage }}</p>
    </div>
    <div class="time-reminder-actions">
      <button type="button" class="small" @click="snooze">
        {{ previewing ? '知道了' : `再过 ${REMINDER_SNOOZE_MINUTES} 分钟` }}
      </button>
      <button type="button" class="small" @click="stopForSession">
        {{ previewing ? '关闭预览' : '这次先不提醒' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* 常驻在下方中间，宽度收窄、按钮靠右，尽量少压住页面内容。 */
.time-reminder {
  position: fixed;
  left: 50%;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  z-index: 60;
  width: min(620px, calc(100vw - 24px));
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--sp-1) var(--sp-3);
  padding: var(--sp-3) var(--sp-4);
  background: var(--card);
  color: var(--fg);
  border: 1px solid var(--border-strong);
  border-radius: var(--r-md);
  box-shadow: var(--shadow-2);
  /* 强调交给左侧那枚图标，不用整条色边——色边是装饰，图标能指认「这是暂停提示」。 */
}
.time-reminder-icon {
  align-self: start;
  margin-top: 2px;
  padding: 6px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--primary-tint);
  color: var(--primary-strong);
  flex: none;
}
.time-reminder-text strong {
  display: block;
  font-size: var(--fs-sm);
}
.time-reminder-text p {
  margin: 2px 0 0;
  font-size: var(--fs-xs);
  color: var(--fg-soft);
}
.time-reminder-actions {
  display: flex;
  gap: var(--sp-2);
  flex-wrap: nowrap;
  justify-content: flex-end;
}
.time-reminder-actions button {
  white-space: nowrap;
}

/* 窄屏：按钮换到下一行并铺满，保证一根手指点得中（44px 起）。 */
@media (max-width: 640px) {
  .time-reminder {
    grid-template-columns: auto minmax(0, 1fr);
    bottom: calc(72px + env(safe-area-inset-bottom, 0px));
  }
  .time-reminder-actions {
    grid-column: 1 / -1;
    margin-top: var(--sp-1);
  }
  .time-reminder-actions button {
    flex: 1 1 auto;
    min-height: 44px;
    padding: 10px 12px;
  }
}
@media print {
  .time-reminder {
    display: none !important;
  }
}
</style>
