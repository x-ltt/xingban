/**
 * 提醒预览的共享开关。
 *
 * 为什么不用 window 自定义事件：提醒组件挂在 App 根部，设置页和它不在同一棵子树，
 * 事件发出去没有任何监听者，预览就永远不出现。
 * 用一个模块级的 ref，两边引用同一个值，改一边另一边立刻知道。
 *
 * 约束：预览只影响这一次显示，不开始计时、不写存储、不影响真正的提醒节奏。
 */
import { ref } from 'vue';

export const reminderPreviewing = ref(false);

export function requestReminderPreview() {
  reminderPreviewing.value = true;
}

export function closeReminderPreview() {
  reminderPreviewing.value = false;
}
